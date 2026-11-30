"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, CheckCheck, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  useMarkAllNotificationsRead,
  useNotificationsPreview,
  useUnreadNotificationCount,
} from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";
import { NotificationItem } from "./notification-item";

export function NotificationBell() {
  const { user } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const prevCountRef = useRef<number | null>(null);

  const unreadQuery = useUnreadNotificationCount();
  const previewQuery = useNotificationsPreview(open);
  const markAllRead = useMarkAllNotificationsRead();

  const unreadCount = unreadQuery.data?.unread_count ?? 0;
  const hasModerationUnread = unreadQuery.data?.has_moderation_unread ?? false;
  const dndActive = unreadQuery.data?.dnd_active ?? false;

  useEffect(() => {
    if (prevCountRef.current !== null && unreadCount > prevCountRef.current) {
      setAnnouncement(
        `You have ${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}.`
      );
    }
    prevCountRef.current = unreadCount;
  }, [unreadCount]);

  if (!user) return null;

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);
  const items = previewQuery.data?.data ?? [];

  return (
    <>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          type="button"
          title={dndActive ? "Exam Focus DND active" : "Notifications"}
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread${dndActive ? ", Exam Focus DND active" : ""})`
              : dndActive
              ? "Notifications (Exam Focus DND active)"
              : "Notifications"
          }
          className={cn(
            "relative inline-flex size-11 md:size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            open && "bg-muted text-foreground"
          )}
        >
          {dndActive ? (
            <BellOff className="size-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          ) : (
            <Bell className="size-4" aria-hidden="true" />
          )}

          {unreadCount > 0 && (
            <span
              className={cn(
                "absolute top-1.5 right-1.5 md:top-1 md:right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none shadow-2xs",
                hasModerationUnread
                  ? "bg-destructive text-destructive-foreground"
                  : "bg-primary text-primary-foreground"
              )}
            >
              {badgeText}
            </span>
          )}
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={8}
          className="w-[calc(100vw-1.5rem)] max-w-96 p-0 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Notifications
              </h3>
              {dndActive && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  DND
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={unreadCount === 0 || markAllRead.isPending}
                onClick={() => markAllRead.mutate(undefined)}
                className="min-h-[36px] sm:min-h-0 gap-1 text-xs"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </Button>

              <Link
                href="/settings/notifications"
                onClick={() => setOpen(false)}
                aria-label="Notification settings"
                title="Notification settings"
                className="inline-flex size-9 sm:size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <Settings className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="max-h-[24rem] overflow-y-auto p-2 space-y-1.5">
            {previewQuery.isLoading ? (
              <div className="space-y-2 p-1">
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-16 rounded-xl" />
              </div>
            ) : previewQuery.isError ? (
              <div className="p-5 text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  Could not load notifications right now.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => previewQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            ) : items.length === 0 ? (
              <div className="py-8 px-4 text-center space-y-1">
                <p className="text-sm font-medium text-foreground">All caught up</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  New solutions, replies, mentions, and safety notices will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <NotificationItem
                  key={item.id}
                  notification={item}
                  compact
                  onNavigate={() => setOpen(false)}
                />
              ))
            )}
          </div>

          <div className="border-t border-border bg-muted/20 p-2 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-[40px] sm:min-h-[32px] w-full items-center justify-center rounded-lg text-xs font-semibold text-primary hover:bg-primary/5 transition-colors"
            >
              View all notifications
            </Link>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}

