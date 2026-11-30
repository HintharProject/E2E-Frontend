"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  KeyRound,
  Lock,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { SubNav, type SubNavItem } from "@/components/ui/sub-nav";
import { cn } from "@/lib/utils";

const SETTINGS_SECTIONS = [
  {
    href: "/settings",
    label: "Overview",
    icon: SlidersHorizontal,
  },
  {
    href: "/settings/profile",
    label: "Profile",
    icon: User,
  },
  {
    href: "/settings/account",
    label: "Account & Security",
    icon: KeyRound,
  },
  {
    href: "/settings/privacy",
    label: "Privacy & Safety",
    icon: Lock,
  },
  {
    href: "/settings/notifications",
    label: "Notifications",
    icon: Bell,
  },
] as const;

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const mobileTabs: SubNavItem[] = SETTINGS_SECTIONS.map((item) => ({
    href: item.href,
    label: item.label,
    active: pathname === item.href,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Settings"
        description="Manage your public scholar profile, account security, privacy controls, and notification preferences."
      />

      {/* Mobile / Small Tablet Horizontal Underline Navigation */}
      <div className="mb-6 md:hidden">
        <SubNav items={mobileTabs} variant="underline" />
      </div>

      {/* Desktop Two-Column Operate Shell */}
      <div className="flex flex-col md:flex-row items-start gap-8 lg:gap-10">
        <aside
          aria-label="Settings sections"
          className="hidden md:block w-56 shrink-0 sticky top-20"
        >
          <nav className="flex flex-col gap-1">
            {SETTINGS_SECTIONS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold border border-primary/20 shadow-2xs"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      active
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="w-full min-w-0 flex-1 max-w-3xl">{children}</div>
      </div>
    </div>
  );
}
