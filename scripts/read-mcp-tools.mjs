#!/usr/bin/env node
/**
 * Build data/registrar_mcp_tools.json: the tools each registrar's MCP server
 * lists to a client that has not signed in.
 *
 * Two ways a list is read, both without an account:
 *
 *   handshake       initialize, then tools/list, against the server endpoint
 *   published_list  a tool list the registrar serves at a public URL
 *
 * A server that answers initialize with 401 and a Bearer challenge keeps its
 * tool list behind sign-in. It gets a row in servers_checked and no records,
 * so an absence is recorded rather than implied.
 *
 * Recorded per tool: its name and title, the behaviour annotations exactly as
 * the server publishes them (a missing annotation is null, never a default),
 * and the parameters its input schema marks as required. Descriptions are not
 * copied. Annotations are the publisher's own hints about a tool; this script
 * does not call any tool.
 *
 *   node scripts/read-mcp-tools.mjs          read and write the file
 *   node scripts/read-mcp-tools.mjs --check  read, exit 1 if the file is out of date
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { recordChanges } from "./mcp-change-log.mjs";
import { MCP_ENDPOINTS } from "./mcp-endpoints.mjs";

const root = dirname(fileURLToPath(import.meta.url)) + "/..";
const OUT = join(root, "data/registrar_mcp_tools.json");
const UA = "open-domain-data/read-mcp-tools";

// Tool lists a registrar serves at a public URL, next to its endpoint.
const PUBLISHED_LISTS = {
  // Linked from dynadot.com/domain/mcp; the same JSON a tools/list call returns.
  dynadot: "https://mcp.dynadot.com/mcp/tools",
};

const check = process.argv.includes("--check");

function parseBody(body) {
  const trimmed = body.trim();
  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      /* fall through to event-stream parsing */
    }
  }
  for (const line of trimmed.split(/\r?\n/)) {
    const m = line.match(/^data:\s*(\{.*\})\s*$/);
    if (m) {
      try {
        return JSON.parse(m[1]);
      } catch {
        /* keep scanning */
      }
    }
  }
  return null;
}

async function rpc(endpoint, method, params, id, session) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "user-agent": UA,
      ...(session ? { "mcp-session-id": session } : {}),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    signal: AbortSignal.timeout(30_000),
  });
  return {
    status: res.status,
    challenge: res.headers.get("www-authenticate"),
    session: res.headers.get("mcp-session-id"),
    payload: parseBody(await res.text()),
  };
}

/** Every page of tools/list. */
async function listTools(endpoint, session) {
  const tools = [];
  let cursor;
  for (let page = 0; page < 50; page++) {
    const res = await rpc(endpoint, "tools/list", cursor ? { cursor } : {}, 2 + page, session);
    const result = res.payload?.result;
    if (!result?.tools) throw new Error(`tools/list answered HTTP ${res.status} without a tool list`);
    tools.push(...result.tools);
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  return tools;
}

async function readServer(registrarId, endpoint) {
  const base = { registrar_id: registrarId, endpoint };
  const published = PUBLISHED_LISTS[registrarId];
  if (published) {
    const res = await fetch(published, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`${published} answered HTTP ${res.status}`);
    const tools = (await res.json())?.result?.tools;
    if (!Array.isArray(tools)) throw new Error(`${published} did not return a tool list`);
    return { ...base, method: "published_list", source_url: published, tools_listed: true, tools };
  }
  const init = await rpc(endpoint, "initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: UA, version: "1.0" },
  }, 1);
  if (init.status === 401 && /bearer/i.test(init.challenge ?? "")) {
    return { ...base, method: "handshake", source_url: endpoint, tools_listed: false, reason: "sign_in_required", tools: [] };
  }
  const info = init.payload?.result?.serverInfo;
  if (!info?.name) throw new Error(`${endpoint} answered HTTP ${init.status} without serverInfo`);
  const tools = await listTools(endpoint, init.session);
  return {
    ...base,
    method: "handshake",
    source_url: endpoint,
    tools_listed: true,
    server_name: info.name,
    server_version: info.version ?? null,
    tools,
  };
}

const hint = (tool, key) => (typeof tool.annotations?.[key] === "boolean" ? tool.annotations[key] : null);

const signals = JSON.parse(await readFile(join(root, "data/agent_capability_signals.json"), "utf8")).records;
const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");

const servers = [];
const records = [];
for (const rec of signals.filter((r) => r.mcp_interface === true)) {
  const endpoint = MCP_ENDPOINTS[rec.registrar_id];
  if (!endpoint) throw new Error(`${rec.registrar_id} has mcp_interface true and no entry in scripts/mcp-endpoints.mjs`);
  const server = await readServer(rec.registrar_id, endpoint);
  const names = new Set();
  for (const tool of [...server.tools].sort((a, b) => a.name.localeCompare(b.name))) {
    if (names.has(tool.name)) throw new Error(`${rec.registrar_id} lists ${tool.name} twice`);
    names.add(tool.name);
    records.push({
      registrar_id: rec.registrar_id,
      endpoint,
      tool_name: tool.name,
      title: tool.title ?? tool.annotations?.title ?? null,
      read_only_hint: hint(tool, "readOnlyHint"),
      destructive_hint: hint(tool, "destructiveHint"),
      idempotent_hint: hint(tool, "idempotentHint"),
      open_world_hint: hint(tool, "openWorldHint"),
      required_parameters: [...(tool.inputSchema?.required ?? [])],
      source_url: server.source_url,
      sources: [server.method === "published_list" ? "mcp_published_tool_list" : "mcp_tools_list"],
      verification_status: "independently_tested",
      last_checked: now,
    });
  }
  servers.push({
    registrar_id: server.registrar_id,
    endpoint,
    method: server.method,
    source_url: server.source_url,
    tools_listed: server.tools_listed,
    ...(server.reason ? { reason: server.reason } : {}),
    ...(server.server_name ? { server_name: server.server_name, server_version: server.server_version } : {}),
    tool_count: server.tools_listed ? server.tools.length : null,
  });
}

const file = {
  dataset: "registrar_mcp_tools",
  version: now.slice(0, 7).replace("-", "."),
  license: "CC-BY-4.0",
  last_checked: now,
  schema: "https://opendomaindata.org/schemas/registrar-mcp-tools.schema.json",
  note: "One record per tool that a registrar's MCP server lists to a client that has not signed in. servers_checked lists every server read, including those that keep their tool list behind sign-in. Annotations are the publisher's own hints, recorded as published; a hint the server does not send is null.",
  servers_checked: servers,
  count: records.length,
  records,
};

// Compare without the read timestamps, which change on every run.
const strip = (d) =>
  JSON.stringify({ ...d, version: null, last_checked: null, records: d.records.map((x) => ({ ...x, last_checked: null })) });

if (check) {
  const prev = JSON.parse(await readFile(OUT, "utf8"));
  if (strip(prev) !== strip(file)) {
    const before = new Set(prev.records.map((r) => `${r.registrar_id} ${r.tool_name}`));
    const after = new Set(records.map((r) => `${r.registrar_id} ${r.tool_name}`));
    for (const k of after) if (!before.has(k)) console.error(`  added    ${k}`);
    for (const k of before) if (!after.has(k)) console.error(`  removed  ${k}`);
    console.error(`registrar_mcp_tools is out of date (last read ${prev.last_checked}). Run: node scripts/read-mcp-tools.mjs`);
    process.exit(1);
  }
  console.log(`registrar_mcp_tools: unchanged since ${prev.last_checked}.`);
} else {
  const prev = JSON.parse(await readFile(OUT, "utf8"));
  const changes = await recordChanges("registrar_mcp_tools", prev, file);
  await writeFile(OUT, JSON.stringify(file, null, 2) + "\n");
  for (const c of changes) {
    console.log(`change   ${c.registrar_id} ${c.subject} ${c.change}${c.field ? ` ${c.field}: ${JSON.stringify(c.before)} -> ${JSON.stringify(c.after)}` : ""}`);
  }
  for (const s of servers) {
    console.log(`${s.registrar_id.padEnd(22)} ${s.method.padEnd(15)} ${s.tools_listed ? `${s.tool_count} tool(s)` : s.reason}`);
  }
  console.log(`wrote ${records.length} record(s) to data/registrar_mcp_tools.json`);
}
