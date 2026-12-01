<?php

namespace App\Policies;

use App\Models\Sms;
use App\Models\User;

class SmsPolicy
{
    public function view(User $user, Sms $sms): bool
    {
        return $sms->user_id === $user->id;
    }

    public function update(User $user, Sms $sms): bool
    {
        return $sms->user_id === $user->id;
    }

    public function delete(User $user, Sms $sms): bool
    {
        return $sms->user_id === $user->id;
    }
}
