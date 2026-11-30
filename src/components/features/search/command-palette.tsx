"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  MessageSquare,
  Lightbulb,
  BookOpen,
  FileText,
  ThumbsUp,
  X,
  ArrowRight,
  CornerDownLeft,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";
import { ConfidenceBadge } from "@/components/features/problems/confidence-badge";
import { ContributorBadge } from "@/components/features/contributions/contributor-badge";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useUnifiedSearch } from "@/hooks/use-unified-search";
import { useUIStore } from "@/lib/store/ui-store";
import {
  SearchCategoryFilter,
  SearchPostItem,
  SearchProblemItem,
  SearchLessonItem,
  SearchResourceItem,
  SearchUserItem,
} from "@/types";
import { cn } from "@/lib/utils";

type NavigableItem =
  | { type: "post"; item: SearchPostItem; href: string }
  | { type: "problem"; item: SearchProblemItem; href: string }
  | { type: "lesson"; item: SearchLessonItem; href: string }
  | { type: "resource"; item: SearchResourceItem; href: string }
  | { type: "user"; item: SearchUserItem; href: string }
  | { type: "see_all"; query: string; href: string };

const SUGGESTIONS = [
  "Mechanics",
  "Newton's 2nd Law",
  "Kinematics",
  "Calculus",
  "Organic Chemistry",
  "Past Papers",
];

export function CommandPalette() {
  const router = useRouter();
  const { isCommandPaletteOpen, closeCommandPalette, toggleCommandPalette } = useUIStore();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<SearchCategoryFilter>("all");
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Global hotkey: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCommandPalette();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleCommandPalette]);

  // Focus input when opened & reset search
  useEffect(() => {
    if (isCommandPaletteOpen) {
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isCommandPaletteOpen]);

  // Unified search hook
  const { data, isLoading, isFetching } = useUnifiedSearch({
    query,
    limit: 4,
    type: activeCategory,
    enabled: isCommandPaletteOpen,
  });

  const posts = useMemo(() => data?.results.posts || [], [data?.results.posts]);
  const problems = useMemo(() => data?.results.problems || [], [data?.results.problems]);
  const lessons = useMemo(() => data?.results.lessons || [], [data?.results.lessons]);
  const resources = useMemo(() => data?.results.resources || [], [data?.results.resources]);
  const users = useMemo(() => data?.results.users || [], [data?.results.users]);

  // Build flattened list of navigable items for keyboard navigation
  const flatItems: NavigableItem[] = useMemo(() => {
    const items: NavigableItem[] = [];

    if (activeCategory === "all" || activeCategory === "posts") {
      posts.forEach((p) => items.push({ type: "post", item: p, href: `/posts/${p.id}` }));
    }
    if (activeCategory === "all" || activeCategory === "problems") {
      problems.forEach((p) => items.push({ type: "problem", item: p, href: `/problems/${p.id}` }));
    }
    if (activeCategory === "all" || activeCategory === "lessons") {
      lessons.forEach((l) => items.push({ type: "lesson", item: l, href: `/lessons/${l.id}` }));
    }
    if (activeCategory === "all" || activeCategory === "resources") {
      resources.forEach((r) => items.push({ type: "resource", item: r, href: `/train/${r.id}` }));
    }
    if (activeCategory === "all" || activeCategory === "users") {
      users.forEach((u) =>
        items.push({
          type: "user",
          item: u,
          href: u.username ? `/users/@${u.username}` : `/users/${u.id}`,
        })
      );
    }

    if (query.trim().length >= 2) {
      items.push({
        type: "see_all",
        query: query.trim(),
        href: `/search?q=${encodeURIComponent(query.trim())}${
          activeCategory !== "all" ? `&type=${activeCategory}` : ""
        }`,
      });
    }

    return items;
  }, [posts, problems, lessons, resources, users, query, activeCategory]);

  // Keep selected index in bounds
  useEffect(() => {
    if (selectedIndex >= flatItems.length) {
      setSelectedIndex(Math.max(0, flatItems.length - 1));
    }
  }, [flatItems.length, selectedIndex]);

  // Auto-scroll selected element into view
  useEffect(() => {
    if (!listRef.current) return;
    const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex]);

  const handleSelect = (item: NavigableItem) => {
    closeCommandPalette();
    router.push(item.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (flatItems.length > 0 ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        flatItems.length > 0 ? (prev - 1 + flatItems.length) % flatItems.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flatItems.length > 0 && flatItems[selectedIndex]) {
        handleSelect(flatItems[selectedIndex]);
      } else if (query.trim().length >= 2) {
        closeCommandPalette();
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeCommandPalette();
    }
  };

  const totalResults =
    (posts.length || 0) +
    (problems.length || 0) +
    (lessons.length || 0) +
    (resources.length || 0) +
    (users.length || 0);

  return (
    <Dialog open={isCommandPaletteOpen} onOpenChange={(open) => !open && closeCommandPalette()}>
      <DialogContent
        className="w-full max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden border border-border bg-card shadow-modal rounded-2xl"
        showCloseButton={false}
      >
        <div className="sr-only">
          <DialogTitle>Unified Command Palette</DialogTitle>
          <DialogDescription>Quickly search posts, problems, lessons, and exam papers</DialogDescription>
        </div>

        {/* Input Bar */}
        <div className="relative flex items-center border-b border-border px-4 py-3 bg-muted/30">
          <Search className="size-5 text-muted-foreground shrink-0 mr-3" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={isCommandPaletteOpen}
            aria-controls="command-palette-listbox"
            aria-activedescendant={
              flatItems.length > 0 && flatItems[selectedIndex]
                ? `command-palette-option-${selectedIndex}`
                : undefined
            }
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            aria-label="Search discussions, problems, lessons, and past papers"
            placeholder="Search discussions, problems, lessons, past papers..."
            className="w-full bg-transparent text-base sm:text-sm font-medium text-foreground placeholder:text-muted-foreground outline-none"
          />

          <div className="flex items-center gap-2 shrink-0 ml-2">
            {(isLoading || isFetching) && (
              <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            )}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear query"
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-[28px] md:min-w-[28px] rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer"
                title="Clear query"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground bg-muted border border-border rounded">
              ESC
            </kbd>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-border/60 bg-muted/20 overflow-x-auto text-xs">
          {(
            [
              { id: "all", label: "All" },
              { id: "posts", label: "Discussions" },
              { id: "problems", label: "Problems" },
              { id: "lessons", label: "Lessons" },
              { id: "resources", label: "Exam Papers" },
              { id: "users", label: "People" },
            ] as const
          ).map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setActiveCategory(cat.id);
                  setSelectedIndex(0);
                }}
                className={cn(
                  "rounded-full px-2.5 py-1 min-h-[36px] sm:min-h-0 font-semibold transition-colors cursor-pointer shrink-0",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Results Container */}
        <div
          id="command-palette-listbox"
          role="listbox"
          aria-label="Search results"
          ref={listRef}
          className="flex-1 overflow-y-auto max-h-[50vh] p-2 space-y-4 divide-y divide-border/40 focus:outline-none"
        >
          {/* State: Query too short */}
          {query.trim().length < 2 && (
            <div className="py-6 px-4 text-center">
              <div className="mx-auto size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-3">
                <Sparkles className="size-5" aria-hidden="true" />
              </div>
              <h4 className="text-sm font-semibold text-foreground">Global Unified Search</h4>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Type at least 2 characters to search across forum posts, community problems, lessons, and past papers.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">Suggested:</span>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setQuery(s);
                      setSelectedIndex(0);
                    }}
                    className="text-xs px-2.5 py-1 min-h-[36px] sm:min-h-0 rounded-full border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* State: No Results */}
          {query.trim().length >= 2 && !isLoading && totalResults === 0 && (
            <div className="py-8 px-4 text-center">
              <p className="text-sm font-semibold text-foreground">No results for &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-muted-foreground mt-1">
                Try searching for different keywords, syllabus codes (e.g. 9702), or explore the full catalog.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeCommandPalette();
                  router.push(`/search?q=${encodeURIComponent(query.trim())}`);
                }}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Go to Advanced Search Page <ArrowRight className="size-3.5" />
              </button>
            </div>
          )}

          {/* Section: Discussions */}
          {(activeCategory === "all" || activeCategory === "posts") && posts.length > 0 && (
            <div className="pt-2 first:pt-0">
              <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-chart-3">
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="size-3.5" /> Discussions ({posts.length})
                </span>
                <span className="text-[10px] font-normal text-muted-foreground">Posts</span>
              </div>
              <div className="space-y-1 mt-1">
                {posts.map((post) => {
                  const itemIndex = flatItems.findIndex(
                    (f) => f.type === "post" && (f.item as SearchPostItem).id === post.id
                  );
                  const isSelected = selectedIndex === itemIndex;

                  return (
                    <div
                      key={post.id}
                      id={`command-palette-option-${itemIndex}`}
                      role="option"
                      aria-selected={isSelected}
                      data-index={itemIndex}
                      onClick={() => handleSelect({ type: "post", item: post, href: `/posts/${post.id}` })}
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-left",
                        isSelected
                          ? "bg-primary/10 text-primary dark:bg-primary/20"
                          : "hover:bg-muted/60 text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Avatar className="size-6 shrink-0 border border-border">
                          {post.author?.image_url && <AvatarImage src={post.author.image_url} />}
                          <AvatarFallback className="text-[10px]">
                            {post.author?.display_name?.slice(0, 2).toUpperCase() || "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{post.title}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            <span>{post.author?.display_name || "Anonymous"}</span>
                            {post.subject && (
                              <span className="truncate max-w-[120px]">
                                • {post.subject.name}
                              </span>
                            )}
                            {post.level && <span>• {post.level.name}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-muted-foreground font-mono tabular-nums">
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="size-3" /> {post.vote_score}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="size-3" /> {post.comments_count}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section: Problems */}
          {(activeCategory === "all" || activeCategory === "problems") && problems.length > 0 && (
            <div className="pt-2 first:pt-0">
              <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-chart-3">
                <span className="flex items-center gap-1.5">
                  <Lightbulb className="size-3.5" /> Problems ({problems.length})
                </span>
                <span className="text-[10px] font-normal text-muted-foreground">Solve!</span>
              </div>
              <div className="space-y-1 mt-1">
                {problems.map((problem) => {
                  const itemIndex = flatItems.findIndex(
                    (f) => f.type === "problem" && (f.item as SearchProblemItem).id === problem.id
                  );
                  const isSelected = selectedIndex === itemIndex;

                  return (
                    <div
                      key={problem.id}
                      id={`command-palette-option-${itemIndex}`}
                      role="option"
                      aria-selected={isSelected}
                      data-index={itemIndex}
                      onClick={() =>
                        handleSelect({ type: "problem", item: problem, href: `/problems/${problem.id}` })
                      }
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-left",
                        isSelected
                          ? "bg-primary/10 text-primary dark:bg-primary/20"
                          : "hover:bg-muted/60 text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <Lightbulb className="size-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-medium truncate">{problem.title}</p>
                            <ConfidenceBadge
                              confidence={problem.resolution_confidence}
                              band={problem.confidence_band}
                              size="sm"
                              interactive={false}
                            />
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            {problem.subject && <span>{problem.subject.name}</span>}
                            {problem.level && <span>• {problem.level.name}</span>}
                            <span>• {problem.solutions_count} solutions</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted-foreground font-mono tabular-nums">
                        <ThumbsUp className="size-3" /> {problem.vote_score}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section: Lessons */}
          {(activeCategory === "all" || activeCategory === "lessons") && lessons.length > 0 && (
            <div className="pt-2 first:pt-0">
              <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-primary">
                <span className="flex items-center gap-1.5">
                  <BookOpen className="size-3.5" /> Lessons ({lessons.length})
                </span>
                <span className="text-[10px] font-normal text-muted-foreground">Study Guides</span>
              </div>
              <div className="space-y-1 mt-1">
                {lessons.map((lesson) => {
                  const itemIndex = flatItems.findIndex(
                    (f) => f.type === "lesson" && (f.item as SearchLessonItem).id === lesson.id
                  );
                  const isSelected = selectedIndex === itemIndex;

                  return (
                    <div
                      key={lesson.id}
                      id={`command-palette-option-${itemIndex}`}
                      role="option"
                      aria-selected={isSelected}
                      data-index={itemIndex}
                      onClick={() =>
                        handleSelect({ type: "lesson", item: lesson, href: `/lessons/${lesson.id}` })
                      }
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-left",
                        isSelected
                          ? "bg-primary/10 text-primary dark:bg-primary/20"
                          : "hover:bg-muted/60 text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <BookOpen className="size-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{lesson.title}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            <span>By {lesson.author?.display_name || "Educator"}</span>
                            {lesson.subject && <span>• {lesson.subject.name}</span>}
                            {lesson.level && <span>• {lesson.level.name}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted-foreground font-mono tabular-nums">
                        <ThumbsUp className="size-3" /> {lesson.vote_score}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section: Exam Papers */}
          {(activeCategory === "all" || activeCategory === "resources") && resources.length > 0 && (
            <div className="pt-2 first:pt-0">
              <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-warning">
                <span className="flex items-center gap-1.5">
                  <FileText className="size-3.5" /> Exam Papers ({resources.length})
                </span>
                <span className="text-[10px] font-normal text-muted-foreground">Train! Archive</span>
              </div>
              <div className="space-y-1 mt-1">
                {resources.map((resource) => {
                  const itemIndex = flatItems.findIndex(
                    (f) => f.type === "resource" && (f.item as SearchResourceItem).id === resource.id
                  );
                  const isSelected = selectedIndex === itemIndex;

                  return (
                    <div
                      key={resource.id}
                      id={`command-palette-option-${itemIndex}`}
                      role="option"
                      aria-selected={isSelected}
                      data-index={itemIndex}
                      onClick={() =>
                        handleSelect({ type: "resource", item: resource, href: `/train/${resource.id}` })
                      }
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-left",
                        isSelected
                          ? "bg-warning/15 text-warning"
                          : "hover:bg-muted/60 text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="size-6 rounded-md bg-warning/15 text-warning flex items-center justify-center shrink-0">
                          <FileText className="size-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{resource.file_name}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            {resource.year && <span>{resource.year}</span>}
                            {resource.session && <span>• {resource.session}</span>}
                            {resource.paper_type && <span>• {resource.paper_type}</span>}
                            {resource.paper_code && <span>• Component {resource.paper_code}</span>}
                            {resource.subject && <span>• {resource.subject.name}</span>}
                          </div>
                        </div>
                      </div>

                      <Badge
                        variant="warning"
                        className="text-[10px] shrink-0"
                      >
                        {resource.paper_type || "Paper"}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section: People */}
          {(activeCategory === "all" || activeCategory === "users") && users.length > 0 && (
            <div className="pt-2 first:pt-0">
              <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="size-3.5 text-primary" /> People ({users.length})
                </span>
                <span className="text-[10px] font-normal text-muted-foreground">Learners &amp; Mentors</span>
              </div>
              <div className="space-y-1 mt-1">
                {users.map((person) => {
                  const itemIndex = flatItems.findIndex(
                    (f) => f.type === "user" && (f.item as SearchUserItem).id === person.id
                  );
                  const isSelected = selectedIndex === itemIndex;
                  const href = person.username
                    ? `/users/@${person.username}`
                    : `/users/${person.id}`;

                  return (
                    <div
                      key={person.id}
                      id={`command-palette-option-${itemIndex}`}
                      role="option"
                      aria-selected={isSelected}
                      data-index={itemIndex}
                      onClick={() => handleSelect({ type: "user", item: person, href })}
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-left",
                        isSelected
                          ? "bg-primary/10 text-primary dark:bg-primary/20"
                          : "hover:bg-muted/60 text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Avatar className="size-6 shrink-0 border border-border">
                          {person.image_url && <AvatarImage src={person.image_url} />}
                          <AvatarFallback className="text-[10px]">
                            {person.display_name?.slice(0, 2).toUpperCase() || "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-medium truncate">{person.display_name}</p>
                            <ContributorBadge tier={person.contributor_tier} size="sm" />
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            {person.username && <span>@{person.username}</span>}
                            {person.level && <span>• {person.level.name}</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* See All in /search Option */}
          {query.trim().length >= 2 && (
            <div className="pt-2">
              {(() => {
                const seeAllIndex = flatItems.findIndex((f) => f.type === "see_all");
                const isSelected = selectedIndex === seeAllIndex;

                return (
                  <div
                    id={`command-palette-option-${seeAllIndex}`}
                    role="option"
                    aria-selected={isSelected}
                    data-index={seeAllIndex}
                    onClick={() =>
                      handleSelect({
                        type: "see_all",
                        query: query.trim(),
                        href: `/search?q=${encodeURIComponent(query.trim())}${
                          activeCategory !== "all" ? `&type=${activeCategory}` : ""
                        }`,
                      })
                    }
                    onMouseEnter={() => setSelectedIndex(seeAllIndex)}
                    className={cn(
                      "flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-colors text-xs font-semibold",
                      isSelected
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-muted/40 hover:bg-muted text-primary"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Search className="size-3.5" aria-hidden="true" /> See all results for &ldquo;{query}&rdquo; in
                      Advanced Search
                    </span>
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Footer Bar with Keyboard Shortcuts */}
        <div className="flex items-center justify-between border-t border-border px-4 py-2 bg-muted/30 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">
                ↓
              </kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border text-[10px] font-mono flex items-center">
                <CornerDownLeft className="size-2.5" aria-hidden="true" />
              </kbd>
              Open
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">
                ESC
              </kbd>
              Dismiss
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              closeCommandPalette();
              router.push(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search");
            }}
            className="hover:text-foreground transition-colors cursor-pointer font-medium"
          >
            Explore all in /search →
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
