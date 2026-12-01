<?php

namespace App\Http\Controllers;

use App\Http\Requests\ConfirmSmsRequest;
use App\Http\Resources\SmsResource;
use App\Models\Sms;
use App\Services\SmsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class SmsController extends Controller
{
    public function __construct(protected SmsService $service) {}

    /**
     * List the user's messages, newest first.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $messages = Sms::query()
            ->where('user_id', $request->user()->id)
            ->withCount('items')
            ->withSum('items', 'amount')
            ->latest()
            ->paginate(20);

        return SmsResource::collection($messages);
    }

    /**
     * Save a shared or pasted M-Pesa or bank message and queue it for reading.
     */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'body' => ['required', 'string', 'min:10', 'max:' . Sms::MAX_LENGTH],
        ], [
            'body.required' => __('Paste or share an M-Pesa or bank message.'),
            'body.min' => __('That message is too short to hold a transaction.'),
            'body.max' => __('Add at most :max characters at a time.', ['max' => number_format(Sms::MAX_LENGTH)]),
        ]);

        $sms = $this->service->submit($request->user(), $request->input('body'));

        return (new SmsResource($sms))
            ->additional(['message' => __('Message added. Reading it now…')])
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Show a message with its transactions.
     */
    public function show(Sms $sms): SmsResource
    {
        $this->authorize('view', $sms);

        return new SmsResource($sms->load('items.category'));
    }

    /**
     * Save the reviewed transactions and create them.
     */
    public function confirm(ConfirmSmsRequest $request, Sms $sms): SmsResource
    {
        $sms = $this->service->confirm($sms, $request->validated());

        return (new SmsResource($sms))->additional([
            'message' => trans_choice('{1} Added :count transaction.|[2,*] Added :count transactions.', $sms->items->count()),
        ]);
    }

    /**
     * Read a failed message again.
     */
    public function retry(Sms $sms): SmsResource
    {
        $this->authorize('update', $sms);

        if ($sms->status !== Sms::STATUS_FAILED) {
            throw ValidationException::withMessages(['sms' => __('Only messages that failed to read can be retried.')]);
        }

        return new SmsResource($this->service->retry($sms));
    }

    /**
     * Delete a message. Transactions already created from it are kept.
     */
    public function destroy(Sms $sms): JsonResponse
    {
        $this->authorize('delete', $sms);

        $this->service->delete($sms);

        return response()->json(['message' => __('Message deleted.')]);
    }
}
