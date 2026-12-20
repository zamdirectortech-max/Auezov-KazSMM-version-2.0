import test from "node:test";
import assert from "node:assert/strict";

const origin = process.env.TEST_ORIGIN || "http://localhost:3100";

test("the public entry point offers staff login", async () => {
  const response = await fetch(origin);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /name="email"/);
});

test("a visitor must sign in before opening the editor", async () => {
  const result = await fetch(origin + "/dashboard/create", { redirect: "manual" });
  assert.equal(result.status, 307);
  assert.equal(new URL(result.headers.get("location"), origin).pathname, "/login");
});

test("legacy generation route is retired", async () => {
  const result = await fetch(origin + "/api/generate", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sourceText: "Studio update" }),
  });
  assert.equal(result.status, 410);
});
