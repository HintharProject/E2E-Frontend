"use client";

import { Bell, BellOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  useCreateNotificationMute,
  useDeleteNotificationMuteByTarget,
  useNotificationMutesLookup,
} from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";
import type { MuteType } from "@/types/notification";

interface MuteTargetButtonProps {
  muteType: MuteType;
  targetId: string;
  variant?: "button" | "menu-item";
  onCompleted?: () => void;
  className?: string;
}

export function MuteTargetButton({
  muteType,
  targetId,
  variant = "button",
  onCompleted,
  className,
}: MuteTargetButtonProps) {
  const { user } = useCurrentUser();
  const isAuthed = Boolean(user);

  const mutesQuery = useNotificationMutesLookup(isAuthed);
  const createMute = useCreateNotificationMute();
  const deleteMuteByTarget = useDeleteNotificationMuteByTarget();

  if (!isAuthed) return null;

  const isMuted = Boolean(
    mutesQuery.data?.data?.some(
      (item) => item.mute_type === muteType && item.target_id === targetId
    )
  );
  const isPending = createMute.isPending || deleteMuteByTarget.isPending;

  const handleToggle = async () => {
    if (isPending) return;
    try {
      if (isMuted) {
        await deleteMuteByTarget.mutateAsync({ mute_type: muteType, target_id: targetId });
      } else {
        await createMute.mutateAsync({ mute_type: muteType, target_id: targetId });
      }
      onCompleted?.();
    } catch {
      // Errors handled via mutation toast
    }
  };

  const label =
    muteType === "CREATOR"
      ? isMuted
        ? "Unmute new lesson alerts"
        : "Mute new lesson alerts"
      : variant === "menu-item"
      ? isMuted
        ? "Unmute thread notifications"
        : "Mute thread notifications"
      : isMuted
      ? "Thread muted"
      : "Mute thread";

  if (variant === "menu-item") {
    return (
      <button
        type="button"
        disabled={isPending}
        onClick={handleToggle}
        className={cn(
          "flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50",
          className
        )}
      >
        {isPending ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
        ) : isMuted ? (
          <Bell className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        ) : (
          <BellOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
    );
  }

  return (
    <Button
      type="button"
      variant={isMuted ? "secondary" : "outline"}
      size="sm"
      disabled={isPending}
      aria-pressed={isMuted}
      onClick={handleToggle}
      className={cn("min-h-[44px] sm:min-h-[36px] gap-1.5", className)}
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : isMuted ? (
        <BellOff className="size-3.5 text-primary" aria-hidden="true" />
      ) : (
        <BellOff className="size-3.5 text-muted-foreground" aria-hidden="true" />
      )}
      <span>{label}</span>
    </Button>
  );
}

