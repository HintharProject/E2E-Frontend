"use client";

import Link from "next/link";
import { ArrowRight, Bookmark, FolderKanban } from "lucide-react";
import { useUserPublicCollections } from "@/hooks/use-user-social";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/utils";
import type { PublicCollectionCard } from "@/types";

function CollectionSection({
  title,
  icon,
  items,
  hrefPrefix,
  itemLabel,
}: {
  title: string;
  icon: React.ReactNode;
  items: PublicCollectionCard[];
  hrefPrefix: "/study-plans" | "/saved-sessions";
  itemLabel: string;
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
        {icon}
        <span>{title}</span>
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((col) => (
          <Link
            key={col.id}
            href={`${hrefPrefix}/${col.id}`}
            className="group flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition hover:border-primary/50 hover:shadow-card-hover"
          >
            <div className="space-y-2 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-heading text-sm font-semibold text-foreground group-hover:text-primary transition-colors leading-relaxed line-clamp-2">
                  {col.title}
                </h4>
                <Badge variant="outline" className="shrink-0 font-mono text-[11px] tabular-nums">
                  {col.items_count} {col.items_count === 1 ? itemLabel : `${itemLabel}s`}
                </Badge>
              </div>

              {col.preview_items.length > 0 && (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {col.preview_items.map((preview) => (
                    <li key={preview.id} className="truncate">
                      · {preview.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs text-muted-foreground">
              <span>Updated {formatDate(col.updated_at)}</span>
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                Open <ArrowRight className="size-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ProfileCollectionsTab({ userId }: { userId: string }) {
  const { data, isLoading, isError } = useUserPublicCollections(userId);

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        title="Could not load collections"
        description="Public study plans and saved sessions could not be loaded."
      />
    );
  }

  const studyPlans = data?.study_plans ?? [];
  const savedSessions = data?.saved_sessions ?? [];

  if (studyPlans.length === 0 && savedSessions.length === 0) {
    return (
      <EmptyState
        title="No public collections yet"
        description="Public study plans and saved sessions shared by this user will appear here."
      />
    );
  }

  return (
    <div className="space-y-8">
      <CollectionSection
        title="Public Study Plans"
        icon={<FolderKanban className="size-4 text-primary" />}
        items={studyPlans}
        hrefPrefix="/study-plans"
        itemLabel="item"
      />
      <CollectionSection
        title="Public Saved Sessions"
        icon={<Bookmark className="size-4 text-primary" />}
        items={savedSessions}
        hrefPrefix="/saved-sessions"
        itemLabel="item"
      />
    </div>
  );
}

