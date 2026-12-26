<?php

namespace App\Http\Services;

use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class UserService extends Service
{
    /**
     * Store a new profile picture for $user, deleting the one they uploaded
     * before (Google and default avatars aren't ours to delete).
     */
    public function updateAvatar(User $user, UploadedFile $avatar): void
    {
        $previous = $user->hasUploadedAvatar()
            ? $user->getRawOriginal('avatar')
            : null;

        $user
            ->forceFill(['avatar' => $avatar->store(User::AVATAR_UPLOAD_DIRECTORY, 'public')])
            ->save();

        if ($previous) {
            Storage::disk('public')->delete($previous);
        }
    }

    /**
     * Users for the admin users table, newest first. Each yes/no filter is
     * skipped when absent, so "any" is simply not sending it.
     */
    public function adminIndex(Request $request): LengthAwarePaginator
    {
        return User::query()
            ->when(
                $request->filled('name'),
                fn (Builder $query) => $query->where('name', 'like', '%' . $request->input('name') . '%')
            )
            ->when(
                $request->filled('search'),
                fn (Builder $query) => $query->search($request->input('search'))
            )
            ->when(
                $request->filled('referred'),
                fn (Builder $query) => $request->boolean('referred')
                    ? $query->whereHas('referral')
                    : $query->whereDoesntHave('referral')
            )
            ->when(
                $request->filled('push'),
                fn (Builder $query) => $request->boolean('push')
                    ? $query->whereHas('pushSubscriptions')
                    : $query->whereDoesntHave('pushSubscriptions')
            )
            ->when(
                $request->filled('installed'),
                fn (Builder $query) => $request->boolean('installed')
                    ? $query->whereNotNull('settings->pwaInstalledAt')
                    : $query->whereNull('settings->pwaInstalledAt')
            )
            ->withCount(['referralsMade', 'pushSubscriptions'])
            ->with('referral.referrer:id,name')
            ->latest()
            ->paginate($request->integer('per_page', 20));
    }
}
