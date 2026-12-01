<?php

namespace App\Http\Services;

use App\Models\Account;
use App\Models\Category;
use App\Models\SmsItem;
use App\Models\Transaction;
use App\Services\CategoryCorrectionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionService extends Service
{
    public function __construct(protected CategoryCorrectionService $corrections) {}

    public function index(Request $request): array
    {
        $query = Transaction::query()
            ->with(['account', 'category'])
            ->where('user_id', $request->user()->id);

        $query = $this->search($query, $request);

        $transactions = $query
            ->orderBy('transaction_date', 'DESC')
            ->orderBy('created_at', 'DESC')
            ->get();

        $summary = $this->buildPeriodSummary($request);

        $summary['total'] = $transactions->sum(function(Transaction $transaction): int {
            return $transaction->category?->type === 'income'
                ? (int) $transaction->amount
                : (int) $transaction->amount * -1;
        });

        $accounts = Account::where('user_id', $request->user()->id)
            ->orderBy('name')
            ->get();

        $categories = Category::where('user_id', $request->user()->id)
            ->orderBy('name')
            ->get();

        return [
            true,
            $transactions->count() . ' Transactions Retrieved Successfully',
            $transactions,
            $summary,
        ];
    }

    private function buildPeriodSummary(Request $request): array
    {
        $accountsQuery = Account::query()->where('user_id', $request->user()->id);

        if ($request->filled('accountId')) {
            $accountsQuery->where('id', $request->input('accountId'));
        }

        $accounts = $accountsQuery->get(['id', 'balance', 'currency']);

        if ($accounts->isEmpty()) {
            return [
                'startingBalance' => 0,
                'endingBalance' => 0,
                'total' => 0,
                'currency' => 'KES',
            ];
        }

        $accountIds = $accounts->pluck('id');

        $movementQuery = Transaction::query()
            ->where('transactions.user_id', $request->user()->id)
            ->whereIn('transactions.account_id', $accountIds);

        $endingBalance = (int) $accounts->sum('balance');
        $periodNet = 0;
        $dateRange = $this->resolveDateRange($request);

        if ($dateRange !== null) {
            [$rangeStart, $rangeEnd] = $dateRange;

            $periodNet = $this->calculateNetMovement(
                (clone $movementQuery)->whereBetween('transaction_date', [$rangeStart, $rangeEnd])
            );

            $postPeriodNet = $this->calculateNetMovement(
                (clone $movementQuery)->where('transaction_date', '>', $rangeEnd)
            );

            $endingBalance -= $postPeriodNet;
        } else {
            $periodNet = $this->calculateNetMovement(clone $movementQuery);
        }

        $startingBalance = $endingBalance - $periodNet;

        return [
            'startingBalance' => $startingBalance,
            'endingBalance' => $endingBalance,
            'total' => $periodNet,
            'currency' => (string) ($accounts->first()->currency ?? 'KES'),
        ];
    }

    private function calculateNetMovement(Builder $query): int
    {
        $netMovement = (clone $query)
            ->join('categories', 'transactions.category_id', '=', 'categories.id')
            ->selectRaw("COALESCE(SUM(CASE WHEN categories.type = 'income' THEN transactions.amount ELSE -transactions.amount END), 0) as net_amount")
            ->value('net_amount');

        return (int) $netMovement;
    }

    public function store(Request $request): array
    {
        return DB::transaction(function() use ($request) {

            $category = Category::where('user_id', auth()->id())
                ->findOrFail($request->category_id);

            $account = Account::where('user_id', auth()->id())
                ->findOrFail($request->account_id);

            $transaction = $this->createTransaction(
                $category,
                $account,
                (int) $request->amount,
                $request->input('notes'),
                $request->transaction_date,
            );

            return [true, 'Transaction Added Successfully', $transaction];
        });
    }

    /**
     * Record a transaction and apply its impact on the category total and account balance.
     *
     * Callers must check that the category and account belong to the user and
     * wrap the call in a database transaction.
     */
    public function createTransaction(
        Category $category,
        Account $account,
        int $amount,
        ?string $notes,
        mixed $transactionDate,
        ?string $receiptId = null,
    ): Transaction {
        $transaction = new Transaction;
        $transaction->user_id = $category->user_id;
        $transaction->category_id = $category->id;
        $transaction->account_id = $account->id;
        $transaction->receipt_id = $receiptId;
        $transaction->amount = $amount;
        $transaction->currency = $account->currency ?? 'KES';
        $transaction->notes = $notes;
        $transaction->transaction_date = $transactionDate;
        $transaction->save();

        $this->applyTransactionImpact($category, $account, $amount);

        $category->save();
        $account->save();

        return $transaction;
    }

    public function update(Request $request, Transaction $transaction): array
    {
        return DB::transaction(function() use ($request, $transaction) {

            $currentCategory = Category::where('user_id', auth()->id())
                ->findOrFail($transaction->category_id);

            $currentAccount = Account::where('user_id', auth()->id())
                ->findOrFail($transaction->account_id);

            $nextCategory = (string) $currentCategory->id === (string) $request->category_id
                ? $currentCategory
                : Category::where('user_id', auth()->id())->findOrFail($request->category_id);

            $nextAccount = (string) $currentAccount->id === (string) $request->account_id
                ? $currentAccount
                : Account::where('user_id', auth()->id())->findOrFail($request->account_id);

            $this->reverseTransactionImpact($currentCategory, $currentAccount, (int) $transaction->amount);

            $currentCategory->save();
            $currentAccount->save();

            $transaction->category_id = $nextCategory->id;
            $transaction->account_id = $nextAccount->id;
            $transaction->amount = (int) $request->amount;
            $transaction->currency = $nextAccount->currency ?? 'KES';
            $transaction->notes = $request->input('notes');
            $transaction->transaction_date = $request->transaction_date;
            $saved = $transaction->save();

            $this->applyTransactionImpact($nextCategory, $nextAccount, (int) $transaction->amount);

            $nextCategory->save();
            $nextAccount->save();

            if ($nextCategory->isNot($currentCategory)) {
                $this->learnFromSms($transaction, $currentCategory, $nextCategory);
            }

            return [$saved, 'Transaction Updated Successfully', $transaction];
        });
    }

    public function destroy(Transaction $transaction): array
    {
        return DB::transaction(function() use ($transaction) {

            $category = Category::where('user_id', auth()->id())
                ->findOrFail($transaction->category_id);

            $account = Account::where('user_id', auth()->id())
                ->findOrFail($transaction->account_id);

            $this->reverseTransactionImpact($category, $account, (int) $transaction->amount);

            $deleted = $transaction->delete();
            $category->save();
            $account->save();

            return [$deleted, 'Transaction Deleted Successfully', $transaction];
        });
    }

    public function search(Builder $query, Request $request): Builder
    {
        if ($request->filled('categoryId')) {
            $query->where('category_id', $request->input('categoryId'));
        }

        if ($request->filled('accountId')) {
            $query->where('account_id', $request->input('accountId'));
        }

        if ($request->filled('notes')) {
            $query->where('notes', 'like', '%' . $request->input('notes') . '%');
        }

        if ($request->filled('amount')) {
            $query->where('amount', (int) $request->input('amount'));
        }

        $range = $this->resolveDateRange($request);

        if ($range) {
            $query->whereBetween('transaction_date', $range);
        }

        return $query;
    }

    /**
     * A transaction read from an SMS moved to another category is a
     * correction too, so its counterparty's next transactions go there.
     */
    private function learnFromSms(Transaction $transaction, Category $from, Category $to): void
    {
        $item = SmsItem::query()
            ->where('transaction_id', $transaction->id)
            ->first();

        if ($item && $from->type === $to->type) {
            $this->corrections->record($transaction->user_id, $item->counterparty ?? $item->description, $from->id, $to->id);
        }
    }

    private function applyTransactionImpact(Category $category, Account $account, int $amount): void
    {
        $category->total += $amount;

        if ($category->type === 'expense') {
            $account->balance -= $amount;

            return;
        }

        $account->balance += $amount;
    }

    private function reverseTransactionImpact(Category $category, Account $account, int $amount): void
    {
        $category->total -= $amount;

        if ($category->type === 'expense') {
            $account->balance += $amount;

            return;
        }

        $account->balance -= $amount;
    }
}
