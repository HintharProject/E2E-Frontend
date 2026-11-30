"use client";

import Link from "next/link";
import { useState } from "react";
import { BellOff, Loader2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
  { mode: "24H", label: "24 hours" },
  { mode: "7D", label: "7 days" },
  { mode: "INDEFINITE", label: "Until turned off" },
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
    description:
      "Direct @username mentions in posts, problems, solutions, and comments.",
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
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const prefsQuery = useNotificationPreferences(Boolean(user));
  const updatePrefs = useUpdateNotificationPreferences();
  const mutesQuery = useNotificationMutes(mutesPage, Boolean(user));
  const deleteMute = useDeleteNotificationMute();

  if (userLoading || (user && prefsQuery.isLoading)) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 shadow-card">
        <p className="text-sm text-muted-foreground">
          Please sign in to manage your notification preferences.
        </p>
      </div>
    );
  }

  const prefs = prefsQuery.data;
  const mutes = mutesQuery.data?.data ?? [];
  const mutesMeta = mutesQuery.data?.meta;

  const handleDndChange = (mode: DndMode) => {
    if ((prefs?.dnd_mode ?? "OFF") === mode) return;
    setSavingKey("dnd_mode");
    updatePrefs.mutate(
      { dnd_mode: mode },
      { onSettled: () => setSavingKey(null) }
    );
  };

  const handleCategoryToggle = (key: CategoryToggleKey, checked: boolean) => {
    setSavingKey(key);
    updatePrefs.mutate(
      { [key]: checked },
      { onSettled: () => setSavingKey(null) }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Notifications
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pause alerts during exam prep, choose which updates reach your inbox, and manage muted threads or creators.
        </p>
      </div>

      {/* Section 1: Exam Focus / Do Not Disturb */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-heading text-base font-semibold text-foreground">
              Exam Focus (Do Not Disturb)
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Silence social, reply, mention, and helper alerts during study blocks or exam week. Suppressed alerts are not backlogged.
            </p>
          </div>
          {savingKey === "dnd_mode" && (
            <Loader2
              className="size-4 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Exam Focus Do Not Disturb duration"
          className="grid grid-cols-2 gap-1 rounded-lg border border-border/80 bg-secondary/70 p-1 sm:grid-cols-4"
        >
          {DND_OPTIONS.map((opt) => {
            const active = (prefs?.dnd_mode ?? "OFF") === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={updatePrefs.isPending}
                onClick={() => handleDndChange(opt.mode)}
                className={cn(
                  "inline-flex min-h-[40px] sm:min-h-[34px] items-center justify-center rounded-md border px-3 py-1.5 text-xs transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  active
                    ? "border-border/70 bg-card font-semibold text-foreground shadow-2xs"
                    : "border-transparent font-medium text-muted-foreground hover:bg-card/50 hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {prefs?.dnd_active && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
            <span className="font-medium">
              {prefs.dnd_until
                ? `Exam Focus active until ${new Date(prefs.dnd_until).toLocaleString()}.`
                : "Exam Focus is active until you turn it off."}
            </span>
            <button
              type="button"
              disabled={updatePrefs.isPending}
              onClick={() => handleDndChange("OFF")}
              className="font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer disabled:opacity-50"
            >
              Resume alerts
            </button>
          </div>
        )}
      </section>

      {/* Section 2: Notification Categories */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <h3 className="font-heading text-base font-semibold text-foreground">
            Notification Categories
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Choose which academic and community updates appear in your inbox.
          </p>
        </div>

        <div className="divide-y divide-border/70">
          {CATEGORY_CONTROLS.map((ctrl) => {
            const checked = Boolean(prefs?.[ctrl.key]);
            const isSavingThis = savingKey === ctrl.key && updatePrefs.isPending;
            return (
              <div
                key={ctrl.key}
                className="flex items-start justify-between gap-4 px-5 py-4 sm:px-6"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <label
                    htmlFor={`notif-toggle-${ctrl.key}`}
                    className="block text-sm font-medium text-foreground cursor-pointer"
                  >
                    {ctrl.title}
                  </label>
                  <p className="text-xs leading-relaxed text-muted-foreground">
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

                <div className="flex min-h-[44px] items-center gap-2.5 shrink-0">
                  {isSavingThis && (
                    <Loader2
                      className="size-3.5 animate-spin text-primary"
                      aria-hidden="true"
                    />
                  )}
                  <Switch
                    id={`notif-toggle-${ctrl.key}`}
                    checked={checked}
                    disabled={updatePrefs.isPending || !prefs}
                    onCheckedChange={(next) =>
                      handleCategoryToggle(ctrl.key, next)
                    }
                    aria-label={ctrl.title}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Locked Moderation & Safety Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/25 px-5 py-3.5 sm:px-6">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-foreground">
                Safety &amp; Moderation Notices
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Account warnings, suspensions, and content takedowns always deliver—even during Exam Focus DND.
              </p>
            </div>
          </div>
          <Badge variant="warning" className="shrink-0">
            Always on
          </Badge>
        </div>
      </section>

      {/* Section 3: Muted Threads & Creators */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-semibold text-foreground">
              Muted Threads &amp; Creators
            </h3>
            {mutes.length > 0 && (
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {mutesMeta?.total_count ?? mutes.length}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Muting a thread stops replies and mentions from that discussion. Muting a creator stops new lesson alerts without unfollowing them.
          </p>
        </div>

        {mutesQuery.isLoading ? (
          <div className="space-y-2.5 p-5 sm:p-6">
            <Skeleton className="h-14 rounded-lg" />
            <Skeleton className="h-14 rounded-lg" />
          </div>
        ) : mutesQuery.isError ? (
          <div className="px-5 py-8 text-center sm:px-6">
            <p className="text-sm text-muted-foreground">
              Could not load muted threads and creators.
            </p>
          </div>
        ) : mutes.length === 0 ? (
          <div className="px-5 py-10 text-center sm:px-6">
            <BellOff
              className="mx-auto size-6 text-muted-foreground/70"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-sm font-medium text-foreground">
              No muted threads or creators
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Threads or creators you mute from their page or from a notification menu will appear here.
            </p>
          </div>
        ) : (
          <div>
            <div className="divide-y divide-border/70">
              {mutes.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="shrink-0">
                        {muteTypeBadgeLabel(item.mute_type)}
                      </Badge>
                      <Link
                        href={item.target_url}
                        className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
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
                    className="min-h-[44px] sm:min-h-[34px] shrink-0"
                  >
                    Unmute
                  </Button>
                </div>
              ))}
            </div>

            {(mutesMeta?.previous || mutesMeta?.next) && (
              <div className="flex items-center justify-between border-t border-border/70 bg-muted/20 px-5 py-3 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!mutesMeta.previous}
                  onClick={() => setMutesPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] sm:min-h-[34px]"
                >
                  Previous
                </Button>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  Page {mutesPage}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!mutesMeta.next}
                  onClick={() => setMutesPage((p) => p + 1)}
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
