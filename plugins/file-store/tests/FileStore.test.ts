import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FileStore } from "../src/FileStore.js";

describe("FileStore", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amy-store-"));

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it("reads an absent store without creating it", () => {
    const records = path.join(root, "records");

    expect(new FileStore(records, false).all()).toEqual([]);
    expect(fs.existsSync(records)).toBe(false);
  });

  it("deletes one record and leaves the rest (delete_leaves_the_rest)", () => {
    const records = new FileStore(path.join(root, "records"));
    for (const id of ["A", "B"]) records.save({ id, state: "NEW", updatedAt: "", attempts: {}, history: [] });

    records.delete("A");
    records.delete("A");

    expect(records.all().map((record) => record.id)).toEqual(["B"]);
  });
});
