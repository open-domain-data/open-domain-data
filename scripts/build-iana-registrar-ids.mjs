#!/usr/bin/env node
/**
 * Build data/iana_registrar_ids.json and .csv from IANA's Registrar IDs registry.
 *
 * Sources (fetched on each run, nothing cached):
 *   1. https://www.iana.org/assignments/registrar-ids/registrar-ids-1.csv
 *      One row per assigned ID: ID, Registrar Name, Status, RDAP Base URL.
 *   2. https://www.iana.org/assignments/registrar-ids/registrar-ids.xml
 *      Read only for the registry's own <updated> date.
 *
 * Every row IANA lists becomes a record, including terminated and reserved IDs:
 * an ID is never reassigned, so historical RDAP and WHOIS data keeps pointing
 * at them. Names are kept exactly as IANA prints them.
 *
 * The run also checks data/registrars.json against the registry: each record's
 * iana_id must be listed as accredited, and its rdap_base must be the one IANA
 * lists.
 *
 * Usage:
 *   node scripts/build-iana-registrar-ids.mjs           # write the dataset
 *   node scripts/build-iana-registrar-ids.mjs --check   # fail if it differs from IANA today
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT_JSON = path.join(ROOT, "data", "iana_registrar_ids.json");
const OUT_CSV = path.join(ROOT, "data", "iana_registrar_ids.csv");
const check = process.argv.includes("--check");

const REGISTRY = "https://www.iana.org/assignments/registrar-ids";
const CSV_URL = `${REGISTRY}/registrar-ids-1.csv`;
const XML_URL = `${REGISTRY}/registrar-ids.xml`;

const STATUS = { accredited: "accredited", terminated: "terminated", reserved: "reserved" };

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
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  const [csv, xml] = await Promise.all([get(CSV_URL), get(XML_URL)]);
  const registryUpdated = xml.match(/<updated>(\d{4}-\d{2}-\d{2})<\/updated>/)?.[1] ?? null;

  const [header, ...rows] = parseCsv(csv);
  const expected = ["ID", "Registrar Name", "Status", "RDAP Base URL"];
  if (header.join("|") !== expected.join("|")) {
    throw new Error(`unexpected CSV header: ${header.join(", ")}`);
  }

  const checkedAt = new Date().toISOString().slice(0, 10) + "T00:00:00Z";
  const problems = [];
  const seen = new Set();
  const records = rows.map(([id, name, status, rdap]) => {
    const iana_id = Number(id);
    if (!Number.isInteger(iana_id) || iana_id < 1) problems.push(`row "${id}": ID is not a positive integer`);
    if (seen.has(iana_id)) problems.push(`ID ${iana_id} is listed twice`);
    seen.add(iana_id);
    const st = STATUS[status.trim().toLowerCase()];
    if (!st) problems.push(`ID ${id}: unknown status "${status}"`);
    const rdap_base = rdap.trim() || null;
    if (rdap_base && !/^https:\/\//.test(rdap_base)) problems.push(`ID ${id}: RDAP base "${rdap_base}" is not https`);
    return {
      iana_id,
      name: name.trim(),
      status: st,
      rdap_base,
      sources: ["iana"],
      verification_status: "public_sources",
      last_checked: checkedAt,
    };
  });
  records.sort((a, b) => a.iana_id - b.iana_id);

  // Cross-check the tracked registrars against the registry.
  const byId = new Map(records.map((r) => [r.iana_id, r]));
  const tracked = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "registrars.json"), "utf8")).records;
  for (const t of tracked) {
    const r = byId.get(t.iana_id);
    if (!r) problems.push(`registrars.json: ${t.id} has iana_id ${t.iana_id}, which IANA does not list`);
    else if (r.status !== "accredited") problems.push(`registrars.json: ${t.id} (IANA ${t.iana_id}) is listed as ${r.status}`);
    else if (r.rdap_base !== t.rdap_base) {
      problems.push(`registrars.json: ${t.id} rdap_base is ${t.rdap_base}, IANA lists ${r.rdap_base}`);
    }
  }

  if (problems.length) {
    for (const p of problems) console.error("  " + p);
    throw new Error(`${problems.length} problem(s); not writing`);
  }

  const dataset = {
    dataset: "iana_registrar_ids",
    version: "2026.11",
    license: "CC-BY-4.0",
    last_checked: checkedAt,
    schema: "https://opendomaindata.org/schemas/iana-registrar-ids.schema.json",
    upstream: { registry: REGISTRY, csv: CSV_URL, updated: registryUpdated },
    count: records.length,
    records,
  };

  if (check) {
    const previous = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, "utf8")) : { records: [] };
    const strip = (d) => JSON.stringify(d.records.map(({ last_checked, ...r }) => r));
    if (strip(previous) !== strip(dataset)) {
      console.error("data/iana_registrar_ids.json differs from IANA today. Run: npm run build:registrar-ids");
      process.exit(1);
    }
    console.log(`iana_registrar_ids matches IANA (${records.length} IDs, registry updated ${registryUpdated}).`);
    return;
  }

  fs.writeFileSync(OUT_JSON, JSON.stringify(dataset, null, 2) + "\n");
  const lines = [["iana_id", "name", "status", "rdap_base", "verification_status", "last_checked"].join(",")];
  for (const r of records) {
    lines.push([r.iana_id, r.name, r.status, r.rdap_base, r.verification_status, r.last_checked].map(csvCell).join(","));
  }
  fs.writeFileSync(OUT_CSV, lines.join("\n") + "\n");

  const by = records.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  console.log(`wrote ${records.length} registrar IDs (registry updated ${registryUpdated})`);
  console.log("  status:", by);
  console.log("  with rdap_base:", records.filter((r) => r.rdap_base).length);
  console.log(`  tracked registrars checked: ${tracked.length}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
