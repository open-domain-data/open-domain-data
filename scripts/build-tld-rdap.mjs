#!/usr/bin/env node
/**
 * Build data/tld_rdap.json and data/tld_rdap.csv from IANA's RDAP bootstrap
 * file for the DNS (RFC 9224).
 *
 * The bootstrap file maps top-level domains to the base URLs of the registry's
 * RDAP service. An RDAP client starts a domain lookup from it. This script
 * copies the file as published: one record per TLD it names, URLs in IANA's
 * order. No RDAP service is queried, so a record states that a service is
 * registered with IANA, not that it responded.
 *
 * Usage:
 *   node scripts/build-tld-rdap.mjs           rebuild both files
 *   node scripts/build-tld-rdap.mjs --check   compare the committed file with
 *                                             the live bootstrap, write nothing
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, domainToUnicode } from "node:url";

const root = dirname(fileURLToPath(import.meta.url)) + "/..";
const jsonPath = join(root, "data", "tld_rdap.json");
const csvPath = join(root, "data", "tld_rdap.csv");

export const BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";
const VERSION = "2026.11";

/** Rows of { tld, urls } from the bootstrap document, sorted by TLD. Throws on anything unexpected. */
export function parseBootstrap(doc) {
  if (!doc || !Array.isArray(doc.services) || typeof doc.publication !== "string") {
    throw new Error("bootstrap: missing services or publication");
  }
  const rows = new Map();
  for (const service of doc.services) {
    if (!Array.isArray(service) || service.length !== 2) throw new Error("bootstrap: a service is not [labels, urls]");
    const [labels, urls] = service;
    if (!labels.length || !urls.length) throw new Error("bootstrap: a service with no labels or no URLs");
    for (const url of urls) {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error(`bootstrap: unexpected scheme in ${url}`);
    }
    for (const raw of labels) {
      const tld = String(raw).toLowerCase();
      if (!/^[a-z0-9-]+$/.test(tld)) throw new Error(`bootstrap: ${raw} is not a top-level label`);
      if (rows.has(tld)) throw new Error(`bootstrap: ${tld} is listed twice`);
      rows.set(tld, [...urls]);
    }
  }
  return [...rows.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([tld, urls]) => ({ tld, urls }));
}

function toRecord({ tld, urls }, lastChecked) {
  const isIdn = tld.startsWith("xn--");
  return {
    tld,
    unicode_tld: isIdn ? domainToUnicode(tld) : null,
    rdap_base_urls: urls,
    https: urls.some((u) => u.startsWith("https://")),
    source_url: BOOTSTRAP_URL,
    sources: ["iana"],
    verification_status: "public_sources",
    last_checked: lastChecked,
  };
}

const csvCell = (v) => {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

async function main() {
  const res = await fetch(BOOTSTRAP_URL, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${BOOTSTRAP_URL} -> HTTP ${res.status}`);
  const doc = await res.json();
  const rows = parseBootstrap(doc);

  if (process.argv.includes("--check")) {
    const committed = JSON.parse(await readFile(jsonPath, "utf8"));
    const before = new Map(committed.records.map((r) => [r.tld, JSON.stringify(r.rdap_base_urls)]));
    const now = new Map(rows.map((r) => [r.tld, JSON.stringify(r.urls)]));
    const added = [...now.keys()].filter((t) => !before.has(t));
    const removed = [...before.keys()].filter((t) => !now.has(t));
    const moved = [...now.keys()].filter((t) => before.has(t) && before.get(t) !== now.get(t));
    console.log(`committed: bootstrap published ${committed.upstream.publication}, ${committed.count} TLDs`);
    console.log(`live:      bootstrap published ${doc.publication}, ${rows.length} TLDs`);
    console.log(`added ${added.length}${added.length ? `: ${added.join(", ")}` : ""}`);
    console.log(`removed ${removed.length}${removed.length ? `: ${removed.join(", ")}` : ""}`);
    console.log(`base URL changed ${moved.length}${moved.length ? `: ${moved.join(", ")}` : ""}`);
    process.exit(added.length || removed.length || moved.length ? 1 : 0);
  }

  const lastChecked = new Date().toISOString().slice(0, 10) + "T00:00:00Z";
  const records = rows.map((r) => toRecord(r, lastChecked));
  const file = {
    dataset: "tld_rdap",
    version: VERSION,
    license: "CC-BY-4.0",
    last_checked: lastChecked,
    schema: "https://opendomaindata.org/schemas/tld-rdap.schema.json",
    upstream: {
      primary_source: BOOTSTRAP_URL,
      publication: doc.publication,
      bootstrap_version: doc.version,
      services: doc.services.length,
    },
    coverage:
      "Every top-level domain named in the bootstrap file on the last_checked date. A TLD with no record has no RDAP service registered with IANA; its registry may still operate one at an address the file does not list.",
    count: records.length,
    records,
  };
  await writeFile(jsonPath, JSON.stringify(file, null, 2) + "\n");

  const header = ["tld", "unicode_tld", "rdap_base_urls", "https", "source_url", "verification_status", "last_checked"];
  const lines = [header.join(",")];
  for (const r of records) {
    lines.push(
      [r.tld, r.unicode_tld, r.rdap_base_urls.join("|"), r.https, r.source_url, r.verification_status, r.last_checked].map(csvCell).join(","),
    );
  }
  await writeFile(csvPath, lines.join("\n") + "\n");
  console.log(`tld_rdap: ${records.length} TLDs from the bootstrap published ${doc.publication}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
