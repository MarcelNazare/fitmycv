"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  FileText,
  Sparkles,
  Briefcase,
  Building2,
  BookOpen,
  Scale,
  Crown,
  User,
  LogOut,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";

// 👇 THIS IS THE CRITICAL FIX: Import useSession and signOut from your client file
import { useSession, signOut } from "@/lib/auth-client";

const menuItems = [
  { title: "Home", url: "/dashboard", icon: Home },
  { title: "My CV", url: "/dashboard/resume", icon: FileText },
  { title: "Tailor CV", url: "/dashboard/tailor", icon: Sparkles },
  { title: "Tailored CVs", url: "/dashboard/tailored", icon: FileText },
  { title: "Applications", url: "/dashboard/applications", icon: Briefcase },
  { title: "Company Research", url: "/dashboard/company-research", icon: Building2 },
  { title: "Story Bank", url: "/dashboard/story-bank", icon: BookOpen },
  { title: "Compare Offers", url: "/dashboard/compare", icon: Scale },
  { title: "Upgrade to Pro", url: "/dashboard/upgrade", icon: Crown, highlight: true },
];

export default function AppSidebar() {
  const pathname = usePathname();
  
  // 👇 Now this will work perfectly without throwing a ReferenceError
  const { data: session } = useSession();

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Application</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.url || pathname.startsWith(`${item.url}/`)}
                    tooltip={item.title}
                  >
                    <Link 
                      href={item.url} 
                      className={item.highlight ? "text-yellow-600 font-medium dark:text-yellow-500" : ""}
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarSeparator />
      
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/dashboard/profile">
                <User className="h-4 w-4" />
                <span>Profile</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => signOut()}
              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        
        {session?.user && (
          <div className="px-4 py-2 text-xs text-muted-foreground">
            Signed in as:
            <div className="font-medium text-foreground truncate">
              {session.user.name || session.user.email}
            </div>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}