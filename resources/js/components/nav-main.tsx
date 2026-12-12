import { Link } from "@/components/ui/link"
import { AVATAR_ALIGNED_ITEM } from "@/components/nav-user"
import { useApp } from "@/contexts/AppContext"
import { getTodayDateFilter } from "@/lib/date-filter"
import { toUrl } from "@/lib/utils"
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar"
import { useCurrentUrl } from "@/hooks/use-current-url"
import type { NavItem } from "@/types"

export function NavMain({ items = [] }: { items: NavItem[] }) {
	const { setDateFilters } = useApp()
	const { isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl()
	const { isMobile, setOpen, setOpenMobile } = useSidebar()
	const dateAwareRoutes = new Set(["/categories", "/transactions", "/overview"])

	function closeSidebar(): void {
		if (isMobile) {
			setOpenMobile(false)

			return
		}

		setOpen(false)
	}

	return (
		<SidebarGroup className="px-2 py-0">
			<SidebarGroupLabel className="hidden md:block">
				Platform
			</SidebarGroupLabel>
			<SidebarMenu className="hidden md:block">
				{items.map((item) => (
					<SidebarMenuItem
						key={item.title}
						className="hidden md:block">
						<SidebarMenuButton
							asChild
							isActive={isCurrentOrParentUrl(item.href)}
							className={`justify-start ${AVATAR_ALIGNED_ITEM}`}
							tooltip={{ children: item.title }}>
							<Link
								variant="unstyled"
								href={toUrl(item.href)}
								onClick={(event) => {
									if (
										isCurrentUrl(item.href) &&
										dateAwareRoutes.has(toUrl(item.href))
									) {
										event.preventDefault()
										setDateFilters((current) => getTodayDateFilter(current))
										closeSidebar()

										return
									}

									closeSidebar()
								}}>
								{item.icon && <item.icon />}
								<span>{item.title}</span>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				))}
			</SidebarMenu>
		</SidebarGroup>
	)
}
