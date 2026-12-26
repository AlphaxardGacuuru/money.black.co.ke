import { Head } from "@/lib/spa"
import { ClipboardPaste, MessageSquareText, Share2 } from "lucide-react"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import Heading from "@/components/heading"
import InputError from "@/components/input-error"
import { useSharedSmsImport } from "@/hooks/use-shared-sms-import"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Link } from "@/components/ui/link"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { queryClient } from "@/lib/query-client"
import { formatAmount } from "@/lib/receipts"
import { MAX_SMS_LENGTH, smsStatusLabels, smsSubmitErrorMessage, submitSms } from "@/lib/sms"
import { smsKeys, smsListQuery } from "@/lib/sms-queries"
import { toast } from "@/lib/toast"
import type { SmsStatus } from "@/types/sms"

const statusVariants: Record<SmsStatus, "default" | "secondary" | "destructive" | "outline"> = {
	processing: "secondary",
	review: "default",
	confirmed: "outline",
	failed: "destructive",
}

function refreshMessages() {
	queryClient.invalidateQueries({ queryKey: smsKeys.list() })
}

export default function SmsPage() {
	// Shows the cached list straight away and refreshes it in the background;
	// polls while any message is still being read.
	const { data: messages = [], isPending: loading } = useQuery(smsListQuery())

	const { importing } = useSharedSmsImport(refreshMessages)

	const navigate = useNavigate()
	const [body, setBody] = useState("")
	const [error, setError] = useState<string>()
	const [submitting, setSubmitting] = useState(false)

	async function send(text: string) {
		setSubmitting(true)
		setError(undefined)

		try {
			const { sms, message } = await submitSms(text)

			toast.success(message)
			setBody("")
			navigate({ to: `/sms/${sms.id}` })
		} catch (submitError: unknown) {
			setError(smsSubmitErrorMessage(submitError))
		} finally {
			setSubmitting(false)
		}
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()
		send(body)
	}

	// Reads a message copied in the Messages app and sends it straight away,
	// for phones that can't share text to the app (iPhone, desktop, some
	// Android messaging apps).
	async function handlePaste() {
		let text = ""

		try {
			text = (await navigator.clipboard.readText()).trim()
		} catch {
			toast.error("Couldn't read the clipboard. Paste the message into the box instead.")

			return
		}

		if (text === "") {
			toast.error("Nothing copied yet. Copy the message in Messages first.")

			return
		}

		setBody(text)
		send(text)
	}

	return (
		<>
			<Head title="SMS" />

			<div className="flex flex-1 flex-col gap-6">
				<div className="relative overflow-hidden rounded-2xl border bg-card px-4 py-4 shadow-xs sm:px-5">
					<div className="pointer-events-none absolute inset-0 bg-linear-to-br from-primary/8 via-transparent to-transparent" />

					<div className="relative space-y-4">
						<Heading
							title="SMS"
							description="Share an M-Pesa or bank message to Black Money, or paste it below. We'll read the transaction and sort it into your categories, learning from every category you change. You review everything before it's added."
						/>
						<p className="flex items-start gap-2 text-xs text-muted-foreground">
							<Share2 className="mt-0.5 size-3.5 shrink-0" />
							On Android, long-press a message in Messages, tap Share and pick Black Money. If Black Money isn't listed, or you're on an iPhone, copy the message and tap Paste from clipboard.
						</p>
						{importing && (
							<p className="flex items-center gap-2 text-sm text-muted-foreground">
								<Spinner /> Adding the message you shared…
							</p>
						)}
					</div>
				</div>

				<form
					onSubmit={handleSubmit}
					className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
					aria-busy={submitting}>
					{/* Message Start */}
					<label
						htmlFor="body"
						className="text-sm font-medium">
						Paste a message
					</label>
					<textarea
						id="body"
						name="body"
						rows={4}
						maxLength={MAX_SMS_LENGTH}
						value={body}
						onChange={(event) => setBody(event.target.value)}
						placeholder="SKL4ABC123 Confirmed. Ksh1,250.00 paid to NAIVAS WESTLANDS on 30/11/26 at 6:15 PM…"
						className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
					/>
					<InputError message={error} />
					{/* Message End */}
					<div className="flex flex-wrap gap-2">
						<Button
							type="submit"
							disabled={submitting || body.trim() === ""}
							data-test="submit-sms-button">
							Read message
							{submitting && <Spinner />}
						</Button>
						<Button
							type="button"
							variant="secondary"
							disabled={submitting}
							onClick={handlePaste}
							data-test="paste-sms-button">
							<ClipboardPaste />
							Paste from clipboard
						</Button>
					</div>
				</form>

				{loading ? (
					<ul
						className="divide-y rounded-xl border bg-card shadow-sm"
						aria-busy="true"
						aria-label="Loading messages">
						{[0, 1, 2].map((row) => (
							<li
								key={row}
								className="flex items-center justify-between gap-4 p-4">
								<div className="space-y-2">
									<Skeleton className="h-4 w-48" />
									<Skeleton className="h-3 w-24" />
								</div>
								<Skeleton className="h-5 w-20 rounded-full" />
							</li>
						))}
					</ul>
				) : messages.length === 0 ? (
					<div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center text-muted-foreground">
						<MessageSquareText className="size-8" />
						<p className="text-sm">No messages yet. Share or paste your first M-Pesa or bank message.</p>
					</div>
				) : (
					<ul className="divide-y rounded-xl border bg-card shadow-sm">
						{messages.map((sms) => (
							<li key={sms.id}>
								<Link
									href={`/sms/${sms.id}`}
									variant="unstyled"
									className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-accent/50">
									<div className="flex min-w-0 items-center gap-3">
										<MessageSquareText className="size-5 shrink-0 text-muted-foreground" />
										<div className="min-w-0">
											<p className="truncate text-sm font-medium text-foreground">
												{sms.sender ?? "Message"}
											</p>
											<p className="truncate text-xs text-muted-foreground">{sms.preview}</p>
										</div>
									</div>
									<div className="flex shrink-0 flex-col items-end gap-1">
										{sms.total ? (
											<span className="text-sm font-semibold text-foreground">
												{formatAmount(sms.total, sms.currency)}
											</span>
										) : null}
										<Badge variant={statusVariants[sms.status]}>
											{sms.status === "processing" && <Spinner className="size-3" />}
											{smsStatusLabels[sms.status]}
										</Badge>
									</div>
								</Link>
							</li>
						))}
					</ul>
				)}
			</div>
		</>
	)
}

SmsPage.layout = {
	breadcrumbs: [{ title: "SMS", href: "/sms" }],
}
