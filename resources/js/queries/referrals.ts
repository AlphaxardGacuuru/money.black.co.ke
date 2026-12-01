import { keepPreviousData, useQuery } from "@tanstack/react-query"
import Axios from "@/lib/axios"
import { mine } from "@/routes/api/referrals"

export type MyReferral = {
	id: string
	referredName: string | null
	createdAt: string
}

type MyReferralsResponse = {
	data: MyReferral[]
	meta: {
		current_page: number
		last_page: number
		total: number
	}
}

export function useMyReferrals(page = 1, perPage = 20) {
	return useQuery({
		queryKey: ["referrals", "mine", page, perPage],
		queryFn: () =>
			Axios.get<MyReferralsResponse>(
				mine({ query: { page, per_page: perPage } }).url
			).then((res) => res.data),
		placeholderData: keepPreviousData,
	})
}
