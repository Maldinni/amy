---
"@amykit/core": minor
"@amykit/plugin-claude": minor
"@amykit/plugin-codex": minor
"@amykit/plugin-hermes-agent": minor
"@amykit/agent-kit": minor
---

**A run handed tools is held to them: `AskContext` gains `tools`, claude runs it under `dontAsk` with `--allowedTools`, and a harness that cannot hold a run to a list refuses it before it starts.**

A step that may run one command and nothing else only asked the agent, in its prompt, to keep to it; under `acceptEdits` the CLI let it run any other. A claude run handed tools now names `Read`, `Grep`, `Glob` and each tool given, and everything else is denied rather than asked about, whatever `permissionMode` is configured. A run handed both tools and `readOnly` stays under `plan`, the stricter, and names only the three readers. Codex and hermes-agent have no way to name single tools, so they refuse such a run before any process starts, spending nothing, as hermes already refuses `readOnly`, and a relay hands the step to the next rung. An empty list, or one with a blank name, is read as no list. The harness conformance suite now asks every harness for a run handed tools and passes it only if it ran held to them (`heldToTools`) or refused.
