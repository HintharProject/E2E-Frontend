"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/nextjs";
import { ForumFeed } from "@/components/features/forum-feed";
import { ProblemCard } from "@/components/features/problems/problem-card";
import { ContributionCard } from "@/components/features/users/contribution-card";
import { ContributionLedgerTable } from "@/components/features/contributions/contribution-ledger-table";
import { ProfileCollectionsTab } from "@/components/features/users/profile-collections-tab";
import { PostCardSkeleton, ProblemCardSkeleton } from "@/components/features/skeletons";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { useProblems } from "@/hooks/use-problems";
import { useUserContributions } from "@/hooks/use-user-contributions";
import { useContributionStats } from "@/hooks/use-contribution";
import { useDualStateFilter } from "@/hooks/use-dual-state-filter";
import { getActivityPoints, formatContributionPoints } from "@/lib/contribution-utils";
import { apiFetch, buildQueryString } from "@/services/api-client";
import { cn } from "@/lib/utils";
import type { Problem } from "@/types";

type ProfileTab = "posts" | "problems" | "contributions" | "collections" | "reputation";

const TABS: { id: ProfileTab; label: string; showPoints?: boolean }[] = [
  { id: "posts", label: "Posts", showPoints: true },
  { id: "problems", label: "Solve!", showPoints: true },
  { id: "contributions", label: "Solutions", showPoints: true },
  { id: "collections", label: "Collections", showPoints: false },
  { id: "reputation", label: "Ledger", showPoints: true },
];

function Timeline({ children }: { children: React.ReactNode }) {
  return <div className="relative space-y-4 border-l border-border pl-0">{children}</div>;
}

function ProblemsTimeline({ userId }: { userId: string }) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetching,
    status,
  } = useProblems({ authorId: userId });

  const rawProblems = data?.pages.flatMap((page) => page.data);

  const { displayItems: problems, isEmptyPending, isOptimistic } = useDualStateFilter<Problem>({
    items: rawProblems,
    isFetching,
    filterPredicate: (problem) => problem.author === userId,
    activeFiltersKey: userId,
  });

  if (status === "pending" || isEmptyPending) {
    return (
      <div className="space-y-4">
        <ProblemCardSkeleton />
        <ProblemCardSkeleton />
      </div>
    );
  }

  if (status === "error") {
    return (
      <EmptyState
        title="Could not load problems"
        description="Solve! problems from this user could not be loaded."
      />
    );
  }

  if (problems.length === 0) {
    return (
      <EmptyState
        title="No Solve! problems"
        description="Problems this user posted will show up in this timeline."
      />
    );
  }

  return (
    <Timeline>
      {problems.map((problem) => (
        <div key={problem.id} className="relative pl-6">
          <span className="absolute left-0 top-6 size-2.5 rounded-full bg-primary ring-4 ring-background" />
          <ProblemCard problem={problem} />
        </div>
      ))}
      {isOptimistic && (
        <div className="space-y-4 pt-2">
          <PostCardSkeleton />
        </div>
      )}
      {!isOptimistic && hasNextPage && (
        <div className="flex justify-center pt-2">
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
    </Timeline>
  );
}

function ContributionsTimeline({ userId }: { userId: string }) {
  const { data, isLoading, isError } = useUserContributions(userId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PostCardSkeleton />
        <PostCardSkeleton />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        title="Could not load contributions"
        description="Solutions this user wrote could not be loaded."
      />
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="No solutions yet"
        description="Solutions this user posted on Solve! problems will appear here."
      />
    );
  }

  return (
    <Timeline>
      {data.map((solution) => (
        <ContributionCard key={solution.id} solution={solution} />
      ))}
    </Timeline>
  );
}

export function ProfileActivityTabs({
  userId,
  canViewLedger = false,
}: {
  userId: string;
  canViewLedger?: boolean;
}) {
  const [tab, setTab] = useState<ProfileTab>("posts");
  const queryClient = useQueryClient();
  const { getToken } = useAuth();
  const { data: stats } = useContributionStats(userId);
  const activityPoints = getActivityPoints(stats);

  const visibleTabs = canViewLedger
    ? TABS
    : TABS.filter((item) => item.id !== "reputation");
  const activeTab: ProfileTab =
    tab === "reputation" && !canViewLedger ? "posts" : tab;

  const pointsMap: Partial<Record<ProfileTab, number>> = {
    posts: activityPoints.posts,
    problems: activityPoints.problems,
    contributions: activityPoints.solutions,
    reputation: stats?.current_net_points ?? 0,
  };

  const prefetch = async (next: ProfileTab) => {
    const token = await getToken();
    if (!token) return;
    if (next === "problems") {
      queryClient.prefetchInfiniteQuery({
        queryKey: ["problems", { authorId: userId }, "v2"],
        initialPageParam: 1,
        queryFn: async ({ pageParam = 1 }) => {
          const qs = buildQueryString({
            page: pageParam,
            expand: "attachments,author_details,subject_details,level_details",
          });
          const page = await apiFetch<{ data: { author: string }[]; meta: unknown }>(
            `/problems/${qs}`,
            token
          );
          return {
            data: page.data.filter((problem) => problem.author === userId),
            meta: page.meta,
          };
        },
      });
    }
    if (next === "contributions") {
      queryClient.prefetchQuery({ queryKey: ["contributions", userId] });
    }
  };

  return (
    <section className="mt-10">
      <nav aria-label="Profile activity sections" className="flex items-center gap-1.5 overflow-x-auto border-b border-border pb-2">
        {visibleTabs.map((item) => {
          const pts = pointsMap[item.id] ?? 0;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => prefetch(item.id)}
              onTouchStart={() => prefetch(item.id)}
              onClick={() => setTab(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-full min-h-[44px] md:min-h-0 px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                isActive
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>{item.label}</span>
              {item.showPoints && (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold transition-colors",
                    isActive
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-muted text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  {formatContributionPoints(pts)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-6">
        {activeTab === "posts" && (
          <div className="relative border-l border-border pl-6">
            <ForumFeed authorId={userId} />
          </div>
        )}
        {activeTab === "problems" && <ProblemsTimeline userId={userId} />}
        {activeTab === "contributions" && <ContributionsTimeline userId={userId} />}
        {activeTab === "collections" && <ProfileCollectionsTab userId={userId} />}
        {activeTab === "reputation" && canViewLedger && <ContributionLedgerTable userId={userId} />}
      </div>
    </section>
  );
}
