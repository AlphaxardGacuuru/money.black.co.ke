<?php

use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Middleware\EnsureAppUnlocked;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function() {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', fn () => view('app'))->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])
        ->middleware(EnsureAppUnlocked::class)
        ->name('profile.update');
    Route::post('settings/profile/avatar', [ProfileController::class, 'updateAvatar'])
        ->middleware(EnsureAppUnlocked::class)
        ->name('profile.avatar.update');
});

Route::middleware(['auth', 'verified'])->group(function() {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])
        ->middleware(EnsureAppUnlocked::class)
        ->name('profile.destroy');

    Route::get('settings/security', fn () => view('app'))->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware(['throttle:6,1', EnsureAppUnlocked::class])
        ->name('user-password.update');

    Route::get('settings/appearance', fn () => view('app'))->name('appearance.edit');

    Route::get('settings/referrals', fn () => view('app'))->name('referrals.edit');
});
