import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, buildQueryString } from "@/services/api-client";
import { useAuth } from "@clerk/nextjs";
import { getMutationAuthToken, resolveClientAuth } from "@/lib/client-auth";
import { Problem, Solution, PaginatedResponse, DeduplicationResponse, ContentSortMode, TimeframeFilter, ConfidenceFilterValue, SolutionSortMode } from "@/types";

export interface ProblemFilters {
  subject?: string;
  level?: string;
  confidence?: ConfidenceFilterValue;
  origin?: string;
  ordering?: string;
  sort?: ContentSortMode;
  timeframe?: TimeframeFilter;
  feed_visibility?: string;
  authorId?: string;
  resource?: string;
  following?: boolean;
}

export function usePaperProblems(resourceId?: string) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["paperProblems", resourceId, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      if (!resourceId) return [];
      const token = await getOptionalToken();
      const qs = buildQueryString({
        resource: resourceId,
        feed_visibility: "all",
        expand: "attachments,author_details,subject_details,level_details,solutions",
      });
      const res = await apiFetch<PaginatedResponse<Problem>>(`/problems/${qs}`, token || undefined);
      return res.data || [];
    },
    enabled: !!resourceId,
  });
}

export function useProblems(filters: ProblemFilters = {}) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);
  const { authorId, following, ...otherFilters } = filters;
  const apiFilters = {
    ...otherFilters,
    ...(authorId ? { author: authorId } : {}),
    ...(following ? { following: "true" } : {}),
  };

  return useInfiniteQuery({
    queryKey: ["problems", filters, isAuthed ? "auth" : "guest", "v2"],
    queryFn: async ({ pageParam = 1 }) => {
      const token = await getOptionalToken();
      const qs = buildQueryString({
        ...apiFilters,
        page: pageParam,
        expand: "attachments,author_details,subject_details,level_details,resource",
      });
      return apiFetch<PaginatedResponse<Problem>>(`/problems/${qs}`, token || undefined);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.meta.next ? allPages.length + 1 : undefined;
    },
  });
}

export function useProblem(id: string) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["problem", id, isAuthed ? "auth" : "guest", "v2"],
    queryFn: async () => {
      const token = await getOptionalToken();
      return apiFetch<Problem>(
        `/problems/${id}/?expand=attachments,author_details,subject_details,level_details,resource`,
        token || undefined
      );
    },
    enabled: !!id,
  });
}

export function useSolution(id: string) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["solution", id, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      const token = await getOptionalToken();
      return apiFetch<Solution>(`/solutions/${id}/?expand=attachments,author_details`, token || undefined);
    },
    enabled: !!id,
  });
}

export function useSolutions(problemId: string, sort: SolutionSortMode = "score", enabled: boolean = true) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useInfiniteQuery({
    queryKey: ["solutions", problemId, sort, isAuthed ? "auth" : "guest"],
    queryFn: async ({ pageParam = 1 }) => {
      const token = await getOptionalToken();
      const qs = buildQueryString({
        page: pageParam,
        sort,
        expand: "attachments,author_details",
      });
      return apiFetch<PaginatedResponse<Solution>>(`/problems/${problemId}/solutions/${qs}`, token || undefined);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.meta.next ? allPages.length + 1 : undefined;
    },
    enabled: Boolean(problemId) && enabled,
  });
}

export function useProblemByPaper(resourceId?: string, questionNumber?: string) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["by-paper", resourceId, questionNumber, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      if (!resourceId || !questionNumber?.trim()) return null;
      const token = await getOptionalToken();
      const qs = buildQueryString({
        resource: resourceId,
        question: questionNumber.trim(),
      });
      return apiFetch<DeduplicationResponse>(`/problems/by-paper/${qs}`, token || undefined);
    },
    enabled: !!resourceId && !!questionNumber && questionNumber.trim().length > 0,
    staleTime: 30 * 1000,
  });
}

export interface CreateProblemPayload {
  origin: "USER_UPLOAD" | "PAST_PAPER";
  title?: string;
  body?: string;
  subject?: string;
  level?: string;
  source?: string;
  resource?: string;
  question_number?: string;
  is_feed_visible?: boolean;
  tags?: string[];
  uploaded_attachments?: Array<{ file_key: string; file_name: string }>;
}

export function useCreateProblem() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateProblemPayload) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      return apiFetch<Problem>("/problems/", token, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      if (variables.resource) {
        queryClient.invalidateQueries({ queryKey: ["paperProblems", variables.resource] });
        queryClient.invalidateQueries({ queryKey: ["by-paper", variables.resource] });
      }
    },
  });
}

export interface CreateSolutionPayload {
  problemId: string;
  body: string;
  video_url?: string | null;
  attachments?: Array<{ file_key: string; file_name: string }>;
}

export function useCreateSolution() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ problemId, ...payload }: CreateSolutionPayload) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      return apiFetch<Solution>(`/problems/${problemId}/solutions/`, token, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["solutions", variables.problemId] });
      queryClient.invalidateQueries({ queryKey: ["problem", variables.problemId] });
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      queryClient.invalidateQueries({ queryKey: ["paperProblems"] });
      queryClient.invalidateQueries({ queryKey: ["by-paper"] });
    },
  });
}


export function useVoteProblem() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ problemId, value }: { problemId: string; value: 1 | -1 | 0 }) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");

      if (value === 0) {
        return apiFetch(`/problems/${problemId}/vote/`, token, {
          method: "DELETE",
        });
      } else {
        return apiFetch(`/problems/${problemId}/vote/`, token, {
          method: "POST",
          body: JSON.stringify({ value }),
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      queryClient.invalidateQueries({ queryKey: ["problem"] });
    },
  });
}

export function useDeleteProblem() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (args: string | { problemId: string; reason?: string }) => {
      const problemId = typeof args === "string" ? args : args.problemId;
      const reason = typeof args === "object" ? args.reason : undefined;
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      return apiFetch(`/problems/${problemId}/`, token, {
        method: "DELETE",
        body: reason ? JSON.stringify({ reason }) : undefined,
      });
    },
    onSuccess: (_data, args) => {
      const problemId = typeof args === "string" ? args : args.problemId;
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      queryClient.invalidateQueries({ queryKey: ["problem", problemId] });
      queryClient.invalidateQueries({ queryKey: ["paperProblems"] });
      queryClient.invalidateQueries({ queryKey: ["by-paper"] });
      queryClient.invalidateQueries({ queryKey: ["tag-content"] });
      queryClient.invalidateQueries({ queryKey: ["saved-session"] });
      queryClient.invalidateQueries({ queryKey: ["saved-sessions"] });
    },
  });
}

export function useDeleteSolution() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (solutionId: string) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Unauthorized");
      return apiFetch(`/solutions/${solutionId}/`, token, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["solutions"] });
      queryClient.invalidateQueries({ queryKey: ["problem"] });
      queryClient.invalidateQueries({ queryKey: ["problems"] });
      queryClient.invalidateQueries({ queryKey: ["paperProblems"] });
      queryClient.invalidateQueries({ queryKey: ["by-paper"] });
    },
  });
}

