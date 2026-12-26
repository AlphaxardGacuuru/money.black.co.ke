import { execSync } from "node:child_process"
import { expect, test as setup } from "@playwright/test"

export const E2E_EMAIL = process.env.E2E_EMAIL ?? "e2e@example.test"
export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "e2e-smoke-password"

// Locally artisan runs through Sail; CI sets E2E_ARTISAN="php artisan".
const ARTISAN = process.env.E2E_ARTISAN ?? "./vendor/bin/sail artisan"

setup("signs in the smoke test user", async ({ page }) => {
	// Creates the user, or resets its password, so a fresh database works too.
	execSync(
		`${ARTISAN} tinker --execute '${[
			"App\\Models\\User::query()",
			`->updateOrCreate(["email" => "${E2E_EMAIL}"], [`,
			'"name" => "E2E Smoke Test",',
			'"email_verified_at" => now(),',
			// The smoke tests run as the installed app, where the
			// notifications prompt would otherwise open over every page.
			'"settings" => ["permissionsOnboardedAt" => now()->toIso8601String()],',
			`"password" => Illuminate\\Support\\Facades\\Hash::make("${E2E_PASSWORD}"),`,
			"]);",
		].join(" ")}'`,
		{ stdio: "inherit" }
	)

	await page.goto("/login")
	await page
		.locator('input[name="email"]')
		.fill(E2E_EMAIL)
	await page
		.locator('input[name="password"]')
		.fill(E2E_PASSWORD)
	await page
		.getByRole("button", { name: /log in/i })
		.click()

	await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 })

	await page
		.context()
		.storageState({ path: "tests/e2e/.auth/user.json" })
})
