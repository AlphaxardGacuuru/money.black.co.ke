export type SmsStatus = "processing" | "review" | "confirmed" | "failed"

export type SmsProcessingStep = "queued" | "reading" | "sorting" | "retrying"

/** "learned" means the category came from the user's own past correction. */
export type SmsCategorySource = "ai" | "learned" | null

export type SmsItem = {
	id?: string
	type: "expense" | "income"
	description: string
	counterparty: string | null
	reference: string | null
	amount: number
	date: string | null
	categoryId: string | null
	categoryName?: string | null
	categorySource?: SmsCategorySource
	transactionId?: string | null
	/** When a transaction with the same reference was already added from another message. */
	alreadyAddedOn?: string | null
}

export type Sms = {
	id: string
	status: SmsStatus
	processingStep: SmsProcessingStep | null
	processingAttempt: number | null
	body: string
	preview: string
	sender: string | null
	currency: string
	accountId: string | null
	failureReason: string | null
	confirmedAt: string | null
	createdAt: string
	total: number
	itemsCount?: number
	items?: SmsItem[]
}
