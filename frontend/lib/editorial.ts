import type { Story, UserPreferences } from "./types";

export interface TimelineEvent {
  date: string;
  headline: string;
  description: string;
  source: string;
  href: string;
  upcoming?: boolean;
}
export interface Intelligence {
  reportHref: string;
  report: string;
  importance: string;
  affected: string;
  implications: string;
  technologies: string[];
  watch: string;
  glossary: Record<string, string>;
  references: { label: string; href: string }[];
}
export interface Dataset {
  title: string;
  source: string;
  href: string;
  unit: string;
  updated: string;
  summary: string;
  points: { label: string; value: number }[];
}
export interface Entity {
  id: string;
  title: string;
  href: string;
  attributes: Record<string, string>;
}
export interface AudioTrack {
  title: string;
  text: string;
  url?: string;
}
export interface Briefing {
  date: string;
  updated: string;
  ids: string[];
}
export type HistoryPreferences = UserPreferences;
export interface Recommendation {
  id: string;
  reason: string;
}

const angles: Record<string, string> = {
  ai: "Reasoning",
  "big-tech": "Compute",
  "evs-robotics": "Physical action",
};
export function entities(stories: Story[]): Entity[] {
  return stories
    .filter((s) => angles[s.category])
    .map((s) => ({
      id: s.id,
      title: s.tags[0],
      href: "/article/" + s.slug,
      attributes: {
        "AI layer": angles[s.category],
        Coverage: s.summary,
        "Key terms": s.tags.slice(1).join(", "),
        Published: s.publishedAt,
        "Reading time": s.readingTime,
      },
    }));
}

// Only the local Dec 2026 fixtures use display timestamps.
export function stamp(s: Story) {
  if (/^\d{4}-/.test(s.publishedAt))
    return new Date(s.publishedAt).toISOString();
  const [, day, time] =
    /^Dec (\d+), 2026 · (\d\d:\d\d) IST$/.exec(s.publishedAt) ?? [];
  return day
    ? "2026-12-" + day.padStart(2, "0") + "T" + time + ":00+05:30"
    : s.publishedAt;
}
export function editions(stories: Story[]): Briefing[] {
  const sorted = [...stories].sort(
    (a, b) => Date.parse(stamp(b)) - Date.parse(stamp(a)),
  );
  return [...new Set(sorted.map((s) => stamp(s).slice(0, 10)))].map((date) => {
    const group = sorted.filter((s) => stamp(s).startsWith(date));
    return { date, updated: stamp(group[0]), ids: group.map((s) => s.id) };
  });
}
export function coverage(stories: Story[]): Dataset {
  const sample = !stories.some((s) => /^\d{4}-/.test(s.publishedAt));
  return {
    title: sample ? "Inside the sample edition" : "Published coverage",
    unit: "articles",
    summary: sample
      ? "Published stories per day across all desks. Counts describe the sample archive only."
      : "Counts by UTC publication day in this selection.",
    source: sample ? "News of Tech sample archive" : "News of Tech edition",
    href: "/briefing",
    updated: editions(stories)[0]?.updated ?? "",
    points: editions(stories)
      .reverse()
      .map((d) => ({ label: d.date, value: d.ids.length })),
  };
}
export function contextFor(story: Story, stories: Story[]) {
  if (!angles[story.category]) return;
  const timeline: TimelineEvent[] = stories
    .filter((s) => angles[s.category])
    .map((s) => ({
      date: stamp(s),
      headline: s.headline,
      description: s.summary,
      source: s.sourceName,
      href: "/article/" + s.slug,
    }));
  const intelligence: Intelligence = {
    reportHref: "/article/" + story.slug,
    report: story.summary,
    importance: story.whyItMatters ?? story.deepRead[0],
    affected:
      story.category === "ai"
        ? "Teams building and reviewing automated workflows."
        : story.category === "big-tech"
          ? "Chip designers and data centre operators."
          : "Robot designers and factory operators.",
    implications:
      story.category === "ai"
        ? "A unified model could simplify how teams connect tools."
        : story.category === "big-tech"
          ? "Designing chips and racks together could change procurement decisions."
          : "Testing in real workplaces could shape deployment costs.",
    technologies: story.tags,
    watch:
      story.category === "ai"
        ? "Which actions still require human review?"
        : story.category === "big-tech"
          ? "How much power does a full rack need under comparable workloads?"
          : "Can robots handle unfamiliar tasks safely?",
    glossary: {
      Inference: "Using a trained model to produce an output.",
      Accelerator: "Hardware designed to speed up specific computations.",
      "Physical AI": "AI that senses and acts in a physical environment.",
    },
    references: timeline.map((t) => ({ label: t.headline, href: t.href })),
  };
  return { timeline, intelligence, chart: coverage(stories) };
}

export function rank(
  stories: Story[],
  prefs: HistoryPreferences,
  saved: string[],
  current?: Story,
): Recommendation[] {
  const known = stories.filter(
    (s) =>
      saved.includes(s.id) || (prefs.remember && prefs.recent?.includes(s.id)),
  );
  const overlap = (a: Story, b: Story) =>
    Number(a.category === b.category) * 3 +
    a.tags.filter((t) => b.tags.includes(t)).length +
    Number(!!angles[a.category] && !!angles[b.category]);
  const pool = stories
    .filter(
      (s) => s.id !== current?.id && !prefs.excludedTopics.includes(s.category),
    )
    .map((s) => {
      const follow = prefs.followedTopics.includes(s.category);
      const similar = current ? overlap(s, current) : 0;
      const affinity = known.reduce((n, k) => n + overlap(s, k), 0);
      const resume = prefs.remember ? (prefs.recent ?? []).indexOf(s.id) : -1;
      return {
        id: s.id,
        category: s.category,
        score:
          similar * 12 +
          Number(follow) * 5 +
          affinity +
          (resume >= 0 ? 10 / (resume + 1) : 0),
        reason: similar
          ? "More stories like this"
          : resume >= 0
            ? "Continue reading"
            : follow
              ? "Because you follow " + s.categoryLabel
              : affinity
                ? "From your saved or recent interests"
                : "Discover something new",
      };
    });
  const seen = new Set<string>();
  const result: Recommendation[] = [];
  while (pool.length) {
    const weight = (s: (typeof pool)[number]) =>
      s.score - (seen.has(s.category) ? 4 : 0);
    pool.sort((a, b) => weight(b) - weight(a));
    const item = pool.shift()!;
    seen.add(item.category);
    if (!result.some((r) => r.id === item.id))
      result.push({ id: item.id, reason: item.reason });
  }
  return result;
}
