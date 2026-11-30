"use client";

import { Award, BookOpen, CheckCircle2, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SubjectProofItem, UserProfileStats } from "@/types/user";

interface SubjectProofStripProps {
  stats?: UserProfileStats;
  subjectProof?: SubjectProofItem[];
}

export function SubjectProofStrip({
  stats,
  subjectProof = [],
}: SubjectProofStripProps) {
  const solutionsCount = stats?.solutions_count ?? 0;
  const highConfCount = stats?.high_confidence_solutions_count ?? 0;
  const lessonsCount = stats?.lessons_published_count ?? 0;

  return (
    <section
      aria-label="Verified academic contributions"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-4 py-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MessageSquareText className="size-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-foreground">
              {solutionsCount}
            </p>
            <p className="text-xs text-muted-foreground">Solve! Solutions</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-4 py-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-foreground">
              {highConfCount}
            </p>
            <p className="text-xs text-muted-foreground">High-Confidence (80%+)</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-4 py-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <BookOpen className="size-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-foreground">
              {lessonsCount}
            </p>
            <p className="text-xs text-muted-foreground">Lessons Published</p>
          </div>
        </div>
      </div>

      {subjectProof.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Award className="size-3.5 text-primary" aria-hidden="true" />
            <span>Verified Contributions by Subject</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {subjectProof.map((item) => {
              const parts: string[] = [];
              if (item.solutions_count > 0) {
                parts.push(
                  `${item.solutions_count} ${item.solutions_count === 1 ? "solution" : "solutions"}`
                );
              }
              if (item.lessons_count > 0) {
                parts.push(
                  `${item.lessons_count} ${item.lessons_count === 1 ? "lesson" : "lessons"}`
                );
              }
              return (
                <Badge
                  key={item.subject_id}
                  variant="secondary"
                  className="py-1 px-3 gap-1.5 text-xs leading-relaxed"
                >
                  <span className="font-semibold text-foreground">
                    {item.subject_name}
                  </span>
                  <span className="text-muted-foreground">
                    · {parts.join(" · ")}
                  </span>
                </Badge>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

