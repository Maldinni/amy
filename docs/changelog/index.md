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

### **A run handed tools is held to them: `AskContext` gains `tools`, claude runs it under `dontAsk` with `--allowedTools`, and a harness that cannot hold a run to a list refuses it before it starts.**

`minor` · `@amykit/agent-kit`, `@amykit/core`, `@amykit/plugin-claude`, `@amykit/plugin-codex`, `@amykit/plugin-hermes-agent`

A step that may run one command and nothing else only asked the agent, in its prompt, to keep to it; under `acceptEdits` the CLI let it run any other. A claude run handed tools now names `Read`, `Grep`, `Glob` and each tool given, and everything else is denied rather than asked about, whatever `permissionMode` is configured. A run handed both tools and `readOnly` stays under `plan`, the stricter, and names only the three readers. Codex and hermes-agent have no way to name single tools, so they refuse such a run before any process starts, spending nothing, as hermes already refuses `readOnly`, and a relay hands the step to the next rung. An empty list, or one with a blank name, is read as no list. The harness conformance suite now asks every harness for a run handed tools and passes it only if it ran held to them (`heldToTools`) or refused.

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
