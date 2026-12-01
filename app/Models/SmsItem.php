<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One transaction read from an SMS (a payment, a deposit, or its fee).
 */
class SmsItem extends Model
{
    use HasUuids;

    /**
     * The category was picked by the AI.
     */
    public const SOURCE_AI = 'ai';

    /**
     * The category came from the user's past correction for this counterparty.
     */
    public const SOURCE_LEARNED = 'learned';

    protected $fillable = [
        'sms_id',
        'category_id',
        'suggested_category_id',
        'category_source',
        'transaction_id',
        'type',
        'description',
        'counterparty',
        'reference',
        'amount',
        'occurred_at',
        'position',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'occurred_at' => 'datetime',
            'position' => 'integer',
        ];
    }

    /*
    * Relationships
    */

    public function sms(): BelongsTo
    {
        return $this->belongsTo(Sms::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function suggestedCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'suggested_category_id');
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }
}
