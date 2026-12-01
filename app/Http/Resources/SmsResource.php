<?php

namespace App\Http\Resources;

use App\Models\Sms;
use App\Models\SmsItem;
use App\Services\SmsService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

class SmsResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $processing = $this->status === Sms::STATUS_PROCESSING;

        return [
            'id' => $this->id,
            'status' => $this->status,
            'processingStep' => $processing ? $this->processing_step : null,
            'processingAttempt' => $processing ? $this->processing_attempt : null,
            'body' => $this->body,
            'preview' => Str::of($this->body)
                ->squish()
                ->limit(90)
                ->toString(),
            'sender' => $this->sender,
            'currency' => $this->currency,
            'accountId' => $this->account_id,
            'failureReason' => $this->failure_reason,
            'confirmedAt' => $this->confirmed_at,
            'createdAt' => $this->created_at,
            'itemsCount' => $this->whenCounted('items'),
            'total' => $this->relationLoaded('items')
                ? (int) $this->items->sum('amount')
                : (int) $this->items_sum_amount,
            'items' => $this->whenLoaded('items', function() {
                $alreadyAdded = app(SmsService::class)->alreadyAdded($this->resource);

                return $this->items->map(fn (SmsItem $item): array => [
                    'id' => $item->id,
                    'type' => $item->type,
                    'description' => $item->description,
                    'counterparty' => $item->counterparty,
                    'reference' => $item->reference,
                    'amount' => $item->amount,
                    'date' => $item->occurred_at?->toDateString(),
                    'categoryId' => $item->category_id,
                    'categoryName' => $item->relationLoaded('category') ? $item->category?->name : null,
                    'categorySource' => $item->category_source,
                    'transactionId' => $item->transaction_id,
                    'alreadyAddedOn' => $item->reference && $alreadyAdded->has($item->reference)
                        ? $alreadyAdded[$item->reference]?->toDateString()
                        : null,
                ]);
            }),
        ];
    }
}
