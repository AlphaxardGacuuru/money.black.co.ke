import { ArrowDownLeft, ArrowUpRight } from "lucide-react"

/** Money out or money in, shown next to a transaction read from an SMS. */
export default function SmsDirectionIcon({ type }: { type: "expense" | "income" }) {
	return type === "income" ? (
		<ArrowDownLeft
			className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
			aria-label="Money in"
		/>
	) : (
		<ArrowUpRight
			className="size-4 shrink-0 text-muted-foreground"
			aria-label="Money out"
		/>
	)
}
