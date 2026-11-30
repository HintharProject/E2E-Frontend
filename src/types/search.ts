import { Subject, Level, ConfidenceBand } from "./index";
import type { ContributorTier } from "./contribution";

export interface SearchAuthor {
  id: string;
  username?: string | null;
  display_name: string;
  image_url: string | null;
}

export interface SearchUserItem {
  id: string;
  username: string;
  display_name: string;
  image_url: string | null;
  role: string;
  contributor_tier: ContributorTier;
  level: Level | null;
  good_subjects: Subject[];
}

export interface SearchPostItem {
  id: string;
  title: string;
  post_type: "QUESTION" | "SHARING" | "ANNOUNCEMENT";
  subject: Subject | null;
  level: Level | null;
  author: SearchAuthor | null;
  vote_score: number;
  comments_count: number;
  created_at: string;
}

export interface SearchProblemItem {
  id: string;
  title: string;
  subject: Subject | null;
  level: Level | null;
  author: SearchAuthor | null;
  solutions_count: number;
  resolution_confidence: number;
  confidence_band: ConfidenceBand;
  vote_score: number;
  created_at: string;
}

export interface SearchLessonItem {
  id: string;
  title: string;
  subject: Subject | null;
  level: Level | null;
  author: SearchAuthor | null;
  vote_score: number;
  created_at: string;
}

export interface SearchResourceItem {
  id: string;
  file_name: string;
  file_url: string;
  year: string | number | null;
  session: string | null;
  paper_type: string | null;
  paper_code: string | null;
  subject: Subject | null;
  level: Level | null;
  created_at: string;
}

export interface UnifiedSearchCounts {
  posts: number;
  problems: number;
  lessons: number;
  resources: number;
  users: number;
  total: number;
}

export interface UnifiedSearchResults {
  posts: SearchPostItem[];
  problems: SearchProblemItem[];
  lessons: SearchLessonItem[];
  resources: SearchResourceItem[];
  users: SearchUserItem[];
}

export interface UnifiedSearchResponse {
  query: string;
  limit: number;
  counts: UnifiedSearchCounts;
  results: UnifiedSearchResults;
}

export type SearchCategoryFilter = "all" | "posts" | "problems" | "lessons" | "resources" | "users";
