import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs, run } from "../bin/callin.js";

test("parseArgs reads flags, values and positionals", () => {
  assert.deepEqual(parseArgs(["call", "--to", "+390111234567", "--wait", "--language=it"]),
    { _: ["call"], to: "+390111234567", wait: true, language: "it" });
});

test("call passes the arguments to the client and prints the result", async () => {
  const seen = []; const printed = [];
  const client = { placeCall: async (a) => { seen.push(a); return { campaignId: "c1", status: "queued" }; } };
  const code = await run(["call", "--to", "+34911234567", "--objective", "Book a table"], { client, print: (v) => printed.push(v) });
  assert.equal(code, 0);
  assert.equal(seen[0].to, "+34911234567");
  assert.equal(seen[0].objective, "Book a table");
  assert.deepEqual(printed, [{ campaignId: "c1", status: "queued" }]);
});

test("status --wait waits for the call", async () => {
  const printed = [];
  const client = { waitForCall: async (id) => ({ campaignId: id, finished: true }), getCallResult: async () => { throw new Error("not used"); } };
  await run(["status", "c9", "--wait"], { client, print: (v) => printed.push(v) });
  assert.deepEqual(printed, [{ campaignId: "c9", finished: true }]);
});

test("an unknown command is an error", async () => {
  await assert.rejects(() => run(["dance"], { client: {} }), /Unknown command/);
});
