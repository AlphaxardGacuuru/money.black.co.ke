<?php

namespace Tests\Feature\Admin;

use App\Models\Referral;
use App\Models\User;
use App\Notifications\ReferralSignupNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * The admin users and referrals pages follow the Telescope gate.
 */
class AdminReferralTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $admin = User::factory()
            ->create();

        Gate::define('viewTelescope', fn (?User $user = null): bool => $user?->is($admin) ?? false);

        return $admin;
    }

    public function test_everyone_else_is_refused(): void
    {
        $this->admin();
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson(route('api.admin.users.index'))
            ->assertForbidden();

        $this->actingAs($user)
            ->getJson(route('api.admin.referrals.index'))
            ->assertForbidden();

        $this->actingAs($user)
            ->getJson(route('api.auth.show'))
            ->assertJsonPath('data.can_view_users', false)
            ->assertJsonPath('data.can_view_referrals', false);
    }

    public function test_admins_see_totals_the_leaderboard_and_history(): void
    {
        $admin = $this->admin();
        $top = User::factory()->create(['name' => 'Top Referrer']);
        $other = User::factory()->create(['name' => 'Other Referrer']);

        User::factory()
            ->count(2)
            ->create()
            ->each(fn (User $user) => Referral::record($top->id, $user));
        Referral::record($other->id, User::factory()->create(['name' => 'Kamau']));

        $this->actingAs($admin)
            ->getJson(route('api.admin.referrals.index'))
            ->assertOk()
            ->assertJsonPath('data.totalReferrals', 3)
            ->assertJsonPath('data.totalReferrers', 2)
            ->assertJsonPath('data.leaderboard.0.name', 'Top Referrer')
            ->assertJsonPath('data.leaderboard.0.referralsCount', 2);

        $this->actingAs($admin)
            ->getJson(route('api.admin.referrals.recent', ['referrer' => 'Other']))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.referredName', 'Kamau');
    }

    public function test_admins_can_list_and_filter_users(): void
    {
        $admin = $this->admin();
        $referrer = User::factory()->create(['name' => 'Referrer']);
        $referred = User::factory()->create(['name' => 'Referred']);
        Referral::record($referrer->id, $referred);

        $this->actingAs($admin)
            ->getJson(route('api.admin.users.index', ['referred' => 1]))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Referred')
            ->assertJsonPath('data.0.referredBy.name', 'Referrer');

        $this->actingAs($admin)
            ->getJson(route('api.admin.users.index', ['search' => 'Referrer']))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.referralsCount', 1);
    }

    public function test_admins_can_credit_a_user_to_a_referrer_once(): void
    {
        Notification::fake();
        $admin = $this->admin();
        [$referrer, $user] = User::factory()
            ->count(2)
            ->create();

        $this->actingAs($admin)
            ->postJson(route('api.admin.users.referrer', $user), ['referrerId' => $referrer->id])
            ->assertCreated();

        Notification::assertSentTo($referrer, ReferralSignupNotification::class);

        $this->actingAs($admin)
            ->postJson(route('api.admin.users.referrer', $user), ['referrerId' => $admin->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('referrerId');

        $this->actingAs($admin)
            ->postJson(route('api.admin.users.referrer', $referrer), ['referrerId' => $referrer->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('referrerId');

        $this->assertSame($referrer->id, $user->referral()->sole()->referrer_id);
    }

    public function test_admins_can_delete_users_but_not_admins(): void
    {
        $admin = $this->admin();
        $user = User::factory()->create();

        $this->actingAs($admin)
            ->deleteJson(route('api.admin.users.destroy', $user))
            ->assertOk();

        $this->assertModelMissing($user);

        $this->actingAs($admin)
            ->deleteJson(route('api.admin.users.destroy', $admin))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('user');
    }
}
