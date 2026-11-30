"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FormErrorBanner } from "@/components/ui/form-error-banner";
import { useAuth } from "@clerk/nextjs";
import { getMutationAuthToken } from "@/lib/client-auth";
import { useQueryClient } from "@tanstack/react-query";
import { useLevels, useSubjects } from "@/hooks/use-metadata";
import { useUsernameAvailability } from "@/hooks/use-user-social";
import {
  requestAvatarUploadUrl,
  revertToClerkAvatar,
  updateCurrentUser,
  uploadAvatarFileToPresignedUrl,
} from "@/services/user-service";
import { cn, formatDate } from "@/lib/utils";
import { toast } from "sonner";
import type {
  AppUser,
  PreferredLanguage,
  TargetExamSession,
} from "@/types/user";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const EXAM_YEARS = Array.from({ length: 17 }, (_, i) => 2024 + i);
const EXAM_SESSIONS: { value: TargetExamSession; label: string }[] = [
  { value: "JANUARY", label: "January" },
  { value: "FEB_MARCH", label: "Feb / March" },
  { value: "MAY_JUNE", label: "May / June" },
  { value: "OCT_NOV", label: "Oct / Nov" },
  { value: "OTHERS", label: "Others" },
];

const formSchema = z.object({
  username: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@+/, "").toLowerCase())
    .refine(
      (v) => /^(?=.*[a-z0-9])[a-z0-9_]{3,30}$/.test(v),
      "Username must be 3–30 lowercase letters, numbers, or underscores"
    ),
  display_name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Max 100 characters"),
  weak_subjects: z.array(z.string()).optional(),
  good_subjects: z.array(z.string()).optional(),
  level: z.string().optional().or(z.literal("")),
  custom_level: z.string().optional(),
  bio: z.string().max(1000, "Max 1000 characters").optional(),
  preferred_language: z.enum(["EN", "MY", "BOTH"]).default("EN"),
  target_exam_year: z.string().optional().or(z.literal("")),
  target_exam_session: z.string().optional().or(z.literal("")),
  school: z.string().max(120, "Max 120 characters").optional(),
  external_links: z
    .array(
      z.object({
        label: z
          .string()
          .trim()
          .min(1, "Label is required")
          .max(40, "Label max 40 characters"),
        url: z
          .string()
          .trim()
          .max(300, "URL max 300 characters")
          .refine((val) => {
            try {
              const parsed = new URL(val);
              return parsed.protocol === "https:" && parsed.hostname.includes(".");
            } catch {
              return false;
            }
          }, "Must be a valid https:// URL"),
      })
    )
    .max(2, "Maximum 2 external links")
    .optional(),
});

type FormValues = z.input<typeof formSchema>;

function getInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function ProfileForm({
  user,
  isOnboarding = false,
}: {
  user?: AppUser | null;
  isOnboarding?: boolean;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarUrlPreview, setAvatarUrlPreview] = useState<string | null>(
    user?.image_url ?? null
  );
  const [avatarSource, setAvatarSource] = useState<"CLERK" | "CUSTOM">(
    user?.avatar_source ?? "CLERK"
  );

  const { data: levels = [] } = useLevels();
  const { data: subjects = [] } = useSubjects();

  const canEditLinks = Boolean(user?.can_edit_external_links);
  const cooldownUntil = user?.username_next_change_at
    ? new Date(user.username_next_change_at)
    : null;
  const isCooldownActive = Boolean(
    cooldownUntil && cooldownUntil.getTime() > Date.now()
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: user?.username || "",
      display_name: user?.display_name || "",
      weak_subjects: user?.weak_subjects || [],
      good_subjects: user?.good_subjects || [],
      level: user?.custom_level ? "more" : user?.level || "",
      custom_level: user?.custom_level || "",
      bio: user?.bio || "",
      preferred_language: (user?.preferred_language as PreferredLanguage) || "EN",
      target_exam_year: user?.target_exam_year ? String(user.target_exam_year) : "",
      target_exam_session: user?.target_exam_session || "",
      school: user?.school || "",
      external_links: user?.external_links || [],
    },
  });

  const { fields: linkFields, append: appendLink, remove: removeLink } =
    useFieldArray({
      control,
      name: "external_links",
    });

  const usernameWatch = watch("username") || "";
  const bioWatch = watch("bio") || "";
  const levelWatch = watch("level");
  const weakSubjectsWatch = watch("weak_subjects") || [];
  const goodSubjectsWatch = watch("good_subjects") || [];

  const {
    data: availability,
    isFetching: checkingUsername,
  } = useUsernameAvailability(
    usernameWatch,
    user?.username,
    !isCooldownActive
  );

  const normalizedWatch = usernameWatch.trim().replace(/^@+/, "").toLowerCase();
  const currentNorm = (user?.username || "").trim().toLowerCase();
  const isUsernameChanged = normalizedWatch !== currentNorm;

  const handleSubjectToggle = (subjectId: string, type: "weak" | "good") => {
    const currentList = type === "weak" ? weakSubjectsWatch : goodSubjectsWatch;
    const otherList = type === "weak" ? goodSubjectsWatch : weakSubjectsWatch;

    if (otherList.includes(subjectId)) {
      setValue(
        type === "weak" ? "good_subjects" : "weak_subjects",
        otherList.filter((id) => id !== subjectId),
        { shouldValidate: true, shouldDirty: true }
      );
    }

    if (currentList.includes(subjectId)) {
      setValue(
        type === "weak" ? "weak_subjects" : "good_subjects",
        currentList.filter((id) => id !== subjectId),
        { shouldValidate: true, shouldDirty: true }
      );
    } else {
      setValue(
        type === "weak" ? "weak_subjects" : "good_subjects",
        [...currentList, subjectId],
        { shouldValidate: true, shouldDirty: true }
      );
    }
  };

  const handleAvatarFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (!ALLOWED_AVATAR_MIMES.has(file.type)) {
      toast.error("Please choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Avatar image must be 2 MB or smaller.");
      return;
    }

    setAvatarBusy(true);
    try {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Please sign in to upload an avatar.");

      const presign = await requestAvatarUploadUrl(
        {
          file_name: file.name,
          content_type: file.type,
          file_size: file.size,
        },
        token
      );
      await uploadAvatarFileToPresignedUrl(presign.upload_url, file);
      const updated = await updateCurrentUser(
        {
          avatar_source: "CUSTOM",
          custom_avatar_url: presign.public_url,
        },
        token
      );
      setAvatarUrlPreview(updated.image_url);
      setAvatarSource("CUSTOM");
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("Profile photo updated.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload avatar.";
      toast.error(msg);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRevertAvatar = async () => {
    setAvatarBusy(true);
    try {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Please sign in to update your avatar.");
      const updated = await revertToClerkAvatar(token);
      setAvatarUrlPreview(updated.image_url);
      setAvatarSource("CLERK");
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("Reverted to your account avatar.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to revert avatar.";
      toast.error(msg);
    } finally {
      setAvatarBusy(false);
    }
  };

  const onSubmit = async (rawData: FormValues) => {
    const data = formSchema.parse(rawData);
    setServerError("");
    setIsSubmitting(true);

    try {
      const token = await getMutationAuthToken(getToken);
      if (!token) throw new Error("Please log in to update your profile.");

      const isCustomLevel = data.level === "more";

      const payload: Record<string, unknown> = {
        display_name: data.display_name,
        weak_subjects: data.weak_subjects,
        good_subjects: data.good_subjects,
        bio: data.bio,
        level: isCustomLevel ? null : data.level || null,
        custom_level: isCustomLevel ? data.custom_level : null,
        preferred_language: data.preferred_language,
        target_exam_year: data.target_exam_year
          ? Number(data.target_exam_year)
          : null,
        target_exam_session: data.target_exam_session || null,
        school: data.school ?? "",
      };

      if (!isCooldownActive || !isUsernameChanged) {
        payload.username = data.username;
      }

      if (canEditLinks) {
        payload.external_links = data.external_links ?? [];
      }

      const updated = await updateCurrentUser(payload, token);

      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("Profile saved.");

      if (isOnboarding) {
        if (typeof window !== "undefined") {
          localStorage.setItem("onboarding_dismissed", "true");
        }
        router.push("/forum");
      } else {
        reset({
          username: updated.username || data.username,
          display_name: updated.display_name || data.display_name,
          weak_subjects: updated.weak_subjects || [],
          good_subjects: updated.good_subjects || [],
          level: updated.custom_level ? "more" : updated.level || "",
          custom_level: updated.custom_level || "",
          bio: updated.bio || "",
          preferred_language:
            (updated.preferred_language as PreferredLanguage) || "EN",
          target_exam_year: updated.target_exam_year
            ? String(updated.target_exam_year)
            : "",
          target_exam_session: updated.target_exam_session || "",
          school: updated.school || "",
          external_links: updated.external_links || [],
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile.";
      setServerError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSkip = () => {
    if (isOnboarding) {
      if (typeof window !== "undefined") {
        localStorage.setItem("onboarding_dismissed", "true");
      }
      router.push("/forum");
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-card divide-y divide-border/70"
    >
      {serverError && (
        <div className="p-5 sm:p-6">
          <FormErrorBanner serverMessage={serverError} />
        </div>
      )}

      {/* Section 1: Avatar (Settings mode) */}
      {!isOnboarding && (
        <section className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 min-w-0">
              <Avatar className="size-16 shrink-0 border border-border">
                {avatarUrlPreview && (
                  <AvatarImage src={avatarUrlPreview} alt={user?.display_name || "Profile photo"} />
                )}
                <AvatarFallback>{getInitials(user?.display_name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-foreground">
                  Profile Photo
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {avatarSource === "CUSTOM"
                    ? "Custom photo active. JPEG, PNG, or WebP up to 2 MB."
                    : "Synced from your account avatar. Upload a custom photo anytime."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarFileSelected}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] sm:min-h-[34px] gap-1.5"
              >
                {avatarBusy ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-3.5" aria-hidden="true" />
                )}
                <span>Upload photo</span>
              </Button>
              {avatarSource === "CUSTOM" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={avatarBusy}
                  onClick={handleRevertAvatar}
                  className="min-h-[44px] sm:min-h-[34px] gap-1.5 text-muted-foreground"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Use account avatar</span>
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Identity & Bio */}
      <section className="space-y-5 p-5 sm:p-6">
        <div>
          <h3 className="font-heading text-base font-semibold text-foreground">
            Identity
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Your public handle, display name, and short introduction.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="@username Handle" error={errors.username?.message}>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3 text-sm font-medium text-muted-foreground">
                @
              </span>
              <Input
                {...register("username")}
                disabled={isCooldownActive}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .replace(/^@+/, "")
                    .toLowerCase()
                    .replace(/\s+/g, "");
                  setValue("username", cleaned, {
                    shouldValidate: true,
                    shouldDirty: true,
                  });
                }}
                className="pl-7 font-mono text-sm"
                placeholder="mg_kyaw"
                aria-invalid={!!errors.username}
              />
            </div>
            {isCooldownActive && cooldownUntil ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Handle changes unlock on{" "}
                <span className="font-medium text-foreground">
                  {formatDate(cooldownUntil.toISOString())}
                </span>
                .
              </p>
            ) : isUsernameChanged && normalizedWatch.length > 0 ? (
              <div className="mt-1 flex items-center gap-1.5 text-xs">
                {checkingUsername ? (
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                    Checking availability...
                  </span>
                ) : availability?.available ? (
                  <span className="inline-flex items-center gap-1 font-medium text-primary">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    @{availability.username} is available
                  </span>
                ) : availability ? (
                  <span className="inline-flex items-center gap-1 font-medium text-destructive">
                    <XCircle className="size-3.5" aria-hidden="true" />
                    {availability.reason === "RESERVED"
                      ? "This username is reserved."
                      : availability.reason === "TAKEN"
                        ? "This username is already taken."
                        : "Use 3–30 lowercase letters, numbers, or underscores."}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Profile URL:{" "}
                <span className="font-mono text-foreground/80">
                  /users/@{normalizedWatch || "handle"}
                </span>{" "}
                (30-day cooldown after change).
              </p>
            )}
          </Field>

          <Field label="Display Name" error={errors.display_name?.message}>
            <Input
              {...register("display_name")}
              placeholder="e.g. Mg Kyaw"
              className="leading-relaxed"
              aria-invalid={!!errors.display_name}
            />
          </Field>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="profile-bio-input"
              className="text-sm font-medium text-foreground cursor-pointer"
            >
              Bio
            </label>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {bioWatch.length}/1000
            </span>
          </div>
          <Textarea
            id="profile-bio-input"
            {...register("bio")}
            className="min-h-24 leading-relaxed"
            placeholder="Share what you are studying, your exam goals, or topics you enjoy helping with."
            aria-invalid={!!errors.bio}
          />
          {errors.bio?.message && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {errors.bio.message}
            </p>
          )}
        </div>
      </section>

      {/* Section 3: Academic & Study Context */}
      <section className="space-y-5 p-5 sm:p-6">
        <div>
          <h3 className="font-heading text-base font-semibold text-foreground">
            Study Context
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Personalizes your feed filters and helps peers tailor explanations to your level.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Preferred Language">
            <Select {...register("preferred_language")}>
              <option value="EN">English</option>
              <option value="MY">Myanmar</option>
              <option value="BOTH">English &amp; Myanmar</option>
            </Select>
          </Field>

          <Field label="Target Exam Year">
            <Select {...register("target_exam_year")}>
              <option value="">Not set</option>
              {EXAM_YEARS.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Target Exam Session">
            <Select {...register("target_exam_session")}>
              <option value="">Not set</option>
              {EXAM_SESSIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-4">
            <Field label="Education Level" error={errors.level?.message}>
              <Select {...register("level")} aria-invalid={!!errors.level}>
                <option value="">Select level...</option>
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
                <option value="more">Other...</option>
              </Select>
            </Field>

            {levelWatch === "more" && (
              <Field
                label="Custom Education Level"
                error={errors.custom_level?.message}
              >
                <Input
                  {...register("custom_level")}
                  className="leading-relaxed"
                  placeholder="e.g. University Year 1"
                  aria-invalid={!!errors.custom_level}
                />
              </Field>
            )}
          </div>

          <Field label="School / Institution" error={errors.school?.message}>
            <Input
              {...register("school")}
              placeholder="Optional, e.g. Yangon Academy"
              className="leading-relaxed"
              aria-invalid={!!errors.school}
            />
            {!isOnboarding && (
              <p className="mt-1 text-xs text-muted-foreground">
                Visibility can be toggled in{" "}
                <Link
                  href="/settings/privacy"
                  className="font-medium text-primary hover:underline"
                >
                  Privacy &amp; Safety
                </Link>
                .
              </p>
            )}
          </Field>
        </div>
      </section>

      {/* Section 4: Subjects */}
      <section className="space-y-5 p-5 sm:p-6">
        <div>
          <h3 className="font-heading text-base font-semibold text-foreground">
            Subjects
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Choose subjects you want help with and subjects where you can assist others.
          </p>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">
                Subjects to Improve
              </span>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {weakSubjectsWatch.length} selected
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {subjects.map((sub) => {
                const isSelected = weakSubjectsWatch.includes(sub.id);
                const isDisabled = goodSubjectsWatch.includes(sub.id);
                return (
                  <button
                    key={`weak-${sub.id}`}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    title={
                      isDisabled
                        ? "Already selected under Strong Subjects"
                        : undefined
                    }
                    onClick={() => handleSubjectToggle(sub.id, "weak")}
                    className={cn(
                      "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary/40 bg-primary/10 text-primary font-semibold"
                        : "border-border bg-background text-foreground hover:bg-muted/70",
                      isDisabled && "opacity-40 cursor-not-allowed hover:bg-background"
                    )}
                  >
                    {isSelected && (
                      <Check className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{sub.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">
                Strong Subjects
              </span>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {goodSubjectsWatch.length} selected
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {subjects.map((sub) => {
                const isSelected = goodSubjectsWatch.includes(sub.id);
                const isDisabled = weakSubjectsWatch.includes(sub.id);
                return (
                  <button
                    key={`good-${sub.id}`}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    title={
                      isDisabled
                        ? "Already selected under Subjects to Improve"
                        : undefined
                    }
                    onClick={() => handleSubjectToggle(sub.id, "good")}
                    className={cn(
                      "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary/40 bg-primary/10 text-primary font-semibold"
                        : "border-border bg-background text-foreground hover:bg-muted/70",
                      isDisabled && "opacity-40 cursor-not-allowed hover:bg-background"
                    )}
                  >
                    {isSelected && (
                      <Check className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{sub.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: External Creator Links */}
      {!isOnboarding && (
        <section className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-heading text-base font-semibold text-foreground flex items-center gap-1.5">
                {!canEditLinks && (
                  <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
                )}
                <span>External Links</span>
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {canEditLinks
                  ? "Add up to 2 HTTPS links (study notes, YouTube channel, or GitHub) shown on your profile."
                  : "Available once you reach Contributor Tier 1."}
              </p>
            </div>
            {canEditLinks && linkFields.length < 2 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => appendLink({ label: "", url: "" })}
                className="min-h-[44px] sm:min-h-[34px] gap-1"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add link</span>
              </Button>
            )}
          </div>

          {linkFields.length > 0 && (
            <div className="space-y-3">
              {linkFields.map((fieldItem, index) => (
                <div
                  key={fieldItem.id}
                  className="grid gap-3 sm:grid-cols-12 items-start"
                >
                  <div className="sm:col-span-4">
                    <Input
                      {...register(`external_links.${index}.label` as const)}
                      disabled={!canEditLinks}
                      placeholder="Label (e.g. YouTube)"
                      aria-invalid={!!errors.external_links?.[index]?.label}
                    />
                    {errors.external_links?.[index]?.label?.message && (
                      <p className="mt-1 text-xs text-destructive">
                        {errors.external_links[index]?.label?.message}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-7">
                    <Input
                      {...register(`external_links.${index}.url` as const)}
                      disabled={!canEditLinks}
                      placeholder="https://youtube.com/@handle"
                      aria-invalid={!!errors.external_links?.[index]?.url}
                    />
                    {errors.external_links?.[index]?.url?.message && (
                      <p className="mt-1 text-xs text-destructive">
                        {errors.external_links[index]?.url?.message}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    {canEditLinks && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeLink(index)}
                        aria-label="Remove external link"
                        className="min-h-[44px] min-w-[44px] sm:min-h-9 sm:min-w-9 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Footer Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/20 px-5 py-4 sm:px-6">
        <div className="text-xs text-muted-foreground">
          {!isOnboarding && isDirty
            ? "You have unsaved changes."
            : !isOnboarding
              ? "All profile changes are saved."
              : null}
        </div>
        <div className="flex items-center gap-2.5">
          {isOnboarding ? (
            <Button
              type="button"
              variant="ghost"
              onClick={onSkip}
              disabled={isSubmitting}
              className="min-h-[44px] sm:min-h-0"
            >
              Skip
            </Button>
          ) : (
            isDirty && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => reset()}
                disabled={isSubmitting}
                className="min-h-[44px] sm:min-h-0"
              >
                Discard
              </Button>
            )
          )}
          <Button
            type="submit"
            disabled={isSubmitting || (!isOnboarding && !isDirty)}
            className="min-h-[44px] sm:min-h-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Saving...</span>
              </>
            ) : isOnboarding ? (
              "Save & Continue"
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
