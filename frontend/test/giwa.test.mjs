// Decoding Ammora's LaunchCreated log and launch metadata the way the contract does. Run: node --test test/*.test.mjs (Node 22.18+).
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { decodeDataUri, decodeLog, handle } from "../lib/giwa.ts";
import { actionsFor, parseGen, timeLeft } from "../lib/contracts/types.ts";

const lumen = JSON.parse(readFileSync(new URL("./lumen-log.json", import.meta.url), "utf8"));

test("decodes the real LUMEN launch log from GIWA Sepolia", () => {
  const l = decodeLog(lumen);
  assert.equal(l.token, "0x1a29bc6838ed205ed29546afd9318c3fa5a66868");
  assert.equal(l.creator, "0x4f80b5c475fced34fc9a07ffccf39e1adc1406bf");
  assert.equal(l.config, 10);
  const meta = JSON.parse(decodeDataUri(l.metadataUri));
  assert.equal(meta.symbol, "LUMEN");
  assert.equal(meta.website, "https://teamlink-demo-bars26.vercel.app");
  assert.equal(handle(meta.twitter, "x"), "barisseker26");
});

test("data URIs: base64, url-quoted, and junk", () => {
  assert.equal(decodeDataUri(`data:application/json,${encodeURIComponent('{"a":"ü"}')}`), '{"a":"ü"}');
  assert.equal(decodeDataUri(`data:application/json;base64,${Buffer.from('{"a":1}').toString("base64")}`), '{"a":1}');
  assert.equal(decodeDataUri("https://example.com/x.json"), null);
  assert.equal(decodeDataUri("data:application/json;base64,%%%"), null);
});

test("one account only", () => {
  assert.equal(handle("https://twitter.com/Name_1/", "x"), "name_1");
  assert.equal(handle("https://x.com/intent/tweet", "x"), "");
  assert.equal(handle("https://x.com/a/status/1", "x"), "");
  assert.equal(handle("t.me/joinchat", "tg"), "");
  assert.equal(handle("@abc", "tg"), "");
  assert.equal(handle(42, "x"), "");
});

const link = (over = {}) => ({
  status: "LINKED", creator: "0xaaaa000000000000000000000000000000000000", bond: "0", unbond_after: "", challenge_until: "", ...over,
});
const now = Date.parse("2026-12-03T12:00:00Z");

test("who can do what", () => {
  const team = "0xAAAA000000000000000000000000000000000000";
  const other = "0xbbbb000000000000000000000000000000000000";
  assert.deepEqual([...actionsFor(link(), team, now)].sort(), ["bond", "check"]);
  assert.deepEqual([...actionsFor(link(), other, now)], ["check"]);
  const bonded = link({ bond: "1000000000000000000" });
  assert.ok(actionsFor(bonded, other, now).has("challenge"));
  assert.ok(!actionsFor(bonded, team, now).has("challenge"));
  assert.ok(actionsFor(bonded, team, now).has("unbond"));
  const challenged = link({ status: "CHALLENGED", bond: "1", challenge_until: "2026-12-03T13:00:00" });
  assert.ok(!actionsFor(challenged, other, now).has("settle"));
  assert.ok(actionsFor(challenged, other, now + 2 * 3600_000).has("settle"));
  assert.ok(!actionsFor(challenged, other, now).has("check"));
  const leaving = link({ bond: "1", unbond_after: "2026-12-05T12:00:00" });
  assert.ok(!actionsFor(leaving, team, now).has("release"));
  assert.ok(actionsFor(leaving, other, now + 3 * 86400_000).has("release"));
  // after five unclear second readings: still bonded, challengeable, not releasable until a check links it again
  const undecided = link({ status: "UNCLEAR", bond: "1", unbond_after: "2026-12-05T12:00:00" });
  assert.ok(actionsFor(undecided, other, now).has("challenge"));
  assert.ok(!actionsFor(undecided, other, now + 3 * 86400_000).has("release"));
  assert.ok(actionsFor(undecided, other, now).has("check"));
});

test("amounts and times", () => {
  assert.equal(parseGen("0.1"), 10n ** 17n);
  assert.equal(parseGen("1.5"), 15n * 10n ** 17n);
  assert.equal(parseGen("-1"), null);
  assert.equal(parseGen("1e3"), null);
  assert.equal(timeLeft("2026-12-03T12:30:00", now), "in 30 min");
  assert.equal(timeLeft("2026-12-03T11:00:00", now), "now");
});

test("decodes an ABI string, as GIWA returns LUMEN's name()", async () => {
  const { abiString } = await import("../lib/giwa.ts");
  const lumenName =
    "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000054c756d656e000000000000000000000000000000000000000000000000000000";
  assert.equal(abiString(lumenName), "Lumen");
  assert.equal(abiString("0x"), "");
  assert.equal(abiString("0x1234"), "");
});
