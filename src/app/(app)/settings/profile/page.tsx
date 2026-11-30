"use client";

import { useCurrentUser } from "@/hooks/use-current-user";
import { ProfileForm } from "@/components/features/users/profile-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileSettingsPage() {
  const { user, isLoading } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-[520px] w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 shadow-card">
        <p className="text-sm text-muted-foreground">
          Please log in to edit your profile.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Public Profile
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Update how you appear to peers and configure your academic study context.
        </p>
      </div>

      <ProfileForm user={user} isOnboarding={false} />
    </div>
  );
}
