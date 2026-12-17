import test from "node:test";
import assert from "node:assert/strict";
import {
  rank,
  editions,
  coverage,
  entities,
  contextFor,
} from "../lib/editorial.ts";
const stories = ["ai", "gadgets", "big-tech", "evs-robotics"].map(
  (category, i) => ({
    category,
    categoryLabel: category,
    id: String(i),
    slug: category,
    tags: [category],
    publishedAt: "Dec " + (12 - i) + ", 2026 · 09:00 IST",
    deepRead: [],
  }),
);
const prefs = {
  excludedTopics: ["gadgets"],
  followedTopics: ["big-tech"],
  recent: ["3"],
};
test("rank respects consent, exclusions, duplicates and context", () => {
  assert.deepEqual(
    rank([...stories, stories[0]], prefs, []).map((r) => r.id),
    ["2", "0", "3"],
  );
  assert.equal(rank(stories, { ...prefs, remember: true }, [])[0].id, "3");
  assert.equal(
    rank(stories, prefs, [], stories[2]).some((r) => r.id === "2"),
    false,
  );
  assert.equal(
    rank(stories, { ...prefs, followedTopics: [] }, ["3"])[0].id,
    "3",
  );
});
test("only compatible reports receive AI coverage", () => {
  assert.deepEqual(
    entities(stories).map((e) => e.id),
    ["0", "2", "3"],
  );
  assert.equal(contextFor(stories[1], stories), undefined);
  assert.equal(contextFor(stories[0], stories).timeline.length, 3);
});
test("edition and chart dates sort in opposite directions and handle empty archives", () => {
  assert.equal(editions(stories)[0].date, "2026-12-12");
  assert.equal(coverage(stories).points[0].label, "2026-12-09");
  assert.deepEqual(coverage([]).points, []);
});
