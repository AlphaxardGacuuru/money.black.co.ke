import { Head } from "@/lib/spa"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useApp } from "@/contexts/AppContext"
import ProfileController from "@/actions/App/Http/Controllers/Settings/ProfileController"
import { AvatarUploadField } from "@/components/avatar-upload-field"
import DeleteUser from "@/components/delete-user"
import Heading from "@/components/heading"
import InputError from "@/components/input-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectField, SelectItem } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import axios from "@/lib/axios"
import { DEFAULT_HOME_PAGE, HOME_PAGE_OPTIONS } from "@/lib/home-page"
import { AUTH_QUERY } from "@/middleware/auth"
import { edit } from "@/routes/profile"
import { send } from "@/routes/verification"
import { Spinner } from "@/components/ui/spinner"
import { useInitials } from "@/hooks/use-initials"

export default function Profile({
	mustVerifyEmail = false,
	status,
}: {
	mustVerifyEmail: boolean
	status?: string
}) {
	const { auth } = useApp()
	const getInitials = useInitials()
	const { data: cachedAuth, isFetchedAfterMount, isError } = useQuery(AUTH_QUERY)
	// The form copies its values once, so it waits for this visit's data
	// rather than starting from a cached copy that may predate the last save.
	const profile = isFetchedAfterMount ? cachedAuth : undefined
	const user = {
		name: auth?.name ?? "",
		email: auth?.email ?? "",
		email_verified_at: auth?.email_verified_at ?? null,
	}
	const [processing, setProcessing] = useState(false)
	const [errors, setErrors] = useState<Record<string, string>>({})

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()
		setProcessing(true)
		setErrors({})
		const fd = new FormData(event.currentTarget)
		const { action, method } = ProfileController.update.form()

		axios
			.request({
				url: action,
				method,
				data: Object.fromEntries(fd),
			})
			.then((response) => {
				const finalUrl = (response.request as XMLHttpRequest | null)?.responseURL
				if (finalUrl) {
					window.location.assign(finalUrl)
				}
			})
			.catch((err: unknown) => {
				const e = err as {
					response?: {
						status?: number
						data?: { errors?: Record<string, string | string[]> }
					}
				}

				if (e.response?.status === 422) {
					const raw = e.response.data?.errors ?? {}
					setErrors(
						Object.fromEntries(
							Object.entries(raw).map(([k, v]) => [
								k,
								Array.isArray(v) ? String(v[0] ?? "") : String(v),
							])
						)
					)
				}
			})
			.finally(() => {
				setProcessing(false)
			})
	}

	return (
		<>
			<Head title="Profile settings" />

			<h1 className="sr-only">Profile settings</h1>

			<div className="space-y-6">
				<Heading
					variant="small"
					title="Profile information"
					description="Update your picture, name and email address"
				/>

				{/* Avatar Start */}
				<AvatarUploadField
					avatar={auth?.avatar}
					initials={getInitials(auth?.name ?? "")}
				/>
				{/* Avatar End */}

				{!profile && !isError && (
					<div className="space-y-6">
						{Array.from({ length: 3 }).map((_, index) => (
							<Skeleton
								key={index}
								className="h-14"
							/>
						))}
					</div>
				)}

				{profile && (
					<form
						key={profile.id}
						onSubmit={handleSubmit}
						className="space-y-6">
						<div className="grid gap-2">
							<Input
								id="name"
								label="Full name"
								className="mt-1 block w-full"
								defaultValue={profile.name}
								name="name"
								required
								autoComplete="name"
							/>

							<InputError
								className="mt-2"
								message={errors.name}
							/>
						</div>

						<div className="grid gap-2">
							<Input
								id="email"
								label="Email address"
								type="email"
								className="mt-1 block w-full"
								defaultValue={profile.email}
								name="email"
								required
								autoComplete="username"
							/>

							<InputError
								className="mt-2"
								message={errors.email}
							/>
						</div>

						<div className="grid gap-2">
							<SelectField
								name="home_page"
								defaultValue={profile.home_page ?? DEFAULT_HOME_PAGE}
								label="Home page"
								error={errors.home_page}>
								{HOME_PAGE_OPTIONS.map((option) => (
									<SelectItem
										key={option.value}
										value={option.value}>
										{option.label}
									</SelectItem>
								))}
							</SelectField>

							<InputError
								className="mt-2"
								message={errors.home_page}
							/>
							<p className="text-xs text-muted-foreground">
								The page you land on when you open the app.
							</p>
						</div>

						{mustVerifyEmail && user.email_verified_at === null && (
							<div>
								<p className="-mt-4 text-sm text-muted-foreground">
									Your email address is unverified.{" "}
									<button
										type="button"
										onClick={() => axios.request({ url: send().url, method: send().method })}
										className="text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500">
										Click here to resend the verification email.
									</button>
								</p>

								{status === "verification-link-sent" && (
									<div className="mt-2 text-sm font-medium text-green-600">
										A new verification link has been sent to your email address.
									</div>
								)}
							</div>
						)}

						<div className="flex items-center gap-4">
							<Button
								disabled={processing}
								data-test="update-profile-button">
								Save
								{processing && <Spinner />}
							</Button>
						</div>
					</form>
				)}
			</div>

			<DeleteUser />
		</>
	)
}

Profile.layout = {
	breadcrumbs: [
		{
			title: "Profile settings",
			href: edit(),
		},
	],
}
