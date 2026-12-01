<?php

namespace App\Providers;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configurePulse();
    }

    /**
     * The Pulse dashboard (/pulse) and the AI usage, logins, users and referrals pages are for the same people as
     * Telescope, so there's one admin list to maintain (see TelescopeServiceProvider).
     */
    protected function configurePulse(): void
    {
        Gate::define('viewPulse', fn (?User $user = null): bool => Gate::forUser($user)->allows('viewTelescope'));
        Gate::define('viewAiUsage', fn (?User $user = null): bool => Gate::forUser($user)->allows('viewTelescope'));
        Gate::define('viewUserLogins', fn (?User $user = null): bool => Gate::forUser($user)->allows('viewTelescope'));
        Gate::define('viewUsers', fn (?User $user = null): bool => Gate::forUser($user)->allows('viewTelescope'));
        Gate::define('viewReferrals', fn (?User $user = null): bool => Gate::forUser($user)->allows('viewTelescope'));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(
            fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
