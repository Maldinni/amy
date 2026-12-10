import { Cron } from "croner";
import { ConfigSchema } from "@amykit/core";
import type { Job } from "./Schedules.js";

/** What this plugin needs told to it, and nothing more. */
export const configSchema = {
  jobs: {
    type: "record",
    description:
      "the jobs, by name: `{ cron, operation, input, timezone, missed }`. `cron` is a five or six field expression, `operation` the id of a mounted operation that writes only the queue, and `input` what it is called with",
    default: {},
  },
  timezone: {
    type: "string",
    description: "the time zone every cron is read in, as an IANA name like `America/Sao_Paulo`; empty is the machine's own. A job's own `timezone` wins",
    default: "",
  },
  missed: {
    type: "string",
    description: "what a due time the loop was not running for becomes: `once` runs one catch-up per job and gap, folded into the first time after it that is on time, and `skip` runs none. A gap lists at most 1000 times per turn, and the line says when more followed. A job's own `missed` wins",
    default: "once",
  },
  graceMs: {
    type: "number",
    description: "how late a firing may run and still be on time rather than missed, which is one loop turn and the work it waits behind. A turn held longer than this, by a long agent run, is a gap like a sleep: under `once` the time runs late as a catch-up, under `skip` it is skipped, not delayed",
    default: 5 * 60 * 1000,
  },
} satisfies ConfigSchema;

const MISSED = ["once", "skip"] as const;
type Missed = (typeof MISSED)[number];

const isMissed = (value: unknown): value is Missed => MISSED.includes(value as Missed);

/** Whether the zone is one this machine knows; croner reads an unknown one as the machine's own. */
function knownZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/**
 * The jobs a profile names, each refused naming the job and the setting that
 * is wrong, so a typo is a boot refusal and not a morning that never ran.
 */
export function readJobs(config: { jobs: Record<string, unknown>; timezone?: string; missed?: string }): Job[] {
  const problems: string[] = [];
  const jobs: Job[] = [];
  const zone = config.timezone || undefined;
  const missed = config.missed || "once";
  if (!isMissed(missed)) problems.push(`\`missed\` must be "once" or "skip", not ${JSON.stringify(missed)}`);
  if (zone && !knownZone(zone)) problems.push(`\`timezone\` ${JSON.stringify(zone)} is not a time zone`);

  for (const [name, given] of Object.entries(config.jobs)) {
    const job = given as Record<string, unknown> | null;
    const refuse = (setting: string, why: string) => problems.push(`job \`${name}\`: \`${setting}\` ${why}`);
    if (typeof job !== "object" || job === null || Array.isArray(job)) {
      problems.push(`job \`${name}\` must be a mapping with a \`cron\` and an \`operation\``);
      continue;
    }
    const timezone = job.timezone === undefined ? zone : job.timezone;
    const behaviour = job.missed === undefined ? missed : job.missed;
    if (typeof job.operation !== "string" || job.operation === "") refuse("operation", "must name an operation");
    if (!isMissed(behaviour)) refuse("missed", `must be "once" or "skip", not ${JSON.stringify(behaviour)}`);
    if (timezone !== undefined && (typeof timezone !== "string" || !knownZone(timezone))) {
      refuse("timezone", `${JSON.stringify(timezone)} is not a time zone`);
    }
    if (typeof job.cron !== "string") {
      refuse("cron", "must be a cron expression");
      continue;
    }
    let cron: Cron;
    try {
      cron = new Cron(job.cron, { ...(typeof timezone === "string" ? { timezone } : {}) });
    } catch (error) {
      refuse("cron", `${JSON.stringify(job.cron)} cannot be read: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    if (typeof job.operation === "string" && isMissed(behaviour)) {
      jobs.push({ name, operation: job.operation, input: job.input ?? {}, missed: behaviour, next: (after) => cron.nextRun(after) });
    }
  }

  if (problems.length > 0) throw new Error(problems.join("; "));
  return jobs;
}
