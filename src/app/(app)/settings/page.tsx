"use client";

import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowUpRight,
  Bell,
  ChevronRight,
  KeyRound,
  Lock,
  User,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ContributorBadge } from "@/components/features/contributions/contributor-badge";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useNotificationPreferences } from "@/hooks/use-notifications";
import { useDevToken } from "@/lib/client-auth";
import { getUserInitials } from "@/components/layout/nav-config";
import { isStaffRole, type MentionPolicy } from "@/types/user";
import { cn } from "@/lib/utils";

function mentionPolicySummary(policy?: MentionPolicy): string {
  if (policy === "FOLLOWING_ONLY") return "Mentions: Following only";
  if (policy === "NOBODY") return "Mentions: Disabled";
  return "Mentions: Everyone";
}

export default function SettingsOverviewPage() {
  const { user, isLoading } = useCurrentUser();
  const { isSignedIn } = useAuth();
  const hasDevToken = Boolean(useDevToken());
  const prefsQuery = useNotificationPreferences(Boolean(user));

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-base font-semibold text-foreground">
          Sign in required
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Please sign in to manage your profile, privacy, and notification settings.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/sign-in" className={buttonVariants({ size: "sm" })}>
            Log in
          </Link>
        </div>
      </div>
    );
  }

  const profileHref = user.username
    ? `/users/@${user.username}`
    : `/users/${user.id}`;
  const dndActive = Boolean(prefsQuery.data?.dnd_active);

  const sections = [
    {
      href: "/settings/profile",
      title: "Profile",
      description:
        "Avatar, @username handle, bio, target exam timeline, and study subjects.",
      status: user.username ? `@${user.username}` : "Incomplete handle",
      icon: User,
      tone: "default" as const,
    },
    {
      href: "/settings/account",
      title: "Account & Security",
      description:
        "Login email, password, two-factor authentication, and active sessions.",
      status: !isSignedIn && hasDevToken ? "Local dev session" : "Clerk security",
      icon: KeyRound,
      tone: "default" as const,
    },
    {
      href: "/settings/privacy",
      title: "Privacy & Safety",
      description:
        "Public profile visibility, @mention reachability, and blocked users.",
      status: mentionPolicySummary(user.allow_mentions_from),
      icon: Lock,
      tone: "default" as const,
    },
    {
      href: "/settings/notifications",
      title: "Notifications",
      description:
        "Exam Focus Do Not Disturb, alert categories, and muted threads or creators.",
      status: dndActive ? "Exam Focus active" : "Alerts active",
      icon: Bell,
      tone: dndActive ? ("warning" as const) : ("default" as const),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Identity Summary */}
      <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <Avatar className="size-14 shrink-0 border border-border">
            {user.image_url && (
              <AvatarImage src={user.image_url} alt={user.display_name} />
            )}
            <AvatarFallback>{getUserInitials(user.display_name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-heading text-base font-semibold text-foreground">
                {user.display_name}
              </h2>
              {isStaffRole(user.role) ? (
                <Badge variant="outline">{user.role}</Badge>
              ) : (
                <ContributorBadge tier={user.contributor_tier} size="sm" />
              )}
            </div>
            <p className="truncate font-mono text-xs text-muted-foreground">
              {user.username ? `@${user.username}` : "No handle set"}
              {user.email ? ` · ${user.email}` : ""}
            </p>
          </div>
        </div>

        <Link
          href={profileHref}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className: "min-h-[44px] sm:min-h-[34px] shrink-0 gap-1.5",
          })}
        >
          <span>View public profile</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </section>

      {/* Settings Directory */}
      <section
        aria-label="Settings categories"
        className="overflow-hidden rounded-xl border border-border bg-card shadow-card divide-y divide-border/70"
      >
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              key={section.href}
              href={section.href}
              className="group flex min-h-[68px] items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <Icon
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                    {section.title}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {section.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className={cn(
                    "hidden sm:inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                    section.tone === "warning"
                      ? "border-warning/30 bg-warning/10 text-warning"
                      : "border-border bg-muted/50 text-muted-foreground"
                  )}
                >
                  {section.status}
                </span>
                <ChevronRight
                  className="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

