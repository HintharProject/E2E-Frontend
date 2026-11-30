export * from "./contribution";
export * from "./train";
export * from "./search";
import type { ContributorTier, ReputationSummary } from "./contribution";
import type {
  ExternalLinkItem,
  PreferredLanguage,
  SubjectProofItem,
  TargetExamSession,
  UserProfileStats,
} from "./user";

export type RoleEnum = "USER" | "MODERATOR" | "ADMIN" | "SUPERADMIN";
export type BanStatusEnum = "ACTIVE" | "WARNING" | "BANNED_24H" | "BANNED_7D" | "PERMANENT_BAN";
export type PostTypeEnum = "QUESTION" | "SHARING" | "ANNOUNCEMENT";
export type StateEnum = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface UserPublic {
  id: string;
  clerk_id: string;
  username?: string;
  display_name: string;
  profile_image_url: string | null;
  role: RoleEnum;
  created_at: string;
  weak_subjects?: string[] | null;
  weak_subjects_hidden?: boolean;
  good_subjects?: string[] | null;
  bio?: string | null;
  level?: string | null;
  custom_level?: string | null;
  preferred_language?: PreferredLanguage | null;
  target_exam_year?: number | null;
  target_exam_session?: TargetExamSession | null;
  school?: string | null;
  school_hidden?: boolean;
  external_links?: ExternalLinkItem[];
  followers_count?: number;
  following_count?: number;
  is_following?: boolean;
  is_followed_by?: boolean;
  is_blocked?: boolean;
  stats?: UserProfileStats;
  subject_proof?: SubjectProofItem[];
  contribution_points?: number;
  contributor_tier?: ContributorTier;
  dynamic_vote_weight?: number;
  reputation?: ReputationSummary;
  ban_status?: BanStatusEnum;
  ban_expires_at?: string | null;
  email?: string;
}

export interface UserSummaryItem {
  id: string;
  username: string;
  display_name: string;
  profile_image_url: string | null;
  contributor_tier: ContributorTier;
  role: RoleEnum;
  is_following: boolean;
  is_followed_by: boolean;
}

export interface BlockedUserItem {
  id: string;
  username: string;
  display_name: string;
  profile_image_url: string | null;
  blocked_at: string;
}

export interface PublicCollectionPreviewItem {
  id: string;
  item_type: "LESSON" | "PROBLEM" | "POST" | "SOLUTION" | "RESOURCE" | "UNKNOWN";
  title: string;
}

export interface PublicCollectionCard {
  id: string;
  title: string;
  items_count: number;
  preview_items: PublicCollectionPreviewItem[];
  created_at: string;
  updated_at: string;
}

export interface UserPublicCollectionsResponse {
  study_plans: PublicCollectionCard[];
  saved_sessions: PublicCollectionCard[];
}

export interface Subject {
  id: string;
  code: string;
  name: string;
}

export interface Level {
  id: string;
  name: string;
  code?: string;
  order?: number;
}

export interface Tag {
  id: string;
  name: string;
}

export interface LessonAttachment {
  id: string;
  lesson?: string; // Sometimes omitted or just string ID
  file_url: string;
  download_url?: string;
  file_name: string;
}

export interface Post {
  id: string;
  author: string;
  author_details: UserPublic;
  post_type: PostTypeEnum;
  title: string;
  body: string;
  subject: string | null;
  subject_details: Subject | null;
  level: string | null;
  level_details: Level | null;
  attachment_url: string | null;
  attachment_name?: string | null;
  tags_data: Tag[];
  created_at: string;
  updated_at: string;
  
  // Fields present in mock data or added for frontend convenience 
  // We'll map them if the backend provides them, else they remain optional for UI consistency.
  vote_count?: number;
  comment_count?: number;
  user_vote?: 1 | -1 | null;
  is_hidden?: boolean;
  is_locked?: boolean;
  is_deleted?: boolean;
}

export interface Comment {
  id: string;
  post?: string | null;
  solution?: string | null;
  author: string;
  author_details: UserPublic;
  body: string;
  created_at: string;
  updated_at: string;
  parent_comment?: string | null;
  parent?: string | null;
  reply_count?: number;
  vote_count?: number;
  user_vote?: 1 | -1 | null;
  replies?: Comment[];
  is_hidden?: boolean;
  is_locked?: boolean;
  is_deleted?: boolean;
}

export interface Lesson {
  id: string;
  author: string;
  author_details: UserPublic;
  state: StateEnum;
  title: string;
  body: string;
  subject: string;
  subject_details: Subject;
  level: string;
  level_details: Level;
  embedded_video_url: string | null;
  attachments: LessonAttachment[];
  tags?: string[];
  tags_data?: Tag[];
  created_at: string;
  updated_at: string;
  vote_count?: number;
  user_vote?: 1 | -1 | null;
  is_hidden?: boolean;
  is_deleted?: boolean;
}

export interface PaginatedMeta {
  total_count: number;
  next: string | null;
  previous: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginatedMeta;
}

export * from "./collections";

export type ConfidenceBand = "unanswered" | "developing" | "likely_solved" | "high";
export type ConfidenceFilterValue = "" | ConfidenceBand | "needs_help";
export type SolutionSortMode = "score" | "newest";
export type ProblemOriginEnum = "USER_UPLOAD" | "PAST_PAPER";

export interface Resource {
  id: string;
  title?: string;
  file_name?: string;
  resource_type?: string;
  year?: string | number | null;
  session?: string;
  paper_type?: string;
  paper_code?: string | null;
  file_url?: string;
  download_url?: string;
  subject?: string;
  level?: string;
  subject_details?: Subject;
  level_details?: Level;
}

export interface ProblemAttachment {
  id: string;
  file_url: string;
  file_name: string;
  attachment_url: string | null;
  attachment_name?: string | null;
  created_at: string;
}

export interface Problem {
  id: string;
  author: string;
  author_details: UserPublic;
  origin: ProblemOriginEnum;
  resource?: string | null;
  resource_id?: string | null;
  resource_details?: {
    id: string;
    title: string;
    year?: string | number | null;
    session?: string;
    paper_type?: string;
    file_url?: string;
  } | null;
  question_number?: string | null;
  title: string;
  body: string;
  subject: string;
  subject_details: Subject;
  level: string;
  level_details: Level;
  source?: string | null;
  ocr_text?: string | null;
  is_feed_visible?: boolean;
  attachments: ProblemAttachment[];
  tags?: string[];
  tags_data?: Tag[];
  vote_count?: number;
  vote_score?: number;
  solution_count?: number;
  top_solution_score?: number;
  corroborating_score_sum?: number;
  last_solution_change_at?: string | null;
  resolution_confidence: number;
  confidence_band: ConfidenceBand;
  user_vote?: 1 | -1 | null;
  is_hidden?: boolean;
  is_locked?: boolean;
  is_deleted?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SolutionAttachment {
  id: string;
  file_url: string;
  file_name: string;
  attachment_url: string | null;
  attachment_name?: string | null;
  created_at: string;
}

export interface Solution {
  id: string;
  problem: string;
  author: string;
  author_details: UserPublic;
  body: string;
  video_url?: string | null;
  is_author_solution?: boolean;
  attachments: SolutionAttachment[];
  vote_count?: number;
  vote_score?: number;
  comment_count?: number;
  user_vote?: 1 | -1 | null;
  is_hidden?: boolean;
  is_locked?: boolean;
  is_deleted?: boolean;
  created_at: string;
  updated_at: string;
  problem_title?: string;
  problem_details?: Problem;
}

export interface DeduplicationResponse {
  exists: boolean;
  problem: {
    id: string;
    origin: ProblemOriginEnum;
    is_feed_visible: boolean;
    is_locked: boolean;
    title: string;
    question_number: string;
    resource_id: string;
    vote_score: number;
    solution_count: number;
    resolution_confidence: number;
    confidence_band: ConfidenceBand;
    created_at: string;
  } | null;
  solutions: {
    id: string;
    author: {
      id: string;
      username: string;
      contributor_tier?: number;
      contributor_tier_name?: string;
    };
    body: string;
    video_url?: string | null;
    vote_score: number;
    is_author_solution?: boolean;
    created_at: string;
  }[];
}

export interface PresignedUploadResponse {
  upload_url: string;
  file_key: string;
}

export type ContentSortMode = "default" | "popular" | "newest";
export type TimeframeFilter = "today" | "week" | "month" | "all";
export type CommentSortMode = "popular" | "newest";

