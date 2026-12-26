<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Services\UserService;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AdminUserController extends Controller
{
    public function __construct(protected UserService $service) {}

    /**
     * Every user, newest first, filtered by search, referral, push and install.
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'name' => ['nullable', 'string', 'max:255'],
            'search' => ['nullable', 'string', 'max:255'],
            'referred' => ['nullable', 'boolean'],
            'push' => ['nullable', 'boolean'],
            'installed' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $users = $this->service
            ->adminIndex($request);

        return response()->json([
            'data' => $users
                ->getCollection()
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->avatar,
                    'pushSubscriptionsCount' => $user->push_subscriptions_count,
                    'pwaInstalledAt' => $user->settings?->pwaInstalledAt ?? null,
                    'referralsCount' => $user->referrals_made_count,
                    'referredBy' => $user->referral?->referrer
                        ? ['id' => $user->referral->referrer->id, 'name' => $user->referral->referrer->name]
                        : null,
                    'lastActiveAt' => $user->last_active_at?->toIso8601String(),
                    'createdAt' => $user->created_at->toIso8601String(),
                ]),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'total' => $users->total(),
            ],
        ]);
    }

    /**
     * Delete $user and everything they own. Admins (including yourself)
     * can't be deleted here.
     */
    public function destroy(User $user): JsonResponse
    {
        if (Gate::forUser($user)
            ->allows('viewTelescope')) {
            throw ValidationException::withMessages([
                'user' => 'Admins can\'t be deleted from here.',
            ]);
        }

        $user->delete();

        return response()->json([
            'message' => "{$user->name} deleted",
        ]);
    }
}
