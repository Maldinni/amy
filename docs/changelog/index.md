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

### **The chat climbs its own ladder: `chat.ladder` names the models that answer it, and a turn whose run did not complete is asked of the next rung.**

`minor` · `@amykit/cli`, `@amykit/core`

Before, the chat was answered by whichever harness mounted first, so a config that asked for Opus was answered by Sonnet and nothing read a ladder for the chat. Now a conversation not pinned by `/harness` is answered by the first rung of `chat.ladder`, else of `agent.ladder`, else the first mounted one as before. When a run does not complete the next rung is asked and the answer says which rung gave it; an abandoned run stops there, as a workflow step does, and `/harness` still pins one rung with no climb after it until `/new`. A rung the chat does not offer (priced out under `chat.budget`) is skipped and named in the reply, one no harness contributes is refused at boot, and a skill turn climbs only rungs that can be handed a skill. A turn that may write (`/action`) is not replayed on another rung after a failed run, since that run may have written already; the reply says so and `/harness` pins another rung. `chat.skills` replaces `skills.chat` as the method the chat is started with, and `ladderByStep.chat` and `skills.chat` are refused at load naming the key that replaces each: move the list by hand, `amy update` does not move it yet. A config with `agent.ladder` and no `chat.ladder` now has the chat answered by the first rung of `agent.ladder` rather than the first mounted one.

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
