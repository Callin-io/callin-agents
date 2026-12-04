#!/usr/bin/env node
// Command line for Callin.io: place a phone call with an AI voice agent and read what happened.
// Needs CALLIN_API_KEY (and CALLIN_AGENT_ID to place calls). Output is JSON on stdout,
// so shells and AI agents can parse it; errors go to stderr with a non-zero exit code.
import { Callin, CallinError } from "../src/index.js";

const HELP = `callin: place phone calls with Callin.io AI voice agents

Usage
  callin me                              account behind the API key
  callin agents [--search <text>]        list voice agents
  callin calls [--agent <id>] [--limit <n>]   recent conversations
  callin conversation <id>               one conversation with transcript
  callin call --to <+E.164> --objective <text> [--context <text>]
              [--language <code>] [--agent <id>] [--name <contact>] [--wait]
                                         place a call; --wait blocks until it ends
  callin status <campaignId> [--wait]    status, summary and transcript of a placed call

Environment
  CALLIN_API_KEY    API key from https://app.callin.io (Profile > API Key)
  CALLIN_AGENT_ID   default agent for "call"
  CALLIN_BASE_URL   API base, default https://api.callin.io/api

Docs: https://callin.io/developers`;

/** ["--to", "+39", "--wait", "x"] -> { to: "+39", wait: true, _: ["x"] } */
export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const [key, inline] = a.slice(2).split(/=(.*)/s);
    if (inline !== undefined) out[key] = inline;
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) out[key] = argv[++i];
    else out[key] = true;
  }
  return out;
}

export async function run(argv, { client, print = (v) => console.log(JSON.stringify(v, null, 2)) } = {}) {
  const args = parseArgs(argv);
  const [command, id] = args._;
  if (!command || command === "help" || args.help) { console.log(HELP); return 0; }
  if (command === "version" || args.version) { console.log("callin-sdk 0.2.0"); return 0; }
  const callin = client || new Callin({ baseUrl: process.env.CALLIN_BASE_URL || undefined });
  switch (command) {
    case "me": print(await callin.me()); return 0;
    case "agents": print(await callin.listAgents({ search: args.search === true ? undefined : args.search })); return 0;
    case "calls": print(await callin.listConversations({ agentId: args.agent, pageSize: Number(args.limit) || 20 })); return 0;
    case "conversation":
      if (!id) throw new CallinError("Usage: callin conversation <id>");
      print(await callin.getConversation(id)); return 0;
    case "call": {
      if (typeof args.to !== "string" || typeof args.objective !== "string") throw new CallinError("Usage: callin call --to <+E.164> --objective <text>");
      const placed = await callin.placeCall({ to: args.to, objective: args.objective, context: args.context === true ? "" : args.context || "",
        language: args.language === true ? "" : args.language || "", agentId: args.agent, contactName: args.name === true ? "" : args.name || "" });
      print(args.wait ? await callin.waitForCall(placed.campaignId) : placed); return 0;
    }
    case "status":
      if (!id) throw new CallinError("Usage: callin status <campaignId>");
      print(args.wait ? await callin.waitForCall(id) : await callin.getCallResult(id)); return 0;
    default: throw new CallinError(`Unknown command "${command}". Run "callin help".`);
  }
}

const direct = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (direct || /[\\/]callin(\.js)?$/.test(process.argv[1] || "")) {
  run(process.argv.slice(2)).then((code) => process.exit(code), (e) => {
    console.error(JSON.stringify({ error: { message: e.message, status: e.status ?? null } }));
    process.exit(1);
  });
}
