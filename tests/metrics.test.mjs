import test from "node:test";
import assert from "node:assert/strict";
import { summarize, csv } from "../lib/metrics.ts";

test("weighted engagement and sparse metrics", () => {
  const aggregate = summarize([
    { reach: 100, likes: 10 },
    { reach: 300, comments: 5, saves: 5 },
    { likes: 50 },
  ]);
  assert.equal(aggregate.average, 200);
  assert.equal(aggregate.engagement, 5);
  assert.equal(aggregate.likes, 60);
  assert.equal(aggregate.views, undefined);
  assert.equal(summarize([{ reach: 0, comments: 4 }]).engagement, undefined);
});
test("spreadsheet cells block formulas and escape quotes", () => {
  assert.equal(csv([["=10", '"test"', -4]]), '\uFEFF"\'=10","""test""","-4"');
});
