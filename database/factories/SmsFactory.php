<?php

namespace Database\Factories;

use App\Models\Sms;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Sms>
 */
class SmsFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $body = 'SKL4ABC' . fake()->unique()->numerify('###') . ' Confirmed. Ksh500.00 paid to NAIVAS WESTLANDS on 30/11/26 at 6:15 PM. New M-PESA balance is Ksh2,000.00.';

        return [
            'user_id' => User::factory(),
            'body' => $body,
            'body_hash' => hash('sha256', $body),
            'status' => Sms::STATUS_PROCESSING,
            'processing_step' => Sms::STEP_QUEUED,
            'currency' => 'KES',
        ];
    }

    /**
     * A message that has been read and is waiting for review.
     */
    public function review(): static
    {
        return $this->state(fn (): array => [
            'status' => Sms::STATUS_REVIEW,
            'processing_step' => null,
            'sender' => 'M-PESA',
        ]);
    }
}
