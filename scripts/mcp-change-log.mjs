/**
 * data/registrar_mcp_changes.json: one dated row for each difference between
 * two reads of registrar_mcp_registry or registrar_mcp_tools.
 *
 * The two datasets hold the latest read only, so a server that adds a tool or
 * publishes a version leaves no trace once the file is rewritten. The readers
 * call recordChanges() with the committed file and the new one before writing,
 * and the differences are kept here. A row records what was read, never why.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url)) + "/..";
const OUT = join(root, "data/registrar_mcp_changes.json");

// The fields compared for each dataset, and how a record is named in a row.
export const TRACKED = {
  registrar_mcp_registry: {
    subject: (r) => r.server_name,
    fields: ["latest_version", "version_count", "registry_status", "remote_urls", "packages"],
  },
  registrar_mcp_tools: {
    subject: (r) => r.tool_name,
    fields: ["title", "read_only_hint", "destructive_hint", "idempotent_hint", "open_world_hint", "required_parameters"],
  },
};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The rows describing how `next` differs from `prev` (both whole data files). */
export function diffReads(dataset, prev, next) {
  const { subject, fields } = TRACKED[dataset];
  const key = (r) => `${r.registrar_id}\u0000${subject(r)}`;
  const before = new Map(prev.records.map((r) => [key(r), r]));
  const after = new Map(next.records.map((r) => [key(r), r]));
  const row = (r, change, field, from, to) => ({
    date: next.last_checked,
    previous_read: prev.last_checked,
    dataset,
    registrar_id: r.registrar_id,
    subject: subject(r),
    change,
    field,
    before: from,
    after: to,
    source_url: r.source_url,
    sources: r.sources,
    verification_status: r.verification_status,
  });
  const rows = [];
  for (const [k, r] of after) {
    const old = before.get(k);
    if (!old) {
      rows.push(row(r, "added", null, null, null));
      continue;
    }
    for (const f of fields) if (!same(old[f], r[f])) rows.push(row(r, "changed", f, old[f] ?? null, r[f] ?? null));
  }
  for (const [k, r] of before) if (!after.has(k)) rows.push(row(r, "removed", null, null, null));
  return rows;
}

/** Append the differences between two reads to the change log; returns the new rows. */
export async function recordChanges(dataset, prev, next) {
  const rows = diffReads(dataset, prev, next);
  if (!rows.length) return rows;
  const log = JSON.parse(await readFile(OUT, "utf8"));
  // Newest first; rows of one read keep the order they were found in.
  const records = [...rows, ...log.records];
  const file = {
    ...log,
    version: next.last_checked.slice(0, 7).replace("-", "."),
    last_checked: next.last_checked,
    count: records.length,
    records,
  };
  await writeFile(OUT, JSON.stringify(file, null, 2) + "\n");
  return rows;
}
