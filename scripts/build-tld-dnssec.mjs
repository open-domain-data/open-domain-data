#!/usr/bin/env node
/**
 * Build data/tld_dnssec.json and .csv from the DNS root zone.
 *
 * Sources (fetched on each run, nothing cached):
 *   1. https://www.internic.net/domain/root.zone
 *      The root zone file IANA publishes. A TLD is delegated when the zone
 *      holds NS records for it, and has a secure delegation when the zone also
 *      holds DS records for it.
 *   2. https://www.iana.org/assignments/dns-sec-alg-numbers/dns-sec-alg-numbers-1.csv
 *      DNSSEC algorithm numbers, read for the mnemonic of each algorithm.
 *   3. https://www.iana.org/assignments/ds-rr-types/ds-rr-types-1.csv
 *      DS digest type numbers, read for the name of each digest type.
 *
 * One record per delegated TLD, with the DS records exactly as the root zone
 * holds them. A DS record in the root says the parent side of the chain of
 * trust is in place; it does not say the TLD's own zone validates, and it says
 * nothing about whether a given registrar lets a registrant publish DS records.
 *
 * Usage:
 *   node scripts/build-tld-dnssec.mjs           # write the dataset
 *   node scripts/build-tld-dnssec.mjs --check   # report whether it still matches today's root zone
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT_JSON = path.join(ROOT, "data", "tld_dnssec.json");
const OUT_CSV = path.join(ROOT, "data", "tld_dnssec.csv");
const check = process.argv.includes("--check");

const ZONE_URL = "https://www.internic.net/domain/root.zone";
const ALG_URL = "https://www.iana.org/assignments/dns-sec-alg-numbers/dns-sec-alg-numbers-1.csv";
const DIGEST_URL = "https://www.iana.org/assignments/ds-rr-types/ds-rr-types-1.csv";

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": "open-domain-data (+https://opendomaindata.org)" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

/** RFC 4180 parser: quoted fields, doubled quotes, line breaks inside quotes. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** number -> label, from an IANA registry CSV whose first column is the number. */
function registryNames(csv, column) {
  const [header, ...rows] = parseCsv(csv);
  const idx = header.findIndex((h) => h.replace(/\s+/g, " ").trim() === column);
  if (idx === -1) throw new Error(`registry CSV has no "${column}" column`);
  const names = new Map();
  for (const r of rows) if (/^\d+$/.test(r[0])) names.set(Number(r[0]), r[idx].trim());
  return names;
}

function parseZone(text) {
  let serial = null;
  const ns = new Map();
  const ds = new Map();
  for (const line of text.split("\n")) {
    const f = line.split(/\s+/);
    if (f.length < 5 || f[2] !== "IN") continue;
    const owner = f[0].toLowerCase();
    const type = f[3];
    if (owner === ".") {
      if (type === "SOA") serial = Number(f[6]);
      continue;
    }
    // Delegations only: a single label under the root.
    if (!owner.endsWith(".") || owner.slice(0, -1).includes(".")) continue;
    const tld = owner.slice(0, -1);
    if (type === "NS") {
      if (!ns.has(tld)) ns.set(tld, new Set());
      ns.get(tld).add(f[4].toLowerCase());
    } else if (type === "DS") {
      if (!ds.has(tld)) ds.set(tld, []);
      ds.get(tld).push({
        key_tag: Number(f[4]),
        algorithm: Number(f[5]),
        digest_type: Number(f[6]),
        digest: f.slice(7).join("").toUpperCase(),
      });
    }
  }
  return { serial, ns, ds };
}

const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const uniq = (xs) => [...new Set(xs)].sort((a, b) => a - b);

async function main() {
  const [zoneText, algCsv, digestCsv] = await Promise.all([get(ZONE_URL), get(ALG_URL), get(DIGEST_URL)]);
  const algorithms = registryNames(algCsv, "Mnemonic");
  const digests = registryNames(digestCsv, "Description");
  const { serial, ns, ds } = parseZone(zoneText);

  const problems = [];
  if (!Number.isInteger(serial)) problems.push("root zone has no SOA serial");
  if (ns.size < 1000) problems.push(`only ${ns.size} delegations found; the zone file did not parse as expected`);
  for (const tld of ds.keys()) if (!ns.has(tld)) problems.push(`${tld}: DS records without a delegation`);

  const checkedAt = new Date().toISOString().slice(0, 10) + "T00:00:00Z";
  const records = [...ns.keys()].sort().map((tld) => {
    const set = (ds.get(tld) ?? []).sort(
      (a, b) => a.key_tag - b.key_tag || a.algorithm - b.algorithm || a.digest_type - b.digest_type,
    );
    for (const r of set) {
      if (!algorithms.get(r.algorithm)) problems.push(`${tld}: algorithm ${r.algorithm} is not in the IANA registry`);
      if (!digests.get(r.digest_type)) problems.push(`${tld}: digest type ${r.digest_type} is not in the IANA registry`);
      if (!/^[0-9A-F]+$/.test(r.digest)) problems.push(`${tld}: DS digest is not hexadecimal`);
    }
    return {
      tld,
      signed: set.length > 0,
      ds_records: set.map((r) => ({
        key_tag: r.key_tag,
        algorithm: r.algorithm,
        algorithm_mnemonic: algorithms.get(r.algorithm),
        digest_type: r.digest_type,
        digest_type_name: digests.get(r.digest_type),
        digest: r.digest,
      })),
      algorithms: uniq(set.map((r) => r.algorithm)),
      digest_types: uniq(set.map((r) => r.digest_type)),
      sources: ["iana"],
      verification_status: "public_sources",
      last_checked: checkedAt,
    };
  });

  if (problems.length) {
    for (const p of problems) console.error("  " + p);
    throw new Error(`${problems.length} problem(s); not writing`);
  }

  const dataset = {
    dataset: "tld_dnssec",
    version: "2026.11",
    license: "CC-BY-4.0",
    last_checked: checkedAt,
    schema: "https://opendomaindata.org/schemas/tld-dnssec.schema.json",
    upstream: {
      root_zone: ZONE_URL,
      root_zone_serial: serial,
      algorithm_registry: "https://www.iana.org/assignments/dns-sec-alg-numbers",
      digest_type_registry: "https://www.iana.org/assignments/ds-rr-types",
    },
    count: records.length,
    records,
  };

  const signed = records.filter((r) => r.signed).length;

  if (check) {
    const previous = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, "utf8")) : { records: [] };
    const strip = (d) => JSON.stringify(d.records.map(({ last_checked, ...r }) => r));
    if (strip(previous) !== strip(dataset)) {
      const before = new Map(previous.records.map((r) => [r.tld, JSON.stringify(r.ds_records)]));
      const changed = records.filter((r) => before.get(r.tld) !== JSON.stringify(r.ds_records)).map((r) => r.tld);
      console.error(
        `data/tld_dnssec.json (serial ${previous.upstream?.root_zone_serial}) differs from root zone serial ${serial}: ` +
          `${changed.length} TLD(s) changed${changed.length ? ` (${changed.slice(0, 20).join(", ")})` : ""}. ` +
          "Run: npm run build:tld-dnssec",
      );
      process.exit(1);
    }
    console.log(`tld_dnssec matches root zone serial ${serial} (${records.length} TLDs, ${signed} with DS records).`);
    return;
  }

  fs.writeFileSync(OUT_JSON, JSON.stringify(dataset, null, 2) + "\n");
  const lines = [
    ["tld", "signed", "ds_count", "algorithms", "algorithm_mnemonics", "digest_types", "key_tags", "verification_status", "last_checked"].join(","),
  ];
  for (const r of records) {
    lines.push(
      [
        r.tld,
        r.signed,
        r.ds_records.length,
        r.algorithms.join("|"),
        r.algorithms.map((a) => algorithms.get(a)).join("|"),
        r.digest_types.join("|"),
        uniq(r.ds_records.map((d) => d.key_tag)).join("|"),
        r.verification_status,
        r.last_checked,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  fs.writeFileSync(OUT_CSV, lines.join("\n") + "\n");

  const byAlg = {};
  for (const r of records) for (const a of r.algorithms) byAlg[`${a} ${algorithms.get(a)}`] = (byAlg[`${a} ${algorithms.get(a)}`] ?? 0) + 1;
  console.log(`wrote ${records.length} TLDs from root zone serial ${serial}`);
  console.log(`  with DS records: ${signed}, without: ${records.length - signed}`);
  console.log("  TLDs per algorithm:", byAlg);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
