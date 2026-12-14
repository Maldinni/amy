import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WorkRecord } from "@amykit/core";
import { FileEventLog } from "@amykit/plugin-file-log";
import { FileQueue } from "@amykit/plugin-file-queue";
import { FileStore } from "@amykit/plugin-file-store";
// Loaded as each test starts, so a module that is not written yet fails its tests on the call, as an assertion, and not the whole file as a missing import.
let forget: typeof import("../src/forget.js").forget;
beforeEach(async () => {
  ({ forget } = await import("../src/forget.js").catch(() => ({}) as never));
});

const NOW = new Date("2026-12-01T10:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const live: WorkRecord = { id: "GONE-1", state: "WORKING", updatedAt: NOW.toISOString(), attempts: {}, history: [] };

describe("amy forget", () => {
  let root: string;
  let records: FileStore;
  let queue: FileQueue;
  let log: FileEventLog;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "amy-forget-"));
    records = new FileStore(path.join(root, "records"));
    queue = new FileQueue(path.join(root, "queue"));
    log = new FileEventLog(path.join(root, "log"));
    records.save(live);
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it("drops the pending queue items of the work it retires, and only that work's (forget_drops_the_queue)", () => {
    queue.enqueue({ workId: "GONE-1", reason: "found" }, NOW);
    queue.enqueue({ workId: "GONE-1", reason: "chained", delayMs: DAY }, NOW);
    queue.enqueue({ workId: "OTHER-1", reason: "found" }, NOW);

    const outcome = forget(records, queue, log, ["DONE"], "GONE-1", NOW);

    expect(outcome).toEqual({ kind: "forgotten", to: "DONE", dropped: 2 });
    expect(queue.pending().map((item) => item.workId)).toEqual(["OTHER-1"]);
    expect(records.load("GONE-1")?.state).toBe("DONE");
  });

  it("leaves a tombstone, not a hole, so the work is not rediscovered", () => {
    forget(records, queue, log, ["DONE"], "GONE-1", NOW);

    expect(records.load("GONE-1")?.history.at(-1)).toMatchObject({ from: "WORKING", to: "DONE" });
  });

  it("refuses work a worker is looking at, and changes nothing", () => {
    queue.enqueue({ workId: "GONE-1", reason: "found" }, NOW);
    queue.claim(NOW);

    expect(forget(records, queue, log, ["DONE"], "GONE-1", NOW)).toEqual({ kind: "running" });
    expect(records.load("GONE-1")?.state).toBe("WORKING");
    expect(log.read()).toEqual([]);
  });

  it("says so when nothing is kept of the work", () => {
    expect(forget(records, queue, log, ["DONE"], "NOPE-1", NOW)).toEqual({ kind: "unknown" });
  });

  it("keeps in the event log everything that happened to a record once it is pruned (log_outlives_the_record)", () => {
    forget(records, queue, log, ["DONE"], "GONE-1", NOW);

    const pruned = new FileStore(path.join(root, "records")).prune({ days: 7, terminal: () => ["DONE"] }, new Date(NOW.getTime() + 30 * DAY));

    expect(pruned).toBe(1);
    expect(records.load("GONE-1")).toBeNull();
    expect(log.read().filter((event) => event.workId === "GONE-1")).toMatchObject([
      { kind: "work.advanced", state: "DONE", detail: { from: "WORKING", why: "forgotten by the operator" } },
    ]);
  });
});
