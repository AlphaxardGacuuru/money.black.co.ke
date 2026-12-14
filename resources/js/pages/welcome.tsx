import { Link } from "@/components/ui/link"
import { Head } from "@/lib/spa"
import { useState } from "react"
import {
	ArrowRight,
	Banknote,
	Bus,
	Calculator,
	CheckCircle2,
	CircleDollarSign,
	Fingerprint,
	Lightbulb,
	ScanLine,
	Share2,
	ShoppingBag,
	ShoppingBasket,
	Smartphone,
	Sparkles,
	UtensilsCrossed,
	Wallet,
} from "lucide-react"
import AppLogo from "@/components/app-logo"
import LegalLinks from "@/components/legal/legal-links"
import { useApp } from "@/contexts/AppContext"
import { getHomePageHref } from "@/lib/home-page"
import { toUrl } from "@/lib/utils"
import { login, register } from "@/routes"
import { ScrollToTopButton } from "@/components/scroll-to-top-button"

type WelcomeProps = {
	canRegister?: boolean
}

type FeatureItem = {
	title: string
	description: string
	icon: typeof Wallet
	photo: string
	alt: string
}

const features: FeatureItem[] = [
	{
		title: "Smart Account Tracking",
		description:
			"Monitor cash, mobile money, and bank balances in one clean timeline.",
		icon: Wallet,
		photo: "/img/money/features/accounts.webp",
		alt: "A phone held to a card terminal to pay",
	},
	{
		title: "Scan Your Receipts",
		description:
			"Snap a photo or upload a PDF. AI reads the shop, items and totals and sorts them into your categories for you to check.",
		icon: ScanLine,
		photo: "/img/money/features/receipts.webp",
		alt: "A receipt curling out of a payment terminal",
	},
	{
		title: "Share From Any App",
		description:
			"Install the app on Android and share receipts straight from your gallery, email or WhatsApp.",
		icon: Share2,
		photo: "/img/money/features/share.webp",
		alt: "A phone in hand next to a cappuccino on a café table",
	},
	{
		title: "Category Intelligence",
		description:
			"Start with ready-made categories, see monthly totals and trends, and get suggestions each month as your spending changes.",
		icon: CircleDollarSign,
		photo: "/img/money/features/categories.webp",
		alt: "A notebook, a spending chart, coins and a calculator",
	},
	{
		title: "Passkeys and 2FA",
		description:
			"Sign in with Google, then unlock with your fingerprint or face. Add an authenticator app for extra protection.",
		icon: Fingerprint,
		photo: "/img/money/features/passkeys.webp",
		alt: "A thumb on a phone's fingerprint prompt",
	},
	{
		title: "Handy Tools",
		description:
			"A calculator, length and area converters, a BMI calculator, and import from 1Money to bring your history along.",
		icon: Calculator,
		photo: "/img/money/features/tools.webp",
		alt: "A calculator next to a grid notebook and a pencil",
	},
]

type SpendingCategory = {
	name: string
	amount: string
	share: number
	photo: string
	alt: string
	icon: typeof Wallet
}

// Adds up to the KES 84,230 monthly spend in the Snapshot card, with Transport
// as its 31% top category
const spendingCategories: SpendingCategory[] = [
	{
		name: "Transport",
		amount: "KES 26,110",
		share: 31,
		photo: "/img/money/transport.webp",
		alt: "A blue matatu in Nairobi traffic",
		icon: Bus,
	},
	{
		name: "Groceries",
		amount: "KES 18,540",
		share: 22,
		photo: "/img/money/groceries.webp",
		alt: "Bananas, tomatoes and mangoes on a market stall in Lamu",
		icon: ShoppingBasket,
	},
	{
		name: "Shopping",
		amount: "KES 14,050",
		share: 17,
		photo: "/img/money/shopping.webp",
		alt: "Someone holding four paper shopping bags",
		icon: ShoppingBag,
	},
	{
		name: "Eating Out",
		amount: "KES 12,380",
		share: 15,
		photo: "/img/money/eating-out.webp",
		alt: "A platter of grilled meat skewers with sauces",
		icon: UtensilsCrossed,
	},
	{
		name: "Utilities",
		amount: "KES 8,650",
		share: 10,
		photo: "/img/money/utilities.webp",
		alt: "An energy-saving light bulb glowing in the dark",
		icon: Lightbulb,
	},
	{
		name: "Airtime & Data",
		amount: "KES 4,500",
		share: 5,
		photo: "/img/money/airtime.webp",
		alt: "A hand holding a phone",
		icon: Smartphone,
	},
]

/** A photo, or a brand gradient with the icon until the photo is added. */
function WelcomePhoto({
	src,
	alt,
	icon: Icon,
}: {
	src: string
	alt: string
	icon: typeof Wallet
}) {
	const [isMissing, setIsMissing] = useState(false)

	if (isMissing) {
		return (
			<div
				aria-hidden="true"
				className="flex size-full items-center justify-center bg-linear-to-br from-(--brand-indigo) to-(--brand-blend)">
				<Icon className="size-16 text-white/25" />
			</div>
		)
	}

	return (
		<img
			src={src}
			alt={alt}
			loading="lazy"
			onError={() => setIsMissing(true)}
			className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
		/>
	)
}

export default function Welcome({ canRegister = true }: WelcomeProps) {
	const { auth } = useApp()

	return (
		<>
			<Head title="Black Money" />

			<div className="relative min-h-screen overflow-hidden bg-background text-foreground">
				<ScrollToTopButton />
				<div className="pointer-events-none absolute inset-0">
					<div className="absolute -top-28 left-[12%] size-72 rounded-full bg-primary/10 blur-3xl motion-safe:animate-pulse" />
					<div className="absolute top-[24%] -right-32 size-80 rounded-full bg-chart-2/20 blur-3xl motion-safe:animate-pulse" />
					<div className="absolute -bottom-32 left-[38%] size-80 rounded-full bg-chart-4/15 blur-3xl motion-safe:animate-pulse" />
				</div>

				<header className="relative mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6 lg:px-10">
					<AppLogo
						variant="full"
						className="h-14 w-auto shrink-0 sm:h-16 dark:invert"
						iconClassName="h-20 w-20 sm:h-26 sm:w-26 lg:h-36 lg:w-36"
					/>

					<nav className="flex items-center gap-2 sm:gap-3">
						{auth ? (
							<Link
								href={getHomePageHref(auth.home_page)}
								variant="unstyled"
								size="none"
								className="inline-flex items-center gap-2 rounded-md border border-border/80 bg-card/70 px-3 py-2 text-sm font-medium whitespace-nowrap shadow-xs backdrop-blur transition-colors hover:bg-accent sm:px-4">
								Open Dashboard
								<ArrowRight className="size-4" />
							</Link>
						) : (
							<>
								<Link
									href={toUrl(login())}
									variant="unstyled"
									size="none"
									className="inline-flex items-center rounded-md border border-border/80 bg-card/70 px-4 py-2 text-sm font-medium shadow-xs backdrop-blur transition-colors hover:bg-accent">
									Log in
								</Link>
								{canRegister && (
									<Link
										href={toUrl(register())}
										variant="unstyled"
										size="none"
										className="hidden items-center rounded-md border border-border/80 bg-card/70 px-4 py-2 text-sm font-medium shadow-xs backdrop-blur transition-colors hover:bg-accent sm:inline-flex">
										Create account
									</Link>
								)}
							</>
						)}
					</nav>
				</header>

				<main className="relative mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 pt-8 pb-12 sm:px-6 sm:pt-10 sm:pb-14 lg:grid-cols-2 lg:items-center lg:gap-16 lg:px-10 lg:pt-16">
					<section className="space-y-6 duration-700 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-6">
						<span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
							<Sparkles className="size-3.5" />
							Budgeting With Clarity
						</span>

						<h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
							Turn every transaction into a smarter financial decision.
						</h1>

						<p className="max-w-xl text-base text-muted-foreground sm:text-lg">
							Black Money gives you instant visibility across accounts,
							categories, and spending patterns. Snap a receipt and it's read,
							split into categories and ready to add in seconds.
						</p>

						<div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
							<Link
								href={auth ? getHomePageHref(auth.home_page) : toUrl(login())}
								variant="unstyled"
								size="none"
								className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-primary/90">
								{auth ? "Go to dashboard" : "Start tracking now"}
								<ArrowRight className="size-4" />
							</Link>
							{!auth && canRegister ? (
								<Link
									href={toUrl(register())}
									variant="unstyled"
									size="none"
									className="inline-flex items-center justify-center rounded-md border border-border/80 bg-card/80 px-5 py-2.5 text-sm font-semibold shadow-xs backdrop-blur transition-colors hover:bg-accent">
									Create free account
								</Link>
							) : null}
						</div>

						<div className="grid grid-cols-2 gap-3 sm:max-w-md">
							<div className="rounded-xl border border-border/70 bg-card/80 p-4 shadow-xs backdrop-blur delay-150 duration-700 motion-safe:animate-in motion-safe:fade-in">
								<p className="text-2xl font-semibold">3x</p>
								<p className="text-sm text-muted-foreground">
									faster monthly reviews
								</p>
							</div>
							<div className="rounded-xl border border-border/70 bg-card/80 p-4 shadow-xs backdrop-blur delay-300 duration-700 motion-safe:animate-in motion-safe:fade-in">
								<p className="text-2xl font-semibold">100%</p>
								<p className="text-sm text-muted-foreground">
									visibility on balances
								</p>
							</div>
						</div>
					</section>

					<section className="relative delay-200 duration-900 motion-safe:animate-in motion-safe:slide-in-from-bottom-10 motion-safe:fade-in">
						<div className="rounded-2xl border border-border/80 bg-card/85 p-4 shadow-xl backdrop-blur sm:p-6">
							<div className="mb-5 flex items-center justify-between">
								<h2 className="text-sm font-semibold tracking-[0.14em] text-muted-foreground uppercase">
									Snapshot
								</h2>
								<span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-300">
									<CheckCircle2 className="size-3.5" />
									Syncing live
								</span>
							</div>

							<div className="space-y-4">
								<div className="rounded-xl border border-border/70 bg-background/90 p-4">
									<p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">
										Monthly Spend
									</p>
									<p className="mt-2 text-3xl font-semibold tracking-tight">
										KES 84,230
									</p>
									<div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
										<div className="h-full w-3/4 rounded-full bg-chart-1 motion-safe:animate-pulse" />
									</div>
								</div>

								<div className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/90 p-4">
									<div className="inline-flex rounded-lg bg-primary/10 p-2 text-primary">
										<ScanLine className="size-5" />
									</div>
									<div className="min-w-0 flex-1">
										<p className="text-sm font-semibold">Receipt scanned</p>
										<p className="truncate text-sm text-muted-foreground">
											6 items sorted into Groceries, Household and Snacks
										</p>
									</div>
									<CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-300" />
								</div>

								<div className="grid gap-3 sm:grid-cols-2">
									<div className="rounded-xl border border-border/70 bg-background/90 p-4">
										<p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">
											Top Category
										</p>
										<p className="mt-2 text-lg font-semibold">Transport</p>
										<p className="text-sm text-muted-foreground">
											31% of this month
										</p>
									</div>
									<div className="rounded-xl border border-border/70 bg-background/90 p-4">
										<p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">
											Net Flow
										</p>
										<p className="mt-2 text-lg font-semibold text-emerald-600 dark:text-emerald-300">
											+KES 23,420
										</p>
										<p className="text-sm text-muted-foreground">
											Compared to last cycle
										</p>
									</div>
								</div>
							</div>
						</div>

						<div className="pointer-events-none absolute -right-1 -bottom-4 rounded-xl sm:-right-4 border border-border/60 bg-card/70 px-3 py-2 text-xs text-muted-foreground shadow-md backdrop-blur delay-700 duration-700 motion-safe:animate-in motion-safe:fade-in">
							Real-time trend engine active
						</div>
					</section>
				</main>

				{/* START: Category Strip */}
				<section className="relative mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6 sm:pb-14 lg:px-10">
					<div className="mb-6 max-w-2xl space-y-2">
						<h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
							See where every shilling goes.
						</h2>
						<p className="text-muted-foreground">
							Fare, sukuma, tokens and the odd plate of choma: every
							transaction lands in a category, so the month adds up at a
							glance.
						</p>
					</div>

					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
						{spendingCategories.map((category) => (
							<article
								key={category.name}
								className="group relative aspect-square overflow-hidden rounded-2xl shadow-md ring-1 ring-black/5">
								<WelcomePhoto
									src={category.photo}
									alt={category.alt}
									icon={category.icon}
								/>
								<div className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-black/80 via-black/30 to-transparent p-3 text-white sm:p-4">
									<p className="text-sm font-semibold">{category.name}</p>
									<p className="text-xs text-white/80">{category.amount}</p>
									<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25">
										<div
											className="h-full rounded-full bg-(--brand-lime)"
											style={{ width: `${category.share}%` }}
										/>
									</div>
								</div>
							</article>
						))}
					</div>
				</section>
				{/* END: Category Strip */}

				{/* START: Money Band */}
				<section className="relative mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6 sm:pb-14 lg:px-10">
					<div className="group relative h-72 overflow-hidden rounded-3xl shadow-xl sm:h-80 lg:h-96">
						<WelcomePhoto
							src="/img/money/shillings.webp"
							alt="A pile of Kenyan shilling coins"
							icon={Banknote}
						/>
						<div className="absolute inset-0 flex items-end bg-linear-to-t from-black/80 via-black/40 to-transparent p-6 sm:bg-linear-to-r sm:items-center sm:p-10 lg:p-14">
							<div className="max-w-md space-y-2 text-white">
								<h2 className="text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
									Cash, M-Pesa or bank. It all counts.
								</h2>
								<p className="text-white/85">
									Coins in your pocket or a balance on your phone: every
									account adds up to one total you can trust.
								</p>
							</div>
						</div>
					</div>
				</section>
				{/* END: Money Band */}

				<section className="relative mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6 sm:pb-14 lg:px-10">
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{features.map((feature, index) => {
							const Icon = feature.icon

							return (
								<article
									key={feature.title}
									className="group overflow-hidden rounded-2xl border border-border/70 bg-card/80 shadow-xs backdrop-blur duration-700 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4"
									style={{ animationDelay: `${index * 150}ms` }}>
									<div className="aspect-video overflow-hidden">
										<WelcomePhoto
											src={feature.photo}
											alt={feature.alt}
											icon={feature.icon}
										/>
									</div>
									<div className="p-5">
										<div className="mb-3 inline-flex rounded-lg bg-primary/10 p-2.5 text-primary">
											<Icon className="size-5" />
										</div>
										<h3 className="text-lg font-semibold tracking-tight">
											{feature.title}
										</h3>
										<p className="mt-2 text-sm text-muted-foreground">
											{feature.description}
										</p>
									</div>
								</article>
							)
						})}
					</div>
				</section>

				<footer className="relative mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 lg:px-10">
					<LegalLinks />
				</footer>
			</div>
		</>
	)
}
