---
base: 1213de25142b13bcbf6716789b55619bba2cf8c7
sources:
  - { id: S1, kind: friction, said: "2026-12-06: /action papers \"llm agents\" works only with a local commit adding papers to CHAT_COMMANDS, though the workflow's operation already spells cli: { words: [papers] }" }
  - { id: S2, kind: code, ref: "packages/cli/src/chat-action.ts", symbol: "CHAT_COMMANDS", said: "the chat's /action runs only this fixed list, whose own comment says it becomes the command line's operations when that row lands" }
  - { id: S3, kind: code, ref: "packages/cli/src/operations/commands.ts", symbol: "register", said: "a mounted operation with cli words already runs as `amy <words>`, its positional fields arguments and the rest flags; runOne's `amy --workflow <w> <argv>` reaches it unchanged" }
  - { id: S4, kind: reference, ref: "docs/design/an-operation-is-a-step.md", said: "an operation is a contract a mounted plugin offers by id; what a machine can do is what it mounted" }
  - { id: S5, kind: decision, said: "a fixed command wins over an operation spelled the same, so a plugin cannot change what `/action stop` or `/action config apply` does; decided 2026-12-07" }
touches:
  - packages/cli/src/chat-action.ts
  - packages/cli/src/operations/argv.ts
  - packages/cli/src/index.ts
  - packages/cli/tests/chat-action.test.ts
  - docs/guides/the-chat.md
criteria:
  - { id: A1, statement: "a mounted operation that spells cli words is offered to /action and runs as `amy <words> <args>`", proof: "test:packages/cli/tests/chat-action.test.ts", sources: [S1, S3], done: true }
  - { id: A2, statement: "an operation that is not mounted is not offered: the turn naming it is refused by name and nothing runs", proof: "test:packages/cli/tests/chat-action.test.ts", sources: [S4], done: true }
  - { id: A3, statement: "a fixed command wins over an operation spelled the same: one spec, the fixed one", proof: "test:packages/cli/tests/chat-action.test.ts", sources: [S2, S5], done: true }
  - { id: A4, statement: "an operation's positional fields are its args and its other input fields are the flags the CLI spells, a boolean with its --no- form", proof: "test:packages/cli/tests/chat-action.test.ts", sources: [S3], done: true }
crosses:
  - { mechanism: mount-and-capabilities, answer: n/a, why: "the chat reads the operations a machine already mounted and runs them through the command line; nothing is mounted, claimed or dispatched differently" }
guarantee:
  - { holds: "the chat offers a command only if it is on the fixed list or a mounted operation spells it", not_against: "what that operation does once run, which is the operation's own contract" }
  - { holds: "a fixed command is never replaced by an operation spelled the same", not_against: "an operation spelling words the fixed list does not" }
failures:
  - { step: offering, when: "a loop's workflow did not mount, so no operation is mounted", goes_to: "the chat offers the fixed list alone and still takes /action" }
cut:
  - "running an operation in the loop instead of as amy: refused; the command line already dispatches it, and runOne stays as it is"
  - "an operation spelling a name the fixed list holds: refused by dropping it from the offer (S5), not by an error at mount"
exit: "`/action papers \"llm agents\"` runs the workflow's papers operation with no local edit to CHAT_COMMANDS"
---
# The chat runs what is mounted

The chat's `/action` runs a fixed list of commands, though a mounted plugin or workflow already brings commands of its own. A person had to add theirs to the list by hand; the chat offers what the machine mounted, beside the list.
