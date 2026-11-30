"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth, useUser } from "@clerk/nextjs";
import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  Calendar,
  ExternalLink,
  Flag,
  GraduationCap,
  Languages,
  MoreHorizontal,
  School,
  Settings,
  ShieldAlert,
  ShieldBan,
  Sparkles,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { apiFetch, ApiError } from "@/services/api-client";
import { resolveClientAuth } from "@/lib/client-auth";
import type { UserPublic } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ContributorBadge } from "@/components/features/contributions/contributor-badge";
import { ReportModal } from "@/components/features/moderation/report-modal";
import { StaffUserQuickActions } from "@/components/features/moderation/staff-user-quick-actions";
import { MuteTargetButton } from "@/components/features/notifications/mute-target-button";
import { useAuthGate } from "@/components/features/auth/auth-gate-modal";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useLevels, useSubjects } from "@/hooks/use-metadata";
import { isAdminOrSuperAdmin, isStaffRole } from "@/types/user";
import { useContributionStats } from "@/hooks/use-contribution";
import { useBlockUser, useFollowUser } from "@/hooks/use-interactions";
import { ProfileSkeleton } from "../skeletons";
import { ProfileLessonsRail } from "./profile-lessons-rail";
import { ProfileActivityTabs } from "./profile-activity-tabs";
import { SubjectProofStrip } from "./subject-proof-strip";
import { FollowListModal } from "./follow-list-modal";
import { TierProgressBar } from "@/components/features/contributions/tier-progress-bar";
import { formatDate } from "@/lib/utils";

function getInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const LANGUAGE_LABELS: Record<string, string> = {
  EN: "English",
  MY: "Myanmar",
  BOTH: "English & Myanmar",
};

const SESSION_LABELS: Record<string, string> = {
  JANUARY: "January",
  FEB_MARCH: "Feb / March",
  MAY_JUNE: "May/June",
  OCT_NOV: "Oct/Nov",
  OTHERS: "Others",
};

export function UserProfileView({ userId }: { userId: string }) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);
  const { user: clerkUser } = useUser();
  const { user: appCurrentUser } = useCurrentUser();
  const { openAuthGate } = useAuthGate();
  const queryClient = useQueryClient();

  const [reportOpen, setReportOpen] = useState(false);
  const [followModalMode, setFollowModalMode] = useState<
    "followers" | "following" | null
  >(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const followMutation = useFollowUser();
  const blockMutation = useBlockUser();

  const { data: levels = [] } = useLevels();
  const { data: subjects = [] } = useSubjects();

  const {
    data: profile,
    isLoading,
    isError,
    error,
  } = useQuery<UserPublic>({
    queryKey: ["user", userId, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      const token = await getOptionalToken();
      return apiFetch<UserPublic>(
        `/users/${encodeURIComponent(userId)}/`,
        token || undefined
      );
    },
    staleTime: 5 * 60 * 1000,
    retry: (failureCount, err) => {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        return false;
      }
      return failureCount < 2;
    },
  });

  const resolvedUserId = profile?.id ?? "";
  const { data: stats } = useContributionStats(
    profile && !profile.is_blocked ? resolvedUserId : null
  );

  if (isLoading) return <ProfileSkeleton />;

  if (isError || !profile) {
    const apiErr = error instanceof ApiError ? error : null;
    const isBlockedErr = apiErr?.code === "USER_BLOCKED";
    return (
      <div className="max-w-3xl rounded-2xl border border-border bg-card p-8 text-center shadow-card">
        <ShieldBan className="mx-auto size-8 text-muted-foreground mb-3" />
        <h1 className="font-heading text-lg font-semibold text-foreground">
          {isBlockedErr ? "Profile unavailable" : "Could not load this profile"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isBlockedErr
            ? "This profile is not available."
            : "The user may not exist or could not be reached right now."}
        </p>
      </div>
    );
  }

  const isSelf =
    Boolean(appCurrentUser?.id && appCurrentUser.id === profile.id) ||
    Boolean(clerkUser?.id && clerkUser.id === profile.clerk_id);

  const handleActionSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ["user"] });
    queryClient.invalidateQueries({
      queryKey: ["contribution-stats", profile.id],
    });
  };

  if (profile.is_blocked && !isSelf) {
    return (
      <div className="max-w-3xl rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar className="size-16 ring-2 ring-muted shrink-0">
              {profile.profile_image_url && (
                <AvatarImage src={profile.profile_image_url} />
              )}
              <AvatarFallback>{getInitials(profile.display_name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="font-heading text-xl font-semibold text-foreground truncate leading-relaxed">
                {profile.display_name}
              </h1>
              {profile.username && (
                <p className="text-sm text-muted-foreground">
                  @{profile.username}
                </p>
              )}
            </div>
          </div>

          <Button
            variant="outline"
            disabled={blockMutation.isPending}
            onClick={() =>
              blockMutation.mutate({ userId: profile.id, isBlocking: false })
            }
            className="min-h-[44px] sm:min-h-0"
          >
            {blockMutation.isPending ? "Unblocking..." : "Unblock User"}
          </Button>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground flex items-center gap-2.5">
          <ShieldAlert className="size-4 shrink-0 text-foreground" />
          <span>
            You have blocked this user. Unblock them to view their profile, posts, and collections again.
          </span>
        </div>
      </div>
    );
  }

  const levelName = profile.level
    ? levels.find((l) => l.id === profile.level)?.name
    : null;
  const goodSubjectNames = profile.good_subjects
    ? profile.good_subjects
        .map((id) => subjects.find((s) => s.id === id)?.name)
        .filter(Boolean)
        .join(", ")
    : null;
  const weakSubjectNames = profile.weak_subjects
    ? profile.weak_subjects
        .map((id) => subjects.find((s) => s.id === id)?.name)
        .filter(Boolean)
        .join(", ")
    : null;

  const effectiveTier =
    stats?.contributor_tier ??
    profile.contributor_tier ??
    profile.reputation?.contributor_tier ??
    0;
  const effectivePoints =
    stats?.current_net_points ??
    profile.contribution_points ??
    profile.reputation?.contribution_points ??
    0;

  const followersCount = profile.followers_count ?? 0;
  const followingCount = profile.following_count ?? 0;
  const isStaffTarget = isStaffRole(profile.role);

  const examParts: string[] = [];
  if (profile.target_exam_session) {
    examParts.push(
      SESSION_LABELS[profile.target_exam_session] || profile.target_exam_session
    );
  }
  if (profile.target_exam_year) {
    examParts.push(String(profile.target_exam_year));
  }
  const examLabel = examParts.join(" ");

  const handleFollowClick = () => {
    if (!isAuthed) {
      openAuthGate({
        actionLabel: "follow learners and creators",
        description:
          "Sign up free or log in to follow learners, build your personalized feed, and connect with mentors.",
      });
      return;
    }
    followMutation.mutate({
      userId: profile.id,
      isFollowing: !profile.is_following,
    });
  };

  const handleBlockClick = () => {
    setMenuOpen(false);
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Block @${profile.username || profile.display_name}? This removes follows in both directions and hides their posts, lessons, and search results.`
      )
    ) {
      return;
    }
    blockMutation.mutate({ userId: profile.id, isBlocking: true });
  };

  return (
    <div className="max-w-5xl space-y-6">
      <article className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-card">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar className="size-20 sm:size-24 ring-4 ring-muted shrink-0">
            {profile.profile_image_url && (
              <AvatarImage src={profile.profile_image_url} />
            )}
            <AvatarFallback>{getInitials(profile.display_name)}</AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl leading-relaxed">
                    {profile.display_name}
                  </h1>
                  {isStaffTarget && <Badge variant="outline">{profile.role}</Badge>}
                  {profile.ban_status && profile.ban_status !== "ACTIVE" && (
                    <>
                      {profile.ban_status === "WARNING" && (
                        <Badge
                          variant="warning"
                          className="gap-1 font-semibold text-xs py-1"
                        >
                          <AlertTriangle className="size-3" />
                          Warning Active
                        </Badge>
                      )}
                      {profile.ban_status === "BANNED_24H" && (
                        <Badge
                          variant="destructive"
                          className="gap-1 font-semibold text-xs py-1"
                        >
                          <Ban className="size-3" />
                          24h Suspension
                        </Badge>
                      )}
                      {profile.ban_status === "BANNED_7D" && (
                        <Badge
                          variant="destructive"
                          className="gap-1 font-semibold text-xs py-1"
                        >
                          <Ban className="size-3" />
                          7-Day Suspension
                        </Badge>
                      )}
                      {profile.ban_status === "PERMANENT_BAN" && (
                        <Badge
                          variant="destructive"
                          className="gap-1 font-semibold text-xs py-1"
                        >
                          <ShieldBan className="size-3" />
                          Permanently Banned
                        </Badge>
                      )}
                    </>
                  )}
                  <ContributorBadge tier={effectiveTier} size="md" />
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
                    <Sparkles className="size-3.5" />
                    <span>{effectivePoints.toLocaleString()} Contribution Points</span>
                  </div>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  {profile.username && (
                    <span className="font-medium text-foreground/80">
                      @{profile.username}
                    </span>
                  )}
                  {profile.is_followed_by && !isSelf && (
                    <Badge variant="secondary" className="text-[11px] py-0.5 px-2">
                      {profile.is_following ? "Mutual" : "Follows you"}
                    </Badge>
                  )}
                  {profile.created_at && (
                    <span>Joined {formatDate(profile.created_at)}</span>
                  )}
                </div>

                {/* Clickable Social Counters */}
                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm">
                  <button
                    type="button"
                    onClick={() => setFollowModalMode("followers")}
                    className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-md px-1 -ml-1 hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-semibold text-foreground font-mono tabular-nums">
                      {followersCount}
                    </span>
                    <span className="text-muted-foreground">
                      {followersCount === 1 ? "Follower" : "Followers"}
                    </span>
                  </button>
                  <span className="text-border">·</span>
                  <button
                    type="button"
                    onClick={() => setFollowModalMode("following")}
                    className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-md px-1 hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-semibold text-foreground font-mono tabular-nums">
                      {followingCount}
                    </span>
                    <span className="text-muted-foreground">Following</span>
                  </button>
                </div>
              </div>

              {/* Staff Command Dock */}
              <StaffUserQuickActions
                user={{
                  id: profile.id,
                  display_name: profile.display_name,
                  email: profile.email,
                  role: profile.role,
                  ban_status: profile.ban_status,
                  ban_expires_at: profile.ban_expires_at,
                  contributor_tier: effectiveTier,
                  contribution_points: effectivePoints,
                  profile_image_url: profile.profile_image_url,
                }}
                variant="dock"
                onSuccess={handleActionSuccess}
              />
            </div>

            {profile.bio ? (
              <p className="mt-4 max-w-2xl text-foreground leading-relaxed whitespace-pre-line">
                {profile.bio}
              </p>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">No bio yet.</p>
            )}

            {/* Study Context Chips */}
            {(profile.preferred_language ||
              levelName ||
              profile.custom_level ||
              examLabel ||
              profile.school) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {profile.preferred_language && (
                  <Badge variant="outline" className="gap-1.5 py-1 px-2.5 text-xs">
                    <Languages className="size-3.5 text-primary" />
                    <span>
                      {LANGUAGE_LABELS[profile.preferred_language] ||
                        profile.preferred_language}
                    </span>
                  </Badge>
                )}
                {(levelName || profile.custom_level) && (
                  <Badge variant="outline" className="gap-1.5 py-1 px-2.5 text-xs leading-relaxed">
                    <GraduationCap className="size-3.5 text-primary" />
                    <span>{profile.custom_level || levelName}</span>
                  </Badge>
                )}
                {examLabel && (
                  <Badge variant="outline" className="gap-1.5 py-1 px-2.5 text-xs">
                    <Calendar className="size-3.5 text-primary" />
                    <span>Target: {examLabel}</span>
                  </Badge>
                )}
                {profile.school && (
                  <Badge variant="outline" className="gap-1.5 py-1 px-2.5 text-xs leading-relaxed">
                    <School className="size-3.5 text-primary" />
                    <span>{profile.school}</span>
                  </Badge>
                )}
              </div>
            )}

            {/* Self-declared subjects */}
            {(goodSubjectNames || weakSubjectNames) && (
              <div className="mt-4 flex flex-col gap-1.5 text-xs text-muted-foreground bg-muted/40 p-3.5 rounded-xl leading-relaxed">
                {goodSubjectNames && (
                  <p>
                    <span className="font-medium text-foreground">
                      Strong subjects:
                    </span>{" "}
                    {goodSubjectNames}
                  </p>
                )}
                {weakSubjectNames && (
                  <p>
                    <span className="font-medium text-foreground">
                      Studying / improving:
                    </span>{" "}
                    {weakSubjectNames}
                  </p>
                )}
              </div>
            )}

            {/* External Creator Links */}
            {profile.external_links && profile.external_links.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {profile.external_links.map((linkItem, idx) => (
                  <a
                    key={`${linkItem.url}-${idx}`}
                    href={linkItem.url}
                    target="_blank"
                    rel="noopener noreferrer ugc"
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors leading-relaxed"
                  >
                    <span>{linkItem.label}</span>
                    <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}

            {/* Action Dock */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {isSelf ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/settings/profile" />}
                    className="min-h-[44px] sm:min-h-0"
                  >
                    Edit Profile
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/settings/privacy" />}
                    className="min-h-[44px] sm:min-h-0 gap-1.5 text-muted-foreground"
                  >
                    <Settings className="size-3.5" />
                    <span>Privacy &amp; Safety</span>
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant={profile.is_following ? "outline" : "default"}
                    disabled={followMutation.isPending}
                    onClick={handleFollowClick}
                    className="min-h-[44px] sm:min-h-0 gap-1.5"
                  >
                    {profile.is_following ? (
                      <>
                        <UserCheck className="size-4" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="size-4" />
                        <span>Follow</span>
                      </>
                    )}
                  </Button>

                  {isAuthed && (
                    <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                      <PopoverTrigger
                        type="button"
                        aria-label="More profile actions"
                        className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MoreHorizontal className="size-4" />
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-56 p-1.5 space-y-0.5">
                        {profile.is_following && (
                          <MuteTargetButton
                            muteType="CREATOR"
                            targetId={profile.id}
                            variant="menu-item"
                            onCompleted={() => setMenuOpen(false)}
                          />
                        )}
                        {!isStaffTarget && (
                          <button
                            type="button"
                            onClick={handleBlockClick}
                            disabled={blockMutation.isPending}
                            className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                          >
                            <ShieldBan className="size-3.5" />
                            <span>
                              Block {profile.username ? `@${profile.username}` : "user"}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setReportOpen(true);
                          }}
                          className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                        >
                          <Flag className="size-3.5 text-muted-foreground" />
                          <span>Report profile</span>
                        </button>
                      </PopoverContent>
                    </Popover>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </article>

      {/* Stats & Verified Subject Proof */}
      <SubjectProofStrip
        stats={profile.stats}
        subjectProof={profile.subject_proof}
      />

      {/* Contributor Tier & Reputation Card */}
      <TierProgressBar
        tier={effectiveTier}
        points={effectivePoints}
        tierProgress={profile.reputation?.tier_progress}
      />

      <ProfileLessonsRail userId={profile.id} />
      <ProfileActivityTabs
        userId={profile.id}
        canViewLedger={isSelf || isAdminOrSuperAdmin(appCurrentUser?.role)}
      />

      <FollowListModal
        open={followModalMode !== null}
        onOpenChange={(open) => !open && setFollowModalMode(null)}
        userId={profile.id}
        displayName={profile.display_name}
        mode={followModalMode || "followers"}
        isSelf={isSelf}
      />

      {/* Global Report Modal for Profile */}
      <ReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetId={profile.id}
        targetType="USER"
        targetTitle={profile.display_name || "User Profile"}
      />
    </div>
  );
}
