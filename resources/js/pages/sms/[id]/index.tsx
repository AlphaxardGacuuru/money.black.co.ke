import { useQuery } from "@tanstack/react-query"
import { useNavigate, useParams } from "@tanstack/react-router"
import { Head } from "@/lib/spa"
import { AlertCircle, ArrowLeft, CircleCheck, PencilLine, RotateCcw, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import Heading from "@/components/heading"
import SmsDirectionIcon from "@/components/sms/sms-direction-icon"
import SmsReviewForm from "@/components/sms/sms-review-form"
import { Button } from "@/components/ui/button"
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog"
import { Link } from "@/components/ui/link"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import Axios from "@/lib/axios"
import { receiptAccountsQuery } from "@/lib/receipt-queries"
import { formatAmount } from "@/lib/receipts"
import { smsStepLabels } from "@/lib/sms"
import { cacheSms, forgetSms, smsCategoriesQuery, smsQuery } from "@/lib/sms-queries"
import { toast } from "@/lib/toast"
import { destroy, retry } from "@/routes/api/sms"
import type { Sms } from "@/types/sms"

function SmsDetailsSkeleton() {
	return (
		<div
			className="space-y-4"
			aria-busy="true"
			aria-label="Loading message">
			<Skeleton className="h-5 w-1/2" />
			<Skeleton className="h-10 w-full" />
			<Skeleton className="h-10 w-2/3" />
		</div>
	)
}

export default function SmsReviewPage() {
	const { id } = useParams({ strict: false }) as { id: string }
	const navigate = useNavigate()

	// Starts from the list's copy (if any) and refreshes in the background.
	const { data: sms, isError } = useQuery(smsQuery(id))
	const { data: accounts = [], isPending: accountsPending } = useQuery(
		receiptAccountsQuery()
	)
	const { data: categories = [] } = useQuery(smsCategoriesQuery())

	const [enteringManually, setEnteringManually] = useState(false)
	const [retrying, setRetrying] = useState(false)
	const [deleting, setDeleting] = useState(false)

	useEffect(() => {
		if (!isError) {
			return
		}

		toast.error("Message not found.")
		forgetSms(id)
		navigate({ to: "/sms" })
	}, [isError, id, navigate])

	function handleRetry() {
		if (!sms) {
			return
		}

		setRetrying(true)
		const { url, method } = retry(sms.id)

		Axios.request<{ data: Sms }>({ url, method })
			.then((response) => {
				setEnteringManually(false)
				cacheSms(response.data.data)
			})
			.catch(() => toast.error("Couldn't retry. Please wait a minute and try again."))
			.finally(() => setRetrying(false))
	}

	function handleDelete() {
		if (!sms) {
			return
		}

		setDeleting(true)
		const { url, method } = destroy(sms.id)

		Axios.request<{ message: string }>({ url, method })
			.then((response) => {
				toast.success(response.data.message)
				forgetSms(sms.id)
				navigate({ to: "/sms" })
			})
			.catch(() => {
				toast.error("Couldn't delete the message.")
				setDeleting(false)
			})
	}

	// The list's copy has no transactions, so the form waits for the full message.
	// It also waits for the accounts, since it picks the default account once.
	const hasDetails = sms?.items !== undefined
	const reviewing =
		sms?.status === "review" || (sms?.status === "failed" && enteringManually)
	const showForm = hasDetails && !accountsPending && reviewing
	const isLoadingDetails =
		!sms ||
		(reviewing && (!hasDetails || accountsPending)) ||
		(sms.status === "confirmed" && !hasDetails)

	return (
		<>
			<Head title={sms?.sender ?? "SMS"} />

			<div className="flex flex-1 flex-col gap-4">
				<div className="flex items-center justify-between gap-4">
					<Link
						href="/sms"
						variant="unstyled"
						className="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
						<ArrowLeft className="size-4" />
						SMS
					</Link>

					<Dialog>
						<DialogTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								disabled={deleting || !sms}>
								<Trash2 />
								Delete
							</Button>
						</DialogTrigger>
						<DialogContent>
							<DialogTitle>Delete this message?</DialogTitle>
							<DialogDescription>
								The message is deleted. Categories you corrected are still remembered.
								{sms?.status === "confirmed" &&
									" Transactions already added from it stay in your records."}
							</DialogDescription>
							<DialogFooter className="gap-2">
								<DialogClose asChild>
									<Button variant="secondary">Cancel</Button>
								</DialogClose>
								<Button
									variant="destructive"
									disabled={deleting}
									onClick={handleDelete}>
									Delete
									{deleting && <Spinner />}
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
				</div>

				<div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
					<div className="space-y-2 rounded-xl border bg-card p-4 shadow-sm">
						<p className="text-xs font-medium text-muted-foreground">{sms?.sender ?? "Message"}</p>
						{sms ? (
							<p className="text-sm whitespace-pre-wrap break-words">{sms.body}</p>
						) : (
							<Skeleton className="h-24 w-full" />
						)}
					</div>

					<div className="min-w-0 rounded-xl border bg-card p-4 shadow-sm">
						{isLoadingDetails && <SmsDetailsSkeleton />}

						{sms?.status === "processing" && (
							<p
								className="flex items-center gap-2 text-sm text-muted-foreground"
								aria-live="polite">
								<Spinner />
								{smsStepLabels[sms.processingStep ?? "queued"]}
							</p>
						)}

						{sms?.status === "failed" && !enteringManually && (
							<div className="flex flex-col items-start gap-4">
								<div className="flex items-start gap-3">
									<AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
									<div>
										<p className="font-medium">We couldn't read this message</p>
										<p className="text-sm text-muted-foreground">{sms.failureReason}</p>
									</div>
								</div>
								<div className="flex flex-wrap gap-3">
									<Button
										type="button"
										disabled={retrying}
										onClick={handleRetry}>
										{retrying ? <Spinner /> : <RotateCcw />}
										Try again
									</Button>
									<Button
										type="button"
										variant="secondary"
										onClick={() => setEnteringManually(true)}>
										<PencilLine />
										Enter it manually
									</Button>
								</div>
							</div>
						)}

						{showForm && (
							<>
								<Heading
									variant="small"
									title="Check the details"
									description="Fix anything we misread and pick a category for each transaction. Nothing is added until you confirm."
								/>
								<div className="mt-6">
									<SmsReviewForm
										key={`${sms.id}-${sms.status}`}
										sms={sms}
										accounts={accounts}
										categories={categories}
										onConfirmed={cacheSms}
									/>
								</div>
							</>
						)}

						{sms?.status === "confirmed" && hasDetails && (
							<div className="space-y-4">
								<div className="flex items-center gap-2">
									<CircleCheck className="size-5 text-green-600" />
									<p className="font-medium">Added to your records</p>
								</div>
								<ul className="divide-y rounded-lg border text-sm">
									{sms.items?.map((item) => (
										<li
											key={item.id}
											className="flex items-center justify-between gap-3 p-3">
											<div className="flex min-w-0 items-center gap-2">
												<SmsDirectionIcon type={item.type} />
												<div className="min-w-0">
													<p className="truncate">{item.description}</p>
													<p className="text-xs text-muted-foreground">
														{[item.categoryName, item.reference].filter(Boolean).join(" · ")}
													</p>
												</div>
											</div>
											<span className="shrink-0 font-medium">
												{item.type === "income" && "+"}
												{formatAmount(item.amount, sms.currency)}
											</span>
										</li>
									))}
								</ul>
								<Link
									href="/transactions"
									variant="unstyled"
									className="text-sm font-medium text-primary transition-colors hover:text-primary/80">
									View transactions
								</Link>
							</div>
						)}
					</div>
				</div>
			</div>
		</>
	)
}

SmsReviewPage.layout = {
	breadcrumbs: [{ title: "SMS", href: "/sms" }],
}
