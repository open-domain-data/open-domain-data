#!/usr/bin/env node
/**
 * Build data/registrar_mcp_registry.json from the official MCP Registry.
 *
 * For every registrar in data/registrars.json, list the servers published in
 * the registry under that registrar's own domain, in reverse-DNS form
 * (porkbun.com -> com.porkbun/..., com.porkbun.*). The registry lets only an
 * account that has verified control of a domain publish under its reverse-DNS
 * namespace, so every record here is published by the domain's owner.
 * Servers named after a registrar under any other namespace are not included.
 *
 *   node scripts/read-mcp-registry.mjs          read and write the file
 *   node scripts/read-mcp-registry.mjs --check  read, exit 1 if the file is out of date
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { recordChanges } from "./mcp-change-log.mjs";

const root = dirname(fileURLToPath(import.meta.url)) + "/..";
const OUT = join(root, "data/registrar_mcp_registry.json");
const API = "https://registry.modelcontextprotocol.io/v0/servers";
const META = "io.modelcontextprotocol.registry/official";

const check = process.argv.includes("--check");

async function search(term) {
  const out = [];
  let cursor;
  for (let page = 0; page < 20; page++) {
    const url = new URL(API);
    url.searchParams.set("search", term);
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
    const body = await res.json();
    out.push(...(body.servers ?? []));
    cursor = body.metadata?.nextCursor;
    if (!cursor) break;
  }
  return out;
}

function domainOf(website) {
  return new URL(website).hostname.replace(/^www\./, "");
}

const registrars = JSON.parse(await readFile(join(root, "data/registrars.json"), "utf8")).records;
const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");

const records = [];
const checked = [];
for (const r of registrars) {
  const domain = domainOf(r.website);
  const ns = domain.split(".").reverse().join(".");
  const hits = (await search(domain.split(".")[0])).filter(
    (e) => e.server.name.startsWith(`${ns}/`) || e.server.name.startsWith(`${ns}.`),
  );
  const byName = new Map();
  for (const e of hits) byName.set(e.server.name, [...(byName.get(e.server.name) ?? []), e]);
  for (const [name, versions] of [...byName.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const published = versions.map((v) => v._meta?.[META]?.publishedAt).filter(Boolean).sort();
    const latest = versions.find((v) => v._meta?.[META]?.isLatest) ?? versions[versions.length - 1];
    records.push({
      registrar_id: r.id,
      namespace: ns,
      server_name: name,
      title: latest.server.title ?? null,
      description: latest.server.description ?? null,
      latest_version: latest.server.version,
      version_count: versions.length,
      first_published: published[0] ?? null,
      latest_published: latest._meta?.[META]?.publishedAt ?? null,
      registry_status: latest._meta?.[META]?.status ?? null,
      remote_urls: (latest.server.remotes ?? []).map((x) => x.url).sort(),
      packages: (latest.server.packages ?? []).map((p) => `${p.registryType}:${p.identifier}`),
      repository_url: latest.server.repository?.url ?? null,
      website_url: latest.server.websiteUrl ?? null,
      source_url: `${API}?search=${encodeURIComponent(name)}`,
      sources: ["mcp_registry"],
      verification_status: "public_sources",
      last_checked: now,
    });
  }
  checked.push({ registrar_id: r.id, namespace: ns, server_count: byName.size });
}

const file = {
  dataset: "registrar_mcp_registry",
  version: now.slice(0, 7).replace("-", "."),
  license: "CC-BY-4.0",
  last_checked: now,
  schema: "https://opendomaindata.org/schemas/registrar-mcp-registry.schema.json",
  source: API,
  note: "One record per MCP server published in the official MCP Registry under a registrar's own domain (reverse-DNS namespace). registrars_checked lists every registrar looked up, including those with no server, so an absence is recorded rather than implied.",
  registrars_checked: checked,
  count: records.length,
  records,
};

// Compare without the read timestamps, which change on every run.
const strip = (d) =>
  JSON.stringify({ ...d, version: null, last_checked: null, records: d.records.map((x) => ({ ...x, last_checked: null })) });

if (check) {
  const prev = JSON.parse(await readFile(OUT, "utf8"));
  if (strip(prev) !== strip(file)) {
    console.error(`registrar_mcp_registry is out of date (last read ${prev.last_checked}). Run: node scripts/read-mcp-registry.mjs`);
    process.exit(1);
  }
  console.log(`registrar_mcp_registry: unchanged since ${prev.last_checked}.`);
} else {
  const prev = JSON.parse(await readFile(OUT, "utf8"));
  const changes = await recordChanges("registrar_mcp_registry", prev, file);
  await writeFile(OUT, JSON.stringify(file, null, 2) + "\n");
  for (const c of changes) {
    console.log(`change   ${c.registrar_id} ${c.subject} ${c.change}${c.field ? ` ${c.field}: ${JSON.stringify(c.before)} -> ${JSON.stringify(c.after)}` : ""}`);
  }
  for (const c of checked) console.log(`${c.registrar_id.padEnd(22)} ${c.namespace.padEnd(16)} ${c.server_count} server(s)`);
  console.log(`wrote ${records.length} record(s) to data/registrar_mcp_registry.json`);
}
