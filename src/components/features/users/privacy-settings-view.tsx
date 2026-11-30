"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { AtSign, Eye, Loader2, ShieldBan, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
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
    description: "Disable @mention notifications across the platform.",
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
      const msg = err instanceof Error ? err.message : "Failed to update privacy setting.";
      toast.error(msg);
    } finally {
      setSavingField(null);
    }
  };

  const handleMentionPolicyChange = async (policy: MentionPolicy) => {
    setSavingField("allow_mentions_from");
    try {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Please sign in to update privacy settings.");
      await updateCurrentUser({ allow_mentions_from: policy }, token);
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "preferences"] });
      toast.success("Mention reachability policy updated.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update mention policy.";
      toast.error(msg);
    } finally {
      setSavingField(null);
    }
  };

  if (userLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-8">
        <p className="text-muted-foreground">
          Please sign in to manage your privacy and safety settings.
        </p>
      </div>
    );
  }

  const showSchool = user.show_school_publicly ?? true;
  const showWeakSubjects = user.show_weak_subjects_publicly ?? true;
  const blockedUsers = blockedQuery.data?.data ?? [];
  const meta = blockedQuery.data?.meta;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Card 1: Profile Visibility */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Eye className="size-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-base font-semibold text-foreground">
              Profile Visibility
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Control which optional details appear on your public profile. Platform moderators can still review accounts for safety.
            </p>
          </div>
        </div>

        <div className="divide-y divide-border/60">
          <label className="flex items-start justify-between gap-4 py-3.5 cursor-pointer">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground leading-relaxed">
                Show my school / institution on my public profile
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                When off, your school name is hidden from peers and guests.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 pt-0.5">
              {savingField === "show_school_publicly" && (
                <Loader2 className="size-3.5 animate-spin text-primary" />
              )}
              <input
                type="checkbox"
                checked={showSchool}
                disabled={savingField !== null}
                onChange={(e) =>
                  handleToggle("show_school_publicly", e.target.checked)
                }
                aria-label="Show my school or institution on my public profile"
                className="h-5 w-5 rounded border-border accent-primary cursor-pointer"
              />
            </div>
          </label>

          <label className="flex items-start justify-between gap-4 py-3.5 cursor-pointer">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground leading-relaxed">
                Show my &ldquo;Subjects to Improve&rdquo; on my public profile
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hiding this publicly still keeps your personal{" "}
                <span className="font-medium text-foreground">
                  &ldquo;My Subjects &amp; Level&rdquo;
                </span>{" "}
                feed filter working normally.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 pt-0.5">
              {savingField === "show_weak_subjects_publicly" && (
                <Loader2 className="size-3.5 animate-spin text-primary" />
              )}
              <input
                type="checkbox"
                checked={showWeakSubjects}
                disabled={savingField !== null}
                onChange={(e) =>
                  handleToggle("show_weak_subjects_publicly", e.target.checked)
                }
                aria-label="Show my subjects to improve on my public profile"
                className="h-5 w-5 rounded border-border accent-primary cursor-pointer"
              />
            </div>
          </label>
        </div>
      </section>

      {/* Card 2: Mentions & Reachability */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <AtSign className="size-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Mentions &amp; Reachability
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Choose who can trigger @mention notifications for you in posts, problems, solutions, and comments.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {MENTION_POLICY_OPTIONS.map((opt) => {
            const active = (user.allow_mentions_from ?? "EVERYONE") === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={savingField !== null}
                aria-pressed={active}
                onClick={() => handleMentionPolicyChange(opt.value)}
                className={cn(
                  "flex min-h-[44px] flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  active
                    ? "border-primary bg-primary/[0.06] text-foreground"
                    : "border-border bg-background text-foreground hover:bg-muted/50"
                )}
              >
                <span className="text-xs font-semibold">{opt.label}</span>
                <span className="text-[11px] text-muted-foreground leading-relaxed">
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

      {/* Card 3: Blocked Users */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <ShieldBan className="size-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Blocked Users
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Blocking removes follow connections in both directions, hides each other&apos;s posts, lessons, and search results, and prevents replies. Existing public Solve! solutions on shared past papers remain intact.
            </p>
          </div>
        </div>

        {blockedQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : blockedQuery.isError ? (
          <p className="text-sm text-muted-foreground">
            Could not load blocked users.
          </p>
        ) : blockedUsers.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No blocked users"
            description="Users you block from their profile will appear here if you ever want to unblock them."
          />
        ) : (
          <div className="space-y-2.5">
            {blockedUsers.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="size-10 shrink-0 border border-border">
                    {item.profile_image_url && (
                      <AvatarImage src={item.profile_image_url} />
                    )}
                    <AvatarFallback>{getInitials(item.display_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate leading-relaxed">
                      {item.display_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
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
                  className="min-h-[44px] sm:min-h-0 shrink-0"
                >
                  Unblock
                </Button>
              </div>
            ))}

            {(meta?.previous || meta?.next) && (
              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!meta.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] sm:min-h-0"
                >
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground font-mono">
                  Page {page}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!meta.next}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[44px] sm:min-h-0"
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

