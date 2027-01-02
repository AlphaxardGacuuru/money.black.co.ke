import { formatAmount } from "@/lib/receipts"
import { cn } from "@/lib/utils"

export type ReceiptCategoryTotal = {
	categoryId: string
	name: string
	amount: number
}

/**
 * A receipt's amount per category: previewed while it's reviewed, and
 * kept on the receipt once its transactions are added.
 */
export default function ReceiptCategoryTotals({
	totals,
	currency,
	className,
}: {
	totals: ReceiptCategoryTotal[]
	currency: string
	className?: string
}) {
	if (totals.length === 0) {
		return null
	}

	return (
		<ul
			className={cn("space-y-1", className)}
			data-test="receipt-category-totals">
			{totals.map((total) => (
				<li
					key={total.categoryId}
					className="flex justify-between">
					<span>{total.name}</span>
					<span className="font-medium">{formatAmount(total.amount, currency)}</span>
				</li>
			))}
		</ul>
	)
}
