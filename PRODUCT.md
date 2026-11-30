# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary Users:** Pre-university and high-school students (O-Level, A-Level, Years 7–9, OSSD, IB, and comparable secondary curricula) who are actively preparing for exams or working through difficult coursework and need fast, clear peer help on specific problems they are struggling with.
- **Secondary Audiences:** University students and pre-high-school learners (supported flexibly by the subject/level taxonomy), educators and community creators publishing structured lessons, and tiered staff (`MODERATOR`, `ADMIN`, `SUPERADMIN`) maintaining content quality, taxonomy, and academic resources.

## Product Purpose

Hinthar Education E2E is a peer-learning, problem-solving, and academic-resource web platform built to replace heavy traditional LMS workflows with fast knowledge retrieval. A student stuck on a concept or exam question can post the problem directly—from an uploaded photo or a past exam paper—and receive structured peer solutions, consult concise creator-led lessons, practice with paired past papers and mark schemes, and organize study materials without course-management overhead.

## Positioning

- **`Solve!` Dual-Route Problem Solving at the Core:** Both **Path A** (user-uploaded problem photos with OCR) and **Path B** (questions linked directly from curated past papers) are first-class entry points to get structured peer solutions.
- **Unified Past-Paper to Q&A Workflow:** The split-screen `Train!` workspace pairs Question Papers (`QP`) and Mark Schemes (`MS`) and bridges directly into `Solve!` threads (Path B), keeping exam practice and peer explanation in one flow.
- **Minimalist Creator-Led Hub Without LMS Bloat:** Replaces complex course-enrollment and module-gating systems with an open, flat Lessons Board, focused Forum Q&A/Sharing feeds, and lightweight personal Study Plans and Saved Sessions.

## Operating Context

- **Core Surfaces & Flows:** Home Hub (`/`) for resuming `Train!` sessions and tracking open bounties/collections; `Solve!` (`/problems`) for Path A and Path B problem threads with continuous resolution confidence; `Resources` (`/resources`) & `Train!` (`/train/[resourceId]`) for Year/Session/QP+MS past-paper practice with an exam timer; `Lessons` (`/lessons`) for articles, attachments, and embedded YouTube/Playlist learning; `Forum` (`/forum`) for ephemeral `QUESTION`, `SHARING`, and `ANNOUNCEMENT` threads; `Collections` (`/study-plans`, `/saved-sessions`); `Notifications` (`/notifications` inbox + top-bar bell with 60s visibility-aware polling); `Profiles & Social` (`/users/@<username>` & `/users/<uuid>` with guest read-only exploration, verified subject proof, public collections, and 1-click Follow); `Settings` (`/settings/profile`, `/settings/account`, `/settings/privacy`, `/settings/notifications`); `Unified Search` (`/search` & `Ctrl+K` Command Palette including People Search); and `Admin Studio` (`/admin`, `/admin/triage`, `/admin/users`, `/admin/resources`).
- **Infrastructure & Latency Reality:** Frontend runs on Next.js (App Router) with Clerk authentication (`proxy.ts` network boundary) talking to a Django REST API (`e2e-backend`, hosted on Render free tier with 30–50s cold-start wakeups after 15+ minutes of inactivity) and Backblaze B2 pre-signed storage for documents, attachments, and custom user avatars.

## Capabilities and Constraints

- **Identity, Profiles & Social Graph:** Unique lowercase `@username` handles (with 30-day change cooldown and reserved-word protection), automatic Clerk avatar sync (or optional 2 MB custom B2 upload), study context (`preferred_language`, `target_exam_year`/`session`, `school`), Tier 1+/Staff `external_links` (max 2 HTTPS), verified `subject_proof` (`resolution_confidence >= 80`), public `StudyPlan`/`SavedSession` showcase, guest `AllowAny` profile browsing, and an open 1-click Follow graph (`Following` feeds and `My Subjects & Level` quick-filters across Forum, Lessons, and Solve!).
- **Privacy & Safety:** `/settings/privacy` visibility toggles (`show_school_publicly`, `show_weak_subjects_publicly`), mention reachability (`allow_mentions_from`: `EVERYONE`, `FOLLOWING_ONLY`, `NOBODY`), and `UserBlock` (atomic bidirectional follow removal, feed/search/reply/notification isolation, staff-block prohibition, and shared `Solve!` past-paper solution preservation).
- **In-App Notifications & Notification Safety:** Top-bar `<NotificationBell />` and `/notifications` inbox powered by 60-second active-tab HTTP polling (`GET /notifications/unread-count/`). Covers 5 configurable categories (`Solve! & Replies`, `Mentions`, `New Followers`, `Followed Creators' Lessons`, and opt-in `Subject Helper Alerts` capped at 3/day) plus non-disableable `MODERATION_SAFETY` alerts, Exam Focus Do Not Disturb (`24H`, `7D`, `INDEFINITE`), per-thread/creator `NotificationMute`, 24-hour rolling grouping, and 30d/60d auto-TTL pruning.
- **Unified Role & Staff Hierarchy:** Single universal `USER` role (auto-provisioned via Clerk JIT) with 3-tier staff governance (`MODERATOR`, `ADMIN`, `SUPERADMIN`); Last SuperAdmin demotion/deactivation safeguard applies.
- **Meritocratic Reputation & Consensus Rules:** Contributor Tiers `0–4` (`contribution_points`) drive `1×–5×` vote weights with 10-point hysteresis, diminishing author vote yields, a 5 pts/day peer-curation cap, and 7-day reciprocal voting collusion guards. `Solve!` uses continuous `resolution_confidence` (`0–100%`) with 3x Problem Author solution vote weighting.
- **Content Lifecycle & Caps:** Forum posts expire after 30 days; mandatory `subject_id` and `level_id` apply to standard posts, lessons, and problems (optional only on Admin/SuperAdmin announcements). Tags are capped at 0–3 per item (`2–30` chars). Collections are capped at 12 Study Plans and 12 Saved Sessions per user, blocking new creation while an empty collection of that type exists.
- **Upload & Media Rules:** Direct video hosting is prohibited (YouTube/Playlist embed URLs only). Upload caps: Avatars (`2 MB` JPEG/PNG/WebP), Posts (`5 MB`), Problems (`5 MB`), Solutions (`5 MB`), Lessons (max 5 files, `20 MB`), Past Papers (`50 MB`), Textbooks (`300 MB`).
- **Moderation & Sanctions:** Accounts are never hard-deleted; progressive sanctions (`WARNING`, `BANNED_24H`, `BANNED_7D`, `PERMANENT_BAN`) enforce read-only mode (`403 USER_BANNED` on writes). One report per user per target; lazy-loaded threaded comments; 60 req/min voting rate limit; SQL `ILIKE` search across content and people.
- **Deferred / Out of Scope:** Direct Messaging (DMs / 1:1 chat are explicitly out of scope), collaborative Study Plans or Saved Sessions, universal `"Ref to"` linkers, and full-text body search.

## Brand Commitments

- **Identity:** Hinthar Education (`hinthar.education`) — E2E Platform.
- **Logo & Visual Asset State:** No custom Hinthar Education SVG/logo asset is currently committed in `public/` (only default framework placeholders exist); future work must not invent or substitute generic placeholder marks as official branding.

## Evidence on Hand

- **Codebase & Technical Specs:** Implemented Next.js frontend (`src/app/`), design documentation (`DESIGN.md`, `docs/design_system/*`), product & API handoff specs (`docs/frontend_handoff/*`), and implementation logs (`docs/log/*`).
- **Explicit Absences:** No customer testimonials, user-outcome metrics, learner counts, or press/partner proof exist on hand. Future work must not fabricate social proof, benchmarks, pricing, or deployment metrics.

## Product Principles

1. **Unblock the Struggling Student First:** Keep posting a question (via photo upload or past-paper reference) and reaching peer solutions fast and frictionless across desktop and mobile.
2. **Keep Exam Practice and Peer Explanation Together:** Maintain tight continuity between `Resources`, the split-pane `Train!` workspace, and `Solve!` rather than siloing them into disconnected tools.
3. **Prevent Platform Bloat by Design:** Preserve strict structural bounds (30-day post TTL, 7-solution pool cap, 12-collection cap, 3-tag max, title-only search) over sprawling LMS features.
4. **Reward Signal, Not Noise:** Protect community trust through meritocratic vote weighting, automated consensus acceptance, and transparent moderation/sanction states.
5. **Respect Real-World Constraints:** Design every interaction to handle 30–50s backend cold starts, bilingual English/Myanmar academic usage, and accessible keyboard/screen-reader flows gracefully.

## Accessibility & Inclusion

- **Target Standard:** WCAG 2.1 AA compliance across desktop and mobile responsive web (`44×44px` touch targets, single `<main id="main-content">` landmark, visible keyboard focus rings, modal `Escape` handling).
- **Script, Math & Language Support:** Primary English UI with KaTeX math rendering and required **bilingual / Myanmar script support** (typography, line-height/clipping safety, input handling, and regional accommodation where content or learners use Myanmar script).

