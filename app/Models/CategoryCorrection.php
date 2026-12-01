<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A time the user moved a transaction read from an SMS into a different
 * category than the one suggested. The latest correction for a counterparty
 * decides where its next transactions go.
 */
class CategoryCorrection extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id',
        'key',
        'counterparty',
        'from_category_id',
        'to_category_id',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function fromCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'from_category_id');
    }

    public function toCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'to_category_id');
    }
}
