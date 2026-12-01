import { useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { smsSubmitErrorMessage, submitSms } from "@/lib/sms"
import { toast } from "@/lib/toast"

/** Must match SHARED_SMS_CACHE in resources/js/sw.ts. */
const SHARED_SMS_CACHE = "shared-sms"

/** Guards against React's development double-invoked effects starting two imports. */
let importInProgress = false

/**
 * Sends messages that were shared to the installed app from the Messages app.
 * The service worker stores them in Cache Storage; this picks them up once
 * the user is signed in and on the SMS page.
 */
export function useSharedSmsImport(onImported: () => void) {
	const navigate = useNavigate()
	const [importing, setImporting] = useState(false)

	useEffect(() => {
		if (new URLSearchParams(window.location.search).has("shared")) {
			window.history.replaceState(null, "", window.location.pathname)
		}

		if (importInProgress || !("caches" in window)) {
			return
		}

		importInProgress = true

		async function importSharedSms() {
			const cache = await caches.open(SHARED_SMS_CACHE)
			const requests = await cache.keys()

			if (requests.length === 0) {
				return
			}

			setImporting(true)

			const addedIds: string[] = []

			for (const request of requests) {
				const response = await cache.match(request)

				try {
					if (response) {
						const { sms } = await submitSms(await response.text())
						addedIds.push(sms.id)
					}
				} catch (error: unknown) {
					toast.error(smsSubmitErrorMessage(error))
				} finally {
					await cache.delete(request)
				}
			}

			if (addedIds.length === 1) {
				toast.success("Message received. Reading it now…")
				navigate({ to: `/sms/${addedIds[0]}` })

				return
			}

			if (addedIds.length > 1) {
				toast.success(`${addedIds.length} messages received. Reading them now…`)
				onImported()
			}
		}

		importSharedSms()
			.catch(() => toast.error("We couldn't read the shared message. Paste it instead."))
			.finally(() => {
				importInProgress = false
				setImporting(false)
			})
	}, [navigate, onImported])

	return { importing }
}
