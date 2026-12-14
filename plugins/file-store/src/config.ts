import { ConfigSchema } from "@amykit/core";

/** What this plugin needs told to it, and nothing more. */
export const configSchema = {
  directory: {
    type: "string",
    description:
      "where the records are kept, relative to the state directory. One per workflow, so two profiles under one `.amy` do not read each other's work",
    default: "tickets",
  },
  retentionDays: {
    type: "number",
    description: "how long a record that has ended is kept before it is pruned; one that has not ended is never pruned",
    default: 7,
  },
  briefsDirectory: {
    type: "string",
    description:
      "deprecated: where briefs are kept, translated to @amykit/plugin-file-brief-store so existing installs keep their briefs",
  },
} satisfies ConfigSchema;
