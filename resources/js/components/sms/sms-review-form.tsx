import { AlertTriangle, Plus, Sparkles, Trash2 } from "lucide-react"
import { useState } from "react"
import InputError from "@/components/input-error"
import SmsDirectionIcon from "@/components/sms/sms-direction-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectField, SelectItem } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import Axios from "@/lib/axios"
import { formatAmount } from "@/lib/receipts"
import { toast } from "@/lib/toast"
import { confirm } from "@/routes/api/sms"
import type { Account } from "@/types/account"
import type { Category } from "@/types/category"
import type { Sms, SmsItem } from "@/types/sms"

type Props = {
	sms: Sms
	accounts: Account[]
	categories: Category[]
	onConfirmed: (sms: Sms) => void
}

export default function SmsReviewForm({ sms, accounts, categories, onConfirmed }: Props) {
	const sharedOn = new Date(sms.createdAt).toLocaleDateString("en-CA")

	const emptyItem = (): SmsItem => ({
		type: "expense",
		description: "",
		counterparty: null,
		reference: null,
		amount: 0,
		date: sharedOn,
		categoryId: null,
	})

	const [accountId, setAccountId] = useState(
		sms.accountId ?? String(accounts.find((account) => account.isDefault)?.id ?? accounts[0]?.id ?? "")
	)
	const [items, setItems] = useState<SmsItem[]>(
		sms.items && sms.items.length > 0 ? sms.items : [emptyItem()]
	)
	const [errors, setErrors] = useState<Record<string, string>>({})
	const [processing, setProcessing] = useState(false)

	const moneyOut = items
		.filter((item) => item.type === "expense")
		.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
	const moneyIn = items
		.filter((item) => item.type === "income")
		.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)

	function updateItem(index: number, changes: Partial<SmsItem>) {
		setItems((current) =>
			current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...changes } : item))
		)
	}

	/** Money out and money in use different categories, so switching clears the category. */
	function changeType(index: number, type: SmsItem["type"]) {
		updateItem(index, { type, categoryId: null })
	}

	function removeItem(index: number) {
		setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()
		setProcessing(true)
		setErrors({})

		const { url, method } = confirm(sms.id)

		Axios.request<{ data: Sms; message: string }>({
			url,
			method,
			data: {
				account_id: accountId,
				items: items.map((item) => ({
					id: item.id ?? null,
					description: item.description,
					counterparty: item.counterparty,
					reference: item.reference,
					amount: Number(item.amount) || 0,
					date: item.date ?? sharedOn,
					category_id: item.categoryId,
				})),
			},
		})
			.then((response) => {
				toast.success(response.data.message)
				onConfirmed(response.data.data)
			})
			.catch((error: unknown) => {
				const e = error as {
					response?: { status?: number; data?: { errors?: Record<string, string[]> } }
				}

				if (e.response?.status === 422) {
					const raw = e.response.data?.errors ?? {}
					setErrors(Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, value[0]])))
					toast.error(Object.values(raw)[0]?.[0] ?? "Please fix the highlighted fields.")

					return
				}

				toast.error("Something went wrong. Please try again.")
			})
			.finally(() => setProcessing(false))
	}

	return (
		<form
			onSubmit={handleSubmit}
			className="space-y-6"
			aria-busy={processing}>
			<div className="grid gap-2 sm:max-w-sm">
				{/* Account Start */}
				<SelectField
					name="account_id"
					label="Account"
					placeholder="Choose an account"
					value={accountId}
					onValueChange={setAccountId}
					error={errors.account_id}>
					{accounts.map((account) => (
						<SelectItem
							key={account.id}
							value={String(account.id)}>
							{account.name}
						</SelectItem>
					))}
				</SelectField>
				{/* Account End */}
			</div>

			<div className="space-y-3">
				<h3 className="text-sm font-medium">Transactions</h3>

				<ul className="space-y-3">
					{items.map((item, index) => {
						const sameType = categories.filter((category) => category.type === item.type)
						const learned =
							item.categorySource === "learned" &&
							item.categoryId === sms.items?.find((original) => original.id === item.id)?.categoryId

						return (
							<li
								key={item.id ?? `new-${index}`}
								className="space-y-3 rounded-lg border p-3">
								<div className="flex items-start justify-between gap-3">
									<div className="flex min-w-0 items-center gap-2 text-sm">
										<SmsDirectionIcon type={item.type} />
										<span className="truncate">
											{[item.counterparty, item.reference].filter(Boolean).join(" · ") || "Transaction"}
										</span>
									</div>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										aria-label={`Remove ${item.description || "transaction"}`}
										disabled={items.length === 1}
										onClick={() => removeItem(index)}>
										<Trash2 />
									</Button>
								</div>

								{item.alreadyAddedOn && (
									<p className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
										<AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
										A transaction with this reference was already added on {item.alreadyAddedOn}. Remove it here
										if it's the same payment.
									</p>
								)}

								<div className="grid gap-2 sm:grid-cols-2">
									<div className="grid gap-1 sm:col-span-2">
										{/* Description Start */}
										<Input
											id={`items-${index}-description`}
											label="Description"
											value={item.description}
											onChange={(event) => updateItem(index, { description: event.target.value })}
										/>
										{/* Description End */}
										<InputError message={errors[`items.${index}.description`]} />
									</div>
									<div className="grid gap-1">
										{/* Amount Start */}
										<Input
											id={`items-${index}-amount`}
											type="number"
											inputMode="numeric"
											min={1}
											label={`Amount (${sms.currency})`}
											value={item.amount || ""}
											onChange={(event) =>
												updateItem(index, { amount: Math.round(Number(event.target.value)) || 0 })
											}
										/>
										{/* Amount End */}
										<InputError message={errors[`items.${index}.amount`]} />
									</div>
									<div className="grid gap-1">
										{/* Date Start */}
										<Input
											id={`items-${index}-date`}
											type="date"
											label="Date"
											value={item.date ?? sharedOn}
											max={new Date().toLocaleDateString("en-CA")}
											onChange={(event) => updateItem(index, { date: event.target.value })}
										/>
										{/* Date End */}
										<InputError message={errors[`items.${index}.date`]} />
									</div>
									{/* Direction Start */}
									<SelectField
										name={`items.${index}.type`}
										label="Money"
										value={item.type}
										onValueChange={(value) => changeType(index, value as SmsItem["type"])}>
										<SelectItem value="expense">Out</SelectItem>
										<SelectItem value="income">In</SelectItem>
									</SelectField>
									{/* Direction End */}
									{/* Category Start */}
									<SelectField
										name={`items.${index}.category_id`}
										label="Category"
										placeholder="Choose"
										value={item.categoryId ?? ""}
										onValueChange={(value) => updateItem(index, { categoryId: value })}
										error={errors[`items.${index}.category_id`]}>
										{sameType.map((category) => (
											<SelectItem
												key={category.id}
												value={String(category.id)}>
												{category.name}
											</SelectItem>
										))}
									</SelectField>
									{/* Category End */}
								</div>

								{learned && (
									<p className="flex items-center gap-1.5 text-xs text-muted-foreground">
										<Sparkles className="size-3.5" />
										Sorted the way you corrected it last time.
									</p>
								)}
							</li>
						)
					})}
				</ul>

				<Button
					type="button"
					variant="secondary"
					onClick={() => setItems((current) => [...current, emptyItem()])}>
					<Plus />
					Add transaction
				</Button>
				<InputError message={errors.items} />
			</div>

			<div className="space-y-1 rounded-lg bg-muted/50 p-4 text-sm">
				{moneyOut > 0 && (
					<div className="flex justify-between">
						<span className="text-muted-foreground">Money out</span>
						<span className="font-medium">{formatAmount(moneyOut, sms.currency)}</span>
					</div>
				)}
				{moneyIn > 0 && (
					<div className="flex justify-between">
						<span className="text-muted-foreground">Money in</span>
						<span className="font-medium">{formatAmount(moneyIn, sms.currency)}</span>
					</div>
				)}
				<p className="pt-1 text-xs text-muted-foreground">
					If you change a category, we'll remember it for this sender or recipient next time.
				</p>
			</div>

			<Button
				type="submit"
				className="w-full sm:w-auto"
				disabled={processing || accounts.length === 0}
				data-test="confirm-sms-button">
				Add {items.length} transaction
				{items.length === 1 ? "" : "s"}
				{processing && <Spinner />}
			</Button>
			{accounts.length === 0 && (
				<p className="text-sm text-muted-foreground">Create an account first to add these transactions.</p>
			)}
		</form>
	)
}
