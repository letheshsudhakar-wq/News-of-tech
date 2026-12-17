import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { mergePreferences } from "../lib/integration/reader.ts";
const server = http.createServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
process.env.NEXT_PUBLIC_API_BASE_URL =
  "http://127.0.0.1:" + server.address().port;
process.env.NEXT_PUBLIC_USE_MOCK_API = "false";
const api = await import("../lib/integration/api.ts");
let count = 0;
server.on("request", (req, res) => {
  count++;
  if (req.url === "/slow" || req.url === "/feed/interpret") return;
  if (req.url === "/empty") return res.end("[]");
  if (req.url === "/malformed") return res.end("{");
  res.statusCode = Number(req.url.slice(1)) || 404;
  res.end();
});
test.after(() => {
  server.closeAllConnections();
  server.close();
});
test("concurrent anonymous reads deduplicate and keep empty results", async () => {
  count = 0;
  const results = await Promise.all([
    api.request("/empty"),
    api.request("/empty"),
  ]);
  assert.deepEqual(results, [[], []]);
  assert.equal(count, 1);
});
test("session expiration, invalid JSON and missing stories remain errors", async () => {
  await assert.rejects(api.request("/401", { token: "unit-test" }), {
    status: 401,
  });
  await assert.rejects(api.request("/malformed"), /Invalid news/);
  await assert.rejects(api.article("../not-a-slug"), { status: 404 });
  await assert.rejects(api.article("missing"), { status: 404 });
});
test("transient reads retry once, writes do not retry", async () => {
  count = 0;
  await assert.rejects(api.request("/503"), { status: 503 });
  assert.equal(count, 2);
  await assert.rejects(api.request("/503", { body: {} }), { status: 503 });
  assert.equal(count, 3);
});
test("slow reads and cancelled editions are distinguishable", async () => {
  await assert.rejects(api.request("/slow", { timeout: 40 }), { status: 408 });
  const controller = new AbortController();
  const task = api.interpret("technology", controller.signal);
  setTimeout(() => controller.abort(), 30);
  await assert.rejects(task, { status: 499 });
});
test("reject active content URLs and unpublished stories", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,test",
    "//example.org",
    "http://external.invalid",
    "https://user:pw@example.org",
  ])
    assert.equal(api.safeUrl(url), undefined);
  assert.equal(
    api.safeUrl("https://example.org/story"),
    "https://example.org/story",
  );
  assert.deepEqual(
    api.collect([{ status: "draft" }, { status: "retracted" }]),
    [],
  );
});
test("merge keeps existing account choices and avoids duplicates", () => {
  const guest = {
    followedTopics: ["ai", "space", "gadgets"],
    excludedTopics: ["startups", "robotics"],
  };
  const remote = {
    preferred_topics: ["ai", "startups"],
    muted_topics: ["gadgets"],
  };
  assert.deepEqual(mergePreferences(guest, remote), {
    preferred_topics: ["ai", "startups", "space"],
    muted_topics: ["gadgets", "robotics"],
  });
  assert.deepEqual(remote.muted_topics, ["gadgets"]);
});
