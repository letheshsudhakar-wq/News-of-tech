"use client";
import { demo } from "./integration/api";

import { useCallback, useEffect, useState } from "react";
import {
  InteractionEvent,
  InteractionEventType,
  UserPreferences,
} from "./types";

const SAVED_KEY = demo ? "not_saved_stories" : "not_published_saved";
const PREFS_KEY = demo ? "not_user_preferences" : "not_published_preferences";
const PROMPT_HISTORY_KEY = demo
  ? "not_prompt_history"
  : "not_published_prompts";
const SEARCH_HISTORY_KEY = demo ? "not_search_history" : "not_published_search";

const DEFAULT_PREFERENCES: UserPreferences = {
  followedTopics: ["ai", "startups"],
  excludedTopics: [],
  readingDepth: "balanced",
  timeRange: "7d",
};

export function trackInteraction(
  type: InteractionEventType,
  targetId: string,
): InteractionEvent {
  // Phase 2: Local event hook ready for Member 2's POST /events endpoint
  return {
    type,
    targetId,
    timestamp: new Date().toISOString(),
  };
}

export function useSavedStories() {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  useEffect(() => {
    function sync() {
      try {
        setSavedIds(JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]"));
      } catch {}
    }
    const timer = setTimeout(sync, 0);
    window.addEventListener("storage", sync);
    window.addEventListener("not:saved-updated", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("not:saved-updated", sync);
    };
  }, []);

  const toggleSave = useCallback(
    (id: string) => {
      const prev = savedIds;
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("not:saved-updated"));
      } catch {
        // ignore
      }
      trackInteraction(exists ? "article_unsaved" : "article_saved", id);
      setSavedIds(next);
    },
    [savedIds],
  );

  function mergeSaved(ids: string[]) {
    const next = [...new Set([...savedIds, ...ids])];
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("not:saved-updated"));
  }
  return { savedIds, toggleSave, mergeSaved };
}

export function useUserPreferences() {
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setPreferences(
          JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null") ??
            DEFAULT_PREFERENCES,
        );
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const savePrefs = useCallback((next: UserPreferences) => {
    setPreferences(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const toggleFollowTopic = useCallback(
    (topicId: string) => {
      const isFollowed = preferences.followedTopics.includes(topicId);
      const followedTopics = isFollowed
        ? preferences.followedTopics.filter((t) => t !== topicId)
        : [...preferences.followedTopics, topicId];
      const excludedTopics = preferences.excludedTopics.filter(
        (t) => t !== topicId,
      );
      trackInteraction(
        isFollowed ? "topic_unfollowed" : "topic_followed",
        topicId,
      );
      savePrefs({ ...preferences, followedTopics, excludedTopics });
    },
    [preferences, savePrefs],
  );

  const toggleExcludeTopic = useCallback(
    (topicId: string) => {
      const isExcluded = preferences.excludedTopics.includes(topicId);
      const excludedTopics = isExcluded
        ? preferences.excludedTopics.filter((t) => t !== topicId)
        : [...preferences.excludedTopics, topicId];
      const followedTopics = preferences.followedTopics.filter(
        (t) => t !== topicId,
      );
      savePrefs({ ...preferences, followedTopics, excludedTopics });
    },
    [preferences, savePrefs],
  );

  const resetPreferences = useCallback(() => {
    savePrefs(DEFAULT_PREFERENCES);
  }, [savePrefs]);

  return {
    preferences,
    savePrefs,
    toggleFollowTopic,
    toggleExcludeTopic,
    resetPreferences,
  };
}

export function useLocalHistory(key: string, maxItems = 5) {
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setHistory(JSON.parse(localStorage.getItem(key) ?? "[]"));
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, [key]);

  const addHistory = useCallback(
    (item: string) => {
      const trimmed = item.trim();
      if (!trimmed) return;
      setHistory((prev) => {
        const next = [trimmed, ...prev.filter((i) => i !== trimmed)].slice(
          0,
          maxItems,
        );
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [key, maxItems],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }, [key]);

  return { history, addHistory, clearHistory };
}

export { PROMPT_HISTORY_KEY, SEARCH_HISTORY_KEY };

export function rememberStory(id: string) {
  try {
    const read = (): UserPreferences =>
      JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null") ??
      DEFAULT_PREFERENCES;
    const prefs = read();
    if (!prefs.remember) return;
    prefs.recent = [id, ...(prefs.recent ?? []).filter((i) => i !== id)].slice(
      0,
      20,
    );
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    let y = prefs.positions?.[id] ?? 0;
    const frame = requestAnimationFrame(() => {
      if (y && !location.hash && !window.scrollY)
        window.scrollTo({ top: y, behavior: "instant" });
    });
    const scroll = () => {
      y = window.scrollY;
    };
    function persist() {
      try {
        const current = read();
        if (current.remember && current.recent?.includes(id))
          localStorage.setItem(
            PREFS_KEY,
            JSON.stringify({
              ...current,
              positions: { ...current.positions, [id]: y },
            }),
          );
      } catch {}
    }
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pagehide", persist);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  } catch {}
}
