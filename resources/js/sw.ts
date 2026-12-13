/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching"
import { registerRoute } from "workbox-routing"
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from "workbox-strategies"
import { CacheableResponsePlugin } from "workbox-cacheable-response"
import { ExpirationPlugin } from "workbox-expiration"

declare const self: ServiceWorkerGlobalScope

// Files shared to the app (Web Share Target) wait here until the Receipts page
// uploads them. Kept out of Workbox's versioned caches so a new deploy doesn't
// discard them.
const SHARED_RECEIPTS_CACHE = "shared-receipts"
// Text shared to the app (an M-Pesa or bank SMS) waits here until the SMS
// page sends it, for the same reason.
const SHARED_SMS_CACHE = "shared-sms"
const SHARE_TARGET_PATH = "/receipts/share"

// ─── Precache Vite build assets ───────────────────────────────────────────────
// The build manifest is injected here by vite-plugin-pwa at build time.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// Wait for the "Refresh" click on the new version toast in app.tsx instead of
// activating immediately, so a deploy doesn't disrupt an open session.
self.addEventListener("message", (event) => {
	if (event.data?.type === "SKIP_WAITING") {
		self.skipWaiting()
	}
})

// Drops the caches of the hand-written service worker this one replaced
// ("money-black-v2-<build id>"), and cached pages, which link the previous
// build's assets that this version's precache no longer holds.
self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key.startsWith("money-black-") || key === "navigation")
						.map((key) => caches.delete(key))
				)
			)
			.then(() => self.clients.claim())
	)
})

// ─── Share target ─────────────────────────────────────────────────────────────

/**
 * Hold text shared from another app (an SMS shared from the Messages app) in
 * Cache Storage and hand off to the SMS page, which sends it with the user's
 * API token.
 */
async function storeSharedSms(text: string) {
	const cache = await caches.open(SHARED_SMS_CACHE)

	await cache.put(
		`/shared-sms/${Date.now()}`,
		new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
	)

	return Response.redirect("/sms?shared=1", 303)
}

/**
 * Receive files shared from another app (e.g. a receipt PDF from an email),
 * hold them in Cache Storage, and hand off to the Receipts page, which uploads
 * them with the user's API token (the service worker has no access to it).
 * Text with no file is an SMS, which goes to the SMS page instead.
 */
async function storeSharedReceipts(request: Request) {
	try {
		const formData = await request.formData()
		const files = formData
			.getAll("receipt")
			.filter((file): file is File => file instanceof File && file.size > 0)

		if (files.length === 0) {
			// Some apps put the message in "title" and leave "text" empty.
			const text = [formData.get("text"), formData.get("title")]
				.find((value): value is string => typeof value === "string" && value.trim() !== "")
				?.trim()

			return text ? storeSharedSms(text) : Response.redirect("/receipts?share=empty", 303)
		}

		const cache = await caches.open(SHARED_RECEIPTS_CACHE)
		const batch = Date.now()

		await Promise.all(
			files.map((file, index) =>
				cache.put(
					`/shared-receipts/${batch}-${index}`,
					new Response(file, {
						headers: {
							"Content-Type": file.type || "application/octet-stream",
							"X-File-Name": encodeURIComponent(file.name || "shared-receipt"),
						},
					})
				)
			)
		)

		return Response.redirect("/receipts?shared=1", 303)
	} catch {
		return Response.redirect("/receipts?share=failed", 303)
	}
}

registerRoute(
	({ url }) =>
		url.origin === self.location.origin && url.pathname === SHARE_TARGET_PATH,
	({ request }) => storeSharedReceipts(request),
	"POST"
)

// ─── Caching strategies ───────────────────────────────────────────────────────
// API and XHR requests match no route, so they always go to the network.

// Favicons and PWA icons: cache-first, valid for 30 days.
registerRoute(
	({ url }) =>
		url.origin === self.location.origin &&
		/\.(png|ico|svg)$/.test(url.pathname),
	new CacheFirst({
		cacheName: "static-icons",
		plugins: [
			new ExpirationPlugin({
				maxEntries: 20,
				maxAgeSeconds: 30 * 24 * 60 * 60,
			}),
		],
	})
)

// Web app manifest: network-first, so a rename or new icon shows up on the
// next visit.
registerRoute(
	({ url }) =>
		url.origin === self.location.origin &&
		url.pathname.endsWith(".webmanifest"),
	new NetworkFirst({ cacheName: "webmanifest" })
)

// ─── Offline page ─────────────────────────────────────────────────────────────
// Shown instead of the browser's own error page when a page can't be loaded
// and has no cached copy (never visited, or expired). public/offline.html
// inlines its icon, so it needs no other request while offline.
const OFFLINE_URL = "/offline.html"

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open("offline")
			.then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
	)
})

// ─── SPA navigation fallback ──────────────────────────────────────────────────
// Every page is the app shell, routed on the client by TanStack Router, so any
// cached page can stand in for another. After the phone has been idle the first
// request often stalls instead of failing, so the cached shell is served straight
// away and refreshed in the background for the next visit. Only a first visit
// waits on the network. Kept for a month so the app still opens while offline.
const NAVIGATION_CACHE = "navigation"

registerRoute(
	({ request }) => request.mode === "navigate",
	new StaleWhileRevalidate({
		cacheName: NAVIGATION_CACHE,
		plugins: [
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 30 * 24 * 60 * 60 }),
			{
				// A page not visited before (e.g. opened from a notification) uses
				// the shell saved for any other page.
				cachedResponseWillBeUsed: async ({ cachedResponse }) => {
					if (cachedResponse) {
						return cachedResponse
					}

					const cache = await caches.open(NAVIGATION_CACHE)
					const [key] = await cache.keys()

					return (key && (await cache.match(key))) || null
				},
			},
			{ handlerDidError: () => caches.match(OFFLINE_URL) },
		],
	})
)

// ─── Web push notifications ───────────────────────────────────────────────────

type PushAction = { action: string; title: string }

// What each button does, keyed by its action name (see
// App\Notifications\Messages\WebPushMessage): open a page, or post to a
// signed link in the background.
type PushActionLink = { url?: string; post?: string }

type PushNotificationData = {
	url?: string
	actions?: Record<string, PushActionLink>
}

type PushPayload = {
	title?: string
	body?: string
	icon?: string
	badge?: string
	tag?: string
	renotify?: boolean
	actions?: PushAction[]
	data?: PushNotificationData
}

// Every push must show a notification: Safari cancels the subscription of a
// site whose pushes show nothing, and Chrome shows its own "updated in the
// background" message instead. So a push with no data, or data that isn't
// JSON, still shows something.
function readPayload(data: PushMessageData | null): PushPayload {
	if (!data) {
		return {}
	}

	try {
		return data.json() as PushPayload
	} catch {
		return { body: data.text() }
	}
}

self.addEventListener("push", (event) => {
	const payload = readPayload(event.data)

	// `renotify` and `actions` are real, supported NotificationOptions fields
	// missing from TypeScript's bundled DOM lib.
	const options: NotificationOptions & {
		renotify?: boolean
		actions?: PushAction[]
	} = {
		body: payload.body,
		icon: payload.icon ?? "/notification-badge-192x192.png",
		badge: payload.badge ?? "/notification-badge-192x192.png",
		tag: payload.tag,
		renotify: payload.renotify,
		actions: payload.actions,
		data: payload.data,
	}

	event.waitUntil(
		self.registration.showNotification(payload.title ?? "New notification", options)
	)
})

// Opens the notification's target URL, or focuses it if already open in
// some tab, so a click never opens a duplicate window for the same page. The
// query string counts too, so /overview?month=2026-10 isn't mistaken for an
// Overview tab showing another month.
function openNotificationTarget(url: string) {
	return self.clients
		.matchAll({ type: "window", includeUncontrolled: true })
		.then((clients) => {
			const target = new URL(url, self.location.origin)
			const existing = clients.find((client) => {
				const open = new URL(client.url)

				return open.pathname === target.pathname && open.search === target.search
			})

			if (existing) {
				return existing.focus()
			}

			return self.clients.openWindow(target.href)
		})
}

// Posts a button's signed link. The signature stands in for the user's
// token, which the service worker can't read. If it fails (the link expired
// or the phone is offline) the notification's page opens instead, so the
// user can do it in the app.
function runSignedAction(post: string, fallbackUrl?: string) {
	return fetch(new URL(post, self.location.origin), {
		method: "POST",
		headers: { Accept: "application/json" },
	})
		.then((response) => {
			if (!response.ok) {
				throw new Error(`Push action failed with ${response.status}`)
			}
		})
		.catch(() => (fallbackUrl ? openNotificationTarget(fallbackUrl) : undefined))
}

self.addEventListener("notificationclick", (event) => {
	event.notification.close()

	const data = event.notification.data as PushNotificationData | undefined
	// event.action is empty for a click on the notification itself.
	const link = event.action ? data?.actions?.[event.action] : undefined

	if (link?.post) {
		event.waitUntil(runSignedAction(link.post, data?.url))

		return
	}

	const url = link?.url ?? data?.url

	if (!url) {
		return
	}

	event.waitUntil(openNotificationTarget(url))
})
