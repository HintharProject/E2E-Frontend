"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bell,
  BellOff,
  Loader2,
  Moon,
  ShieldCheck,
  VolumeX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  useDeleteNotificationMute,
  useNotificationMutes,
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from "@/hooks/use-notifications";
import { cn, formatDate } from "@/lib/utils";
import type { DndMode, MuteType } from "@/types/notification";

const DND_OPTIONS: { mode: DndMode; label: string }[] = [
  { mode: "OFF", label: "Off" },
  { mode: "24H", label: "Pause 24h" },
  { mode: "7D", label: "Pause 7 days" },
  { mode: "INDEFINITE", label: "Until I turn it off" },
];

type CategoryToggleKey =
  | "notify_solve_and_replies"
  | "notify_mentions"
  | "notify_new_followers"
  | "notify_followed_lessons"
  | "notify_subject_helper";

const CATEGORY_CONTROLS: {
  key: CategoryToggleKey;
  title: string;
  description: string;
  hasPrivacyCrossLink?: boolean;
}[] = [
  {
    key: "notify_solve_and_replies",
    title: "Solve! & Replies",
    description:
      "New solutions on your problems, comments, replies, High Confidence milestones, and Tier-Up celebrations.",
  },
  {
    key: "notify_mentions",
    title: "Mentions",
    description: "Direct @username mentions in posts, problems, solutions, and comments.",
    hasPrivacyCrossLink: true,
  },
  {
    key: "notify_new_followers",
    title: "New Followers",
    description: "When learners follow your profile.",
  },
  {
    key: "notify_followed_lessons",
    title: "Followed Creators' Lessons",
    description: "When creators you follow publish a new lesson.",
  },
  {
    key: "notify_subject_helper",
    title: "Subject Helper Alerts",
    description:
      "Opt-in alerts for newly asked unanswered Solve! problems matching your Strong Subjects & Level (max 3/day).",
  },
];

function muteTypeBadgeLabel(muteType: MuteType): string {
  if (muteType === "POST") return "Post";
  if (muteType === "PROBLEM") return "Solve!";
  return "Creator";
}

export function NotificationSettingsView() {
  const { user, isLoading: userLoading } = useCurrentUser();
  const [mutesPage, setMutesPage] = useState(1);

  const prefsQuery = useNotificationPreferences(Boolean(user));
  const updatePrefs = useUpdateNotificationPreferences();
  const mutesQuery = useNotificationMutes(mutesPage, Boolean(user));
  const deleteMute = useDeleteNotificationMute();

  if (userLoading || (user && prefsQuery.isLoading)) {
    return (
      <div className="space-y-6 max-w-3xl">
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-8">
        <p className="text-muted-foreground">
          Please sign in to manage your notification preferences.
        </p>
      </div>
    );
  }

  const prefs = prefsQuery.data;
  const mutes = mutesQuery.data?.data ?? [];
  const mutesMeta = mutesQuery.data?.meta;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Card 1: Exam Focus / Do Not Disturb */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Moon className="size-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Exam Focus / Do Not Disturb
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Pause all social, reply, mention, and helper notifications during study blocks or exam week. Suppressed alerts are not backlogged. Account safety notices still deliver.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {DND_OPTIONS.map((opt) => {
            const active = (prefs?.dnd_mode ?? "OFF") === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                disabled={updatePrefs.isPending}
                onClick={() => updatePrefs.mutate({ dnd_mode: opt.mode })}
                className={cn(
                  "inline-flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                    : "border-border bg-background text-foreground hover:bg-muted"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {prefs?.dnd_active && (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
            {prefs.dnd_until
              ? `Exam Focus active until ${new Date(prefs.dnd_until).toLocaleString()}.`
              : "Exam Focus active until you turn it off."}
          </p>
        )}
      </section>

      {/* Card 2: Notification Categories */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Bell className="size-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-base font-semibold text-foreground">
              Notification Categories
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Choose which academic and community updates appear in your inbox.
            </p>
          </div>
        </div>

        <div className="divide-y divide-border/60">
          {CATEGORY_CONTROLS.map((ctrl) => {
            const checked = Boolean(prefs?.[ctrl.key]);
            return (
              <div
                key={ctrl.key}
                className="flex items-start justify-between gap-4 py-3.5"
              >
                <div className="space-y-1">
                  <label
                    htmlFor={`notif-toggle-${ctrl.key}`}
                    className="block text-sm font-medium text-foreground leading-relaxed cursor-pointer"
                  >
                    {ctrl.title}
                  </label>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {ctrl.description}
                  </p>
                  {ctrl.hasPrivacyCrossLink && (
                    <Link
                      href="/settings/privacy"
                      className="inline-block pt-0.5 text-xs font-medium text-primary hover:underline"
                    >
                      Control who can @mention you in Privacy &amp; Safety →
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 pt-0.5">
                  {updatePrefs.isPending && (
                    <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                  )}
                  <input
                    id={`notif-toggle-${ctrl.key}`}
                    type="checkbox"
                    checked={checked}
                    disabled={updatePrefs.isPending || !prefs}
                    onChange={(e) =>
                      updatePrefs.mutate({ [ctrl.key]: e.target.checked })
                    }
                    aria-label={ctrl.title}
                    className="h-5 w-5 rounded border-border accent-primary cursor-pointer"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Card 3: Safety & Moderation (Locked Always On) */}
      <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-heading text-base font-semibold text-foreground">
                Safety &amp; Moderation
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
                Account warnings, temporary or permanent suspensions, and content takedowns or restorations always deliver—even during Exam Focus DND—so you never miss critical account notices.
              </p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 shrink-0"
          >
            Always On
          </Badge>
        </div>
      </section>

      {/* Card 4: Muted Threads & Creators */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <VolumeX className="size-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Muted Threads &amp; Creators
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Muting a thread stops replies and mentions from that discussion. Muting a creator stops new lesson alerts without unfollowing them.
            </p>
          </div>
        </div>

        {mutesQuery.isLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : mutesQuery.isError ? (
          <p className="text-sm text-muted-foreground">
            Could not load muted threads and creators.
          </p>
        ) : mutes.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title="No muted threads or creators"
            description="Threads or creators you mute from their page or from a notification menu will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {mutes.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {muteTypeBadgeLabel(item.mute_type)}
                    </Badge>
                    <Link
                      href={item.target_url}
                      className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline leading-relaxed"
                    >
                      {item.target_label}
                    </Link>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Muted {formatDate(item.created_at)}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={deleteMute.isPending}
                  onClick={() => deleteMute.mutate(item.id)}
                  className="min-h-[44px] sm:min-h-0 shrink-0"
                >
                  Unmute
                </Button>
              </div>
            ))}

            {(mutesMeta?.previous || mutesMeta?.next) && (
              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!mutesMeta.previous}
                  onClick={() => setMutesPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] sm:min-h-0"
                >
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground font-mono">
                  Page {mutesPage}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!mutesMeta.next}
                  onClick={() => setMutesPage((p) => p + 1)}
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

