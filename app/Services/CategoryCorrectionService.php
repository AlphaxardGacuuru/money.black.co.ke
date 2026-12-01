<?php

namespace App\Services;

use App\Models\Category;
use App\Models\CategoryCorrection;
use App\Models\Sms;
use App\Models\SmsItem;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Learns from the categories users pick for transactions read from SMS
 * messages. A correction is remembered per counterparty (or, for lines
 * without one like "Transaction cost", per description) and decides where
 * its next transactions go; recent ones also teach the AI.
 */
class CategoryCorrectionService
{
    /**
     * How many recent corrections are shown to the AI as examples.
     */
    public const PROMPT_LIMIT = 40;

    /**
     * The counterparty lowercased, without phone, till or account numbers
     * (runs of 4+ digits) or punctuation, so the same shop or person is
     * recognised however the message prints it.
     */
    public function key(?string $counterparty): string
    {
        return Str::of((string) $counterparty)
            ->lower()
            ->replaceMatches('/\+?\d[\d\s-]{3,}\d/', ' ')
            ->replaceMatches('/[^\p{L}\p{N}&]+/u', ' ')
            ->squish()
            ->toString();
    }

    /**
     * Remember that the user moved $counterparty's transaction from
     * $fromCategoryId (what was suggested) to $toCategoryId, and re-sort the
     * user's other messages from the same counterparty that are still
     * waiting for review.
     */
    public function record(string $userId, ?string $counterparty, ?string $fromCategoryId, string $toCategoryId): void
    {
        $key = $this->key($counterparty);

        if ($key === '' || $fromCategoryId === $toCategoryId) {
            return;
        }

        CategoryCorrection::query()
            ->create([
                'user_id' => $userId,
                'key' => $key,
                'counterparty' => Str::limit(trim((string) $counterparty), 250, ''),
                'from_category_id' => $fromCategoryId,
                'to_category_id' => $toCategoryId,
            ]);

        $this->resortPending($userId, $key, $toCategoryId);
    }

    /**
     * The $type (expense or income) category the user last corrected
     * $counterparty to, if any. Money sent to and received from the same
     * person are learned separately.
     */
    public function learnedCategoryFor(string $userId, ?string $counterparty, string $type): ?string
    {
        $key = $this->key($counterparty);

        if ($key === '') {
            return null;
        }

        return CategoryCorrection::query()
            ->where('user_id', $userId)
            ->where('key', $key)
            ->whereHas('toCategory', fn ($query) => $query->where('type', $type))
            ->latest()
            ->latest('id')
            ->value('to_category_id');
    }

    /**
     * The user's latest correction for each counterparty, newest first, as
     * examples for the AI.
     *
     * @return Collection<int, array{counterparty: string, from: string|null, to: string}>
     */
    public function examplesFor(string $userId): Collection
    {
        return CategoryCorrection::query()
            ->where('user_id', $userId)
            ->with(['fromCategory:id,name', 'toCategory:id,name'])
            ->latest()
            ->latest('id')
            ->limit(self::PROMPT_LIMIT * 3)
            ->get()
            ->unique('key')
            ->take(self::PROMPT_LIMIT)
            ->map(fn (CategoryCorrection $correction): array => [
                'counterparty' => $correction->counterparty,
                'from' => $correction->fromCategory?->name,
                'to' => $correction->toCategory->name,
            ])
            ->values();
    }

    /**
     * Move the counterparty's transactions in messages still waiting for
     * review to the corrected category, so the user doesn't have to fix the
     * same thing again.
     */
    private function resortPending(string $userId, string $key, string $categoryId): void
    {
        $type = Category::query()
            ->whereKey($categoryId)
            ->value('type');

        SmsItem::query()
            ->whereHas('sms', fn ($query) => $query
                ->where('user_id', $userId)
                ->where('status', Sms::STATUS_REVIEW))
            ->where('type', $type)
            ->where(fn ($query) => $query
                ->whereNull('category_id')
                ->orWhere('category_id', '!=', $categoryId))
            ->get()
            ->filter(fn (SmsItem $item): bool => $this->key($item->counterparty ?? $item->description) === $key)
            ->each(fn (SmsItem $item) => $item->update([
                'category_id' => $categoryId,
                'suggested_category_id' => $categoryId,
                'category_source' => SmsItem::SOURCE_LEARNED,
            ]));
    }
}
