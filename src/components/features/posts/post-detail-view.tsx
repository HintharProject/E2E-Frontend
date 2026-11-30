"use client";

import { usePost } from "@/hooks/use-posts";
import Link from "next/link";
import { Lock, LogIn, UserPlus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { TagBadge } from "@/components/ui/tag-badge";
import { PageHeader } from "@/components/ui/page-header";
import { PostInteractions } from "@/components/features/posts/post-interactions";
import { PostComments } from "@/components/features/comments/post-comments";
import { PostAuthorActions } from "@/components/features/posts/post-author-actions";
import { MuteTargetButton } from "@/components/features/notifications/mute-target-button";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isContentAuthor } from "@/types/user";
import { useUser } from "@clerk/nextjs";
import { PostAttachment } from "@/components/features/posts/post-attachment";
import { PostExpirationBadge } from "@/components/features/posts/post-expiration-badge";
import dynamic from "next/dynamic";
const LessonMediaViewer = dynamic(() => import("@/components/features/lessons/lesson-media-viewer").then(mod => mod.LessonMediaViewer), {
  loading: () => <div className="aspect-video w-full rounded-xl bg-card border border-border animate-pulse"></div>,
  ssr: false
});
import { BaseDetailedCard } from "@/components/ui/base-card";
import { DetailedArticleSkeleton } from "@/components/features/skeletons";

function PostDetailSkeleton() {
  return <DetailedArticleSkeleton headerTopPadding followUp="comments" />;
}

export function PostDetailView({ postId }: { postId: string }) {
  const { data: post, isLoading, isError, error } = usePost(postId);
  const { user: clerkUser, isLoaded: clerkLoaded } = useUser();
  const { user } = useCurrentUser();

  if (isLoading) return <PostDetailSkeleton />;

  if (isError || !post) {
    const errorStatus = (error as { status?: number } | null)?.status;
    const isGuestAuthGate =
      clerkLoaded &&
      !clerkUser &&
      (errorStatus === 401 || errorStatus === 403 || !errorStatus);
    const encodedRedirect = encodeURIComponent(`/posts/${postId}`);

    if (isGuestAuthGate) {
      return (
        <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Sign in to view this post
            </h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Create a free account or log in to read full forum discussions and join the conversation.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Link
              href={`/sign-up?redirect_url=${encodedRedirect}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-1.5")}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Sign up free
            </Link>
            <Link
              href={`/sign-in?redirect_url=${encodedRedirect}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Log in
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-[60rem] py-12 text-center">
        <p className="text-muted-foreground">Could not load this post. It may have been deleted or you may not have access.</p>
      </div>
    );
  }

  const author = post.author_details;
  const subject = post.subject_details;
  const level = post.level_details;
  const tagNames = post.tags_data?.map(t => t.name) ?? [];
  const isAuthor = isContentAuthor(user || (clerkUser ? { clerk_id: clerkUser.id } : null), author, post.author);

  const isImageAttachment = post.attachment_url && /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(post.attachment_url);

  return (
    <div className="mx-auto max-w-[60rem] space-y-6">
      <PageHeader
        className="mb-0 border-b border-border pb-4"
        title={post.title}
        description={`Posted ${formatDate(post.created_at)}`}
        actions={
          user || isAuthor ? (
            <div className="flex flex-wrap items-center gap-2">
              {user && <MuteTargetButton muteType="POST" targetId={post.id} />}
              {isAuthor && <PostAuthorActions postId={post.id} />}
            </div>
          ) : undefined
        }
      />
      <BaseDetailedCard
        headerClassName="pt-3"
        author={author ? {
          id: author.id || "",
          display_name: author.display_name || "Unknown",
          profile_image_url: author.profile_image_url,
          contributor_tier: author.contributor_tier ?? (author as any)?.reputation?.contributor_tier ?? 0,
        } : undefined}
        badges={
          <>
            <Badge variant="default">{post.post_type}</Badge>
            {post.post_type !== "ANNOUNCEMENT" && (
              <PostExpirationBadge createdAt={post.created_at} />
            )}
            {subject ? <Badge variant="outline">{subject.name}</Badge> : null}
            {level ? <Badge variant="outline">{level.name}</Badge> : null}
            {tagNames.map((t) => (
              <TagBadge key={t} name={t} />
            ))}
          </>
        }
        body={post.body}
        mediaImages={
          isImageAttachment && post.attachment_url ? (
            <LessonMediaViewer
              imageAttachments={[{
                id: post.id,
                file_url: post.attachment_url,
                file_name: post.attachment_name || "Attachment",
                download_url: post.attachment_url,
                created_at: post.created_at,
              }]}
              youtubeUrl={null}
            />
          ) : undefined
        }
        fileAttachments={
          !isImageAttachment && post.attachment_url ? (
            <PostAttachment url={post.attachment_url} filename={post.attachment_name || "Attachment"} />
          ) : undefined
        }
        interactions={<PostInteractions post={post} />}
      />

      <PostComments
        postId={post.id}
        initialCount={post.comment_count ?? 0}
        isLocked={Boolean(post.is_locked)}
      />
    </div>
  );
}
