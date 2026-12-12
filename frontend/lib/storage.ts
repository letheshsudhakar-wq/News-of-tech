"use client";

import { useCallback, useEffect, useState } from "react";
import { InteractionEvent, InteractionEventType, UserPreferences } from "./types";

const SAVED_KEY = "not_saved_stories";
const PREFS_KEY = "not_user_preferences";
const PROMPT_HISTORY_KEY = "not_prompt_history";
const SEARCH_HISTORY_KEY = "not_search_history";

const DEFAULT_PREFERENCES: UserPreferences = {
  followedTopics: ["ai", "startups"],
  excludedTopics: [],
  readingDepth: "balanced",
  timeRange: "7d",
};

export function trackInteraction(
  type: InteractionEventType,
  targetId: string
): InteractionEvent {
  // Phase 2: Local event hook ready for Member 2's POST /events endpoint
  return {
    type,
    targetId,
    timestamp: new Date().toISOString(),
  };
}

export function useSavedStories() {
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const sync = () => {
      try {
        const raw = window.localStorage.getItem(SAVED_KEY);
        setSavedIds(raw ? (JSON.parse(raw) as string[]) : []);
      } catch {
        // ignore
      }
    };
    window.addEventListener("storage", sync);
    window.addEventListener("not:saved-updated", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("not:saved-updated", sync);
    };
  }, []);

  const toggleSave = useCallback((id: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("not:saved-updated"));
      } catch {
        // ignore
      }
      trackInteraction(exists ? "article_unsaved" : "article_saved", id);
      return next;
    });
  }, []);

  return { savedIds, toggleSave };
}

export function useUserPreferences() {
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    if (typeof window === "undefined") return DEFAULT_PREFERENCES;
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      return raw ? (JSON.parse(raw) as UserPreferences) : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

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
        (t) => t !== topicId
      );
      trackInteraction(
        isFollowed ? "topic_unfollowed" : "topic_followed",
        topicId
      );
      savePrefs({ ...preferences, followedTopics, excludedTopics });
    },
    [preferences, savePrefs]
  );

  const toggleExcludeTopic = useCallback(
    (topicId: string) => {
      const isExcluded = preferences.excludedTopics.includes(topicId);
      const excludedTopics = isExcluded
        ? preferences.excludedTopics.filter((t) => t !== topicId)
        : [...preferences.excludedTopics, topicId];
      const followedTopics = preferences.followedTopics.filter(
        (t) => t !== topicId
      );
      savePrefs({ ...preferences, followedTopics, excludedTopics });
    },
    [preferences, savePrefs]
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
  const [history, setHistory] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const addHistory = useCallback(
    (item: string) => {
      const trimmed = item.trim();
      if (!trimmed) return;
      setHistory((prev) => {
        const next = [trimmed, ...prev.filter((i) => i !== trimmed)].slice(
          0,
          maxItems
        );
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [key, maxItems]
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
