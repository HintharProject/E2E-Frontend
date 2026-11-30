"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/nextjs";
import { resolveClientAuth } from "@/lib/client-auth";
import {
  checkUsernameAvailability,
  fetchBlockedUsers,
  fetchUserFollowers,
  fetchUserFollowing,
  fetchUserPublicCollections,
} from "@/services/user-service";

export function useUsernameAvailability(
  rawUsername: string,
  currentUsername?: string,
  enabled: boolean = true
) {
  const { getToken, isSignedIn } = useAuth();
  const { getOptionalToken } = resolveClientAuth(isSignedIn, getToken);
  const [debounced, setDebounced] = useState(rawUsername);

  const normalized = rawUsername.trim().replace(/^@+/, "").toLowerCase();
  const currentNorm = (currentUsername || "").trim().replace(/^@+/, "").toLowerCase();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(normalized);
    }, 350);
    return () => clearTimeout(timer);
  }, [normalized]);

  const shouldQuery =
    enabled && debounced.length > 0 && debounced !== currentNorm;

  return useQuery({
    queryKey: ["username-availability", debounced],
    queryFn: async () => {
      const token = await getOptionalToken();
      return checkUsernameAvailability(debounced, token);
    },
    enabled: shouldQuery,
    retry: false,
    staleTime: 10 * 1000,
  });
}

export function useFollowersList(
  identifier: string,
  search: string = "",
  page: number = 1,
  enabled: boolean = true
) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["followers", identifier, search, page, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      const token = await getOptionalToken();
      return fetchUserFollowers(identifier, { search: search || undefined, page }, token);
    },
    enabled: Boolean(identifier) && enabled,
    staleTime: 30 * 1000,
  });
}

export function useFollowingList(
  identifier: string,
  search: string = "",
  page: number = 1,
  enabled: boolean = true
) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["following", identifier, search, page, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      const token = await getOptionalToken();
      return fetchUserFollowing(identifier, { search: search || undefined, page }, token);
    },
    enabled: Boolean(identifier) && enabled,
    staleTime: 30 * 1000,
  });
}

export function useBlockedUsers(page: number = 1, enabled: boolean = true) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["blocked-users", page],
    queryFn: async () => {
      const token = await getOptionalToken();
      if (!token) throw new Error("Unauthorized");
      return fetchBlockedUsers(page, token);
    },
    enabled: isAuthed && enabled,
    staleTime: 30 * 1000,
  });
}

export function useUserPublicCollections(
  identifier: string,
  enabled: boolean = true
) {
  const { getToken, isSignedIn } = useAuth();
  const { isAuthed, getOptionalToken } = resolveClientAuth(isSignedIn, getToken);

  return useQuery({
    queryKey: ["user-collections", identifier, isAuthed ? "auth" : "guest"],
    queryFn: async () => {
      const token = await getOptionalToken();
      return fetchUserPublicCollections(identifier, token);
    },
    enabled: Boolean(identifier) && enabled,
    staleTime: 60 * 1000,
  });
}

