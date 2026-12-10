import assert from "node:assert/strict";
import test from "node:test";
import { romeLocalToDate } from "./rome-time.js";

test("fight times typed in Italian time are stored as the right UTC instant", () => {
  assert.equal(romeLocalToDate("2026-12-13T21:00").toISOString(), "2026-12-13T20:00:00.000Z");
  assert.equal(romeLocalToDate("2026-07-01T21:00").toISOString(), "2026-07-01T19:00:00.000Z");
  assert.equal(romeLocalToDate("2026-13-01T21:00"), null);
  assert.equal(romeLocalToDate("domani"), null);
});
