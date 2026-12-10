import fs from "node:fs";
import path from "node:path";
import { writeAtomically } from "@amykit/core";

/** One job: a cron, and the operation it calls when it is due. */
export interface Job {
  readonly name: string;
  readonly operation: string;
  readonly input: unknown;
  readonly missed: "once" | "skip";
  /** The first due time after `after`, in the job's own zone. Held apart so a test can plant a wrong clock. */
  next(after: Date): Date | null;
}

/** The instant up to which each job's due times are dealt with, by job. */
export type ScheduleState = Record<string, string>;

export interface ScheduleStore {
  /** Throws when the state exists and cannot be read: firing on a guess would fire twice. */
  read(): ScheduleState;
  write(state: ScheduleState): void;
}

/** What a firing and a skipped time say to the event log. */
export type ScheduleEvent =
  | { kind: "schedule.fired"; detail: { job: string; operation: string; due: string; coalesced: number; error?: string } }
  | { kind: "schedule.skipped"; detail: { job: string; due: string } };

export interface SchedulesOptions {
  readonly jobs: readonly Job[];
  readonly store: ScheduleStore;
  readonly now: () => Date;
  /** How late a due time may run and still be on time. */
  readonly graceMs: number;
  /** Calls the job's operation; answers the refusal, or nothing when it ran. */
  fire(job: Job): Promise<string | undefined>;
  record(event: ScheduleEvent): void;
  report(message: string): void;
}

/**
 * The jobs of one profile, asked once each turn of its loop.
 *
 * A job's state is the instant its due times were last dealt with. It is
 * written before anything fires, so a crash between the two loses a firing
 * and never repeats one. A due time further past than `graceMs` was missed
 * while the loop was not running: `once` folds every one in a gap into a
 * single catch-up, `skip` records each and runs none.
 */
export class Schedules {
  private unreadable: string | undefined;

  constructor(private readonly options: SchedulesOptions) {}

  async ask(): Promise<void> {
    const { jobs, store, now, graceMs } = this.options;
    const at = now();
    const due: { job: Job; onTime: Date[]; late: Date[] }[] = [];
    try {
      const state = store.read();
      let changed = false;
      for (const job of jobs) {
        const through = state[job.name];
        // First sight of a job: nothing before it was ever due for it.
        if (through === undefined) {
          state[job.name] = at.toISOString();
          changed = true;
          continue;
        }
        const times = dueTimes(job, new Date(through), at);
        if (times.length === 0) continue;
        state[job.name] = at.toISOString();
        changed = true;
        due.push({ job, onTime: times.filter((time) => at.getTime() - time.getTime() <= graceMs), late: times.filter((time) => at.getTime() - time.getTime() > graceMs) });
      }
      if (changed) store.write(state);
      this.unreadable = undefined;
    } catch (error) {
      // Said once per cause, not every turn; and nothing fires until it is fixed.
      const message = error instanceof Error ? error.message : String(error);
      if (message !== this.unreadable) this.options.report(`schedules did not run: ${message}`);
      this.unreadable = message;
      return;
    }

    for (const { job, onTime, late } of due) {
      for (const time of onTime) await this.fire(job, time, 0);
      if (job.missed === "skip") {
        for (const time of late) this.options.record({ kind: "schedule.skipped", detail: { job: job.name, due: time.toISOString() } });
      } else if (late.length > 0) {
        await this.fire(job, late[late.length - 1]!, late.length - 1);
      }
    }
  }

  private async fire(job: Job, time: Date, coalesced: number): Promise<void> {
    let error: string | undefined;
    try {
      error = await this.options.fire(job);
    } catch (thrown) {
      error = thrown instanceof Error ? thrown.message : String(thrown);
    }
    this.options.record({
      kind: "schedule.fired",
      detail: { job: job.name, operation: job.operation, due: time.toISOString(), coalesced, ...(error === undefined ? {} : { error }) },
    });
  }
}

/** Every due time after `through` up to and including `at`, oldest first. */
function dueTimes(job: Job, through: Date, at: Date): Date[] {
  const times: Date[] = [];
  for (let next = job.next(through); next !== null && next.getTime() <= at.getTime(); next = job.next(next)) times.push(next);
  return times;
}

/** The state as one JSON file under the profile's state, replaced whole, so a crash leaves the old one. */
export class FileScheduleStore implements ScheduleStore {
  constructor(private readonly file: string) {}

  read(): ScheduleState {
    let text: string;
    try {
      text = fs.readFileSync(this.file, "utf-8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw new Error(`${this.file} cannot be read: ${(error as Error).message}`, { cause: error });
    }
    try {
      const state: unknown = JSON.parse(text);
      if (typeof state !== "object" || state === null || Array.isArray(state)) throw new Error("it is not a mapping of job to instant");
      return state as ScheduleState;
    } catch (error) {
      throw new Error(`${this.file} is not readable state: ${(error as Error).message}`, { cause: error });
    }
  }

  write(state: ScheduleState): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    writeAtomically(this.file, JSON.stringify(state, null, 2));
  }
}
