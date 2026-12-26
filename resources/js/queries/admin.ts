import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query"
import Axios from "@/lib/axios"
import {
	index as referralsIndex,
	recent as recentReferrals,
} from "@/routes/api/admin/referrals"
import {
	destroy as destroyUser,
	index as usersIndex,
	referrer as attachReferrer,
} from "@/routes/api/admin/users"

type Paginated<T> = {
	data: T[]
	meta: { current_page: number; last_page: number; total: number }
}

/** Drops filters left as undefined ("any") so they aren't sent at all. */
function definedOnly(params: Record<string, unknown>) {
	return Object.fromEntries(
		Object.entries(params)
			.filter(([, value]) => value !== undefined && value !== "")
			.map(([key, value]) => [
				key,
				typeof value === "boolean" ? Number(value) : value,
			])
	) as Record<string, string | number>
}

// ─── Users ───────────────────────────────────────────────────────────────────

export type AdminUser = {
	id: string
	name: string
	email: string
	avatar: string | null
	pushSubscriptionsCount: number
	/** When the app was installed on a device, from settings.pwaInstalledAt. */
	pwaInstalledAt: string | null
	referralsCount: number
	/** Who this user is credited to as a referral, if anyone. */
	referredBy: { id: string; name: string } | null
	lastActiveAt: string | null
	createdAt: string
}

/** Each yes/no filter is left out of the request when undefined ("any"). */
export type AdminUserFilters = {
	/** Name only. */
	name?: string
	/** Name or email. */
	search?: string
	referred?: boolean
	push?: boolean
	installed?: boolean
}

export function useAdminUsers(
	filters: AdminUserFilters,
	page = 1,
	perPage = 20,
	enabled = true
) {
	return useQuery({
		enabled,
		queryKey: ["admin", "users", filters, page, perPage],
		queryFn: () =>
			Axios.get<Paginated<AdminUser>>(
				usersIndex({
					query: definedOnly({ ...filters, page, per_page: perPage }),
				}).url
			).then((res) => res.data),
		placeholderData: keepPreviousData,
	})
}

export function useDeleteUser() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (userId: string) => Axios.delete(destroyUser(userId).url),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["admin"] })
		},
	})
}

export function useAttachReferrer() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: ({ userId, referrerId }: { userId: string; referrerId: string }) =>
			Axios.post(attachReferrer(userId).url, { referrerId }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["admin"] })
		},
	})
}

// ─── Referrals ───────────────────────────────────────────────────────────────

export type AdminReferral = {
	id: string
	referrerName: string | null
	referredName: string | null
	createdAt: string
}

export type AdminReferralLeaderboardEntry = {
	userId: string
	name: string
	avatar: string | null
	referralsCount: number
}

type AdminReferralsSummary = {
	totalReferrals: number
	totalReferrers: number
	leaderboard: AdminReferralLeaderboardEntry[]
}

export function useAdminReferrals() {
	return useQuery({
		queryKey: ["admin", "referrals"],
		queryFn: () =>
			Axios.get<{ data: AdminReferralsSummary }>(referralsIndex().url).then(
				(res) => res.data.data
			),
	})
}

export function useAdminRecentReferrals(
	page: number,
	perPage: number,
	search: { referrer: string; referred: string }
) {
	return useQuery({
		queryKey: ["admin", "referrals", "recent", page, perPage, search],
		queryFn: () =>
			Axios.get<Paginated<AdminReferral>>(
				recentReferrals({
					query: definedOnly({ ...search, page, per_page: perPage }),
				}).url
			).then((res) => res.data),
		placeholderData: keepPreviousData,
	})
}
