<?php

namespace Tests\Feature;

use App\Ai\Agents\SmsReader;
use App\Jobs\ProcessSms;
use App\Models\Account;
use App\Models\Category;
use App\Models\CategoryCorrection;
use App\Models\Sms;
use App\Models\SmsItem;
use App\Models\User;
use App\Services\CategoryCorrectionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Laravel\Ai\Prompts\AgentPrompt;
use Tests\TestCase;

class SmsTest extends TestCase
{
    use RefreshDatabase;

    private const MPESA = 'SKL4ABC123 Confirmed. Ksh1,250.00 paid to NAIVAS WESTLANDS on 30/11/26 at 6:15 PM. New M-PESA balance is Ksh3,750.00. Transaction cost, Ksh13.00.';

    private User $user;

    private Account $mpesa;

    private Category $groceries;

    private Category $shopping;

    private Category $fees;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Account::factory()->for($this->user)->create(['name' => 'Bank', 'is_default' => true]);
        $this->mpesa = Account::factory()->for($this->user)->create(['name' => 'M-Pesa', 'balance' => 5000]);
        $this->groceries = Category::factory()->for($this->user)->expense()->create(['name' => 'Groceries']);
        $this->shopping = Category::factory()->for($this->user)->expense()->create(['name' => 'Shopping']);
        $this->fees = Category::factory()->for($this->user)->expense()->create(['name' => 'Fees']);
    }

    /**
     * What the reader returns for self::MPESA, with the AI putting the
     * payment in $categoryId.
     *
     * @return array<string, mixed>
     */
    private function reading(?string $categoryId = null, array $overrides = []): array
    {
        return [
            'is_transaction' => true,
            'sender' => 'M-PESA',
            'currency' => 'KES',
            'account_id' => $this->mpesa->id,
            'transactions' => [
                [
                    'type' => 'expense',
                    'amount' => 1250,
                    'description' => 'Paid Naivas Westlands',
                    'counterparty' => 'NAIVAS WESTLANDS',
                    'reference' => 'skl4abc123',
                    'date' => '2026-11-30',
                    'time' => '18:15',
                    'category_id' => $categoryId ?? $this->shopping->id,
                ],
                [
                    'type' => 'expense',
                    'amount' => 13,
                    'description' => 'Transaction cost',
                    'counterparty' => null,
                    'reference' => 'SKL4ABC123',
                    'date' => '2026-11-30',
                    'time' => '18:15',
                    'category_id' => $this->fees->id,
                ],
            ],
            ...$overrides,
        ];
    }

    private function share(string $body = self::MPESA): Sms
    {
        $this->actingAs($this->user)
            ->postJson(route('api.sms.store'), ['body' => $body])
            ->assertCreated()
            ->assertJsonPath('data.status', Sms::STATUS_PROCESSING);

        return Sms::query()
            ->latest()
            ->latest('id')
            ->firstOrFail();
    }

    /**
     * @param  array<int, string>  $categoryIds  the category the user picks for each transaction
     */
    private function confirm(Sms $sms, array $categoryIds): void
    {
        $this->actingAs($this->user)
            ->postJson(route('api.sms.confirm', $sms), [
                'account_id' => $this->mpesa->id,
                'items' => $sms->items
                    ->map(fn (SmsItem $item, int $index): array => [
                        'id' => $item->id,
                        'description' => $item->description,
                        'counterparty' => $item->counterparty,
                        'reference' => $item->reference,
                        'amount' => $item->amount,
                        'date' => $item->occurred_at->toDateString(),
                        'category_id' => $categoryIds[$index],
                    ])
                    ->all(),
            ])
            ->assertOk();
    }

    public function test_guests_cannot_add_messages(): void
    {
        $this->postJson(route('api.sms.store'), ['body' => self::MPESA])->assertUnauthorized();
    }

    public function test_a_shared_message_is_read_into_transactions_for_review(): void
    {
        $this->travelTo('2026-11-30 19:00:00');
        SmsReader::fake([$this->reading()]);

        $sms = $this->share();

        $this->assertSame(Sms::STATUS_REVIEW, $sms->status);
        $this->assertSame('M-PESA', $sms->sender);
        $this->assertSame($this->mpesa->id, $sms->account_id, 'The account the AI matched is used.');

        [$payment, $fee] = $sms->items;

        $this->assertSame(1250, $payment->amount);
        $this->assertSame('SKL4ABC123', $payment->reference);
        $this->assertSame('2026-11-30 18:15', $payment->occurred_at->format('Y-m-d H:i'));
        $this->assertSame($this->shopping->id, $payment->category_id);
        $this->assertSame(SmsItem::SOURCE_AI, $payment->category_source);
        $this->assertSame(13, $fee->amount);
        $this->assertSame($this->fees->id, $fee->category_id);

        SmsReader::assertPrompted(fn (AgentPrompt $prompt): bool => str_contains($prompt->prompt, 'NAIVAS WESTLANDS')
            && in_array(['id' => $this->groceries->id, 'name' => 'Groceries', 'type' => 'expense'], $prompt->agent->categories, true));
    }

    public function test_a_category_of_the_wrong_type_or_another_user_is_never_assigned(): void
    {
        $salary = Category::factory()->for($this->user)->income()->create();
        $otherUsers = Category::factory()->expense()->create();

        SmsReader::fake([$this->reading($salary->id, ['account_id' => Account::factory()->create()->id])]);
        $sms = $this->share();

        $this->assertNull($sms->items[0]->category_id);
        $this->assertNotSame($this->mpesa->id, $sms->account_id);

        SmsReader::fake([$this->reading($otherUsers->id)]);
        $sms = $this->share(str_replace('SKL4ABC123', 'SKM9XYZ456', self::MPESA));

        $this->assertNull($sms->items[0]->category_id);
    }

    public function test_messages_without_a_completed_transaction_are_marked_as_failed(): void
    {
        SmsReader::fake([['is_transaction' => false, 'sender' => 'M-PESA', 'currency' => null, 'account_id' => null, 'transactions' => []]]);

        $sms = $this->share('Your one-time M-PESA PIN is 1234. Do not share it.');

        $this->assertSame(Sms::STATUS_FAILED, $sms->status);
        $this->assertNotNull($sms->failure_reason);
    }

    public function test_the_same_message_cannot_be_added_twice(): void
    {
        Queue::fake();

        $this->share();

        $this->actingAs($this->user)
            ->postJson(route('api.sms.store'), ['body' => "  " . self::MPESA . "\r\n"])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('body');

        Queue::assertPushed(ProcessSms::class, 1);
    }

    public function test_confirming_creates_the_transactions_and_updates_the_balance(): void
    {
        SmsReader::fake([$this->reading($this->groceries->id)]);
        $sms = $this->share();

        $this->confirm($sms, [$this->groceries->id, $this->fees->id]);

        $sms->refresh();

        $this->assertSame(Sms::STATUS_CONFIRMED, $sms->status);
        $this->assertSame(5000 - 1250 - 13, $this->mpesa->refresh()->balance);
        $this->assertDatabaseHas('transactions', [
            'category_id' => $this->groceries->id,
            'account_id' => $this->mpesa->id,
            'amount' => 1250,
            'notes' => 'Paid Naivas Westlands (SKL4ABC123)',
        ]);
        $this->assertNotNull($sms->items[0]->transaction_id);
        $this->assertSame(0, CategoryCorrection::query()->count(), 'Nothing to learn when the suggestions were right.');

        $this->actingAs($this->user)
            ->postJson(route('api.sms.confirm', $sms), ['account_id' => $this->mpesa->id, 'items' => [['description' => 'x', 'amount' => 1, 'date' => '2026-11-30', 'category_id' => $this->fees->id]]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('sms');
    }

    public function test_a_corrected_category_is_used_for_the_counterpartys_next_message(): void
    {
        SmsReader::fake([$this->reading(), $this->reading()]);

        $this->confirm($this->share(), [$this->groceries->id, $this->fees->id]);

        $this->assertDatabaseHas('category_corrections', [
            'key' => 'naivas westlands',
            'from_category_id' => $this->shopping->id,
            'to_category_id' => $this->groceries->id,
        ]);

        $next = $this->share(str_replace('SKL4ABC123', 'SKM9XYZ456', self::MPESA));

        $this->assertSame($this->groceries->id, $next->items[0]->category_id, 'The correction wins over the AI.');
        $this->assertSame(SmsItem::SOURCE_LEARNED, $next->items[0]->category_source);
        $this->assertSame($this->fees->id, $next->items[1]->category_id, "The fee isn't pulled along with the shop.");

        SmsReader::assertPrompted(fn (AgentPrompt $prompt): bool => $prompt->agent->corrections === [
            ['counterparty' => 'NAIVAS WESTLANDS', 'from' => 'Shopping', 'to' => 'Groceries'],
        ]);
    }

    public function test_a_correction_resorts_messages_still_waiting_for_review(): void
    {
        SmsReader::fake([$this->reading(), $this->reading()]);

        $first = $this->share();
        $pending = $this->share(str_replace('SKL4ABC123', 'SKM9XYZ456', self::MPESA));

        $this->assertSame($this->shopping->id, $pending->items[0]->category_id);

        $this->confirm($first, [$this->groceries->id, $this->fees->id]);

        $pending->refresh();

        $this->assertSame($this->groceries->id, $pending->items[0]->category_id);
        $this->assertSame(SmsItem::SOURCE_LEARNED, $pending->items[0]->category_source);
        $this->assertSame($this->fees->id, $pending->items[1]->category_id);
    }

    public function test_money_sent_and_received_are_learned_separately(): void
    {
        $gifts = Category::factory()->for($this->user)->income()->create(['name' => 'Gifts']);
        $corrections = app(CategoryCorrectionService::class);

        $corrections->record($this->user->id, 'JOHN KAMAU 0712345678', null, $this->groceries->id);

        $this->assertSame($this->groceries->id, $corrections->learnedCategoryFor($this->user->id, 'John Kamau', 'expense'), 'Phone numbers are ignored.');
        $this->assertNull($corrections->learnedCategoryFor($this->user->id, 'John Kamau', 'income'));

        $corrections->record($this->user->id, 'John Kamau', null, $gifts->id);

        $this->assertSame($gifts->id, $corrections->learnedCategoryFor($this->user->id, 'John Kamau', 'income'));
        $this->assertSame($this->groceries->id, $corrections->learnedCategoryFor($this->user->id, 'John Kamau', 'expense'));
    }

    public function test_recategorising_the_transaction_later_is_learned_too(): void
    {
        SmsReader::fake([$this->reading($this->groceries->id), $this->reading($this->groceries->id)]);
        $this->confirm($this->share(), [$this->groceries->id, $this->fees->id]);

        $transaction = SmsItem::query()
            ->where('description', 'Paid Naivas Westlands')
            ->sole()
            ->transaction;

        $this->actingAs($this->user)
            ->withHeader('X-Requested-With', 'XMLHttpRequest')
            ->putJson(route('transactions.update', $transaction), [
                'category_id' => $this->shopping->id,
                'account_id' => $transaction->account_id,
                'amount' => $transaction->amount,
                'transaction_date' => $transaction->transaction_date->toDateTimeString(),
            ])
            ->assertOk();

        $next = $this->share(str_replace('SKL4ABC123', 'SKM9XYZ456', self::MPESA));

        $this->assertSame($this->shopping->id, $next->items[0]->category_id);
    }

    public function test_the_review_warns_about_a_payment_already_added(): void
    {
        SmsReader::fake([$this->reading($this->groceries->id), $this->reading($this->groceries->id)]);
        $this->confirm($this->share(), [$this->groceries->id, $this->fees->id]);

        $again = $this->share(self::MPESA . "\nForwarded");

        $this->actingAs($this->user)
            ->getJson(route('api.sms.show', $again))
            ->assertOk()
            ->assertJsonPath('data.items.0.alreadyAddedOn', '2026-11-30');
    }

    public function test_users_only_see_and_change_their_own_messages(): void
    {
        $other = Sms::factory()->review()->create();
        Sms::factory()->for($this->user)->review()->create();

        $this->actingAs($this->user)
            ->getJson(route('api.sms.index'))
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->user)->getJson(route('api.sms.show', $other))->assertForbidden();
        $this->actingAs($this->user)->deleteJson(route('api.sms.destroy', $other))->assertForbidden();
        $this->actingAs($this->user)
            ->postJson(route('api.sms.confirm', $other), ['account_id' => $this->mpesa->id, 'items' => []])
            ->assertForbidden();
    }

    public function test_a_job_that_gives_up_marks_the_message_as_failed(): void
    {
        $sms = Sms::factory()->for($this->user)->create();

        (new ProcessSms($sms))->failed(new \RuntimeException('Rate limited'));

        $this->assertSame(Sms::STATUS_FAILED, $sms->refresh()->status);
    }

    public function test_corrections_are_kept_when_the_message_is_deleted(): void
    {
        SmsReader::fake([$this->reading()]);
        $sms = $this->share();
        $this->confirm($sms, [$this->groceries->id, $this->fees->id]);

        $this->actingAs($this->user)
            ->deleteJson(route('api.sms.destroy', $sms))
            ->assertOk();

        $this->assertModelMissing($sms);
        $this->assertSame(1, CategoryCorrection::query()->count());
        $this->assertDatabaseCount('transactions', 2);
    }
}
