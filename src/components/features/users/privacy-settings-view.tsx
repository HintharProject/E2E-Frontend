"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useBlockedUsers } from "@/hooks/use-user-social";
import { useBlockUser } from "@/hooks/use-interactions";
import { getMutationAuthToken } from "@/lib/client-auth";
import { updateCurrentUser } from "@/services/user-service";
import { cn, formatDate } from "@/lib/utils";
import type { MentionPolicy } from "@/types/user";

const MENTION_POLICY_OPTIONS: {
  value: MentionPolicy;
  label: string;
  description: string;
}[] = [
  {
    value: "EVERYONE",
    label: "Everyone",
    description: "Any non-blocked learner can @mention you.",
  },
  {
    value: "FOLLOWING_ONLY",
    label: "People I follow",
    description: "Only learners you follow trigger @mention alerts.",
  },
  {
    value: "NOBODY",
    label: "Nobody",
    description: "Disable @mention alerts across the platform.",
  },
];

function getInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function PrivacySettingsView() {
  const { user, isLoading: userLoading } = useCurrentUser();
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [savingField, setSavingField] = useState<string | null>(null);

  const blockedQuery = useBlockedUsers(page, Boolean(user));
  const blockMutation = useBlockUser();

  const handleToggle = async (
    field: "show_school_publicly" | "show_weak_subjects_publicly",
    nextValue: boolean
  ) => {
    setSavingField(field);
    try {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Please sign in to update privacy settings.");
      await updateCurrentUser({ [field]: nextValue }, token);
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("Privacy preference updated.");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update privacy setting.";
      toast.error(msg);
    } finally {
      setSavingField(null);
    }
  };

  const handleMentionPolicyChange = async (policy: MentionPolicy) => {
    if ((user?.allow_mentions_from ?? "EVERYONE") === policy) return;
    setSavingField("allow_mentions_from");
    try {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Please sign in to update privacy settings.");
      await updateCurrentUser({ allow_mentions_from: policy }, token);
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({
        queryKey: ["notifications", "preferences"],
      });
      toast.success("Mention reachability policy updated.");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update mention policy.";
      toast.error(msg);
    } finally {
      setSavingField(null);
    }
  };

  if (userLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 shadow-card">
        <p className="text-sm text-muted-foreground">
          Please sign in to manage your privacy and safety settings.
        </p>
      </div>
    );
  }

  const showSchool = user.show_school_publicly ?? true;
  const showWeakSubjects = user.show_weak_subjects_publicly ?? true;
  const currentMentionPolicy = user.allow_mentions_from ?? "EVERYONE";
  const blockedUsers = blockedQuery.data?.data ?? [];
  const meta = blockedQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Privacy &amp; Safety
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Control what appears on your public profile, who can @mention you, and manage blocked accounts.
        </p>
      </div>

      {/* Section 1: Profile Visibility */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <h3 className="font-heading text-base font-semibold text-foreground">
            Profile Visibility
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Choose which optional study details appear on your public profile. Moderators can still review accounts for safety.
          </p>
        </div>

        <div className="divide-y divide-border/70">
          <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
            <label
              htmlFor="privacy-show-school"
              className="min-w-0 flex-1 cursor-pointer space-y-0.5"
            >
              <span className="block text-sm font-medium text-foreground">
                Show school / institution publicly
              </span>
              <span className="block text-xs leading-relaxed text-muted-foreground">
                When off, your school name is hidden from peers and guests.
              </span>
            </label>
            <div className="flex min-h-[44px] items-center gap-2.5 shrink-0">
              {savingField === "show_school_publicly" && (
                <Loader2
                  className="size-3.5 animate-spin text-primary"
                  aria-hidden="true"
                />
              )}
              <Switch
                id="privacy-show-school"
                checked={showSchool}
                disabled={savingField !== null}
                onCheckedChange={(checked) =>
                  handleToggle("show_school_publicly", checked)
                }
                aria-label="Show school or institution publicly"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
            <label
              htmlFor="privacy-show-weak-subjects"
              className="min-w-0 flex-1 cursor-pointer space-y-0.5"
            >
              <span className="block text-sm font-medium text-foreground">
                Show &ldquo;Subjects to Improve&rdquo; publicly
              </span>
              <span className="block text-xs leading-relaxed text-muted-foreground">
                Hiding this publicly still keeps your personal{" "}
                <span className="font-medium text-foreground">
                  My Subjects &amp; Level
                </span>{" "}
                feed filter active.
              </span>
            </label>
            <div className="flex min-h-[44px] items-center gap-2.5 shrink-0">
              {savingField === "show_weak_subjects_publicly" && (
                <Loader2
                  className="size-3.5 animate-spin text-primary"
                  aria-hidden="true"
                />
              )}
              <Switch
                id="privacy-show-weak-subjects"
                checked={showWeakSubjects}
                disabled={savingField !== null}
                onCheckedChange={(checked) =>
                  handleToggle("show_weak_subjects_publicly", checked)
                }
                aria-label="Show subjects to improve publicly"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Mentions & Reachability */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-heading text-base font-semibold text-foreground">
              Mentions &amp; Reachability
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Choose who can trigger @mention notifications for you in posts, problems, solutions, and comments.
            </p>
          </div>
          {savingField === "allow_mentions_from" && (
            <Loader2
              className="size-4 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Mention reachability policy"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          {MENTION_POLICY_OPTIONS.map((opt) => {
            const active = currentMentionPolicy === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={savingField !== null}
                onClick={() => handleMentionPolicyChange(opt.value)}
                className={cn(
                  "flex min-h-[44px] flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  active
                    ? "border-primary bg-primary/[0.06] text-foreground"
                    : "border-border bg-background text-foreground hover:bg-muted/50"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-medium">{opt.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                      active
                        ? "border-primary bg-primary"
                        : "border-input bg-card"
                    )}
                  >
                    {active && (
                      <span className="size-1.5 rounded-full bg-primary-foreground" />
                    )}
                  </span>
                </div>
                <span className="text-xs leading-relaxed text-muted-foreground">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          <Link
            href="/settings/notifications"
            className="font-medium text-primary hover:underline"
          >
            Manage alert delivery &amp; Exam Focus DND in Notifications →
          </Link>
        </p>
      </section>

      {/* Section 3: Blocked Users */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-semibold text-foreground">
              Blocked Users
            </h3>
            {blockedUsers.length > 0 && (
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {meta?.total_count ?? blockedUsers.length}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Blocking removes follow connections in both directions, hides each other&apos;s posts, lessons, and search results, and prevents replies. Existing public Solve! solutions on shared past papers remain intact.
          </p>
        </div>

        {blockedQuery.isLoading ? (
          <div className="space-y-3 p-5 sm:p-6">
            <Skeleton className="h-14 rounded-lg" />
            <Skeleton className="h-14 rounded-lg" />
          </div>
        ) : blockedQuery.isError ? (
          <div className="px-5 py-8 text-center sm:px-6">
            <p className="text-sm text-muted-foreground">
              Could not load blocked users.
            </p>
          </div>
        ) : blockedUsers.length === 0 ? (
          <div className="px-5 py-10 text-center sm:px-6">
            <ShieldCheck
              className="mx-auto size-6 text-muted-foreground/70"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-sm font-medium text-foreground">
              No blocked accounts
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Accounts you block from a peer&apos;s profile will appear here if you decide to unblock them later.
            </p>
          </div>
        ) : (
          <div>
            <div className="divide-y divide-border/70">
              {blockedUsers.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="size-10 shrink-0 border border-border">
                      {item.profile_image_url && (
                        <AvatarImage src={item.profile_image_url} />
                      )}
                      <AvatarFallback>
                        {getInitials(item.display_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {item.display_name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{item.username} · Blocked {formatDate(item.blocked_at)}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={blockMutation.isPending}
                    onClick={() =>
                      blockMutation.mutate({ userId: item.id, isBlocking: false })
                    }
                    className="min-h-[44px] sm:min-h-[34px] shrink-0"
                  >
                    Unblock
                  </Button>
                </div>
              ))}
            </div>

            {(meta?.previous || meta?.next) && (
              <div className="flex items-center justify-between border-t border-border/70 bg-muted/20 px-5 py-3 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!meta.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] sm:min-h-[34px]"
                >
                  Previous
                </Button>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  Page {page}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!meta.next}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[44px] sm:min-h-[34px]"
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
