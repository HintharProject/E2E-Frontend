"use client";

import { useEffect, useRef, useCallback, useTransition } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import { useInfinitePosts } from "@/hooks/use-posts";
import { useAuthGate } from "@/components/features/auth/auth-gate-modal";
import { useDualStateFilter } from "@/hooks/use-dual-state-filter";
import { useFeedKeyboardNavigation } from "@/hooks/use-feed-keyboard-navigation";
import { FeedKeyboardHint } from "@/components/ui/base-card";
import { PostCard } from "./content-cards";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { PostCardSkeleton } from "./skeletons";
import { ColdStartNotice } from "@/components/layout/cold-start-notice";
import { TopmostScrollRefresh } from "@/components/ui/topmost-scroll-refresh";
import { ContentSortToggle } from "@/components/ui/content-sort-toggle";
import type { Post, ContentSortMode, TimeframeFilter } from "@/types";

export function ForumFeed({
  subjects = [],
  levels = [],
  postTypes = [],
  tagIds = [],
  feed,
  following = false,
  authorId,
  hideSort = false,
}: {
  subjects?: string[];
  levels?: string[];
  postTypes?: string[];
  tagIds?: string[];
  feed?: 'main' | 'announcement' | 'creator';
  following?: boolean;
  authorId?: string;
  hideSort?: boolean;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const { isSignedIn } = useAuthGate();

  const currentSort = (searchParams.get("sort") as ContentSortMode) || "default";
  const currentTimeframe = (searchParams.get("timeframe") as TimeframeFilter) || "all";

  const handleSortChange = (newSort: ContentSortMode) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newSort === "default") {
      params.delete("sort");
    } else {
      params.set("sort", newSort);
    }
    if (newSort !== "popular") {
      params.delete("timeframe");
    }
    const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    startTransition(() => {
      window.history.replaceState(null, "", newUrl);
    });
  };

  const handleTimeframeChange = (newTf: TimeframeFilter) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newTf === "all") {
      params.delete("timeframe");
    } else {
      params.set("timeframe", newTf);
    }
    const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    startTransition(() => {
      window.history.replaceState(null, "", newUrl);
    });
  };

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetching, status, error, refetch, isRefetching } =
    useInfinitePosts({
      subject: subjects.join(","),
      level: levels.join(","),
      type: postTypes.join(","),
      tags: tagIds.join(","),
      feed,
      following,
      authorId,
      sort: currentSort,
      timeframe: currentTimeframe,
    });

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: "400px" }
    );

    const currentRef = loadMoreRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const hasActiveFilters =
    subjects.length > 0 || levels.length > 0 || postTypes.length > 0 || tagIds.length > 0 || following;

  const activeFiltersKey = [
    subjects.join(","),
    levels.join(","),
    postTypes.join(","),
    tagIds.join(","),
    feed || "",
    following ? "following" : "",
    authorId || "",
  ].join("|");

  const filterPredicate = useCallback((post: Post) => {
    if (subjects.length > 0 && (!post.subject || !subjects.includes(post.subject))) return false;
    if (levels.length > 0 && (!post.level || !levels.includes(post.level))) return false;
    if (postTypes.length > 0 && !postTypes.includes(post.post_type)) return false;
    if (authorId && post.author !== authorId) return false;
    return true;
  }, [subjects, levels, postTypes, authorId]);

  const rawPosts = data?.pages.flatMap((page) => page.data);

  const { displayItems: posts, isOptimistic, isEmptyPending } = useDualStateFilter<Post>({
    items: rawPosts,
    isFetching,
    filterPredicate,
    activeFiltersKey,
  });

  useFeedKeyboardNavigation({
    containerRef: feedRef,
    enabled: status !== "pending" && !isEmptyPending && status !== "error" && posts.length > 0,
  });

  if (status === "pending" || isEmptyPending) {
    return (
      <div className="flex flex-col gap-4">
        <ColdStartNotice delayMs={3000} />
        <PostCardSkeleton />
        <PostCardSkeleton />
        <PostCardSkeleton />
      </div>
    );
  }

  if (status === "error") {
    const errStatus = (error as { status?: number } | null)?.status;
    if (!isSignedIn && (errStatus === 401 || errStatus === 403)) {
      return (
        <EmptyState
          title="Sign in to browse the Forum"
          description="Sign up free or log in to read peer discussions, announcements, and comment threads."
          action={
            <div className="flex items-center gap-2">
              <Button asChild size="sm">
                <Link href="/sign-up?redirect_url=%2Fforum" target="_blank" rel="noopener noreferrer">Sign up free</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/sign-in?redirect_url=%2Fforum" target="_blank" rel="noopener noreferrer">Log in</Link>
              </Button>
            </div>
          }
        />
      );
    }
    return (
      <EmptyState
        title="Error loading posts"
        description="Could not load the forum feed. Please try again."
      />
    );
  }

  if (posts.length === 0) {
    return (
      <EmptyState
        title={hasActiveFilters ? "No matching posts" : "No posts yet"}
        description={
          hasActiveFilters
            ? "Try clearing filters or picking different Subject, Level, Type, or Tag."
            : "Be the first to ask a question or share something useful."
        }
      />
    );
  }

  return (
    <TopmostScrollRefresh
      onRefresh={() => refetch()}
      isRefreshing={isRefetching}
      label="posts"
    >
      <div ref={feedRef} className="flex flex-col gap-4">
        {!hideSort ? (
          <div className="flex items-center justify-between pb-1">
            <ContentSortToggle
              sort={currentSort}
              timeframe={currentTimeframe}
              onSortChange={handleSortChange}
              onTimeframeChange={handleTimeframeChange}
            />
            <FeedKeyboardHint />
          </div>
        ) : (
          <FeedKeyboardHint />
        )}

        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}

        {isOptimistic && (
          <div className="flex flex-col gap-4 pt-2">
            <PostCardSkeleton />
          </div>
        )}

        {!isOptimistic && hasNextPage && (
          <div ref={loadMoreRef} className="mt-4 flex justify-center py-4">
            <Button
              variant="secondary"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="min-h-[44px] md:min-h-0"
            >
              {isFetchingNextPage ? "Loading more..." : "Load more"}
            </Button>
          </div>
        )}
      </div>
    </TopmostScrollRefresh>
  );
}
