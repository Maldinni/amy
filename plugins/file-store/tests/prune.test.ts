import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FileStore } from "../src/FileStore.js";

const DAY = 24 * 60 * 60 * 1000;
const RETENTION = { days: 7, terminal: () => ["DONE"] };

describe("FileStore.prune", () => {
  let root: string;
  let records: FileStore;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "amy-store-prune-"));
    records = new FileStore(path.join(root, "records"));
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const keep = (id: string, state: string): void =>
    records.save({ id, state, updatedAt: new Date().toISOString(), attempts: {}, history: [] });

  it("removes a terminal record older than the retention (terminal_record_is_pruned)", () => {
    keep("OLD", "DONE");

    expect(records.prune(RETENTION, new Date(Date.now() + 30 * DAY))).toBe(1);

    expect(records.load("OLD")).toBeNull();
  });

  it("keeps a terminal record inside the retention", () => {
    keep("RECENT", "DONE");

    expect(records.prune(RETENTION, new Date())).toBe(0);

    expect(records.load("RECENT")).not.toBeNull();
  });

  it("never removes a record that has not ended, however old (live_record_is_never_pruned)", () => {
    keep("LIVE", "WORKING");

    expect(records.prune(RETENTION, new Date(Date.now() + 365 * DAY))).toBe(0);

    expect(records.load("LIVE")).not.toBeNull();
  });

  it("skips a record it cannot read instead of failing", () => {
    keep("OLD", "DONE");
    fs.writeFileSync(path.join(root, "records", "BROKEN.json"), "{ not json");

    expect(records.prune(RETENTION, new Date(Date.now() + 30 * DAY))).toBe(1);

    expect(fs.existsSync(path.join(root, "records", "BROKEN.json"))).toBe(true);
  });
});
