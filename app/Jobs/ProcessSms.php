<?php

namespace App\Jobs;

use App\Models\Sms;
use App\Services\SmsService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessSms implements ShouldQueue
{
    use Queueable;

    /**
     * The number of times the job may be attempted.
     */
    public int $tries = 3;

    /**
     * The number of seconds the job can run before timing out.
     */
    public int $timeout = 90;

    public function __construct(public Sms $sms) {}

    /**
     * Seconds to wait before retrying after a failure (e.g. a provider rate limit).
     *
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [10, 60];
    }

    public function handle(SmsService $service): void
    {
        if ($this->sms->status !== Sms::STATUS_PROCESSING) {
            return;
        }

        try {
            $service->process($this->sms, $this->attempts());
        } catch (Throwable $exception) {
            if ($this->attempts() < $this->tries) {
                $this->sms->moveToStep(Sms::STEP_RETRYING);
            }

            throw $exception;
        }
    }

    /**
     * Tags for finding this message's runs in Horizon and Telescope.
     *
     * @return array<int, string>
     */
    public function tags(): array
    {
        return ['sms:' . $this->sms->id, 'user:' . $this->sms->user_id];
    }

    public function failed(?Throwable $exception): void
    {
        app(SmsService::class)->markFailed($this->sms, $exception);
    }
}
