import type { MentionPolicy } from "./user";

export type NotificationCategory =
  | "SOLVE_AND_REPLIES"
  | "MENTION"
  | "NEW_FOLLOWER"
  | "FOLLOWED_LESSON"
  | "SUBJECT_HELPER"
  | "MODERATION_SAFETY";

export type NotificationEventType =
  | "PROBLEM_NEW_SOLUTION"
  | "POST_COMMENT"
  | "SOLUTION_COMMENT"
  | "COMMENT_REPLY"
  | "PROBLEM_HIGH_CONFIDENCE"
  | "TIER_UP"
  | "MENTIONED"
  | "NEW_FOLLOWER"
  | "FOLLOWED_LESSON_PUBLISHED"
  | "SUBJECT_UNANSWERED_PROBLEM"
  | "MOD_WARNING"
  | "MOD_BAN_APPLIED"
  | "MOD_BAN_LIFTED"
  | "MOD_CONTENT_TAKEN_DOWN"
  | "MOD_CONTENT_RESTORED";

export type NotificationTargetType =
  | "POST"
  | "PROBLEM"
  | "SOLUTION"
  | "LESSON"
  | "COMMENT"
  | "USER"
  | "ACCOUNT";

export type NotificationFilter = "all" | "unread" | "mentions" | "safety";
export type DndMode = "OFF" | "24H" | "7D" | "INDEFINITE";
export type MuteType = "POST" | "PROBLEM" | "CREATOR";

export interface NotificationActor {
  id: string;
  username: string;
  display_name: string;
  profile_image_url: string | null;
}

export interface NotificationRecentActor {
  id: string;
  username: string;
  display_name: string;
}

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  event_type: NotificationEventType;
  actor: NotificationActor | null;
  actor_count: number;
  recent_actors: NotificationRecentActor[];
  target_type: NotificationTargetType;
  target_id: string | null;
  action_url: string;
  title: string;
  body_preview: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UnreadCountResponse {
  unread_count: number;
  has_moderation_unread: boolean;
  dnd_active: boolean;
  dnd_mode: DndMode;
  dnd_until: string | null;
}

export interface NotificationPreferences {
  notify_solve_and_replies: boolean;
  notify_mentions: boolean;
  notify_new_followers: boolean;
  notify_followed_lessons: boolean;
  notify_subject_helper: boolean;
  dnd_active: boolean;
  dnd_mode: DndMode;
  dnd_until: string | null;
  allow_mentions_from: MentionPolicy;
}

export interface NotificationPreferencesPatchPayload {
  notify_solve_and_replies?: boolean;
  notify_mentions?: boolean;
  notify_new_followers?: boolean;
  notify_followed_lessons?: boolean;
  notify_subject_helper?: boolean;
  dnd_mode?: DndMode;
}

export interface NotificationMuteItem {
  id: string;
  mute_type: MuteType;
  target_id: string;
  target_label: string;
  target_url: string;
  created_at: string;
}

export interface NotificationPaginatedMeta {
  page: number;
  limit: number;
  total: number;
  total_count: number;
  next: string | null;
  previous: string | null;
}

export interface NotificationsPageResponse {
  data: NotificationItem[];
  meta: NotificationPaginatedMeta;
}

export interface NotificationMutesPageResponse {
  data: NotificationMuteItem[];
  meta: NotificationPaginatedMeta;
}

