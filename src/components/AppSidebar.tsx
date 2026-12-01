import { NavLink } from "@/components/NavLink"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Home, Layers, Radio, Youtube, Eye, Telescope } from "lucide-react"

// Scry shows stories, breaking stories and story arcs, and how outlets report them.
const items = [
  { title: "Home",            url: "/",                  icon: Home,    end: true  },
  { title: "Stories",         url: "/clusters",          icon: Layers,  end: true  },
  { title: "Breaking",        url: "/clusters/trending", icon: Radio,   end: true  },
  { title: "Watch",           url: "/watch",             icon: Youtube, end: false },
  { title: "How Scry works",  url: "/transparency",      icon: Eye,     end: false },
]

export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarContent>
        <div className="px-4 py-5 border-b">
          <div className="flex items-center gap-2.5">
            <Telescope className="h-5 w-5 text-sidebar-primary" />
            <div>
              <h1 className="text-sm font-bold tracking-tight text-sidebar-primary">SCRY</h1>
              <p className="text-[10px] text-muted-foreground">How the news is being told</p>
            </div>
          </div>
        </div>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map(item => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.end}
                      className="text-sidebar-foreground hover:bg-sidebar-accent"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
