import { isAxiosError } from "axios"
import { formatDistanceToNow } from "date-fns"
import { Check, Loader2, Trash2, Users } from "lucide-react"
import { useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import AdminStatCard from "@/components/admin/AdminStatCard"
import Heading from "@/components/heading"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DataTable } from "@/components/ui/data-table"
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SelectField, SelectItem } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useInitials } from "@/hooks/use-initials"
import { Head } from "@/lib/spa"
import toast from "@/lib/toast"
import { cn } from "@/lib/utils"
import {
	type AdminUser,
	useAdminUsers,
	useAttachReferrer,
	useDeleteUser,
} from "@/queries/admin"

type UserFilterKey = "referred" | "push" | "installed"
type UserFilterValue = "any" | "yes" | "no"

const USER_FILTERS: {
	key: UserFilterKey
	label: string
	yes: string
	no: string
}[] = [
	{ key: "referred", label: "Referral", yes: "Referred", no: "Not referred" },
	{ key: "push", label: "Push", yes: "Push on", no: "Push off" },
	{
		key: "installed",
		label: "Installed",
		yes: "Installed",
		no: "Not installed",
	},
]

const DEFAULT_FILTERS: Record<UserFilterKey, UserFilterValue> = {
	referred: "any",
	push: "any",
	installed: "any",
}

const timeAgo = (date: string) =>
	formatDistanceToNow(new Date(date), { addSuffix: true })

/**
 * Delete button with a confirmation dialog. The server refuses admins, and
 * its reason is shown as the error toast.
 */
function DeleteUserCell({ user }: { user: AdminUser }) {
	const [open, setOpen] = useState(false)
	const deleteUser = useDeleteUser()

	function submit() {
		deleteUser.mutate(user.id, {
			onSuccess: () => {
				toast.success(`${user.name} deleted`)
				setOpen(false)
			},
			onError: (error) =>
				toast.error(
					(isAxiosError<{ errors?: { user?: string[] } }>(error) &&
						error.response?.data?.errors?.user?.[0]) ||
						"Couldn't delete this user"
				),
		})
	}

	return (
		<Dialog
			open={open}
			onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="text-muted-foreground hover:text-destructive"
					aria-label={`Delete ${user.name}`}>
					<Trash2 className="size-4" />
				</Button>
			</DialogTrigger>
			<DialogContent>
				<DialogTitle>Delete {user.name}?</DialogTitle>
				<DialogDescription>
					This permanently deletes their account, accounts, categories,
					transactions and receipts. This can't be undone.
				</DialogDescription>

				<DialogFooter className="gap-2">
					<DialogClose asChild>
						<Button variant="secondary">Cancel</Button>
					</DialogClose>
					<Button
						variant="destructive"
						disabled={deleteUser.isPending}
						onClick={submit}>
						{deleteUser.isPending && (
							<Loader2 className="size-3.5 animate-spin" />
						)}
						Delete user
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

/**
 * "Referred by" cell: the referrer's name, or, for someone who signed up
 * without a referral link, a dialog to search for and credit a referrer.
 * A referral can't be changed once set (same as the signup flow).
 */
function ReferredByCell({ user }: { user: AdminUser }) {
	const [open, setOpen] = useState(false)
	const [search, setSearch] = useState("")
	const [referrer, setReferrer] = useState<AdminUser | null>(null)
	const { data, isFetching } = useAdminUsers({ name: search }, 1, 8, open)
	const attachReferrer = useAttachReferrer()

	if (user.referredBy) {
		return <span>{user.referredBy.name}</span>
	}

	const candidates = (data?.data ?? []).filter(
		(candidate) => candidate.id !== user.id
	)

	function handleOpenChange(nextOpen: boolean) {
		setOpen(nextOpen)

		if (!nextOpen) {
			setSearch("")
			setReferrer(null)
		}
	}

	function handleSave() {
		if (!referrer) return

		attachReferrer.mutate(
			{ userId: user.id, referrerId: referrer.id },
			{
				onSuccess: () => {
					toast.success(`${user.name} credited to ${referrer.name}`)
					handleOpenChange(false)
				},
				onError: (error) =>
					toast.error("Couldn't set the referrer", {
						description: isAxiosError<{ message?: string }>(error)
							? error.response?.data?.message
							: undefined,
					}),
			}
		)
	}

	return (
		<Dialog
			open={open}
			onOpenChange={handleOpenChange}>
			<DialogTrigger asChild>
				<Button
					variant="secondary"
					size="sm">
					Set referrer
				</Button>
			</DialogTrigger>
			<DialogContent>
				<DialogTitle>Who referred {user.name}?</DialogTitle>
				<DialogDescription>
					Use this for someone who signed up without a referral link. Once set,
					the referral counts for the referrer and can't be changed here.
				</DialogDescription>

				{/* Referrer Search Start */}
				<Input
					label="Search by name"
					value={search}
					onChange={(event) => setSearch(event.target.value)}
					autoFocus
				/>
				{/* Referrer Search End */}

				<div className="max-h-64 space-y-1 overflow-y-auto">
					{candidates.length === 0 ? (
						<p className="py-4 text-center text-sm text-muted-foreground">
							{isFetching ? "Searching…" : "No users found"}
						</p>
					) : (
						candidates.map((candidate) => (
							<button
								key={candidate.id}
								type="button"
								onClick={() => setReferrer(candidate)}
								className={cn(
									"flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent",
									referrer?.id === candidate.id && "bg-accent"
								)}>
								<span className="min-w-0 flex-1 truncate">
									<span className="font-medium">{candidate.name}</span>{" "}
									<span className="text-muted-foreground">
										{candidate.email}
									</span>
								</span>
								{referrer?.id === candidate.id && (
									<Check className="size-4 shrink-0" />
								)}
							</button>
						))
					)}
				</div>

				<DialogFooter className="gap-2">
					<DialogClose asChild>
						<Button variant="secondary">Cancel</Button>
					</DialogClose>
					<Button
						disabled={!referrer || attachReferrer.isPending}
						onClick={handleSave}>
						{attachReferrer.isPending && (
							<Loader2 className="size-3.5 animate-spin" />
						)}
						Save
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

export default function AdminUsers() {
	const [search, setSearch] = useState("")
	const [page, setPage] = useState(1)
	const [perPage, setPerPage] = useState(20)
	const [filters, setFilters] =
		useState<Record<UserFilterKey, UserFilterValue>>(DEFAULT_FILTERS)
	const getInitials = useInitials()
	const { data, isLoading } = useAdminUsers(
		{
			search,
			...(Object.fromEntries(
				Object.entries(filters)
					.filter(([, value]) => value !== "any")
					.map(([key, value]) => [key, value === "yes"])
			) as Partial<Record<UserFilterKey, boolean>>),
		},
		page,
		perPage
	)
	const hasActiveFilters =
		search !== "" || Object.values(filters).some((value) => value !== "any")

	function resetFilters() {
		setSearch("")
		setFilters(DEFAULT_FILTERS)
		setPage(1)
	}

	const columns: ColumnDef<AdminUser>[] = [
		{
			id: "user",
			header: "User",
			enableSorting: false,
			cell: ({ row }) => (
				<div className="flex min-w-0 items-center gap-3">
					<Avatar className="size-9 shrink-0">
						<AvatarImage
							src={row.original.avatar ?? undefined}
							alt={row.original.name}
						/>
						<AvatarFallback>{getInitials(row.original.name)}</AvatarFallback>
					</Avatar>
					<span className="min-w-0 truncate font-medium">
						{row.original.name}
					</span>
				</div>
			),
		},
		{
			accessorKey: "email",
			header: "Email",
			cell: ({ row }) => (
				<span className="text-muted-foreground">{row.original.email}</span>
			),
		},
		{
			id: "referredBy",
			header: "Referred by",
			enableSorting: false,
			cell: ({ row }) => <ReferredByCell user={row.original} />,
		},
		{
			accessorKey: "referralsCount",
			header: "Referrals",
			cell: ({ row }) => (
				<span className="tabular-nums">{row.original.referralsCount}</span>
			),
		},
		{
			id: "installed",
			header: "Installed",
			enableSorting: false,
			cell: ({ row }) =>
				row.original.pwaInstalledAt ? (
					<Badge
						variant="secondary"
						className="border-transparent bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
						Installed
					</Badge>
				) : (
					<span className="text-xs text-muted-foreground">Not installed</span>
				),
		},
		{
			id: "notifications",
			header: "Notifications",
			enableSorting: false,
			cell: ({ row }) =>
				row.original.pushSubscriptionsCount > 0 ? (
					<Badge
						variant="outline"
						className="text-xs font-normal whitespace-nowrap">
						Push
					</Badge>
				) : (
					<span className="text-xs text-muted-foreground">None</span>
				),
		},
		{
			id: "lastActive",
			header: "Last active",
			enableSorting: false,
			cell: ({ row }) => (
				<span className="text-muted-foreground">
					{row.original.lastActiveAt
						? timeAgo(row.original.lastActiveAt)
						: "Never"}
				</span>
			),
		},
		{
			accessorKey: "createdAt",
			header: "Joined",
			cell: ({ row }) => new Date(row.original.createdAt).toLocaleDateString(),
		},
		{
			id: "delete",
			header: "",
			enableSorting: false,
			meta: { className: "text-right" },
			cell: ({ row }) => (
				<div className="flex justify-end">
					<DeleteUserCell user={row.original} />
				</div>
			),
		},
	]

	return (
		<>
			<Head title="Admin users" />

			<div className="space-y-6">
				<Heading
					variant="small"
					title="Users"
					description="Find users, see who referred them and set referrers"
				/>

				<div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
					{data ? (
						<AdminStatCard
							label={hasActiveFilters ? "Matching users" : "Total users"}
							value={data.meta.total}
							icon={Users}
						/>
					) : (
						<Skeleton className="h-20" />
					)}
				</div>

				<Card>
					<CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<div className="sm:col-span-2">
							{/* Search Start */}
							<Input
								label="Search name or email"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value)
									setPage(1)
								}}
							/>
							{/* Search End */}
						</div>
						{USER_FILTERS.map((filter) => (
							<div key={filter.key}>
								{/* Filter Select Start */}
								<SelectField
									label={filter.label}
									value={filters[filter.key]}
									onValueChange={(value) => {
										setFilters((current) => ({
											...current,
											[filter.key]: value as UserFilterValue,
										}))
										setPage(1)
									}}>
									<SelectItem value="any">Any</SelectItem>
									<SelectItem value="yes">{filter.yes}</SelectItem>
									<SelectItem value="no">{filter.no}</SelectItem>
								</SelectField>
								{/* Filter Select End */}
							</div>
						))}
						{hasActiveFilters && (
							<div className="flex items-center">
								<Button
									variant="ghost"
									onClick={resetFilters}>
									Clear filters
								</Button>
							</div>
						)}
					</CardContent>
				</Card>

				<Card className="overflow-hidden">
					<CardHeader className="pb-4">
						<CardTitle>Users</CardTitle>
					</CardHeader>
					<CardContent>
						<DataTable
							columns={columns}
							data={data?.data ?? []}
							emptyMessage={isLoading ? "Loading…" : "No users found"}
							pagination={{
								currentPage: data?.meta.current_page ?? 1,
								lastPage: data?.meta.last_page ?? 1,
								total: data?.meta.total ?? 0,
								pageSize: perPage,
								onPageChange: setPage,
								onPageSizeChange: (size) => {
									setPerPage(size)
									setPage(1)
								},
							}}
							getItemLabel={(user) => user.name}
						/>
					</CardContent>
				</Card>
			</div>
		</>
	)
}
