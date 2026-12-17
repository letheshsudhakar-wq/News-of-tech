import type { UserPreference, SavedEditionResponse } from "./contracts";
import type { UserPreferences } from "../types";
export interface Account {
  id: string;
  email?: string;
  preferences: UserPreference;
  saved: SavedEditionResponse[];
}
export async function account<T = Account>(
  action: string,
  fields: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch("/api/reader", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...fields }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? "Sign in again. Your session or credentials could not be verified."
        : response.status === 503
          ? "Account service unavailable."
          : "Request failed. Check your details and retry.",
    );
  return response.json();
}
export function mergePreferences(
  guest: UserPreferences,
  remote: UserPreference,
) {
  const known = new Set(
    [...remote.preferred_topics, ...remote.muted_topics].map((t) =>
      t.toLowerCase(),
    ),
  );
  return {
    preferred_topics: [
      ...remote.preferred_topics,
      ...guest.followedTopics.filter((t) => !known.has(t.toLowerCase())),
    ],
    muted_topics: [
      ...remote.muted_topics,
      ...guest.excludedTopics.filter((t) => !known.has(t.toLowerCase())),
    ],
  };
}
export const editionsKey =
  process.env.NEXT_PUBLIC_USE_MOCK_API === "true" ||
  (process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_USE_MOCK_API === undefined)
    ? "not_guest_editions"
    : "not_published_editions";
export interface LocalEdition {
  title: string;
  slugs: string[];
  ids: string[];
  saved: string;
}
export function localEditions(): LocalEdition[] {
  try {
    return JSON.parse(localStorage.getItem(editionsKey) ?? "[]");
  } catch {
    return [];
  }
}
