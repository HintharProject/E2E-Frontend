import type {
  AppUser,
  AvatarSource,
  BanState,
  ExternalLinkItem,
  MentionPolicy,
  PreferredLanguage,
  Role,
  TargetExamSession,
} from "@/types/user";
import type { ReputationSummary } from "@/types/contribution";
import type {
  BlockedUserItem,
  PaginatedResponse,
  UserPublicCollectionsResponse,
  UserSummaryItem,
} from "@/types";
import { apiFetch, buildQueryString } from "./api-client";

export interface UsernameAvailabilityResponse {
  username: string;
  available: boolean;
  reason: "INVALID_FORMAT" | "RESERVED" | "TAKEN" | null;
}

export interface AvatarUploadUrlResponse {
  upload_url: string;
  file_key: string;
  public_url: string;
}

interface ApiUserResponse {
  id: string;
  clerk_id: string;
  email?: string;
  username?: string;
  username_changed_at?: string | null;
  username_next_change_at?: string | null;
  display_name: string;
  profile_image_url?: string | null;
  avatar_source?: AvatarSource;
  custom_avatar_url?: string | null;
  role: Role;
  ban_status: BanState;
  ban_expires_at?: string | null;
  weak_subjects?: string[];
  good_subjects?: string[];
  bio?: string | null;
  level?: string | null;
  custom_level?: string | null;
  preferred_language?: PreferredLanguage;
  target_exam_year?: number | null;
  target_exam_session?: TargetExamSession | null;
  school?: string;
  external_links?: ExternalLinkItem[];
  can_edit_external_links?: boolean;
  show_school_publicly?: boolean;
  show_weak_subjects_publicly?: boolean;
  allow_mentions_from?: MentionPolicy;
  followers_count?: number;
  following_count?: number;
  contribution_points?: number;
  contributor_tier?: AppUser["contributor_tier"];
  dynamic_vote_weight?: number;
  reputation?: ReputationSummary;
  created_at?: string;
}

export function mapApiUserToAppUser(data: ApiUserResponse): AppUser {
  return {
    id: data.id,
    clerk_id: data.clerk_id,
    email: data.email,
    username: data.username || "",
    username_changed_at: data.username_changed_at ?? null,
    username_next_change_at: data.username_next_change_at ?? null,
    display_name: data.display_name,
    image_url: data.profile_image_url ?? null,
    avatar_source: data.avatar_source ?? "CLERK",
    custom_avatar_url: data.custom_avatar_url ?? null,
    role: data.role,
    ban_state: data.ban_status,
    ban_expires_at: data.ban_expires_at,
    weak_subjects: data.weak_subjects,
    good_subjects: data.good_subjects,
    bio: data.bio,
    level: data.level,
    custom_level: data.custom_level,
    preferred_language: data.preferred_language ?? "EN",
    target_exam_year: data.target_exam_year ?? null,
    target_exam_session: data.target_exam_session ?? null,
    school: data.school ?? "",
    external_links: Array.isArray(data.external_links)
      ? data.external_links
      : [],
    can_edit_external_links: Boolean(data.can_edit_external_links),
    show_school_publicly: data.show_school_publicly ?? true,
    show_weak_subjects_publicly: data.show_weak_subjects_publicly ?? true,
    allow_mentions_from: data.allow_mentions_from ?? "EVERYONE",
    followers_count: data.followers_count ?? 0,
    following_count: data.following_count ?? 0,
    contribution_points:
      data.contribution_points ?? data.reputation?.contribution_points ?? 0,
    contributor_tier:
      data.contributor_tier ?? data.reputation?.contributor_tier ?? 0,
    dynamic_vote_weight:
      data.dynamic_vote_weight ?? data.reputation?.dynamic_vote_weight ?? 1,
    reputation: data.reputation,
    created_at: data.created_at,
  };
}

export async function fetchCurrentUser(token: string): Promise<AppUser> {
  const data = await apiFetch<ApiUserResponse>("/users/me/", token);
  return mapApiUserToAppUser(data);
}

export async function updateCurrentUser(
  payload: Record<string, unknown>,
  token: string
): Promise<AppUser> {
  const data = await apiFetch<ApiUserResponse>("/users/me/", token, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return mapApiUserToAppUser(data);
}

export async function checkUsernameAvailability(
  username: string,
  token?: string | null
): Promise<UsernameAvailabilityResponse> {
  const qs = buildQueryString({ username });
  return apiFetch<UsernameAvailabilityResponse>(
    `/users/check-username/${qs}`,
    token || undefined
  );
}

export async function requestAvatarUploadUrl(
  payload: { file_name: string; content_type: string; file_size: number },
  token: string
): Promise<AvatarUploadUrlResponse> {
  return apiFetch<AvatarUploadUrlResponse>("/users/me/avatar/upload-url/", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function uploadAvatarFileToPresignedUrl(
  uploadUrl: string,
  file: File
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  });
  if (!response.ok) {
    throw new Error("Failed to upload avatar image to storage.");
  }
}

export async function revertToClerkAvatar(token: string): Promise<AppUser> {
  const data = await apiFetch<ApiUserResponse>("/users/me/avatar/", token, {
    method: "DELETE",
  });
  return mapApiUserToAppUser(data);
}

export async function fetchUserFollowers(
  identifier: string,
  params: { page?: number; search?: string; limit?: number } = {},
  token?: string | null
): Promise<PaginatedResponse<UserSummaryItem>> {
  const qs = buildQueryString(params);
  return apiFetch<PaginatedResponse<UserSummaryItem>>(
    `/users/${encodeURIComponent(identifier)}/followers/${qs}`,
    token || undefined
  );
}

export async function fetchUserFollowing(
  identifier: string,
  params: { page?: number; search?: string; limit?: number } = {},
  token?: string | null
): Promise<PaginatedResponse<UserSummaryItem>> {
  const qs = buildQueryString(params);
  return apiFetch<PaginatedResponse<UserSummaryItem>>(
    `/users/${encodeURIComponent(identifier)}/following/${qs}`,
    token || undefined
  );
}

export async function fetchBlockedUsers(
  page: number = 1,
  token: string
): Promise<PaginatedResponse<BlockedUserItem>> {
  const qs = buildQueryString({ page });
  return apiFetch<PaginatedResponse<BlockedUserItem>>(
    `/users/me/blocked/${qs}`,
    token
  );
}

export async function fetchUserPublicCollections(
  identifier: string,
  token?: string | null
): Promise<UserPublicCollectionsResponse> {
  return apiFetch<UserPublicCollectionsResponse>(
    `/users/${encodeURIComponent(identifier)}/collections/`,
    token || undefined
  );
}
