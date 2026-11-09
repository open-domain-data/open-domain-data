#!/usr/bin/env node
/**
 * Regenerate the README dataset table from the files in /data, and check that
 * the catalog never states a figure the files do not contain.
 *
 *   node scripts/build-catalog.mjs          # rewrite the README table
 *   node scripts/build-catalog.mjs --check  # fail if anything has drifted
 *
 * Checks, in --check mode:
 *   1. The README table between the catalog markers matches /data.
 *   2. Every dataset file's `count` equals the length of its `records`.
 *   3. The CSV list in src/lib/data.ts matches the CSV files in /data.
 *   4. Every dataset file in /data is imported by src/lib/data.ts.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const START = "<!-- catalog:start -->";
const END = "<!-- catalog:end -->";

const dataDir = join(root, "data");
const files = readdirSync(dataDir).filter((f) => f.endsWith(".json")).sort();
const csvFiles = new Set(readdirSync(dataDir).filter((f) => f.endsWith(".csv")).map((f) => f.replace(/\.csv$/, "")));
const problems = [];

// The order the site lists datasets in, so the README reads the same way.
const libSource = readFileSync(join(root, "src/lib/data.ts"), "utf8");
const order = [...libSource.matchAll(/^ {4}name: "([a-z_]+)",$/gm)].map((m) => m[1]);

const rows = files.map((f) => {
  const d = JSON.parse(readFileSync(join(dataDir, f), "utf8"));
  const name = f.replace(/\.json$/, "");
  const records = Array.isArray(d.records) ? d.records : [];
  if (d.count !== records.length) problems.push(`${f}: count is ${d.count} but the file holds ${records.length} records`);
  if (!libSource.includes(`"../../data/${f}"`)) problems.push(`${f}: not imported by src/lib/data.ts, so the site does not list it`);
  const tally = new Map();
  for (const r of records) if (r.verification_status) tally.set(r.verification_status, (tally.get(r.verification_status) ?? 0) + 1);
  const status = [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "derived";
  return {
    name,
    records: records.length,
    version: d.version,
    checked: String(d.last_checked ?? "").slice(0, 10),
    formats: csvFiles.has(name) ? "JSON, CSV" : "JSON",
    status,
  };
});
rows.sort((a, b) => (order.indexOf(a.name) + 1 || 999) - (order.indexOf(b.name) + 1 || 999));

const csvLiteral = libSource.match(/CSV_DATASETS = \[([^\]]*)\]/);
const declared = new Set(csvLiteral ? [...csvLiteral[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]) : []);
for (const n of csvFiles) if (!declared.has(n)) problems.push(`data/${n}.csv exists but CSV_DATASETS in src/lib/data.ts does not list it`);
for (const n of declared) if (!csvFiles.has(n)) problems.push(`CSV_DATASETS lists ${n} but data/${n}.csv does not exist`);

const total = rows.reduce((n, r) => n + r.records, 0);
const header = ["Dataset", "Records", "Version", "Last checked", "Formats", "Most records are"];
const body = rows.map((r) => [`\`${r.name}\``, r.records.toLocaleString("en-US"), r.version, r.checked, r.formats, r.status === "derived" ? "derived" : `\`${r.status}\``]);
const widths = header.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
const line = (cells) => `| ${cells.map((c, i) => c.padEnd(widths[i])).join(" | ")} |`;
const table = [
  START,
  line(header),
  `|${widths.map((w) => "-".repeat(w + 2)).join("|")}|`,
  ...body.map(line),
  "",
  `${rows.length} datasets, ${total.toLocaleString("en-US")} records in total. Generated from \`/data\` by`,
  "`npm run build:catalog`; CI fails if this table drifts from the files.",
  END,
].join("\n");

const readmePath = join(root, "README.md");
const readme = readFileSync(readmePath, "utf8");
const a = readme.indexOf(START);
const b = readme.indexOf(END);
if (a === -1 || b === -1) {
  problems.push(`README.md: catalog markers ${START} / ${END} not found`);
} else {
  const next = readme.slice(0, a) + table + readme.slice(b + END.length);
  if (next !== readme) {
    if (check) problems.push("README.md: the dataset table does not match /data. Run `npm run build:catalog`.");
    else writeFileSync(readmePath, next);
  }
}

if (problems.length) {
  for (const p of problems) console.error(`FAIL: ${p}`);
  process.exit(1);
}
console.log(`catalog: ${rows.length} datasets, ${total} records${check ? ", README in sync" : ""}`);
