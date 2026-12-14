---
"@amykit/core": minor
"@amykit/plugin-file-store": minor
"@amykit/plugin-file-queue": minor
"@amykit/cli": minor
---

**Work that is over goes away: a record that has ended is pruned once it is old enough, and `amy forget <workId>` retires work that cannot end on its own.**

The queue forgot finished items after `retentionDays`; the store never forgot anything, so a record stayed on disk until somebody removed the file by hand and the directory grew for as long as the machine ran. `Store` gains `delete(workId)`, and `@amykit/plugin-file-store` gains `retentionDays`, defaulting to the queue's and set from the same top-level number, with a sweep on each save that removes a record in a terminal state past it. A record that has not ended is never pruned, however old: the tracker may still return its id, and with the record gone the next look would start the work over. The event log still holds everything that happened to a pruned record. `amy forget <workId>` advances live work to a terminal state, a tombstone that refuses rediscovery rather than a deletion, and drops its pending queue items; it is how work whose ticket was removed or whose pull request is gone is retired without `rm`. `delete` is optional on the port, as `update` is: a store without it is never pruned.
