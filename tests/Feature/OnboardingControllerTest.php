<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OnboardingControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_recording_a_pwa_install_sets_a_timestamp_and_keeps_other_settings(): void
    {
        $this->freezeTime();

        $user = User::factory()
            ->create(['settings' => ['permissionsOnboardedAt' => '2026-01-01T00:00:00+00:00']]);

        $this->actingAs($user)
            ->postJson('/api/onboarding/pwa-installed')
            ->assertOk()
            ->assertJsonPath('data.settings.pwaInstalledAt', now()->toIso8601String())
            ->assertJsonPath('data.settings.permissionsOnboardedAt', '2026-01-01T00:00:00+00:00');

        $this->assertSame(now()->toIso8601String(), $user->fresh()->settings->pwaInstalledAt);
    }

    public function test_recording_a_pwa_install_only_affects_the_authenticated_user(): void
    {
        $user = User::factory()
            ->create();
        $other = User::factory()
            ->create();

        $this->actingAs($user)
            ->postJson('/api/onboarding/pwa-installed')
            ->assertOk();

        $this->assertNull($other->fresh()->settings->pwaInstalledAt ?? null);
    }

    public function test_guests_cannot_record_a_pwa_install(): void
    {
        $this->postJson('/api/onboarding/pwa-installed')
            ->assertUnauthorized();
    }

    public function test_the_user_resource_exposes_the_push_subscription_count(): void
    {
        $user = User::factory()
            ->create();
        $user->updatePushSubscription('https://push.example.com/a', 'key', 'token');

        $this->actingAs($user)
            ->getJson(route('api.auth.show'))
            ->assertOk()
            ->assertJsonPath('data.push_subscriptions_count', 1);
    }
}
