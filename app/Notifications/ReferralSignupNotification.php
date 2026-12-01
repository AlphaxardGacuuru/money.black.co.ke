<?php

namespace App\Notifications;

use App\Models\User;
use App\Notifications\Messages\WebPushMessage;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use NotificationChannels\WebPush\WebPushChannel;

/**
 * Tells a referrer that someone joined through their referral link (or was
 * credited to them by an admin).
 */
class ReferralSignupNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(protected User $newUser) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return [WebPushChannel::class, 'mail', 'database'];
    }

    protected function bodyLine(): string
    {
        return "🎉 {$this->newUser->name} just joined Black Money using your referral link!";
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your referral just joined Black Money!')
            ->greeting('Hello ' . $notifiable->name . ',')
            ->line($this->bodyLine())
            ->action('View your referrals', url('/settings/referrals'));
    }

    /**
     * @return array{url: string, from: string, message: string}
     */
    public function toArray(object $notifiable): array
    {
        return [
            'url' => '/settings/referrals',
            'from' => 'Admin',
            'message' => $this->bodyLine(),
        ];
    }

    public function toWebPush(object $notifiable, Notification $notification): WebPushMessage
    {
        return (new WebPushMessage)
            ->title('Your referral just joined!')
            ->icon('/notification-badge-192x192.png')
            ->badge('/notification-badge-192x192.png')
            ->body($this->bodyLine())
            ->openAction('referrals', 'Invite more friends', '/settings/referrals')
            ->data(['url' => '/settings/referrals']);
    }
}
