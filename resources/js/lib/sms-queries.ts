import { queryOptions } from "@tanstack/react-query"
import Axios from "@/lib/axios"
import { queryClient } from "@/lib/query-client"
import { index, show } from "@/routes/api/sms"
import { index as categoriesIndex } from "@/routes/categories"
import type { Category } from "@/types/category"
import type { Sms } from "@/types/sms"

export const smsKeys = {
	all: ["sms"] as const,
	list: () => [...smsKeys.all, "list"] as const,
	detail: (id: string) => [...smsKeys.all, "detail", id] as const,
	categories: () => [...smsKeys.all, "categories"] as const,
}

/** Copy a message's latest state into the list, without the transactions the list doesn't need. */
function updateListEntry(sms: Sms) {
	queryClient.setQueryData<Sms[]>(smsKeys.list(), (messages) =>
		messages?.map((cached) =>
			cached.id === sms.id
				? { ...cached, ...sms, items: undefined, itemsCount: sms.items?.length ?? cached.itemsCount }
				: cached
		)
	)
}

/** Store a message returned by the API (show, submit, retry, confirm) everywhere it's shown. */
export function cacheSms(sms: Sms) {
	queryClient.setQueryData(smsKeys.detail(sms.id), sms)
	updateListEntry(sms)
	queryClient.invalidateQueries({ queryKey: smsKeys.list() })
}

export function forgetSms(id: string) {
	queryClient.removeQueries({ queryKey: smsKeys.detail(id) })
	queryClient.setQueryData<Sms[]>(smsKeys.list(), (messages) =>
		messages?.filter((sms) => sms.id !== id)
	)
}

export function smsListQuery() {
	return queryOptions({
		queryKey: smsKeys.list(),
		queryFn: () =>
			Axios.get<{ data: Sms[] }>(index().url).then((response) => response.data.data),
		refetchInterval: (query) =>
			query.state.data?.some((sms) => sms.status === "processing") ? 3000 : false,
	})
}

export function smsQuery(id: string) {
	return queryOptions({
		queryKey: smsKeys.detail(id),
		queryFn: async () => {
			const sms = await Axios.get<{ data: Sms }>(show(id).url).then(
				(response) => response.data.data
			)

			updateListEntry(sms)

			return sms
		},
		// Show what the list already knows while the full message loads.
		placeholderData: () =>
			queryClient
				.getQueryData<Sms[]>(smsKeys.list())
				?.find((sms) => sms.id === id),
		refetchInterval: (query) =>
			query.state.data?.status === "processing" ? 2000 : false,
		retry: false,
	})
}

/** Expense and income categories: a message can be money out or money in. */
export function smsCategoriesQuery() {
	return queryOptions({
		queryKey: smsKeys.categories(),
		queryFn: () =>
			Axios.get<{ data: Category[] }>(categoriesIndex().url).then(
				(response) => response.data.data
			),
		staleTime: 30 * 1000,
	})
}
