import Axios from "@/lib/axios"
import { cacheSms } from "@/lib/sms-queries"
import { store } from "@/routes/api/sms"
import type { Sms, SmsProcessingStep, SmsStatus } from "@/types/sms"

export const smsStatusLabels: Record<SmsStatus, string> = {
	processing: "Reading…",
	review: "Needs review",
	confirmed: "Added",
	failed: "Couldn't read",
}

export const smsStepLabels: Record<SmsProcessingStep, string> = {
	queued: "Waiting to start…",
	reading: "Reading the message…",
	sorting: "Sorting into your categories…",
	retrying: "Taking longer than usual, trying again…",
}

/** Matches Sms::MAX_LENGTH. */
export const MAX_SMS_LENGTH = 5000

/** Send a shared or pasted message to be read. */
export async function submitSms(body: string) {
	const { url, method } = store()
	const response = await Axios.request<{ data: Sms; message: string }>({
		url,
		method,
		data: { body },
	})

	cacheSms(response.data.data)

	return { sms: response.data.data, message: response.data.message }
}

export function smsSubmitErrorMessage(error: unknown): string {
	const e = error as {
		message?: string
		response?: {
			status?: number
			data?: { message?: string; errors?: Record<string, string[]> }
		}
	}

	if (!e.response) {
		return e.message ?? "Couldn't add the message. Please try again."
	}

	if (e.response.status === 429) {
		return "Too many messages at once. Please wait a minute."
	}

	return e.response.data?.errors?.body?.[0] ?? e.response.data?.message ?? "Couldn't add the message. Please try again."
}
