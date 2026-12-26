<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\AdminReferralController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\AiUsageController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\CategorySuggestionController;
use App\Http\Controllers\MonthlySummaryController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\OneMoneyImportController;
use App\Http\Controllers\OverviewController;
use App\Http\Controllers\PushSubscriptionController;
use App\Http\Controllers\ReceiptController;
use App\Http\Controllers\ReferralController;
use App\Http\Controllers\Settings\AppLockController;
use App\Http\Controllers\SmsController;
use App\Http\Controllers\TransactionController;
use App\Http\Controllers\UserLoginController;
use App\Http\Middleware\EnsureAppUnlocked;
use App\Http\Resources\UserResource;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', EnsureAppUnlocked::class])->group(function() {
    Route::get('auth', fn () => UserResource::make(request()->user()))
        ->withoutMiddleware(EnsureAppUnlocked::class)
        ->name('api.auth.show');

    Route::put('user/app-lock', [AppLockController::class, 'update'])->name('api.app-lock.update');

    Route::apiResources([
        'accounts' => AccountController::class,
        'categories' => CategoryController::class,
        'transactions' => TransactionController::class,
        'overview' => OverviewController::class,
    ]);

    Route::get('category-suggestions', [CategorySuggestionController::class, 'index'])->name('api.category-suggestions.index');
    Route::post('category-suggestions/starter', [CategorySuggestionController::class, 'storeStarter'])->name('api.category-suggestions.starter');
    Route::post('category-suggestions/{suggestion}/accept', [CategorySuggestionController::class, 'accept'])->name('api.category-suggestions.accept');
    Route::post('category-suggestions/{suggestion}/dismiss', [CategorySuggestionController::class, 'dismiss'])->name('api.category-suggestions.dismiss');
    Route::get('monthly-summaries/{period}', [MonthlySummaryController::class, 'show'])
        ->where('period', '\d{4}-\d{2}')
        ->name('api.monthly-summaries.show');
    Route::post('imports/one-money', [OneMoneyImportController::class, 'store'])
        ->name('imports.one-money.store');

    Route::get('receipts', [ReceiptController::class, 'index'])->name('api.receipts.index');
    Route::post('receipts', [ReceiptController::class, 'store'])
        ->middleware('throttle:20,1,receipts-upload')
        ->name('api.receipts.store');
    Route::get('receipts/{receipt}', [ReceiptController::class, 'show'])->name('api.receipts.show');
    Route::get('receipts/{receipt}/file', [ReceiptController::class, 'file'])->name('api.receipts.file');
    Route::post('receipts/{receipt}/confirm', [ReceiptController::class, 'confirm'])->name('api.receipts.confirm');
    Route::post('receipts/{receipt}/compensations', [ReceiptController::class, 'compensate'])->name('api.receipts.compensate');
    Route::post('receipts/{receipt}/retry', [ReceiptController::class, 'retry'])
        ->middleware('throttle:10,1,receipts-retry')
        ->name('api.receipts.retry');
    Route::delete('receipts/{receipt}', [ReceiptController::class, 'destroy'])->name('api.receipts.destroy');

    Route::get('sms', [SmsController::class, 'index'])->name('api.sms.index');
    Route::post('sms', [SmsController::class, 'store'])
        ->middleware('throttle:30,1,sms-store')
        ->name('api.sms.store');
    Route::get('sms/{sms}', [SmsController::class, 'show'])->name('api.sms.show');
    Route::post('sms/{sms}/confirm', [SmsController::class, 'confirm'])->name('api.sms.confirm');
    Route::post('sms/{sms}/retry', [SmsController::class, 'retry'])
        ->middleware('throttle:10,1,sms-retry')
        ->name('api.sms.retry');
    Route::delete('sms/{sms}', [SmsController::class, 'destroy'])->name('api.sms.destroy');

    Route::get('referrals/mine', [ReferralController::class, 'mine'])->name('api.referrals.mine');

    Route::post('push-subscriptions', [PushSubscriptionController::class, 'store']);
    Route::delete('push-subscriptions', [PushSubscriptionController::class, 'destroy']);

    Route::get('admin/ai-usage', [AiUsageController::class, 'index'])
        ->middleware('can:viewAiUsage')
        ->name('api.admin.ai-usage.index');

    Route::get('admin/user-logins', [UserLoginController::class, 'index'])
        ->middleware('can:viewUserLogins')
        ->name('api.admin.user-logins.index');

    Route::middleware('can:viewUsers')->group(function() {
        Route::get('admin/users', [AdminUserController::class, 'index'])->name('api.admin.users.index');
        Route::delete('admin/users/{user}', [AdminUserController::class, 'destroy'])->name('api.admin.users.destroy');
        Route::post('admin/users/{user}/referrer', [AdminReferralController::class, 'attach'])->name('api.admin.users.referrer');
    });

    Route::middleware('can:viewReferrals')->group(function() {
        Route::get('admin/referrals', [AdminReferralController::class, 'index'])->name('api.admin.referrals.index');
        Route::get('admin/referrals/recent', [AdminReferralController::class, 'recent'])->name('api.admin.referrals.recent');
    });

    Route::post('onboarding/permissions', [OnboardingController::class, 'completePermissions']);
    Route::post('onboarding/pwa-installed', [OnboardingController::class, 'recordPwaInstalled']);
});
