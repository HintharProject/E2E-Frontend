"use client";

import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  BellOff,
  Check,
  CheckCircle2,
  MoreHorizontal,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useCreateNotificationMute,
  useDeleteNotification,
  useMarkNotificationRead,
  useMarkNotificationUnread,
} from "@/hooks/use-notifications";
import { cn, formatDate } from "@/lib/utils";
import type { MuteType, NotificationItem as NotificationItemDTO } from "@/types/notification";

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

function getInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "L";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function resolveMuteOption(
  notification: NotificationItemDTO
): { muteType: MuteType; targetId: string; label: string } | null {
  if (notification.category === "MODERATION_SAFETY") return null;

  const meta = notification.metadata ?? {};
  const problemId =
    typeof meta.problem_id === "string"
      ? meta.problem_id
      : notification.target_type === "PROBLEM"
      ? notification.target_id
      : null;

  if (problemId) {
    return {
      muteType: "PROBLEM",
      targetId: problemId,
      label: "Mute this thread",
    };
  }

  const postId =
    typeof meta.post_id === "string"
      ? meta.post_id
      : notification.target_type === "POST"
      ? notification.target_id
      : null;

  if (postId) {
    return {
      muteType: "POST",
      targetId: postId,
      label: "Mute this thread",
    };
  }

  if (
    notification.event_type === "FOLLOWED_LESSON_PUBLISHED" &&
    notification.actor?.id
  ) {
    return {
      muteType: "CREATOR",
      targetId: notification.actor.id,
      label: `Mute alerts from @${notification.actor.username}`,
    };
  }

  return null;
}

interface NotificationItemProps {
  notification: NotificationItemDTO;
  compact?: boolean;
  onNavigate?: () => void;
}

export function NotificationItem({
  notification,
  compact = false,
  onNavigate,
}: NotificationItemProps) {
  const router = useRouter();
  const markRead = useMarkNotificationRead();
  const markUnread = useMarkNotificationUnread();
  const deleteNotif = useDeleteNotification();
  const createMute = useCreateNotificationMute();

  const isSafety = notification.category === "MODERATION_SAFETY";
  const isSevereSafety =
    notification.event_type === "MOD_BAN_APPLIED" ||
    notification.event_type === "MOD_CONTENT_TAKEN_DOWN";

  const muteOption = resolveMuteOption(notification);
  const timeSource = notification.updated_at || notification.created_at;

  const handleOpen = () => {
    if (!notification.is_read) {
      markRead.mutate(notification.id);
    }
    onNavigate?.();
    if (notification.action_url) {
      router.push(notification.action_url);
    }
  };

  const renderLeadingIcon = () => {
    if (isSafety) {
      return (
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border",
            isSevereSafety
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          )}
        >
          {isSevereSafety ? (
            <ShieldAlert className="size-4" aria-hidden="true" />
          ) : (
            <AlertTriangle className="size-4" aria-hidden="true" />
          )}
        </div>
      );
    }

    if (notification.event_type === "PROBLEM_HIGH_CONFIDENCE") {
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-4" aria-hidden="true" />
        </div>
      );
    }

    if (notification.event_type === "TIER_UP") {
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
          <Award className="size-4" aria-hidden="true" />
        </div>
      );
    }

    if (notification.event_type === "SUBJECT_UNANSWERED_PROBLEM") {
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
          <Sparkles className="size-4" aria-hidden="true" />
        </div>
      );
    }

    const actor = notification.actor;
    const fallbackName =
      actor?.display_name ??
      notification.recent_actors?.[0]?.display_name ??
      "A learner";

    return (
      <Avatar className="size-9 shrink-0 border border-border">
        {actor?.profile_image_url && (
          <AvatarImage src={actor.profile_image_url} alt={fallbackName} />
        )}
        <AvatarFallback className="text-xs font-semibold">
          {getInitials(fallbackName)}
        </AvatarFallback>
      </Avatar>
    );
  };

  return (
    <div
      className={cn(
        "group relative flex items-start gap-3 rounded-xl border transition-colors",
        compact ? "p-2.5" : "p-3.5 sm:p-4",
        isSafety
          ? isSevereSafety
            ? "border-destructive/40 bg-destructive/5 hover:bg-destructive/10"
            : "border-amber-500/40 bg-amber-500/5 hover:bg-amber-500/10"
          : notification.is_read
          ? "border-border/60 bg-card hover:bg-muted/40"
          : "border-primary/25 bg-primary/[0.04] hover:bg-primary/[0.07]"
      )}
    >
      <button
        type="button"
        onClick={handleOpen}
        className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
      >
        {renderLeadingIcon()}

        <div className="min-w-0 flex-1 space-y-0.5">
          <p
            className={cn(
              "text-sm leading-relaxed py-0.5 break-words",
              notification.is_read ? "font-medium text-foreground" : "font-semibold text-foreground"
            )}
          >
            {notification.title}
          </p>

          {notification.body_preview && (
            <p
              className={cn(
                "text-xs text-muted-foreground leading-relaxed py-0.5 break-words",
                compact ? "line-clamp-2" : "line-clamp-3"
              )}
            >
              {notification.body_preview}
            </p>
          )}

          <div className="flex items-center gap-2 pt-0.5">
            <span className="text-[11px] font-medium text-muted-foreground">
              {formatRelativeTime(timeSource)}
            </span>
            {isSafety && (
              <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                Safety Notice
              </span>
            )}
          </div>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        {!notification.is_read && (
          <span
            className={cn(
              "size-2 rounded-full shrink-0",
              isSafety ? "bg-amber-500" : "bg-primary"
            )}
            aria-label="Unread"
          />
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            aria-label="Notification actions"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex size-11 sm:size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 bg-popover p-1">
            {notification.is_read ? (
              <DropdownMenuItem
                onClick={() => markUnread.mutate(notification.id)}
                className="cursor-pointer py-2"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>Mark as unread</span>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onClick={() => markRead.mutate(notification.id)}
                className="cursor-pointer py-2"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>Mark as read</span>
              </DropdownMenuItem>
            )}

            {muteOption && (
              <DropdownMenuItem
                onClick={() =>
                  createMute.mutate({
                    mute_type: muteOption.muteType,
                    target_id: muteOption.targetId,
                  })
                }
                className="cursor-pointer py-2"
              >
                <BellOff className="size-3.5" aria-hidden="true" />
                <span className="truncate">{muteOption.label}</span>
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator />

            <DropdownMenuItem
              variant="destructive"
              onClick={() => deleteNotif.mutate(notification.id)}
              className="cursor-pointer py-2"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Dismiss</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

