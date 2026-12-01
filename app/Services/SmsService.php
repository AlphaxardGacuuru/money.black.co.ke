<?php

namespace App\Services;

use App\Ai\Agents\SmsReader;
use App\Http\Services\TransactionService;
use App\Jobs\ProcessSms;
use App\Models\Account;
use App\Models\AiUsage;
use App\Models\Category;
use App\Models\Sms;
use App\Models\SmsItem;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class SmsService
{
    public function __construct(
        protected TransactionService $transactionService,
        protected AiUsageService $aiUsageService,
        protected CategoryCorrectionService $corrections,
    ) {}

    /**
     * Save a shared or pasted message and queue it for reading.
     *
     * @throws ValidationException
     */
    public function submit(User $user, string $body): Sms
    {
        $body = Str::of($body)
            ->replace("\r\n", "\n")
            ->trim()
            ->toString();

        $bodyHash = hash('sha256', $body);

        $isDuplicate = Sms::query()
            ->where('user_id', $user->id)
            ->where('body_hash', $bodyHash)
            ->where('status', '!=', Sms::STATUS_FAILED)
            ->exists();

        if ($isDuplicate) {
            throw ValidationException::withMessages(['body' => __('You have already added this message.')]);
        }

        $sms = Sms::query()
            ->create([
                'user_id' => $user->id,
                'body' => $body,
                'body_hash' => $bodyHash,
                'status' => Sms::STATUS_PROCESSING,
                'processing_step' => Sms::STEP_QUEUED,
                'processing_step_at' => now(),
            ]);

        ProcessSms::dispatch($sms);

        return $sms;
    }

    /**
     * Send a failed message back through the reader.
     */
    public function retry(Sms $sms): Sms
    {
        $sms->update([
            'status' => Sms::STATUS_PROCESSING,
            'processing_step' => Sms::STEP_QUEUED,
            'processing_attempt' => null,
            'processing_step_at' => now(),
            'failure_reason' => null,
        ]);

        ProcessSms::dispatch($sms);

        return $sms;
    }

    /**
     * Read the message with the AI and save its transactions for review. A
     * counterparty the user has corrected before goes to their category,
     * whatever the AI picked.
     *
     * @throws Throwable when the AI provider fails, so the job can retry.
     */
    public function process(Sms $sms, int $attempt = 1): void
    {
        $sms->moveToStep(Sms::STEP_READING, $attempt);

        $categories = $this->categoriesFor($sms->user_id);
        $accounts = $this->accountsFor($sms->user_id);

        try {
            $response = (new SmsReader(
                $categories->values()->all(),
                $accounts->values()->all(),
                $this->corrections
                    ->examplesFor($sms->user_id)
                    ->all(),
            ))
                ->prompt("Read the transactions in this text:\n\n{$sms->body}");
        } catch (Throwable $exception) {
            Log::error('SMS read: the AI request failed.', [
                ...$this->logContext($sms),
                'exception' => $exception,
            ]);

            throw $exception;
        }

        $this->aiUsageService->record($sms->user_id, AiUsage::FEATURE_SMS_READ, $response, $sms, $attempt);

        $extraction = $response->toArray();

        $sms->moveToStep(Sms::STEP_SORTING);

        $items = collect($extraction['transactions'] ?? [])
            ->map(fn (array $transaction): array => $this->toItem($sms, $transaction, $categories))
            ->filter(fn (array $item): bool => $item['amount'] > 0)
            ->values();

        if (! ($extraction['is_transaction'] ?? false) || $items->isEmpty()) {
            $sms->update([
                'status' => Sms::STATUS_FAILED,
                'processing_step' => null,
                'extraction' => $extraction,
                'failure_reason' => __("We couldn't find a completed transaction in this message. Share an M-Pesa or bank confirmation message."),
            ]);

            return;
        }

        $accountId = $extraction['account_id'] ?? null;

        DB::transaction(function() use ($sms, $extraction, $items, $accounts, $accountId) {
            $sms->items()->delete();

            $sms->items()->createMany(
                $items
                    ->map(fn (array $item, int $index): array => [...$item, 'position' => $index])
                    ->all()
            );

            $sms->update([
                'status' => Sms::STATUS_REVIEW,
                'processing_step' => null,
                'account_id' => $accounts->has($accountId) ? $accountId : $this->defaultAccountIdFor($sms->user_id),
                'sender' => filled($extraction['sender'] ?? null) ? Str::limit(trim($extraction['sender']), 250, '') : null,
                'currency' => $this->toCurrency($extraction['currency'] ?? null) ?? $sms->currency,
                'extraction' => $extraction,
                'failure_reason' => null,
            ]);
        });
    }

    /**
     * Mark a message as unreadable after the reader gave up.
     */
    public function markFailed(Sms $sms, ?Throwable $exception = null): void
    {
        Log::error('SMS read: gave up after the last attempt.', [
            ...$this->logContext($sms),
            'exception' => $exception,
        ]);

        $sms->update([
            'status' => Sms::STATUS_FAILED,
            'processing_step' => null,
            'failure_reason' => __("We couldn't read this message right now. Try again in a minute."),
        ]);
    }

    /**
     * Save the reviewed transactions, create them, and learn from every
     * category the user changed.
     *
     * @param  array{account_id: string, items: array<int, array{id?: string|null, description: string, counterparty?: string|null, reference?: string|null, amount: int, date: string, category_id: string}>}  $data
     *
     * @throws ValidationException
     */
    public function confirm(Sms $sms, array $data): Sms
    {
        return DB::transaction(function() use ($sms, $data) {
            $sms = Sms::query()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($sms->id);

            if (! $sms->isEditable()) {
                throw ValidationException::withMessages(['sms' => __('This message has already been added.')]);
            }

            $account = Account::query()
                ->where('user_id', $sms->user_id)
                ->findOrFail($data['account_id']);

            $items = collect($data['items'])->values();

            $categories = Category::query()
                ->where('user_id', $sms->user_id)
                ->whereIn('id', $items->pluck('category_id')->unique())
                ->get()
                ->keyBy('id');

            $suggestions = $sms->items->keyBy('id');
            $learned = collect();

            $sms->items()->delete();

            $items->each(function(array $item, int $index) use ($sms, $account, $categories, $suggestions, $learned) {
                $category = $categories[$item['category_id']];
                $suggested = $suggestions->get($item['id'] ?? null);
                $counterparty = filled($item['counterparty'] ?? null) ? trim($item['counterparty']) : null;
                $reference = filled($item['reference'] ?? null) ? trim($item['reference']) : null;
                $occurredAt = $this->occurredAt($item['date'], $suggested?->occurred_at, $sms);

                $transaction = $this->transactionService->createTransaction(
                    $category,
                    $account,
                    (int) $item['amount'],
                    $this->transactionNotes($item['description'], $reference),
                    $occurredAt,
                );

                // Reload so the next transaction sees the updated balance.
                $account->refresh();

                $sms->items()->create([
                    'category_id' => $category->id,
                    'suggested_category_id' => $suggested?->suggested_category_id,
                    'category_source' => $suggested?->category_source,
                    'transaction_id' => $transaction->id,
                    'type' => $category->type,
                    'description' => $item['description'],
                    'counterparty' => $counterparty,
                    'reference' => $reference,
                    'amount' => (int) $item['amount'],
                    'occurred_at' => $occurredAt,
                    'position' => $index,
                ]);

                if ($suggested) {
                    $learned->push([$counterparty ?? $item['description'], $suggested->suggested_category_id, $category->id]);
                }
            });

            $sms->update([
                'status' => Sms::STATUS_CONFIRMED,
                'account_id' => $account->id,
                'failure_reason' => null,
                'confirmed_at' => now(),
            ]);

            // Only once this message is confirmed, so re-sorting the user's
            // other pending messages can't touch the ones just added.
            $learned->each(fn (array $correction) => $this->corrections->record($sms->user_id, ...$correction));

            return $sms->load(['items.category', 'items.transaction']);
        });
    }

    /**
     * Delete a message. Transactions created from it and what was learned
     * from it are kept.
     */
    public function delete(Sms $sms): void
    {
        $sms->delete();
    }

    /**
     * Transactions in confirmed messages that have the same references as
     * $sms's, so the review can warn about adding a payment twice.
     *
     * @return Collection<string, CarbonImmutable|null> keyed by reference
     */
    public function alreadyAdded(Sms $sms): Collection
    {
        $references = $sms->items
            ->pluck('reference')
            ->filter()
            ->unique();

        if ($references->isEmpty() || $sms->status === Sms::STATUS_CONFIRMED) {
            return collect();
        }

        return SmsItem::query()
            ->whereIn('reference', $references)
            ->whereNotNull('transaction_id')
            ->whereHas('sms', fn ($query) => $query
                ->where('user_id', $sms->user_id)
                ->whereKeyNot($sms->id))
            ->get(['reference', 'occurred_at'])
            ->mapWithKeys(fn (SmsItem $item): array => [$item->reference => $item->occurred_at?->toImmutable()]);
    }

    /**
     * One reviewed transaction from the reader's output. A category from the
     * user's past correction for the counterparty wins over the AI's pick.
     *
     * @param  array<string, mixed>  $transaction
     * @param  Collection<string, array{id: string, name: string, type: string}>  $categories
     * @return array<string, mixed>
     */
    private function toItem(Sms $sms, array $transaction, Collection $categories): array
    {
        $type = ($transaction['type'] ?? null) === 'income' ? 'income' : 'expense';
        $counterparty = filled($transaction['counterparty'] ?? null)
            ? Str::limit(trim($transaction['counterparty']), 250, '')
            : null;

        $description = Str::limit(trim((string) ($transaction['description'] ?? '')), 250, '') ?: ($counterparty ?? __('Transaction'));
        $learnedCategoryId = $this->corrections->learnedCategoryFor($sms->user_id, $counterparty ?? $description, $type);

        $aiCategory = $categories->get($transaction['category_id'] ?? null);
        $aiCategoryId = $aiCategory && $aiCategory['type'] === $type ? $aiCategory['id'] : null;

        $categoryId = $learnedCategoryId ?? $aiCategoryId;

        return [
            'type' => $type,
            'description' => $description,
            'counterparty' => $counterparty,
            'reference' => filled($transaction['reference'] ?? null) ? Str::limit(strtoupper(trim($transaction['reference'])), 64, '') : null,
            'amount' => is_numeric($transaction['amount'] ?? null) ? (int) round(abs((float) $transaction['amount'])) : 0,
            'occurred_at' => $this->toOccurredAt($transaction['date'] ?? null, $transaction['time'] ?? null, CarbonImmutable::parse($sms->created_at)),
            'category_id' => $categoryId,
            'suggested_category_id' => $categoryId,
            'category_source' => $learnedCategoryId ? SmsItem::SOURCE_LEARNED : ($aiCategoryId ? SmsItem::SOURCE_AI : null),
        ];
    }

    /**
     * When the transaction happened: the date chosen in the review, at the
     * time printed in the message (or when the message was shared).
     */
    private function occurredAt(string $date, mixed $read, Sms $sms): CarbonImmutable
    {
        return CarbonImmutable::parse($date)
            ->setTimeFrom($read ?? $sms->created_at);
    }

    /**
     * The date and time printed in the message, or null if it's unreadable
     * or in the future (by more than a day, allowing for time zones).
     */
    private function toOccurredAt(mixed $date, mixed $time, CarbonImmutable $sharedAt): ?CarbonImmutable
    {
        if (! is_string($date) || ! preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $parts) || ! checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) {
            return null;
        }

        $occurredAt = CarbonImmutable::parse($date);

        if (is_string($time) && preg_match('/^([01]?\d|2[0-3]):([0-5]\d)$/', $time, $clock)) {
            $occurredAt = $occurredAt->setTime((int) $clock[1], (int) $clock[2]);
        }

        return $occurredAt->isAfter($sharedAt->addDay()) ? null : $occurredAt;
    }

    /**
     * The user's categories, keyed by id.
     *
     * @return Collection<string, array{id: string, name: string, type: string}>
     */
    private function categoriesFor(string $userId): Collection
    {
        return Category::query()
            ->where('user_id', $userId)
            ->orderBy('type')
            ->orderBy('position')
            ->get(['id', 'name', 'type'])
            ->mapWithKeys(fn (Category $category): array => [
                (string) $category->id => ['id' => (string) $category->id, 'name' => $category->name, 'type' => $category->type],
            ]);
    }

    /**
     * The user's accounts, keyed by id.
     *
     * @return Collection<string, array{id: string, name: string, type: string|null}>
     */
    private function accountsFor(string $userId): Collection
    {
        return Account::query()
            ->where('user_id', $userId)
            ->orderByDesc('is_default')
            ->orderBy('created_at')
            ->get(['id', 'name', 'type'])
            ->mapWithKeys(fn (Account $account): array => [
                (string) $account->id => ['id' => (string) $account->id, 'name' => $account->name, 'type' => $account->type],
            ]);
    }

    private function defaultAccountIdFor(string $userId): ?string
    {
        return $this->accountsFor($userId)
            ->keys()
            ->first();
    }

    private function toCurrency(mixed $value): ?string
    {
        $currency = is_string($value) ? strtoupper(trim($value)) : '';

        return preg_match('/^[A-Z]{3}$/', $currency) ? $currency : null;
    }

    private function transactionNotes(string $description, ?string $reference): string
    {
        return Str::limit($reference ? "{$description} ({$reference})" : $description, 250);
    }

    /**
     * Details logged with read failures so they can be traced in Telescope.
     *
     * @return array{sms_id: string, user_id: string, step: string|null, attempt: int|null, model: mixed}
     */
    private function logContext(Sms $sms): array
    {
        return [
            'sms_id' => (string) $sms->id,
            'user_id' => (string) $sms->user_id,
            'step' => $sms->processing_step,
            'attempt' => $sms->processing_attempt,
            'model' => config('ai.providers.gemini.models.text.default'),
        ];
    }
}
