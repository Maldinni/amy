import { EventLog, QueueItem, Store, WorkRecord, applyPlan } from "@amykit/core";

/** The little of a queue a forget touches: the looks still waiting at one piece of work. */
export interface Droppable {
  drop(workId: string): number;
  running(): QueueItem[];
}

export type ForgetOutcome =
  /** Nothing is kept of it, so there is nothing to retire. */
  | { kind: "unknown" }
  /** The workflow has no state that is an end to advance it to. */
  | { kind: "no-end" }
  /** Advanced to `to`, with this many pending looks dropped. */
  | { kind: "forgotten"; to: string; dropped: number }
  /** A worker is mid-look at it, and would save its own plan over the tombstone. */
  | { kind: "running" }
  /** Already ended; the looks it still had waiting are dropped all the same. */
  | { kind: "over"; dropped: number };

/**
 * Retires work that cannot end on its own: a ticket removed from the tracker,
 * a pull request that is gone.
 *
 * It advances the record to a terminal state and leaves it there, rather than
 * deleting it. The tracker may still return the id, and with no record the
 * next discovery would start the work over; a terminal record is what refuses
 * it. Removing the record is retention's job, once it has been over for long
 * enough. Which end is chosen does not matter: the log keeps what happened.
 *
 * Refused while a worker holds a look at it: that worker saves the plan it
 * made before this one, and would undo the tombstone. The move is also written
 * to the event log, because the record's own history goes with the record when
 * retention prunes it and the log is what outlives it.
 */
export function forget<R extends WorkRecord>(
  records: Store<R>,
  queue: Droppable,
  log: EventLog,
  terminal: readonly string[],
  workId: string,
  now: Date,
): ForgetOutcome {
  const end = terminal[0];
  if (end === undefined) return { kind: "no-end" };
  if (queue.running().some((item) => item.workId === workId)) return { kind: "running" };
  let from: string | undefined;
  const record = records.update?.(workId, (current) => {
    if (terminal.includes(current.state)) return undefined;
    from = current.state;
    const why = "forgotten by the operator";
    if (process.env.SF_FALSIFIER !== "forget_unlogged") log.append({ at: now.toISOString(), kind: "work.advanced", workId, state: end, detail: { from: current.state, why } });
    return applyPlan(current, { kind: "advance", to: end, effects: [], why }, now);
  });
  if (!record) return { kind: "unknown" };
  const dropped = process.env.SF_FALSIFIER === "forget_keeps_queue" ? 0 : queue.drop(workId);
  return from === undefined ? { kind: "over", dropped } : { kind: "forgotten", to: end, dropped };
}
