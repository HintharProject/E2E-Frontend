"use client";

import Link from "next/link";
import { UserProfile, useAuth } from "@clerk/nextjs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useDevToken } from "@/lib/client-auth";

export default function AccountSettingsPage() {
  const { isSignedIn, isLoaded } = useAuth();
  const { user, isLoading: userLoading } = useCurrentUser();
  const hasDevToken = Boolean(useDevToken());

  if (!isLoaded || userLoading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Account &amp; Security
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your login email, password, two-factor authentication, and active sessions.{" "}
          <Link
            href="/settings/profile"
            className="font-medium text-primary hover:underline"
          >
            Edit your E2E profile details →
          </Link>
        </p>
      </div>

      {!isSignedIn && hasDevToken ? (
        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card divide-y divide-border/70">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
            <div>
              <h3 className="font-heading text-base font-semibold text-foreground">
                Local Development Session
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Authenticated with a local development token instead of Clerk.
              </p>
            </div>
            <Badge variant="warning">Dev Account</Badge>
          </div>

          {user && (
            <dl className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Display Name
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {user.display_name}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Handle
                </dt>
                <dd className="mt-1 font-mono text-sm text-foreground">
                  @{user.username}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Role
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {user.role || "USER"}
                </dd>
              </div>
            </dl>
          )}

          <div className="bg-muted/20 px-5 py-4 text-xs leading-relaxed text-muted-foreground sm:px-6">
            Password management, two-factor authentication, and connected OAuth providers are only active when signed in with a live Clerk account.
          </div>
        </section>
      ) : (
        <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-card">
          <UserProfile
            routing="hash"
            appearance={{
              variables: {
                colorPrimary: "var(--primary)",
                colorPrimaryForeground: "var(--primary-foreground)",
                colorBackground: "var(--card)",
                colorForeground: "var(--foreground)",
                colorMuted: "var(--muted)",
                colorMutedForeground: "var(--muted-foreground)",
                colorInput: "var(--card)",
                colorInputForeground: "var(--foreground)",
                colorBorder: "var(--border)",
                colorRing: "var(--ring)",
                colorDanger: "var(--destructive)",
                borderRadius: "var(--radius)",
                fontFamily: "var(--font-sans)",
              },
              elements: {
                rootBox: "w-full",
                cardBox: "w-full shadow-none border-0",
                card: "w-full shadow-none border-0 bg-card rounded-none",
                navbar:
                  "border-r border-border bg-muted/20 p-4",
                navbarButton:
                  "text-foreground hover:bg-muted/70 rounded-lg text-sm font-medium",
                pageScrollBox: "p-5 sm:p-6",
              },
            }}
          />
        </div>
      )}
    </div>
  );
}
