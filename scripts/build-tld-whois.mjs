#!/usr/bin/env node
/**
 * Build data/tld_whois.json and data/tld_whois.csv: the WHOIS server IANA's
 * Root Zone Database record names for each delegated top-level domain, and
 * the outcome of one port 43 query to that server.
 *
 * Inputs:
 *   - the delegated list, https://data.iana.org/TLD/tlds-alpha-by-domain.txt
 *   - each TLD's record, https://www.iana.org/domains/root/db/<label>.html,
 *     whose "WHOIS Server" row prints a host name or a dash
 *
 * With --probe, each host is sent one WHOIS query (RFC 3912) for nic.<tld>.
 * The outcome records what came back on the socket and nothing more; the text
 * is not interpreted. A query that returns no text is retried, up to three
 * queries in all.
 *
 * Usage:
 *   node scripts/build-tld-whois.mjs                  read IANA, print counts
 *   node scripts/build-tld-whois.mjs --probe --write  read, query, write both files
 *   node scripts/build-tld-whois.mjs --check          compare the committed hosts with IANA today
 */

import { readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { domainToUnicode } from "node:url";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jsonPath = join(root, "data", "tld_whois.json");
const csvPath = join(root, "data", "tld_whois.csv");

const LIST_URL = "https://data.iana.org/TLD/tlds-alpha-by-domain.txt";
const DB_URL = "https://www.iana.org/domains/root/db";
const UA = "open-domain-data/build-tld-whois (+https://opendomaindata.org)";
const RECORD_CONCURRENCY = 4;
const HOST_CONCURRENCY = 24;
const SAME_HOST_GAP_MS = 700;
const PROBE_TIMEOUT_MS = 12_000;
const ATTEMPTS = 3;

const args = new Set(process.argv.slice(2));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt >= 4) throw err;
      await sleep(2_000 * attempt);
    }
  }
}

async function pool(items, size, worker) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item);
    }),
  );
}

export function parseWhoisServer(html, label) {
  const row = html.match(/>\s*WHOIS Server\s*<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/);
  if (!row) throw new Error(`IANA record for ${label}: no "WHOIS Server" row`);
  const value = row[1].replace(/<[^>]+>/g, " ").trim().toLowerCase();
  if (value === "-" || value === "") return null;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(value)) {
    throw new Error(`IANA record for ${label}: "WHOIS Server" is not a host name: ${JSON.stringify(value)}`);
  }
  return value;
}

function queryWhois(host, name) {
  return new Promise((resolve) => {
    let received = 0;
    let settled = false;
    const socket = net.createConnection({ host, port: 43 });
    const done = (outcome) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(outcome);
    };
    socket.setTimeout(PROBE_TIMEOUT_MS);
    socket.on("connect", () => socket.write(`${name}\r\n`));
    socket.on("data", (chunk) => {
      received += chunk.toString("latin1").trim().length;
    });
    socket.on("timeout", () => done(received > 0 ? "answered" : "timeout"));
    socket.on("end", () => done(received > 0 ? "answered" : "no_text"));
    socket.on("close", () => done(received > 0 ? "answered" : "no_text"));
    socket.on("error", (err) => {
      if (received > 0) return done("answered");
      if (["ENOTFOUND", "EAI_AGAIN", "ENODATA"].includes(err.code)) return done("unresolved");
      if (err.code === "ECONNREFUSED") return done("refused");
      if (["ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(err.code)) return done("timeout");
      if (err.code === "ECONNRESET") return done("no_text");
      done("error");
    });
  });
}

async function probeAll(rows) {
  const byHost = new Map();
  for (const row of rows) {
    if (!row.whois_server) continue;
    if (!byHost.has(row.whois_server)) byHost.set(row.whois_server, []);
    byHost.get(row.whois_server).push(row);
  }
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const wanted = (row) => row.whois_server && row.port43 !== "answered";
    const pending = rows.filter(wanted).length;
    if (!pending) break;
    if (attempt > 1) {
      console.error(`attempt ${attempt} for ${pending} records that returned no text`);
      await sleep(30_000);
    }
    await pool([...byHost.entries()], attempt === 1 ? HOST_CONCURRENCY : 3, async ([host, hostRows]) => {
      let first = true;
      for (const row of hostRows) {
        if (!wanted(row)) continue;
        if (!first) await sleep(SAME_HOST_GAP_MS);
        first = false;
        row.port43 = await queryWhois(host, `nic.${row.tld}`);
      }
    });
  }
}

async function readIana() {
  const list = await fetchText(LIST_URL);
  const lines = list.split("\n").map((l) => l.trim()).filter(Boolean);
  const version = lines[0].match(/Version (\d+)/)?.[1];
  if (!version) throw new Error(`${LIST_URL}: no version line`);
  const labels = lines.slice(1).map((l) => l.toLowerCase());
  console.error(`delegated list version ${version}: ${labels.length} TLDs; reading each record...`);
  const rows = [];
  await pool(labels, RECORD_CONCURRENCY, async (label) => {
    const html = await fetchText(`${DB_URL}/${label}.html`);
    rows.push({ tld: label, whois_server: parseWhoisServer(html, label) });
  });
  rows.sort((a, b) => (a.tld < b.tld ? -1 : 1));
  return { version, rows };
}

function csvCell(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  const { version, rows } = await readIana();

  if (args.has("--check")) {
    const committed = JSON.parse(await readFile(jsonPath, "utf8"));
    const before = new Map(committed.records.map((r) => [r.tld, r.whois_server]));
    const now = new Map(rows.map((r) => [r.tld, r.whois_server]));
    const changed = [];
    for (const [tld, host] of now) if (!before.has(tld) || before.get(tld) !== host) changed.push(tld);
    for (const tld of before.keys()) if (!now.has(tld)) changed.push(tld);
    if (changed.length) {
      console.error(`tld_whois: ${changed.length} TLDs differ from IANA today: ${changed.slice(0, 30).join(", ")}`);
      process.exit(1);
    }
    console.log(`tld_whois: all ${rows.length} WHOIS server values match IANA (list version ${version}).`);
    return;
  }

  const probe = args.has("--probe");
  if (probe) {
    console.error("querying each WHOIS server on port 43...");
    await probeAll(rows);
  }

  const today = new Date().toISOString().slice(0, 10);
  const lastChecked = `${today}T00:00:00Z`;
  const records = rows.map((r) => ({
    tld: r.tld,
    unicode_tld: r.tld.startsWith("xn--") ? domainToUnicode(r.tld) : null,
    whois_server: r.whois_server,
    port43: r.whois_server ? (probe ? r.port43 : null) : null,
    iana_url: `${DB_URL}/${r.tld}.html`,
    sources: ["iana"],
    verification_status: "public_sources",
    last_checked: lastChecked,
  }));

  const withServer = records.filter((r) => r.whois_server).length;
  const tally = {};
  for (const r of records) if (r.whois_server) tally[r.port43 ?? "not_queried"] = (tally[r.port43 ?? "not_queried"] ?? 0) + 1;
  console.log(`${records.length} TLDs: ${withServer} name a WHOIS server, ${records.length - withServer} do not. port43: ${JSON.stringify(tally)}`);

  if (!args.has("--write")) {
    console.log("(dry run: pass --write to update data/tld_whois.json and .csv)");
    return;
  }

  const doc = {
    dataset: "tld_whois",
    version: today.slice(0, 7).replace("-", "."),
    license: "CC-BY-4.0",
    last_checked: lastChecked,
    schema: "https://opendomaindata.org/schemas/tld-whois.schema.json",
    upstream: {
      primary_source: DB_URL,
      delegated_list: LIST_URL,
      delegated_list_version: version,
      port43_queried: probe ? today : null,
      port43_method:
        "One WHOIS query (RFC 3912, TCP port 43) for nic.<tld> to the server the record names, from one network, up to three attempts. answered: text came back; no_text: the server accepted the connection and closed it without text; refused: connection refused; timeout: no response within 12 seconds; unresolved: the host name has no address; error: any other failure. The text returned is not interpreted.",
    },
    count: records.length,
    records,
  };
  const body = `{\n${Object.entries(doc)
    .filter(([k]) => k !== "records")
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v, null, 2).replace(/\n/g, "\n  ")}`)
    .join(",\n")},\n  "records": [\n${records.map((r) => `    ${JSON.stringify(r)}`).join(",\n")}\n  ]\n}\n`;
  await writeFile(jsonPath, body);

  const header = ["tld", "unicode_tld", "whois_server", "port43", "iana_url", "verification_status", "last_checked"];
  const csv = [header.join(","), ...records.map((r) => header.map((h) => csvCell(r[h])).join(","))].join("\n") + "\n";
  await writeFile(csvPath, csv);
  console.log("wrote data/tld_whois.json and data/tld_whois.csv");
}

await main();
