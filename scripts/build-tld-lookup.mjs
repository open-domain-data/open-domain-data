#!/usr/bin/env node
/**
 * Build data/tld_lookup.json and data/tld_lookup.csv: for each delegated
 * top-level domain, whether a lookup of nic.<tld> returned the registry's
 * record by RDAP, by WHOIS, by both or by neither.
 *
 * Inputs (committed datasets, so the read uses the same lists they publish):
 *   - data/tld_rdap.json: the RDAP base URLs IANA's bootstrap file lists
 *   - data/tld_whois.json: the WHOIS server IANA's record names, or null
 *
 * For each TLD:
 *   1. RDAP, where a service is listed: GET <first base URL>domain/nic.<tld>.
 *      answered when the body is an RDAP object (RFC 9083: rdapConformance,
 *      objectClassName or errorCode), whatever the HTTP status. rate_limited
 *      when a 403 or 429 came back without one.
 *   2. WHOIS (RFC 3912, TCP port 43) for nic.<tld>, to the server IANA names,
 *      or to whois.nic.<tld> where it names none. record when the reply has
 *      the line "Domain Name: nic.<tld>"; text when other text came back
 *      (a "TLD is not supported" or no-match notice); rate_limited when the
 *      text says the query limit was exceeded.
 *
 * One backend often serves hundreds of TLDs under different host names, so
 * requests are paced per IP address. Rows that hit a limit or got no reply are
 * asked again after a pause, more slowly.
 *
 * Usage:
 *   node scripts/build-tld-lookup.mjs          query, print counts
 *   node scripts/build-tld-lookup.mjs --write  query, write both files
 */

import dns from "node:dns/promises";
import { readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "data");
const jsonPath = join(dataDir, "tld_lookup.json");
const csvPath = join(dataDir, "tld_lookup.csv");

export const RDAP_OUTCOMES = ["answered", "rate_limited", "http_other", "timeout", "unresolved", "tls_error", "error"];
export const WHOIS_OUTCOMES = ["record", "text", "rate_limited", "no_text", "refused", "timeout", "unresolved", "error"];
export const RECORD_RETURNED_BY = ["both", "rdap_only", "whois_only", "neither", "undetermined"];

const UA = "open-domain-data/build-tld-lookup (+https://opendomaindata.org)";
const IP_CONCURRENCY = 24;
const SAME_IP_GAP_MS = 1_500;
const RETRY_PAUSE_MS = 60_000;
const RETRY_GAP_MS = 12_000;
const TIMEOUT_MS = 15_000;
const WHOIS_HARD_CAP_MS = 25_000;
const MAX_TEXT = 64_000;
const RATE_LIMIT_TEXT = /allowed queries exceeded|query limit|rate limit|too many (queries|requests)|quota exceeded/i;

const args = new Set(process.argv.slice(2));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);

export const rdapQueryUrl = (base, tld) => `${base.endsWith("/") ? base : `${base}/`}domain/nic.${tld}`;

export const isRdapObject = (body) =>
  !!body &&
  typeof body === "object" &&
  !Array.isArray(body) &&
  (Array.isArray(body.rdapConformance) || typeof body.objectClassName === "string" || typeof body.errorCode === "number");

export const whoisHasRecord = (text, tld) =>
  new RegExp(`^\\s*(?:[a-z]\\.\\s*)?\\[?domain(?:[ _]name)?\\]?\\s*[:.]*\\s*nic\\.${tld.replace(/-/g, "\\-")}\\.?\\s*$`, "im").test(text);

/**
 * A query that hit a limit has not said whether that protocol returns the
 * record, so such a row is undetermined rather than counted for the other
 * protocol alone, or as neither.
 */
export function recordReturnedBy(rdap, whois) {
  const viaRdap = rdap === "answered";
  const viaWhois = whois === "record";
  if ((!viaRdap && rdap === "rate_limited") || (!viaWhois && whois === "rate_limited")) return "undetermined";
  if (viaRdap && viaWhois) return "both";
  if (viaRdap) return "rdap_only";
  if (viaWhois) return "whois_only";
  return "neither";
}

function classifyNetError(err) {
  const code = err?.cause?.code ?? err?.code ?? "";
  if (err?.name === "AbortError" || err?.name === "TimeoutError") return "timeout";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN" || code === "ENODATA") return "unresolved";
  if (code === "ECONNREFUSED") return "refused";
  if (["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(code)) return "timeout";
  if (/CERT|SSL|TLS|UNABLE_TO_VERIFY|SELF_SIGNED|DEPTH_ZERO/i.test(code)) return "tls_error";
  return "error";
}

async function queryRdap(url) {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/rdap+json, application/json", "user-agent": UA },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    if (isRdapObject(body)) return { outcome: "answered", status: res.status };
    if (res.status === 403 || res.status === 429 || RATE_LIMIT_TEXT.test(text)) return { outcome: "rate_limited", status: res.status };
    return { outcome: "http_other", status: res.status };
  } catch (err) {
    const outcome = classifyNetError(err);
    return { outcome: outcome === "refused" ? "error" : outcome, status: null };
  }
}

function queryWhois(host, tld) {
  return new Promise((resolve) => {
    let text = "";
    let settled = false;
    const done = (fallback) => {
      if (settled) return;
      settled = true;
      clearTimeout(cap);
      socket.destroy();
      if (!text.trim()) return resolve(fallback);
      if (whoisHasRecord(text, tld)) return resolve("record");
      resolve(RATE_LIMIT_TEXT.test(text) ? "rate_limited" : "text");
    };
    const socket = net.createConnection({ host, port: 43 });
    const cap = setTimeout(() => done("timeout"), WHOIS_HARD_CAP_MS);
    socket.setTimeout(TIMEOUT_MS);
    socket.on("connect", () => socket.write(`nic.${tld}\r\n`));
    socket.on("data", (chunk) => {
      if (text.length < MAX_TEXT) text += chunk.toString("latin1");
      if (whoisHasRecord(text, tld)) done("record");
    });
    socket.on("timeout", () => done("timeout"));
    socket.on("end", () => done("no_text"));
    socket.on("close", () => done("no_text"));
    socket.on("error", (err) => {
      const kind = classifyNetError(err);
      done(kind === "tls_error" ? "error" : kind);
    });
  });
}

async function pool(items, size, worker) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item);
    }),
  );
}

async function addressOf(hosts) {
  const out = new Map();
  await pool([...hosts], 32, async (host) => {
    try {
      out.set(host, (await dns.lookup(host)).address);
    } catch {
      out.set(host, `unresolved:${host}`);
    }
  });
  return out;
}

async function paced(rows, keyOf, ask, gap) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  await pool([...groups.values()], IP_CONCURRENCY, async (group) => {
    for (let i = 0; i < group.length; i++) {
      if (i) await sleep(gap);
      await ask(group[i]);
    }
  });
}

const csvCell = (v) => (v === null || v === undefined ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

export const CSV_COLUMNS = [
  "tld",
  "unicode_tld",
  "rdap_base_url",
  "rdap",
  "rdap_http_status",
  "whois_server",
  "whois_server_listed",
  "whois",
  "record_returned_by",
  "verification_status",
  "last_checked",
];

export function toCsv(records) {
  return [CSV_COLUMNS.join(","), ...records.map((r) => CSV_COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\n") + "\n";
}

export function toJson(file) {
  const { records, ...head } = file;
  const headText = JSON.stringify(head, null, 2).replace(/\n}$/, "");
  return `${headText},\n  "records": [\n${records.map((r) => `    ${JSON.stringify(r)}`).join(",\n")}\n  ]\n}\n`;
}

async function main() {
  const rdap = JSON.parse(await readFile(join(dataDir, "tld_rdap.json"), "utf8"));
  const whois = JSON.parse(await readFile(join(dataDir, "tld_whois.json"), "utf8"));
  const rdapBase = new Map(rdap.records.map((r) => [r.tld, r.rdap_base_urls[0]]));
  const checked = `${today()}T00:00:00Z`;

  const rows = whois.records.map((w) => ({
    tld: w.tld,
    unicode_tld: w.unicode_tld,
    rdap_base_url: rdapBase.get(w.tld) ?? null,
    rdap: null,
    rdap_http_status: null,
    whois_server: w.whois_server ?? `whois.nic.${w.tld}`,
    whois_server_listed: w.whois_server !== null,
    whois: null,
    record_returned_by: null,
    verification_status: "independently_tested",
    last_checked: checked,
  }));

  const rdapRows = rows.filter((r) => r.rdap_base_url);
  const rdapHost = (r) => new URL(r.rdap_base_url).host;
  const addr = await addressOf(new Set([...rdapRows.map(rdapHost), ...rows.map((r) => r.whois_server)]));
  const askRdap = async (row) => {
    const { outcome, status } = await queryRdap(rdapQueryUrl(row.rdap_base_url, row.tld));
    row.rdap = outcome;
    row.rdap_http_status = status;
  };
  const askWhois = async (row) => {
    row.whois = await queryWhois(row.whois_server, row.tld);
  };
  const againRdap = (r) => r.rdap !== "answered" && r.rdap !== "unresolved";
  const againWhois = (r) => ["rate_limited", "no_text", "timeout", "error"].includes(r.whois);

  console.error(`RDAP: ${rdapRows.length} TLDs; WHOIS: ${rows.length} TLDs`);
  await Promise.all([
    paced(rdapRows, (r) => addr.get(rdapHost(r)), askRdap, SAME_IP_GAP_MS),
    paced(rows, (r) => addr.get(r.whois_server), askWhois, SAME_IP_GAP_MS),
  ]);
  for (let pass = 1; pass <= 2; pass++) {
    const r1 = rdapRows.filter(againRdap);
    const w1 = rows.filter(againWhois);
    if (!r1.length && !w1.length) break;
    console.error(`pass ${pass + 1}: asking ${r1.length} RDAP and ${w1.length} WHOIS rows again`);
    await sleep(RETRY_PAUSE_MS);
    await Promise.all([
      paced(r1, (r) => addr.get(rdapHost(r)), askRdap, RETRY_GAP_MS),
      paced(w1, (r) => addr.get(r.whois_server), askWhois, RETRY_GAP_MS),
    ]);
  }
  for (const r of rows) r.record_returned_by = recordReturnedBy(r.rdap, r.whois);

  const tally = rows.reduce((acc, r) => ((acc[r.record_returned_by] = (acc[r.record_returned_by] ?? 0) + 1), acc), {});
  console.log(JSON.stringify(tally));

  const file = {
    dataset: "tld_lookup",
    version: today().slice(0, 7).replace("-", "."),
    license: "CC-BY-4.0",
    last_checked: checked,
    schema: "https://opendomaindata.org/schemas/tld-lookup.schema.json",
    upstream: {
      rdap_bootstrap: rdap.upstream.primary_source,
      rdap_bootstrap_publication: rdap.upstream.publication,
      whois_servers: whois.upstream.primary_source,
      whois_servers_read: whois.last_checked.slice(0, 10),
      delegated_list_version: whois.upstream.delegated_list_version,
      queried: today(),
      method:
        "From one network. RDAP: a GET for domain/nic.<tld> under the first base URL IANA's bootstrap file lists; answered when the body is an RDAP object (RFC 9083), with any HTTP status. WHOIS: a query for nic.<tld> on TCP port 43 (RFC 3912) to the server IANA's record names, or to whois.nic.<tld> where it names none; record when the reply has the line Domain Name: nic.<tld>. Requests paced per IP address; rows that hit a limit or got no reply asked twice more after a pause, at 12 seconds per address. A service that did not answer from this network may answer from another.",
    },
    count: rows.length,
    records: rows,
  };
  if (args.has("--write")) {
    await writeFile(jsonPath, toJson(file));
    await writeFile(csvPath, toCsv(rows));
    console.log("wrote data/tld_lookup.json and data/tld_lookup.csv");
  } else {
    console.log("(dry run: pass --write to update the files)");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
