import { test as base, type BrowserContext } from "@playwright/test"

/**
 * Signed-in phones only get the app once it's installed (MobileInstallGate),
 * so the smoke tests run as the installed app: iOS's navigator.standalone flag is
 * one of the two signals isStandalone() reads. Running installed also brings
 * up the notifications prompt, which auth.setup.ts skips by marking the
 * smoke test user's permissions step as done.
 */
export async function runAsInstalledApp(
	context: BrowserContext
): Promise<void> {
	await context.addInitScript(() => {
		Object.defineProperty(navigator, "standalone", { get: () => true })
	})
}

export const test = base.extend({
	// Playwright's fixture callback, renamed from `use` so the React hooks
	// lint rule doesn't mistake it for a hook.
	context: async ({ context }, provide) => {
		await runAsInstalledApp(context)
		await provide(context)
	},
})

export { expect } from "@playwright/test"
