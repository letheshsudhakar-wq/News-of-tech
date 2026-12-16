"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  account,
  mergePreferences,
  type Account,
} from "@/lib/integration/reader";
import { useSavedStories, useUserPreferences } from "@/lib/storage";
import { validSlug, category, topicName } from "@/lib/integration/api";
const actions = {
  login: "Sign in",
  signup: "Sign up",
  recover: "Send recovery code",
  reset: "Reset password",
};
export default function Reader() {
  const [user, set] = useState<Account>(),
    [pending, busy] = useState(true),
    [status, say] = useState(""),
    [mode, change] = useState<keyof typeof actions>("login");
  const { preferences, savePrefs } = useUserPreferences();
  const { savedIds, mergeSaved } = useSavedStories();
  useEffect(() => {
    let active = true;
    account("session")
      .then((d) => {
        if (active) set(d);
      })
      .catch((e) => {
        if (active && !e.message.startsWith("Sign in"))
          say("Unable to restore the account. Please retry.");
      })
      .finally(() => {
        if (active) busy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function run(action: string, fields: Record<string, unknown> = {}) {
    busy(true);
    say("");
    try {
      const data = await account<Account & { confirm?: boolean }>(
        action,
        fields,
      );
      if (action === "logout" || action === "reset") {
        set(undefined);
        change("login");
        say(
          action === "reset"
            ? "Password updated. Sign in again."
            : "Signed out on this device.",
        );
      } else if (action === "recover") {
        change("reset");
        say("Check your email for a recovery code.");
      } else if (data.confirm) say("Check your email to confirm your account.");
      else {
        set(
          action === "login" || action === "signup"
            ? data
            : await account("session"),
        );
        say("Account updated.");
      }
    } catch (e) {
      const msg =
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Unable to connect.";
      if (msg.startsWith("Sign in")) set(undefined);
      say(msg);
    } finally {
      busy(false);
    }
  }
  const remote = user?.preferences;
  return (
    <>
      <p role="status">{pending ? "Contacting account service…" : status}</p>
      {!user || !remote ? (
        <form
          className="grid gap-3 max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            run(mode, Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          <label>
            Email
            <input
              className="block w-full"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </label>
          {mode === "reset" && (
            <label>
              Recovery code
              <input name="code" required autoComplete="one-time-code" />
            </label>
          )}
          {mode !== "recover" && (
            <label>
              Password
              <input
                className="block w-full"
                name="password"
                type="password"
                required
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
              />
            </label>
          )}
          <button disabled={pending}>{actions[mode]}</button>
          {(Object.keys(actions) as (keyof typeof actions)[])
            .filter((k) => k !== mode && k !== "reset")
            .map((k) => (
              <button
                type="button"
                disabled={pending}
                key={k}
                onClick={() => change(k)}
              >
                {actions[k]}
              </button>
            ))}
        </form>
      ) : (
        <fieldset disabled={pending} className="space-y-3">
          <p>
            {user.email} <button onClick={() => run("logout")}>Sign out</button>
          </p>
          <h2>Account preferences</h2>
          <p>
            Followed · {remote.preferred_topics.join(", ") || "None"} · Muted ·{" "}
            {remote.muted_topics.join(", ") || "None"} · Reading depth ·{" "}
            {remote.preferred_depth}
          </p>
          <p>
            Merge adds new device topics and keeps account choices in conflicts.
            Restoring replaces device topics and reading depth.
          </p>
          <button
            onClick={() =>
              run("preferences", {
                preferences: mergePreferences(
                  {
                    ...preferences,
                    followedTopics: preferences.followedTopics.map(topicName),
                    excludedTopics: preferences.excludedTopics.map(topicName),
                  },
                  remote,
                ),
              })
            }
          >
            Merge device topics into account
          </button>
          <button
            onClick={() => {
              savePrefs({
                ...preferences,
                followedTopics: remote.preferred_topics.map(category),
                excludedTopics: remote.muted_topics.map(category),
                readingDepth: remote.preferred_depth,
              });
              say("Restored to device.");
            }}
          >
            Restore account preferences
          </button>
          <button
            onClick={() =>
              run("preferences", {
                preferences: {
                  personalization_enabled: !remote.personalization_enabled,
                },
              })
            }
          >
            {remote.personalization_enabled ? "Disable" : "Enable"} account
            personalization
          </button>
          {preferences.readingDepth !== "balanced" && (
            <button
              onClick={() =>
                run("preferences", {
                  preferences: { preferred_depth: preferences.readingDepth },
                })
              }
            >
              Use device reading depth on account
            </button>
          )}
          <button
            onClick={() => {
              if (
                confirm(
                  "Delete account reading history and reset account preferences?",
                )
              )
                run("clearHistory");
            }}
          >
            Clear account history and reset preferences
          </button>
          <section>
            <h2>Account editions</h2>
            {!!savedIds.length && (
              <button
                onClick={() =>
                  run("save", { ids: savedIds, name: "Reading list" })
                }
              >
                Copy {savedIds.length} device bookmarks as a new edition
              </button>
            )}
            {user.saved.map((d) => (
              <details key={d.id}>
                <summary>
                  {d.name} · {d.created_at}
                </summary>
                {d.story_ids.filter(validSlug).map((id, i) => (
                  <Link className="block" href={"/article/" + id} key={id}>
                    Open article {i + 1}
                  </Link>
                ))}
                <button
                  onClick={() => {
                    mergeSaved(d.story_ids.filter(validSlug));
                    say("Added to device reading list.");
                  }}
                >
                  Add to device bookmarks
                </button>
                <button
                  onClick={() => {
                    if (confirm("Delete this account edition?"))
                      run("delete", { id: d.id });
                  }}
                >
                  Delete edition
                </button>
              </details>
            ))}
          </section>
        </fieldset>
      )}
    </>
  );
}
