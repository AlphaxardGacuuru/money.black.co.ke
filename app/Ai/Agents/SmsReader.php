<?php

namespace App\Ai\Agents;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Attributes\Provider;
use Laravel\Ai\Attributes\Timeout;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Promptable;
use Stringable;

/**
 * Reads M-Pesa, mobile money and bank SMS messages into transactions, each
 * matched to one of the user's categories. The user's past corrections are
 * included so the same mistakes aren't repeated.
 */
#[Provider(Lab::Gemini)]
#[Timeout(60)]
class SmsReader implements Agent, HasStructuredOutput
{
    use Promptable;

    /**
     * @param  array<int, array{id: string, name: string, type: string}>  $categories
     * @param  array<int, array{id: string, name: string, type: string|null}>  $accounts
     * @param  array<int, array{counterparty: string, from: string|null, to: string}>  $corrections
     */
    public function __construct(
        public array $categories = [],
        public array $accounts = [],
        public array $corrections = [],
    ) {}

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): Stringable|string
    {
        $categoryList = collect($this->categories)
            ->map(fn (array $category): string => "- {$category['id']}: {$category['name']} ({$category['type']})")
            ->implode("\n");

        $accountList = collect($this->accounts)
            ->map(fn (array $account): string => "- {$account['id']}: {$account['name']}" . ($account['type'] ? " ({$account['type']})" : ''))
            ->implode("\n");

        $correctionList = collect($this->corrections)
            ->map(fn (array $correction): string => $correction['from']
                ? "- {$correction['counterparty']}: not \"{$correction['from']}\", use \"{$correction['to']}\""
                : "- {$correction['counterparty']}: use \"{$correction['to']}\"")
            ->whenEmpty(fn ($list) => $list->push('- None yet.'))
            ->implode("\n");

        return <<<PROMPT
        You read transaction SMS messages for a personal finance app used mostly in Kenya:
        M-Pesa, Airtel Money, T-Kash and bank alerts (Equity, KCB, Co-op, NCBA, Stanbic and others).
        The text may hold one message or several pasted together.

        Return one transaction for every movement of money the messages confirm:
        - type: "expense" for money that left the user (sent, paid, Buy Goods, Pay Bill, withdrawn,
          airtime bought, card purchase, debit), "income" for money the user received (received from,
          deposit, salary, reversal back to them, credit).
        - amount: the amount moved, as a plain number without currency symbols or thousands separators.
        - description: a short label a person would write, e.g. "Paid Naivas Westlands" or "Received from John Kamau".
        - counterparty: the person, shop, till or paybill name exactly as printed, without phone or
          account numbers. Use null if none is printed.
        - reference: the transaction code, e.g. "SKL4ABC123" for M-Pesa, or the bank's reference. Null if none.
        - date: YYYY-MM-DD. Kenyan messages print the day before the month, so 1/11/26 is 1 November 2026.
        - time: HH:MM in 24-hour time, or null.
        - category_id: the best matching category below, of the same type, or null if none fits.

        A charge printed in the message ("Transaction cost, Ksh13.00", "charges KES 30") is its own
        expense transaction with the description "Transaction cost", no counterparty, the same
        reference and date, and a fees or charges category if one exists. Skip charges of zero.

        Do not return transactions for balance enquiries, failed or cancelled transactions, one-time
        passwords, promotions, loan limit offers or reminders. If nothing in the text is a completed
        transaction, set is_transaction to false and return no transactions.

        sender: who sent the message, e.g. "M-PESA" or "Equity Bank".
        currency: the ISO 4217 code. Assume KES unless another currency is printed.
        account_id: the user's account below that this money moved through (e.g. an M-Pesa account for
        M-Pesa messages, the matching bank account for a bank alert), or null if none clearly matches.

        The user's categories:
        {$categoryList}

        The user's accounts:
        {$accountList}

        The user corrected these before. Follow them for the same counterparty, and use them to
        understand how this user sorts similar ones:
        {$correctionList}

        Never guess amounts you cannot read.
        PROMPT;
    }

    /**
     * Get the agent's structured output schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        $categoryId = $schema->string()->nullable()->required();
        $accountId = $schema->string()->nullable()->required();

        if ($this->categories !== []) {
            $categoryId->enum([...array_column($this->categories, 'id'), null]);
        }

        if ($this->accounts !== []) {
            $accountId->enum([...array_column($this->accounts, 'id'), null]);
        }

        return [
            'is_transaction' => $schema->boolean()->required(),
            'sender' => $schema->string()->nullable()->required(),
            'currency' => $schema->string()->nullable()->required(),
            'account_id' => $accountId,
            'transactions' => $schema->array()->items(
                $schema->object(fn (JsonSchema $schema): array => [
                    'type' => $schema->string()->enum(['expense', 'income'])->required(),
                    'amount' => $schema->number()->required(),
                    'description' => $schema->string()->required(),
                    'counterparty' => $schema->string()->nullable()->required(),
                    'reference' => $schema->string()->nullable()->required(),
                    'date' => $schema->string()->nullable()->description('YYYY-MM-DD')->required(),
                    'time' => $schema->string()->nullable()->description('HH:MM')->required(),
                    'category_id' => $categoryId,
                ])
            )->required(),
        ];
    }
}
