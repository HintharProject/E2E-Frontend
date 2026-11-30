import type {
  MuteType,
  NotificationCategory,
  NotificationFilter,
  NotificationItem,
  NotificationMuteItem,
  NotificationMutesPageResponse,
  NotificationPreferences,
  NotificationPreferencesPatchPayload,
  NotificationsPageResponse,
  UnreadCountResponse,
} from "@/types/notification";
import { apiFetch, buildQueryString } from "./api-client";

export async function fetchUnreadNotificationCount(
  token: string
): Promise<UnreadCountResponse> {
  return apiFetch<UnreadCountResponse>("/notifications/unread-count/", token);
}

export async function fetchNotifications(
  params: {
    filter?: NotificationFilter;
    page?: number;
    limit?: number;
  },
  token: string
): Promise<NotificationsPageResponse> {
  const qs = buildQueryString({
    filter: params.filter ?? "all",
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  });
  return apiFetch<NotificationsPageResponse>(`/notifications/${qs}`, token);
}

export async function markNotificationRead(
  notificationId: string,
  token: string
): Promise<NotificationItem> {
  return apiFetch<NotificationItem>(`/notifications/${notificationId}/read/`, token, {
    method: "POST",
  });
}

export async function markNotificationUnread(
  notificationId: string,
  token: string
): Promise<NotificationItem> {
  return apiFetch<NotificationItem>(`/notifications/${notificationId}/unread/`, token, {
    method: "POST",
  });
}

export async function markAllNotificationsRead(
  token: string,
  category?: NotificationCategory
): Promise<{ updated_count: number }> {
  const qs = buildQueryString({ category });
  return apiFetch<{ updated_count: number }>(`/notifications/read-all/${qs}`, token, {
    method: "POST",
  });
}

export async function deleteNotification(
  notificationId: string,
  token: string
): Promise<void> {
  await apiFetch<void>(`/notifications/${notificationId}/`, token, {
    method: "DELETE",
  });
}

export async function fetchNotificationPreferences(
  token: string
): Promise<NotificationPreferences> {
  return apiFetch<NotificationPreferences>("/notifications/preferences/", token);
}

export async function updateNotificationPreferences(
  payload: NotificationPreferencesPatchPayload,
  token: string
): Promise<NotificationPreferences> {
  return apiFetch<NotificationPreferences>("/notifications/preferences/", token, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function fetchNotificationMutes(
  params: { page?: number; limit?: number },
  token: string
): Promise<NotificationMutesPageResponse> {
  const qs = buildQueryString({
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  });
  return apiFetch<NotificationMutesPageResponse>(`/notifications/mutes/${qs}`, token);
}

export async function createNotificationMute(
  payload: { mute_type: MuteType; target_id: string },
  token: string
): Promise<NotificationMuteItem> {
  return apiFetch<NotificationMuteItem>("/notifications/mutes/", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteNotificationMute(
  muteId: string,
  token: string
): Promise<void> {
  await apiFetch<void>(`/notifications/mutes/${muteId}/`, token, {
    method: "DELETE",
  });
}

export async function deleteNotificationMuteByTarget(
  muteType: MuteType,
  targetId: string,
  token: string
): Promise<void> {
  const qs = buildQueryString({
    mute_type: muteType,
    target_id: targetId,
  });
  await apiFetch<void>(`/notifications/mutes/by-target/${qs}`, token, {
    method: "DELETE",
  });
}

