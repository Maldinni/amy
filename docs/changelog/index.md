---
title: News
description: What shipped, and what is about to.
group: News
order: 1
---

# News

Every release, and everything written down and not released yet.

The released half comes from the releases on GitHub, cached into this repository
so that building the documentation never needs a network. The unreleased half
comes from the changesets in the working tree, which is the only one of the two
that exists before a release does.

```sh
npm run docs:changelog     # refresh the cache from GitHub
```

## Coming next

<!-- amy:generated changelog-unreleased -->

### **Work that is over goes away: a record that has ended is pruned once it is old enough, and `amy forget <workId>` retires work that cannot end on its own.**

`minor` · `@amykit/cli`, `@amykit/core`, `@amykit/plugin-file-queue`, `@amykit/plugin-file-store`

The queue forgot finished items after `retentionDays`; the store never forgot anything, so a record stayed on disk until somebody removed the file by hand and the directory grew for as long as the machine ran. `Store` gains `delete(workId)`, and `@amykit/plugin-file-store` gains `retentionDays`, defaulting to the queue's and set from the same top-level number, with a sweep on each save that removes a record in a terminal state past it. A record that has not ended is never pruned, however old: the tracker may still return its id, and with the record gone the next look would start the work over. The event log still holds everything that happened to a pruned record. `amy forget <workId>` advances live work to a terminal state, a tombstone that refuses rediscovery rather than a deletion, and drops its pending queue items; it is how work whose ticket was removed or whose pull request is gone is retired without `rm`. `delete` is optional on the port, as `update` is: a store without it is never pruned.

<!-- amy:end changelog-unreleased -->

## Released

<!-- amy:generated changelog-releases -->

No release has been cut yet. The release workflow is deliberately dormant until
somebody arms it, so this is the truth rather than a fetch that failed —
see [the release path](../development/releasing.md).

<!-- amy:end changelog-releases -->

## Per-package changelogs

Each package carries its own `CHANGELOG.md`, written by `changeset version`. The
news above is the whole workspace; a package's own file is the one to read when
you depend on exactly that package.

## How a change gets here

Every change a user would notice needs a changeset:

```sh
npm run changeset
```

Written for somebody reading it six months from now: **what changed, and why it
was wrong before.** A changelog entry that says what the diff says is one nobody
gains anything from reading.

See [Releasing](../development/releasing.md).
