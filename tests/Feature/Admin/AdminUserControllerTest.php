<?php

namespace Tests\Feature\Admin;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Tests\TestCase;

class AdminUserControllerTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $admin = User::factory()
            ->create();

        Gate::define('viewTelescope', fn (?User $user = null): bool => $user?->is($admin) ?? false);

        return $admin;
    }

    public function test_the_listing_reports_pwa_install_state_and_push_subscriptions(): void
    {
        $admin = $this->admin();
        $installed = User::factory()
            ->create(['settings' => ['pwaInstalledAt' => '2026-01-01T00:00:00+00:00']]);
        $installed->updatePushSubscription('https://push.example.com/a', 'key', 'token');
        $notInstalled = User::factory()
            ->create();

        $users = $this->actingAs($admin)
            ->getJson(route('api.admin.users.index', ['per_page' => 50]))
            ->assertOk()
            ->collect('data')
            ->keyBy('id');

        $this->assertSame('2026-01-01T00:00:00+00:00', $users[$installed->id]['pwaInstalledAt']);
        $this->assertSame(1, $users[$installed->id]['pushSubscriptionsCount']);
        $this->assertNull($users[$notInstalled->id]['pwaInstalledAt']);
        $this->assertSame(0, $users[$notInstalled->id]['pushSubscriptionsCount']);
    }

    public function test_the_listing_filters_by_install(): void
    {
        $admin = $this->admin();
        $installed = User::factory()
            ->create(['settings' => ['pwaInstalledAt' => '2026-01-01T00:00:00+00:00']]);
        $notInstalled = User::factory()
            ->create(['settings' => ['permissionsOnboardedAt' => '2026-01-01T00:00:00+00:00']]);

        $this->actingAs($admin)
            ->getJson(route('api.admin.users.index', ['installed' => 1]))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $installed->id);

        $ids = $this->actingAs($admin)
            ->getJson(route('api.admin.users.index', ['installed' => 0]))
            ->assertOk()
            ->collect('data')
            ->pluck('id');

        $this->assertContains($notInstalled->id, $ids);
        $this->assertContains($admin->id, $ids);
        $this->assertNotContains($installed->id, $ids);
    }

    public function test_recording_a_pwa_install_is_reflected_in_the_admin_listing(): void
    {
        $admin = $this->admin();
        $user = User::factory()
            ->create();

        $this->actingAs($user)
            ->postJson('/api/onboarding/pwa-installed')
            ->assertOk();

        $users = $this->actingAs($admin)
            ->getJson(route('api.admin.users.index', ['per_page' => 50]))
            ->assertOk()
            ->collect('data')
            ->keyBy('id');

        $this->assertNotEmpty($users[$user->id]['pwaInstalledAt']);
    }
}
