"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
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
import { formatDate } from "@/lib/utils";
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
  { value: "MAY_JUNE", label: "May/June" },
  { value: "OCT_NOV", label: "Oct/Nov" },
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
        router.push(
          updated.username ? `/users/@${updated.username}` : `/users/${user?.id}`
        );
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

  const onGoBack = () => {
    if (isDirty) {
      if (
        window.confirm(
          "You have unsaved changes. Are you sure you want to discard them?"
        )
      ) {
        router.back();
      }
    } else {
      router.back();
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-8 rounded-xl border border-border bg-card p-6 max-w-3xl mx-auto shadow-card"
    >
      <FormErrorBanner serverMessage={serverError} />

      {/* Avatar Section (Settings mode) */}
      {!isOnboarding && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-border/60">
          <Avatar className="size-20 ring-2 ring-border shrink-0">
            {avatarUrlPreview && <AvatarImage src={avatarUrlPreview} />}
            <AvatarFallback>{getInitials(user?.display_name)}</AvatarFallback>
          </Avatar>
          <div className="space-y-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Profile Photo
              </h2>
              <p className="text-xs text-muted-foreground">
                {avatarSource === "CUSTOM"
                  ? "Using a custom uploaded photo (max 2 MB, JPEG/PNG/WebP)."
                  : "Synced automatically with your account avatar. You can upload a custom photo anytime."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
                className="min-h-[44px] sm:min-h-0 gap-1.5"
              >
                {avatarBusy ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Upload className="size-3.5" />
                )}
                <span>Upload Photo</span>
              </Button>
              {avatarSource === "CUSTOM" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={avatarBusy}
                  onClick={handleRevertAvatar}
                  className="min-h-[44px] sm:min-h-0 gap-1.5 text-muted-foreground"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Use Clerk Avatar</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Identity: @username & Display Name */}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="@username Handle" error={errors.username?.message}>
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 text-sm font-semibold text-muted-foreground">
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
              className="pl-7"
              placeholder="mg_kyaw"
              aria-invalid={!!errors.username}
            />
          </div>
          {isCooldownActive && cooldownUntil ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              You can change your @username again on{" "}
              <span className="font-medium text-foreground">
                {formatDate(cooldownUntil.toISOString())}
              </span>
              .
            </p>
          ) : isUsernameChanged && normalizedWatch.length > 0 ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs">
              {checkingUsername ? (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" /> Checking availability...
                </span>
              ) : availability?.available ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="size-3.5" /> @{availability.username} is available
                </span>
              ) : availability ? (
                <span className="inline-flex items-center gap-1 text-destructive font-medium">
                  <XCircle className="size-3.5" />
                  {availability.reason === "RESERVED"
                    ? "This username is reserved."
                    : availability.reason === "TAKEN"
                      ? "This username is already taken."
                      : "Use 3–30 lowercase letters, numbers, or underscores."}
                </span>
              ) : null}
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Your public profile URL: /users/@{normalizedWatch || "handle"} (30-day cooldown after change).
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

      <Field label="Bio (max 1000)" error={errors.bio?.message}>
        <Textarea
          {...register("bio")}
          className="min-h-28 leading-relaxed"
          placeholder="Tell us a little bit about yourself, your subjects, or your goals."
          aria-invalid={!!errors.bio}
        />
      </Field>

      {/* Study Context */}
      <div className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Study Context</h3>
          <p className="text-xs text-muted-foreground">
            Helps peers and mentors understand your exam timeline and preferred study language.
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

        <Field label="School / Institution (optional)" error={errors.school?.message}>
          <Input
            {...register("school")}
            placeholder="e.g. Yangon Academy"
            className="leading-relaxed"
            aria-invalid={!!errors.school}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Visible publicly unless hidden in Privacy &amp; Safety.
          </p>
        </Field>
      </div>

      {/* Subjects */}
      <div className="grid gap-8 sm:grid-cols-2">
        <Field label="Subjects to Improve (Weak)">
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border p-4 grid gap-2">
            {subjects.map((sub) => {
              const isSelected = weakSubjectsWatch.includes(sub.id);
              const isDisabled = goodSubjectsWatch.includes(sub.id);
              return (
                <label
                  key={sub.id}
                  className={`flex items-center space-x-2 text-sm leading-relaxed ${
                    isDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => handleSubjectToggle(sub.id, "weak")}
                    className="h-4 w-4 rounded border-border accent-primary focus:ring-primary"
                  />
                  <span>{sub.name}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Select subjects you want help with.
          </p>
        </Field>

        <Field label="Strong Subjects (Good)">
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border p-4 grid gap-2">
            {subjects.map((sub) => {
              const isSelected = goodSubjectsWatch.includes(sub.id);
              const isDisabled = weakSubjectsWatch.includes(sub.id);
              return (
                <label
                  key={sub.id}
                  className={`flex items-center space-x-2 text-sm leading-relaxed ${
                    isDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => handleSubjectToggle(sub.id, "good")}
                    className="h-4 w-4 rounded border-border accent-primary focus:ring-primary"
                  />
                  <span>{sub.name}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Select subjects you can help others with.
          </p>
        </Field>
      </div>

      {/* Education Level */}
      <div className="space-y-4">
        <Field label="Education Level" error={errors.level?.message}>
          <Select {...register("level")} className="max-w-md" aria-invalid={!!errors.level}>
            <option value="">Select level...</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
            <option value="more">More...</option>
          </Select>
        </Field>

        {levelWatch === "more" && (
          <Field label="Custom Education Level" error={errors.custom_level?.message}>
            <Input
              {...register("custom_level")}
              className="max-w-md leading-relaxed"
              placeholder="e.g. PhD in Physics"
              aria-invalid={!!errors.custom_level}
            />
          </Field>
        )}
      </div>

      {/* External Creator Links */}
      {!isOnboarding && (
        <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                {!canEditLinks && <Lock className="size-3.5 text-muted-foreground" />}
                External Creator Links (max 2)
              </h3>
              <p className="text-xs text-muted-foreground">
                {canEditLinks
                  ? "Share HTTPS links to your study notes, GitHub, or YouTube channel."
                  : "Unlock up to 2 external links at Contributor Tier 1 (Contributor)."}
              </p>
            </div>
            {canEditLinks && linkFields.length < 2 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => appendLink({ label: "", url: "" })}
                className="min-h-[44px] sm:min-h-0 gap-1"
              >
                <Plus className="size-3.5" />
                <span>Add Link</span>
              </Button>
            )}
          </div>

          {linkFields.length > 0 && (
            <div className="space-y-3">
              {linkFields.map((fieldItem, index) => (
                <div key={fieldItem.id} className="grid gap-3 sm:grid-cols-12 items-start">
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
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-4 pt-4 border-t border-border/50">
        <Button type="submit" disabled={isSubmitting} className="min-h-[44px] sm:min-h-0">
          {isSubmitting
            ? "Saving..."
            : isOnboarding
              ? "Save & Continue"
              : "Save Profile"}
        </Button>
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
          <Button
            type="button"
            variant="ghost"
            onClick={onGoBack}
            disabled={isSubmitting}
            className="min-h-[44px] sm:min-h-0"
          >
            Go Back
          </Button>
        )}
      </div>
    </form>
  );
}
