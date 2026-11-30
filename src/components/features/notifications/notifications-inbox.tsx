"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck, Loader2, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  useMarkAllNotificationsRead,
  useNotificationsInbox,
  useUnreadNotificationCount,
} from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";
import type { NotificationFilter } from "@/types/notification";
import { NotificationItem } from "./notification-item";

const FILTERS: { id: NotificationFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "mentions", label: "Mentions" },
  { id: "safety", label: "Safety" },
];

export function NotificationsInbox() {
  const { user, isLoading: userLoading } = useCurrentUser();
  const [filter, setFilter] = useState<NotificationFilter>("all");

  const unreadQuery = useUnreadNotificationCount();
  const inboxQuery = useNotificationsInbox(filter, Boolean(user));
  const markAllRead = useMarkAllNotificationsRead();

  if (userLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-14 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl py-12 text-center">
        <p className="text-muted-foreground">
          Please sign in to view your notifications.
        </p>
      </div>
    );
  }

  const items = inboxQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const unreadCount = unreadQuery.data?.unread_count ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Notifications"
        description="Stay updated on Solve! answers, discussion replies, mentions, and account safety notices."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={unreadCount === 0 || markAllRead.isPending}
              onClick={() => markAllRead.mutate(undefined)}
              className="min-h-[44px] sm:min-h-0 gap-1.5"
            >
              <CheckCheck className="size-4" aria-hidden="true" />
              <span>Mark all read</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/settings/notifications" />}
              className="min-h-[44px] sm:min-h-0 gap-1.5"
            >
              <Settings className="size-4" aria-hidden="true" />
              <span>Preferences</span>
            </Button>
          </div>
        }
      />

      {/* Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter notifications"
        className="flex flex-wrap items-center gap-2"
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={cn(
                "inline-flex min-h-[44px] md:min-h-[36px] items-center rounded-full border px-4 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Inbox List */}
      {inboxQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      ) : inboxQuery.isError ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            Could not load notifications right now.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inboxQuery.refetch()}
            className="min-h-[44px] sm:min-h-0"
          >
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={
            filter === "unread"
              ? "No unread notifications"
              : filter === "mentions"
              ? "No mentions yet"
              : filter === "safety"
              ? "No safety notices"
              : "You're all caught up"
          }
          description="When learners respond to your questions, mention you, or follow your work, updates will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <NotificationItem key={item.id} notification={item} />
          ))}

          {inboxQuery.hasNextPage && (
            <div className="pt-3 text-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={inboxQuery.isFetchingNextPage}
                onClick={() => inboxQuery.fetchNextPage()}
                className="min-h-[44px] sm:min-h-0 gap-2"
              >
                {inboxQuery.isFetchingNextPage && (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Load older notifications</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

