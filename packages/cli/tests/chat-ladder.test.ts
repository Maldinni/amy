import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { CommandResult, Conversation, Event, HostServices, answerTheChat, mount } from "@amykit/core";
import { SpecTable } from "@amykit/model-specs";
import { printingChild } from "@amykit/test-fixtures";
import { assembleChat, chatLadderProblems, chatPartsOf } from "../src/assemble.js";
import { pricedForTheCeiling } from "../src/chat-pricing.js";
import { loadConfigFrom } from "../src/config.js";
import { load } from "../src/loader.js";
import { Profile } from "../src/profiles.js";
import { chatLadder, pluginSlices } from "../src/slices.js";

const PROFILE: Profile = { name: "chat", workflow: "@amykit/workflow-ticket-to-qa", plugins: [], takesNotes: false, takesTasks: false, settings: {} };
const HARNESSES = ["@amykit/plugin-claude", "@amykit/plugin-codex", "@amykit/plugin-hermes-agent"];

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** What a codex app-server says for one turn: it records the model its thread was started with and ends the turn as told. */
function appServer(models: (string | null)[], status: "completed" | "failed") {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const child = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough(), kill: () => true });
  const send = (message: object) => stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  let buffer = "";
  stdin.on("data", (chunk: Buffer) => {
    const lines = (buffer + chunk.toString()).split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines.filter(Boolean)) {
      const request = JSON.parse(line) as { id: number; method: string; params: { model?: string | null } };
      if (request.method === "thread/start") {
        models.push(request.params.model ?? null);
        send({ id: request.id, result: { thread: { id: "thread-1" } } });
      } else {
        send({ id: request.id, result: {} });
      }
      if (request.method === "turn/start") {
        send({ method: "turn/completed", params: { turn: { status, items: status === "completed" ? [{ type: "agentMessage", text: "codex says hi" }] : [], error: null } } });
      }
    }
  });
  stdin.on("end", () => {
    child.emit("exit", 0, null);
    child.emit("close", 0, null);
  });
  return child as never;
}

/** The three harness plugins mounted as the chat ladder asks, with a runner that records what each CLI was started with. */
async function mounted(ladder: string, answers: { claude: boolean; codex: boolean }) {
  const invoked: { command: string; args: readonly string[] }[] = [];
  const codexModels: (string | null)[] = [];
  const runner = {
    run: async (command: string, args: readonly string[]): Promise<CommandResult> => {
      invoked.push({ command, args });
      if (command === "codex" && args[0] === "--version") return { ok: true, exitCode: 0, stdout: "codex-cli 0.166.4", stderr: "" };
      if (command === "claude") return { ok: answers.claude, exitCode: answers.claude ? 0 : 1, stdout: JSON.stringify({ type: "result", is_error: !answers.claude, result: answers.claude ? "claude says hi" : "it went wrong" }), stderr: "" };
      return { ok: true, exitCode: 0, stdout: "hermes says hi", stderr: "" };
    },
    spawn: (command: string, args: readonly string[]) => {
      if (command === "codex") return appServer(codexModels, answers.codex ? "completed" : "failed");
      return printingChild((prompt) => runner.run(command, args, { stdin: prompt } as never));
    },
  } as unknown as HostServices["runner"];
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amy-chat-ladder-"));
  dirs.push(root);
  const config = loadConfigFrom(root, `chat:\n  ladder: ${ladder}\n`);
  const loaded = await load(HARNESSES);
  expect(loaded.problems).toEqual([]);
  const outcome = await mount(loaded.plugins, pluginSlices(config, PROFILE, root), { runner, now: () => new Date("2026-12-01T12:00:00.000Z"), paths: { state: path.join(root, ".amy") } });
  if (!outcome.ok) throw new Error(outcome.problems.join("; "));
  return { config, parts: chatPartsOf(outcome.mounted), invoked, codexModels, root };
}

/** A chat holding the messages written to it, and what amy said back. */
function chatOf() {
  const pending: { id: string; at: string; author: string; text: string; place: string }[] = [];
  const said: string[] = [];
  const conversation = {
    known: async () => undefined,
    open: async () => ({ id: "x" }),
    post: async () => "x",
    replies: async () => [],
    chat: async () => [...pending],
    settle: async (id: string) => void pending.splice(pending.findIndex((one) => one.id === id), 1),
    say: async (_place: string, text: string) => (said.push(text), String(said.length)),
    revise: async () => undefined,
  } as unknown as Conversation;
  return { conversation, said, write: (text: string, place = "chat") => pending.push({ id: `m${pending.length}`, at: new Date().toISOString(), author: "op", text, place }) };
}

describe("a chat ladder of models (A4)", () => {
  it("starts each harness's own CLI with the model its rung names, and logs the run against that harness and model", async () => {
    const world = await mounted("[claude:opus, codex:gpt-5, hermes:qwen]", { claude: false, codex: true });
    const chat = chatOf();
    const events: Event[] = [];
    const desk = {
      conversation: chat.conversation,
      harnesses: world.parts.harnesses,
      ladder: chatLadder(world.config, PROFILE),
      cwd: world.root,
      log: { append: (event: Event) => void events.push(event), read: () => [...events] },
      runner: { run: async (): Promise<CommandResult> => ({ ok: false, exitCode: 128, stdout: "", stderr: "not a git repository" }) },
      directory: path.join(world.root, "chat"),
      commands: [],
      act: async () => ({ text: "" }),
      spend: { budget: { mayStart: () => ({ ok: true as const }) }, log: { append: (event: Event) => void events.push(event), read: () => [...events] } },
    };
    // A read-only question climbs past claude to codex; hermes -z cannot run read-only, so it is pinned for an action turn.
    chat.write("say hi");
    chat.write("/harness hermes:qwen", "hermes");
    chat.write("/action say hi", "hermes");

    await answerTheChat(desk);

    const started = (command: string) => world.invoked.find((one) => one.command === command)!.args;
    expect(started("claude").slice(0, 2)).toEqual(["--model", "opus"]);
    expect(world.codexModels).toEqual(["gpt-5"]);
    expect(started("hermes")).toContain("qwen");
    expect(started("hermes")[started("hermes").indexOf("-m") + 1]).toBe("qwen");
    expect(events.filter((event) => event.kind === "agent.run").map((event) => [event.workId, event.detail?.harness, event.detail?.model, event.detail?.outcome])).toEqual([
      ["chat", "claude", "opus", "failed"],
      ["chat", "codex", "gpt-5", "completed"],
      ["chat", "hermes", "qwen", "completed"],
    ]);
    expect(chat.said).toContain("codex:gpt-5 answered; claude:opus did not finish this turn.\n\ncodex says hi");
  });

  it("answers with codex and the model it names when that rung is first", async () => {
    const world = await mounted("[codex:gpt-5, claude:opus]", { claude: true, codex: true });
    const chat = chatOf();
    const desk = {
      conversation: chat.conversation,
      harnesses: world.parts.harnesses,
      ladder: chatLadder(world.config, PROFILE),
      cwd: world.root,
      log: { append: () => undefined, read: () => [] },
      runner: { run: async (): Promise<CommandResult> => ({ ok: false, exitCode: 128, stdout: "", stderr: "not a git repository" }) },
      directory: path.join(world.root, "chat"),
      commands: [],
      act: async () => ({ text: "" }),
    };
    chat.write("say hi");

    await answerTheChat(desk);

    expect(world.codexModels).toEqual(["gpt-5"]);
    expect(world.invoked.some((one) => one.command === "claude")).toBe(false);
    expect(chat.said.at(-1)).toBe("codex says hi");
  });
});

describe("a chat ladder rung the chat cannot offer (A5)", () => {
  it("is said by a chat-only mount too, so a typo is not skipped in silence when the workflow does not mount", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "amy-chat-only-"));
    dirs.push(root);
    const config = loadConfigFrom(root, "chat:\n  ladder: [claude:opus, clade:opus]\n");
    const profile: Profile = { ...PROFILE, plugins: ["@amykit/plugin-claude"] };
    const runner = { run: async (): Promise<CommandResult> => ({ ok: true, exitCode: 0, stdout: "", stderr: "" }), spawn: () => printingChild(async () => ({ ok: true, exitCode: 0, stdout: "", stderr: "" })) } as unknown as HostServices["runner"];

    const parts = await assembleChat(root, config, profile, { runner, load, log: () => ({ append: () => undefined, read: () => [] }), host: [] });

    expect([...parts.harnesses.keys()]).toEqual(["claude:opus"]);
    expect(parts.problems).toEqual(["`chat.ladder` names `clade:opus`, which no harness contributed. Contributed: claude:opus"]);
  });

  it("is refused at boot when no harness contributes it, as the relay refuses an agent.ladder one", async () => {
    const world = await mounted("[claude:opus]", { claude: true, codex: true });

    expect(chatLadderProblems(["claude:opus"], world.parts)).toEqual([]);
    expect(chatLadderProblems(["claude:opus", "gemini:pro"], world.parts)).toEqual([
      "`chat.ladder` names `gemini:pro`, which no harness contributed. Contributed: claude:opus, codex, hermes",
    ]);
  });

  it("is left out of a chat held to a dollar ceiling it cannot price, and said once in the reply naming it", async () => {
    const world = await mounted("[codex:gpt-unpriced, claude:opus]", { claude: true, codex: true });
    const table = { source: "test", models: [{ model: "claude-opus-4-1", input: 15, output: 75 }] } as unknown as SpecTable;
    const priced = pricedForTheCeiling(world.parts, { perWeek: { costUsd: 50 } }, table);
    const chat = chatOf();
    const desk = {
      conversation: chat.conversation,
      harnesses: priced.parts.harnesses,
      ladder: chatLadder(world.config, PROFILE),
      cwd: world.root,
      log: { append: () => undefined, read: () => [] },
      runner: { run: async (): Promise<CommandResult> => ({ ok: false, exitCode: 128, stdout: "", stderr: "not a git repository" }) },
      directory: path.join(world.root, "chat"),
      commands: [],
      act: async () => ({ text: "" }),
    };
    chat.write("say hi");

    await answerTheChat(desk);

    expect(priced.unpriced).toEqual(["codex:gpt-unpriced"]);
    expect(world.codexModels).toEqual([]);
    expect(chat.said.at(-1)!.split("`codex:gpt-unpriced` is not offered by this chat, so it was skipped.")).toHaveLength(2);
  });
});
