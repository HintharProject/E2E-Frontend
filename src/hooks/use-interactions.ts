import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/services/api-client";
import { getMutationAuthToken } from "@/lib/client-auth";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";
import type { UserPublic } from "@/types";

export function useVotePost() {
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({ postId, value, voteWeight = 1 }: { postId: string; value: 1 | -1 | 0; voteWeight?: number }) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      if (value === 0) {
        await apiFetch(`/posts/${postId}/vote/`, token, { method: "DELETE" });
      } else {
        await apiFetch(`/posts/${postId}/vote/`, token, {
          method: "POST",
          body: JSON.stringify({ value }),
        });
      }
    },
    onMutate: async ({ postId, value, voteWeight = 1 }) => {
      await queryClient.cancelQueries({ queryKey: ["posts"] });
      await queryClient.cancelQueries({ queryKey: ["post", postId] });
      const previousPosts = queryClient.getQueryData(["posts"]);
      const previousPost = queryClient.getQueryData(["post", postId]);

      // Optimistically update lists (infinite query structure) – update both user_vote AND vote_count
      queryClient.setQueryData(["posts"], (old: any) => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            data: page.data.map((post: any) => {
              if (post.id !== postId) return post;
              const prevVote = post.user_vote ?? 0;
              let delta = 0;
              if (value === 0) {
                delta = -(prevVote * voteWeight);
              } else if (prevVote === 0) {
                delta = value * voteWeight;
              } else {
                delta = (value - prevVote) * voteWeight;
              }
              return { ...post, user_vote: value, vote_count: (post.vote_count ?? 0) + delta };
            }),
          }))
        };
      });

      // Optimistically update individual post if cached
      if (previousPost) {
        const prevVote = (previousPost as any)?.user_vote ?? 0;
        let delta = 0;
        if (value === 0) {
          delta = -(prevVote * voteWeight);
        } else if (prevVote === 0) {
          delta = value * voteWeight;
        } else {
          delta = (value - prevVote) * voteWeight;
        }
        queryClient.setQueryData(["post", postId], (old: any) => ({
          ...old,
          user_vote: value,
          vote_count: ((old?.vote_count) ?? 0) + delta,
        }));
      }

      return { previousPosts, previousPost };
    },
    onError: (err, newVote, context) => {
      if (context?.previousPosts) queryClient.setQueryData(["posts"], context.previousPosts);
      if (context?.previousPost) queryClient.setQueryData(["post", newVote.postId], context.previousPost);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["post"] });
    },
  });
}

export function useVoteLesson() {
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({ lessonId, value, voteWeight = 1 }: { lessonId: string; value: 1 | -1 | 0; voteWeight?: number }) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      if (value === 0) {
        await apiFetch(`/lessons/${lessonId}/vote/`, token, { method: "DELETE" });
      } else {
        await apiFetch(`/lessons/${lessonId}/vote/`, token, {
          method: "POST",
          body: JSON.stringify({ value }),
        });
      }
    },
    onMutate: async ({ lessonId, value, voteWeight = 1 }) => {
      await queryClient.cancelQueries({ queryKey: ["lessons"] });
      await queryClient.cancelQueries({ queryKey: ["lesson", lessonId] });
      const previousLessons = queryClient.getQueryData(["lessons"]);
      const previousLesson = queryClient.getQueryData(["lesson", lessonId]);

      // Optimistically update lists – update both user_vote AND vote_count
      queryClient.setQueryData(["lessons"], (old: any) => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            data: page.data.map((lesson: any) => {
              if (lesson.id !== lessonId) return lesson;
              const prevVote = lesson.user_vote ?? 0;
              let delta = 0;
              if (value === 0) {
                delta = -(prevVote * voteWeight);
              } else if (prevVote === 0) {
                delta = value * voteWeight;
              } else {
                delta = (value - prevVote) * voteWeight;
              }
              return { ...lesson, user_vote: value, vote_count: (lesson.vote_count ?? 0) + delta };
            }),
          }))
        };
      });

      // Optimistically update individual lesson if cached
      if (previousLesson) {
        const prevVote = (previousLesson as any)?.user_vote ?? 0;
        let delta = 0;
        if (value === 0) {
          delta = -(prevVote * voteWeight);
        } else if (prevVote === 0) {
          delta = value * voteWeight;
        } else {
          delta = (value - prevVote) * voteWeight;
        }
        queryClient.setQueryData(["lesson", lessonId], (old: any) => ({
          ...old,
          user_vote: value,
          vote_count: ((old?.vote_count) ?? 0) + delta,
        }));
      }

      return { previousLessons, previousLesson };
    },
    onError: (err, newVote, context) => {
      if (context?.previousLessons) queryClient.setQueryData(["lessons"], context.previousLessons);
      if (context?.previousLesson) queryClient.setQueryData(["lesson", newVote.lessonId], context.previousLesson);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["lessons"] });
      queryClient.invalidateQueries({ queryKey: ["lesson"] });
    },
  });
}

export function useFollowUser() {
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({
      userId,
      isFollowing,
    }: {
      userId: string;
      isFollowing: boolean;
    }) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      const encoded = encodeURIComponent(userId);
      if (isFollowing) {
        return apiFetch<{
          status: string;
          followers_count: number;
          following_count: number;
        }>(`/users/${encoded}/follow/`, token, { method: "POST" });
      } else {
        return apiFetch<{
          status: string;
          followers_count: number;
          following_count: number;
        }>(`/users/${encoded}/follow/`, token, { method: "DELETE" });
      }
    },
    onMutate: async ({ userId, isFollowing }) => {
      await queryClient.cancelQueries({ queryKey: ["user"] });
      const previousUserQueries = queryClient.getQueriesData({
        queryKey: ["user"],
      });
      const normTarget = userId.replace(/^@+/, "").toLowerCase();

      queryClient.setQueriesData<UserPublic | undefined>(
        { queryKey: ["user"] },
        (old) => {
          if (!old || typeof old !== "object") return old;
          const matches =
            old.id === userId ||
            (typeof old.username === "string" &&
              old.username.toLowerCase() === normTarget);
          if (!matches) return old;
          const currentFollowing = Boolean(old.is_following);
          const delta =
            currentFollowing === isFollowing ? 0 : isFollowing ? 1 : -1;
          return {
            ...old,
            is_following: isFollowing,
            followers_count: Math.max(0, (old.followers_count ?? 0) + delta),
          };
        }
      );

      return { previousUserQueries };
    },
    onError: (err: unknown, _variables, context) => {
      if (context?.previousUserQueries) {
        for (const [key, data] of context.previousUserQueries) {
          queryClient.setQueryData(key, data);
        }
      }
      toast.error(
        (err as { message?: string } | undefined)?.message ||
          "Could not update follow status."
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({ queryKey: ["followers"] });
      queryClient.invalidateQueries({ queryKey: ["following"] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["lessons"] });
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
  });
}

export function useBlockUser() {
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({
      userId,
      isBlocking,
    }: {
      userId: string;
      isBlocking: boolean;
    }) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      const encoded = encodeURIComponent(userId);
      if (isBlocking) {
        return apiFetch(`/users/${encoded}/block/`, token, { method: "POST" });
      } else {
        return apiFetch(`/users/${encoded}/block/`, token, {
          method: "DELETE",
        });
      }
    },
    onSuccess: (_data, variables) => {
      toast.success(variables.isBlocking ? "User blocked." : "User unblocked.");
    },
    onError: (err: unknown) => {
      toast.error(
        (err as { message?: string } | undefined)?.message ||
          "Could not update block status."
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({ queryKey: ["blocked-users"] });
      queryClient.invalidateQueries({ queryKey: ["followers"] });
      queryClient.invalidateQueries({ queryKey: ["following"] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["lessons"] });
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
  });
}

export function useRemoveFollower() {
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async (followerId: string) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      await apiFetch(`/users/me/followers/${followerId}/`, token, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      toast.success("Follower removed.");
    },
    onError: (err: unknown) => {
      toast.error(
        (err as { message?: string } | undefined)?.message ||
          "Could not remove follower."
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({ queryKey: ["followers"] });
      queryClient.invalidateQueries({ queryKey: ["following"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
  });
}

export function useReport() {
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({
      targetId,
      targetType,
      reason,
      notes,
    }: {
      targetId: string;
      targetType: "POST" | "LESSON" | "USER" | "PROBLEM" | "SOLUTION" | "COMMENT";
      reason?: string;
      notes?: string;
    }) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      
      const payload: Record<string, string> = {};
      if (targetType === "POST") payload.reported_post = targetId;
      else if (targetType === "LESSON") payload.reported_lesson = targetId;
      else if (targetType === "USER") payload.reported_user = targetId;
      else if (targetType === "PROBLEM") payload.reported_problem = targetId;
      else if (targetType === "SOLUTION") payload.reported_solution = targetId;
      else if (targetType === "COMMENT") payload.reported_comment = targetId;

      if (reason) payload.reason = reason;
      if (notes) payload.notes = notes;

      await apiFetch(`/reports/`, token, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
  });
}

export function useDeletePost() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId: string) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      await apiFetch(`/posts/${postId}/`, token, { method: "DELETE" });
    },
    onSuccess: (_data, postId) => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["post", postId] });
      queryClient.invalidateQueries({ queryKey: ["tag-content"] });
      queryClient.invalidateQueries({ queryKey: ["saved-session"] });
      queryClient.invalidateQueries({ queryKey: ["saved-sessions"] });
    },
  });
}

export function useDeleteLesson() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (lessonId: string) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      await apiFetch(`/lessons/${lessonId}/`, token, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lessons"] });
    },
  });
}

export function useUpdateLessonState() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ lessonId, state }: { lessonId: string; state: "DRAFT" | "PUBLISHED" | "ARCHIVED" }) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      await apiFetch(`/lessons/${lessonId}/`, token, {
        method: "PATCH",
        body: JSON.stringify({ state }),
      });
    },
    onMutate: async ({ lessonId, state }) => {
      await queryClient.cancelQueries({ queryKey: ["lessons"] });
      await queryClient.cancelQueries({ queryKey: ["lesson", lessonId] });

      const previousList = queryClient.getQueryData(["lessons"]);
      const previousDetail = queryClient.getQueryData(["lesson", lessonId]);

      queryClient.setQueryData(["lessons"], (old: any) => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            data: page.data.map((lesson: any) =>
              lesson.id === lessonId ? { ...lesson, state } : lesson
            ),
          })),
        };
      });

      if (previousDetail) {
        queryClient.setQueryData(["lesson", lessonId], (old: any) => ({ ...old, state }));
      }

      return { previousList, previousDetail };
    },
    onError: (_err, { lessonId }, context) => {
      if (context?.previousList) queryClient.setQueryData(["lessons"], context.previousList);
      if (context?.previousDetail) queryClient.setQueryData(["lesson", lessonId], context.previousDetail);
    },
    onSettled: (_data, _err, { lessonId }) => {
      queryClient.invalidateQueries({ queryKey: ["lessons"] });
      queryClient.invalidateQueries({ queryKey: ["lesson", lessonId] });
    },
  });
}

export function useVoteComment() {
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({ commentId, value }: { commentId: string; value: 1 | -1 | 0 }) => {
      const token = await getToken();
      if (!token) throw new Error("Unauthorized");
      if (value === 0) {
        await apiFetch(`/comments/${commentId}/vote/`, token, { method: "DELETE" });
      } else {
        await apiFetch(`/comments/${commentId}/vote/`, token, {
          method: "POST",
          body: JSON.stringify({ value }),
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["comments"] });
      queryClient.invalidateQueries({ queryKey: ["replies"] });
    },
  });
}
