import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { WorkflowRuntime, applyPlan } from "@amykit/core";
import { FileQueue } from "@amykit/plugin-file-queue";
import type { TicketRecord } from "@amykit/workflow-ticket-to-qa";
import { InMemoryStore, WORKDAY, ticketWorkerDeps } from "@amykit/test-fixtures";
import { Worker } from "../src/Worker.js";

describe("Worker.discover, after work was retired", () => {
  let root: string;
  let queue: FileQueue;
  let records: InMemoryStore;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "amy-discover-forgotten-"));
    queue = new FileQueue(path.join(root, "queue"));
    records = new InMemoryStore();
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  const runtime: WorkflowRuntime = {
    policy: {},
    // The tracker still returns the id: the work cannot end on its own.
    found: async () => ["GONE-1"],
    newRecord: (id, at) => ({ id, state: "NEW", updatedAt: at.toISOString(), attempts: {}, history: [] }),
    observe: async () => ({}),
    actions: {},
    apply: (record) => record,
  };

  it("does not enqueue work that amy forget advanced to a terminal state (forgotten_work_is_not_rediscovered)", async () => {
    const deps = await ticketWorkerDeps({ now: () => WORKDAY });
    const worker = new Worker({ ...deps, queue, records, runtime });
    const live = runtime.newRecord("GONE-1", WORKDAY);
    // What `amy forget` writes: an advance to an end, through the same fold a move uses.
    records.save(applyPlan(live as TicketRecord, { kind: "advance", to: deps.workflow.terminalStates[0]!, effects: [], why: "forgotten by the operator" }, WORKDAY));

    await expect(worker.discover()).resolves.toEqual([]);

    expect(queue.pending()).toEqual([]);
  });
});
