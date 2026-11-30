"use client";

import { useAuth } from "@clerk/nextjs";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/use-current-user";
import { getMutationAuthToken, resolveClientAuth } from "@/lib/client-auth";
import {
  createNotificationMute,
  deleteNotification,
  deleteNotificationMute,
  deleteNotificationMuteByTarget,
  fetchNotificationMutes,
  fetchNotificationPreferences,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
  updateNotificationPreferences,
} from "@/services/notification-service";
import type {
  MuteType,
  NotificationCategory,
  NotificationFilter,
  NotificationItem,
  NotificationMutesPageResponse,
  NotificationPreferences,
  NotificationPreferencesPatchPayload,
  NotificationsPageResponse,
  UnreadCountResponse,
} from "@/types/notification";

export const notificationKeys = {
  all: ["notifications"] as const,
  unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
  preview: () => [...notificationKeys.all, "preview"] as const,
  inbox: (filter: NotificationFilter) => [...notificationKeys.all, "inbox", filter] as const,
  preferences: () => [...notificationKeys.all, "preferences"] as const,
  mutes: (page?: number) =>
    page !== undefined
      ? ([...notificationKeys.all, "mutes", page] as const)
      : ([...notificationKeys.all, "mutes"] as const),
  mutesLookup: () => [...notificationKeys.all, "mutes", "lookup"] as const,
};

function updateItemInPages(
  oldData: InfiniteData<NotificationsPageResponse> | undefined,
  notificationId: string,
  updater: (item: NotificationItem) => NotificationItem | null
): InfiniteData<NotificationsPageResponse> | undefined {
  if (!oldData) return oldData;
  return {
    ...oldData,
    pages: oldData.pages.map((page) => ({
      ...page,
      data: page.data
        .map((item) => (item.id === notificationId ? updater(item) : item))
        .filter((item): item is NotificationItem => item !== null),
    })),
  };
}

export function useUnreadNotificationCount() {
  const { user } = useCurrentUser();
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery<UnreadCountResponse>({
    queryKey: notificationKeys.unreadCount(),
    queryFn: async () => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Authentication required");
      return fetchUnreadNotificationCount(token);
    },
    enabled: Boolean(user) && isAuthed,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useNotificationsPreview(enabled: boolean) {
  const { user } = useCurrentUser();
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery<NotificationsPageResponse>({
    queryKey: notificationKeys.preview(),
    queryFn: async () => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Authentication required");
      return fetchNotifications({ filter: "all", page: 1, limit: 8 }, token);
    },
    enabled: Boolean(user) && isAuthed && enabled,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useNotificationsInbox(filter: NotificationFilter, enabled = true) {
  const { user } = useCurrentUser();
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useInfiniteQuery<NotificationsPageResponse>({
    queryKey: notificationKeys.inbox(filter),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Authentication required");
      return fetchNotifications(
        { filter, page: Number(pageParam) || 1, limit: 20 },
        token
      );
    },
    getNextPageParam: (lastPage) => {
      if (!lastPage.meta?.next) return undefined;
      return (lastPage.meta.page ?? 1) + 1;
    },
    enabled: Boolean(user) && isAuthed && enabled,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useMarkNotificationRead() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return markNotificationRead(notificationId, token);
    },
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prevUnread = queryClient.getQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount()
      );
      const prevPreview = queryClient.getQueryData<NotificationsPageResponse>(
        notificationKeys.preview()
      );

      let wasUnread = false;
      let wasModeration = false;
      const checkItem = (item?: NotificationItem) => {
        if (item && item.id === notificationId && !item.is_read) {
          wasUnread = true;
          wasModeration = item.category === "MODERATION_SAFETY";
        }
      };

      prevPreview?.data.forEach(checkItem);

      queryClient.setQueriesData<InfiniteData<NotificationsPageResponse>>(
        { queryKey: [...notificationKeys.all, "inbox"] },
        (old) => {
          old?.pages.forEach((p) => p.data.forEach(checkItem));
          return updateItemInPages(old, notificationId, (item) => ({
            ...item,
            is_read: true,
            read_at: item.read_at ?? new Date().toISOString(),
          }));
        }
      );

      if (prevPreview) {
        queryClient.setQueryData<NotificationsPageResponse>(notificationKeys.preview(), {
          ...prevPreview,
          data: prevPreview.data.map((item) =>
            item.id === notificationId
              ? { ...item, is_read: true, read_at: item.read_at ?? new Date().toISOString() }
              : item
          ),
        });
      }

      if (prevUnread && wasUnread) {
        queryClient.setQueryData<UnreadCountResponse>(notificationKeys.unreadCount(), {
          ...prevUnread,
          unread_count: Math.max(0, prevUnread.unread_count - 1),
          has_moderation_unread: wasModeration ? false : prevUnread.has_moderation_unread,
        });
      }

      return { prevUnread, prevPreview };
    },
    onError: (_err, _id, context) => {
      if (context?.prevUnread) {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.prevUnread);
      }
      if (context?.prevPreview) {
        queryClient.setQueryData(notificationKeys.preview(), context.prevPreview);
      }
      toast.error("Could not mark notification as read.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkNotificationUnread() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return markNotificationUnread(notificationId, token);
    },
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prevUnread = queryClient.getQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount()
      );

      let wasRead = false;
      queryClient.setQueriesData<InfiniteData<NotificationsPageResponse>>(
        { queryKey: [...notificationKeys.all, "inbox"] },
        (old) => {
          old?.pages.forEach((p) =>
            p.data.forEach((item) => {
              if (item.id === notificationId && item.is_read) wasRead = true;
            })
          );
          return updateItemInPages(old, notificationId, (item) => ({
            ...item,
            is_read: false,
            read_at: null,
          }));
        }
      );

      if (prevUnread && wasRead) {
        queryClient.setQueryData<UnreadCountResponse>(notificationKeys.unreadCount(), {
          ...prevUnread,
          unread_count: prevUnread.unread_count + 1,
        });
      }

      return { prevUnread };
    },
    onError: (_err, _id, context) => {
      if (context?.prevUnread) {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.prevUnread);
      }
      toast.error("Could not mark notification as unread.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (category?: NotificationCategory) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return markAllNotificationsRead(token, category);
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prevUnread = queryClient.getQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount()
      );
      if (prevUnread) {
        queryClient.setQueryData<UnreadCountResponse>(notificationKeys.unreadCount(), {
          ...prevUnread,
          unread_count: 0,
          has_moderation_unread: false,
        });
      }
      const nowIso = new Date().toISOString();
      queryClient.setQueriesData<NotificationsPageResponse>(
        { queryKey: notificationKeys.preview() },
        (old) =>
          old
            ? {
                ...old,
                data: old.data.map((item) => ({
                  ...item,
                  is_read: true,
                  read_at: item.read_at ?? nowIso,
                })),
              }
            : old
      );
      queryClient.setQueriesData<InfiniteData<NotificationsPageResponse>>(
        { queryKey: [...notificationKeys.all, "inbox"] },
        (old) =>
          old
            ? {
                ...old,
                pages: old.pages.map((p) => ({
                  ...p,
                  data: p.data.map((item) => ({
                    ...item,
                    is_read: true,
                    read_at: item.read_at ?? nowIso,
                  })),
                })),
              }
            : old
      );
      return { prevUnread };
    },
    onError: (_err, _cat, context) => {
      if (context?.prevUnread) {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.prevUnread);
      }
      toast.error("Failed to mark all notifications as read.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useDeleteNotification() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return deleteNotification(notificationId, token);
    },
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prevUnread = queryClient.getQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount()
      );
      let wasUnread = false;

      queryClient.setQueriesData<InfiniteData<NotificationsPageResponse>>(
        { queryKey: [...notificationKeys.all, "inbox"] },
        (old) => {
          old?.pages.forEach((p) =>
            p.data.forEach((item) => {
              if (item.id === notificationId && !item.is_read) wasUnread = true;
            })
          );
          return updateItemInPages(old, notificationId, () => null);
        }
      );

      queryClient.setQueriesData<NotificationsPageResponse>(
        { queryKey: notificationKeys.preview() },
        (old) => {
          if (!old) return old;
          const target = old.data.find((i) => i.id === notificationId);
          if (target && !target.is_read) wasUnread = true;
          return {
            ...old,
            data: old.data.filter((i) => i.id !== notificationId),
          };
        }
      );

      if (prevUnread && wasUnread) {
        queryClient.setQueryData<UnreadCountResponse>(notificationKeys.unreadCount(), {
          ...prevUnread,
          unread_count: Math.max(0, prevUnread.unread_count - 1),
        });
      }
      return { prevUnread };
    },
    onError: (_err, _id, context) => {
      if (context?.prevUnread) {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.prevUnread);
      }
      toast.error("Failed to dismiss notification.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useNotificationPreferences(enabled = true) {
  const { user } = useCurrentUser();
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery<NotificationPreferences>({
    queryKey: notificationKeys.preferences(),
    queryFn: async () => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Authentication required");
      return fetchNotificationPreferences(token);
    },
    enabled: Boolean(user) && isAuthed && enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useUpdateNotificationPreferences() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: NotificationPreferencesPatchPayload) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return updateNotificationPreferences(payload, token);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(notificationKeys.preferences(), updated);
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      toast.success("Notification preferences updated.");
    },
    onError: (err) => {
      const msg =
        err instanceof Error ? err.message : "Failed to update notification preferences.";
      toast.error(msg);
    },
  });
}

export function useNotificationMutes(page = 1, enabled = true) {
  const { user } = useCurrentUser();
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery<NotificationMutesPageResponse>({
    queryKey: notificationKeys.mutes(page),
    queryFn: async () => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Authentication required");
      return fetchNotificationMutes({ page, limit: 20 }, token);
    },
    enabled: Boolean(user) && isAuthed && enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useNotificationMutesLookup(enabled = true) {
  const { user } = useCurrentUser();
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery<NotificationMutesPageResponse>({
    queryKey: notificationKeys.mutesLookup(),
    queryFn: async () => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Authentication required");
      return fetchNotificationMutes({ page: 1, limit: 50 }, token);
    },
    enabled: Boolean(user) && isAuthed && enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useCreateNotificationMute() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { mute_type: MuteType; target_id: string }) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return createNotificationMute(payload, token);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.mutes() });
      const label =
        vars.mute_type === "CREATOR"
          ? "Muted new lesson alerts from this creator."
          : "Muted notifications for this thread.";
      toast.success(label);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to mute notifications.");
    },
  });
}

export function useDeleteNotificationMute() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (muteId: string) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return deleteNotificationMute(muteId, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.mutes() });
      toast.success("Unmuted notifications.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to unmute.");
    },
  });
}

export function useDeleteNotificationMuteByTarget() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { mute_type: MuteType; target_id: string }) => {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Authentication required");
      return deleteNotificationMuteByTarget(payload.mute_type, payload.target_id, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.mutes() });
      toast.success("Notifications unmuted.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to unmute.");
    },
  });
}

