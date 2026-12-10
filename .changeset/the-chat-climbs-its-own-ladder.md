---
"@amykit/core": minor
"@amykit/cli": minor
---

**The chat climbs its own ladder: `chat.ladder` names the models that answer it, and a turn whose run did not complete is asked of the next rung.**

Before, the chat was answered by whichever harness mounted first, so a config that asked for Opus was answered by Sonnet and nothing read a ladder for the chat. Now a conversation not pinned by `/harness` is answered by the first rung of `chat.ladder`, else of `agent.ladder`, else the first mounted one as before. When a run does not complete the next rung is asked and the answer says which rung gave it; an abandoned run stops there, as a workflow step does, and `/harness` still pins one rung with no climb after it until `/new`. A rung the chat does not offer (priced out under `chat.budget`) is skipped and named in the reply, one no harness contributes is refused at boot, and a skill turn climbs only rungs that can be handed a skill. A turn that may write (`/action`) is not replayed on another rung after a failed run, since that run may have written already; the reply says so and `/harness` pins another rung. `chat.skills` replaces `skills.chat` as the method the chat is started with, and `ladderByStep.chat` and `skills.chat` are refused at load naming the key that replaces each: move the list by hand, `amy update` does not move it yet. A config with `agent.ladder` and no `chat.ladder` now has the chat answered by the first rung of `agent.ladder` rather than the first mounted one.
