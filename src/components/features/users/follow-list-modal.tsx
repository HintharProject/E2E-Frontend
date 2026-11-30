"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Search, UserMinus, UserPlus, UserCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContributorBadge } from "@/components/features/contributions/contributor-badge";
import { useAuthGate } from "@/components/features/auth/auth-gate-modal";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useFollowersList, useFollowingList } from "@/hooks/use-user-social";
import { useFollowUser, useRemoveFollower } from "@/hooks/use-interactions";
import { Skeleton } from "@/components/ui/skeleton";

function getInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function FollowListModal({
  open,
  onOpenChange,
  userId,
  displayName,
  mode,
  isSelf,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  displayName: string;
  mode: "followers" | "following";
  isSelf: boolean;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const { user: currentUser } = useCurrentUser();
  const { requireAuth } = useAuthGate();
  const followMutation = useFollowUser();
  const removeFollowerMutation = useRemoveFollower();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSearch("");
      setDebouncedSearch("");
      setPage(1);
    }
    onOpenChange(nextOpen);
  };

  const followersQuery = useFollowersList(
    userId,
    debouncedSearch,
    page,
    open && mode === "followers"
  );
  const followingQuery = useFollowingList(
    userId,
    debouncedSearch,
    page,
    open && mode === "following"
  );

  const activeQuery = mode === "followers" ? followersQuery : followingQuery;
  const users = activeQuery.data?.data ?? [];
  const meta = activeQuery.data?.meta;

  const handleToggleFollow = (targetId: string, currentlyFollowing: boolean) => {
    requireAuth(
      () => {
        followMutation.mutate({
          userId: targetId,
          isFollowing: !currentlyFollowing,
        });
      },
      { actionLabel: "follow learners and creators" }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-lg max-h-[85vh] flex flex-col p-5 gap-4">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-semibold leading-relaxed">
            {mode === "followers" ? "Followers" : "Following"}
          </DialogTitle>
          <DialogDescription>
            {mode === "followers"
              ? `People following ${displayName}`
              : `People ${displayName} follows`}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or @username..."
            aria-label="Search users"
            className="pl-9 min-h-[44px] sm:min-h-0"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[200px] max-h-[50vh]">
          {activeQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
          ) : activeQuery.isError ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Could not load this list right now.
            </p>
          ) : users.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {debouncedSearch
                ? `No users matching "${debouncedSearch}".`
                : mode === "followers"
                  ? "No followers yet."
                  : "Not following anyone yet."}
            </p>
          ) : (
            users.map((item) => {
              const isItemSelf = currentUser?.id === item.id;
              const profileHref = item.username
                ? `/users/@${item.username}`
                : `/users/${item.id}`;

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-3"
                >
                  <Link
                    href={profileHref}
                    onClick={() => onOpenChange(false)}
                    className="flex items-center gap-3 min-w-0 flex-1 group"
                  >
                    <Avatar className="size-10 shrink-0 border border-border">
                      {item.profile_image_url && (
                        <AvatarImage src={item.profile_image_url} />
                      )}
                      <AvatarFallback>{getInitials(item.display_name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-foreground group-hover:text-primary truncate leading-relaxed">
                          {item.display_name}
                        </span>
                        <ContributorBadge tier={item.contributor_tier} size="sm" />
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {item.username && (
                          <span className="truncate">@{item.username}</span>
                        )}
                        {item.is_followed_by && (
                          <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                            Follows you
                          </Badge>
                        )}
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSelf && mode === "followers" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={removeFollowerMutation.isPending}
                        onClick={() => removeFollowerMutation.mutate(item.id)}
                        className="min-h-[44px] sm:min-h-0 text-xs text-muted-foreground hover:text-destructive"
                        title="Remove follower"
                      >
                        <UserMinus className="size-3.5 sm:mr-1" />
                        <span className="hidden sm:inline">Remove</span>
                      </Button>
                    )}

                    {!isItemSelf && (
                      <Button
                        type="button"
                        variant={item.is_following ? "outline" : "default"}
                        size="sm"
                        disabled={followMutation.isPending}
                        onClick={() =>
                          handleToggleFollow(item.id, item.is_following)
                        }
                        className="min-h-[44px] sm:min-h-0 text-xs gap-1"
                      >
                        {followMutation.isPending ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : item.is_following ? (
                          <UserCheck className="size-3.5" />
                        ) : (
                          <UserPlus className="size-3.5" />
                        )}
                        <span>{item.is_following ? "Following" : "Follow"}</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {(meta?.previous || meta?.next) && (
          <div className="flex items-center justify-between pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!meta.previous || activeQuery.isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] sm:min-h-0"
            >
              Previous
            </Button>
            <span className="text-xs text-muted-foreground font-mono tabular-nums">
              Page {page}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!meta.next || activeQuery.isFetching}
              onClick={() => setPage((p) => p + 1)}
              className="min-h-[44px] sm:min-h-0"
            >
              Next
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

