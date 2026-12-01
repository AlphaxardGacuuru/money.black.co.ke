<?php

namespace App\Models;

use Database\Factories\AiUsageFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * The tokens and cost of one AI request, so spend can be totalled per user.
 * Costs are stored in micro-dollars (millionths of a US dollar) because a single
 * request usually costs a small fraction of a cent.
 */
class AiUsage extends Model
{
    /** @use HasFactory<AiUsageFactory> */
    use HasFactory, HasUuids;

    /**
     * Reading a receipt image or PDF.
     */
    public const FEATURE_RECEIPT_SCAN = 'receipt_scan';

    /**
     * The monthly review of a user's categories.
     */
    public const FEATURE_CATEGORY_REVIEW = 'category_review';

    /**
     * The AI-written summary of a month's spending on the Overview page.
     */
    public const FEATURE_MONTHLY_SUMMARY = 'monthly_summary';

    /**
     * Reading a shared M-Pesa or bank SMS.
     */
    public const FEATURE_SMS_READ = 'sms_read';

    protected $fillable = [
        'user_id',
        'subject_type',
        'subject_id',
        'feature',
        'provider',
        'model',
        'attempt',
        'input_tokens',
        'cached_input_tokens',
        'output_tokens',
        'reasoning_tokens',
        'cost_micros',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'attempt' => 'integer',
            'input_tokens' => 'integer',
            'cached_input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'reasoning_tokens' => 'integer',
            'cost_micros' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function subject(): MorphTo
    {
        return $this->morphTo();
    }
}
