<?php

namespace App\Models;

use Database\Factories\SmsFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An M-Pesa or bank SMS the user shared or pasted, read into one or more
 * transactions for them to review, like a receipt.
 */
class Sms extends Model
{
    /** @use HasFactory<SmsFactory> */
    use HasFactory, HasUuids;

    protected $table = 'sms_messages';

    /**
     * The message is being read by the AI.
     */
    public const STATUS_PROCESSING = 'processing';

    /**
     * The message was read and is waiting for the user to confirm it.
     */
    public const STATUS_REVIEW = 'review';

    /**
     * The user confirmed the message and its transactions were created.
     */
    public const STATUS_CONFIRMED = 'confirmed';

    /**
     * The message could not be read, or isn't about money.
     */
    public const STATUS_FAILED = 'failed';

    /**
     * Saved and waiting for a queue worker to pick it up.
     */
    public const STEP_QUEUED = 'queued';

    /**
     * Waiting on the AI provider to read the message.
     */
    public const STEP_READING = 'reading';

    /**
     * Matching the transactions to categories, using past corrections.
     */
    public const STEP_SORTING = 'sorting';

    /**
     * An attempt failed and the job will run again after a short wait.
     */
    public const STEP_RETRYING = 'retrying';

    /**
     * The longest message (or several pasted together) that can be read.
     */
    public const MAX_LENGTH = 5000;

    protected $fillable = [
        'user_id',
        'account_id',
        'body',
        'body_hash',
        'sender',
        'currency',
        'status',
        'processing_step',
        'processing_attempt',
        'processing_step_at',
        'extraction',
        'failure_reason',
        'confirmed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'extraction' => 'array',
            'confirmed_at' => 'datetime',
            'processing_attempt' => 'integer',
            'processing_step_at' => 'datetime',
        ];
    }

    public function isEditable(): bool
    {
        return in_array($this->status, [self::STATUS_REVIEW, self::STATUS_FAILED], true);
    }

    /**
     * Record which step of the read the message has reached, so the app can show progress.
     */
    public function moveToStep(string $step, ?int $attempt = null): void
    {
        $this->update([
            'processing_step' => $step,
            'processing_attempt' => $attempt ?? $this->processing_attempt,
            'processing_step_at' => now(),
        ]);
    }

    /*
    * Relationships
    */

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(SmsItem::class)
            ->orderBy('position');
    }
}
