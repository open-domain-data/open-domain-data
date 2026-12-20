#!/usr/bin/env node
/**
 * Build data/tld_nameservers.json and .csv from the DNS root zone.
 *
 * Source (fetched on each run, nothing cached):
 *   https://www.internic.net/domain/root.zone
 *   The root zone file IANA publishes. A TLD is delegated when the zone holds
 *   NS records for it. The zone also holds the A and AAAA records of every
 *   host those NS records name.
 *
 * One record per delegated TLD: the name servers the root delegates it to and
 * the IPv4 and IPv6 addresses the root holds for each. This is the parent side
 * of the delegation. The TLD's own zone can list a different set, and an
 * address being present in the root does not show that the server answers on
 * it.
 *
 * Usage:
 *   node scripts/build-tld-nameservers.mjs           # write the dataset
 *   node scripts/build-tld-nameservers.mjs --check   # report whether it still matches today's root zone
 */

import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT_JSON = path.join(ROOT, "data", "tld_nameservers.json");
const OUT_CSV = path.join(ROOT, "data", "tld_nameservers.csv");
const check = process.argv.includes("--check");

const ZONE_URL = "https://www.internic.net/domain/root.zone";

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": "open-domain-data (+https://opendomaindata.org)" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

const stripDot = (name) => name.toLowerCase().replace(/\.$/, "");

function parseZone(text) {
  let serial = null;
  const ns = new Map();
  const a = new Map();
  const aaaa = new Map();
  const push = (map, key, value) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(value);
  };
  for (const line of text.split("\n")) {
    const f = line.split(/\s+/);
    if (f.length < 5 || f[2] !== "IN") continue;
    const owner = f[0].toLowerCase();
    const type = f[3];
    if (owner === ".") {
      if (type === "SOA") serial = Number(f[6]);
      continue;
    }
    if (type === "A") push(a, stripDot(owner), f[4]);
    else if (type === "AAAA") push(aaaa, stripDot(owner), f[4].toLowerCase());
    // Delegations only: a single label under the root.
    else if (type === "NS" && owner.endsWith(".") && !owner.slice(0, -1).includes(".")) {
      push(ns, stripDot(owner), stripDot(f[4]));
    }
  }
  return { serial, ns, a, aaaa };
}

const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  const { serial, ns, a, aaaa } = parseZone(await get(ZONE_URL));

  const problems = [];
  if (!Number.isInteger(serial)) problems.push("root zone has no SOA serial");
  if (ns.size < 1000) problems.push(`only ${ns.size} delegations found; the zone file did not parse as expected`);

  const checkedAt = new Date().toISOString().slice(0, 10) + "T00:00:00Z";
  const records = [...ns.keys()].sort().map((tld) => {
    const nameservers = [...ns.get(tld)].sort().map((host) => {
      const ipv4 = [...(a.get(host) ?? [])].sort();
      const ipv6 = [...(aaaa.get(host) ?? [])].sort();
      for (const ip of ipv4) if (net.isIP(ip) !== 4) problems.push(`${tld}: ${host} has an A record that is not IPv4 (${ip})`);
      for (const ip of ipv6) if (net.isIP(ip) !== 6) problems.push(`${tld}: ${host} has an AAAA record that is not IPv6 (${ip})`);
      if (!ipv4.length && !ipv6.length) problems.push(`${tld}: ${host} has no address in the root zone`);
      return { host, ipv4, ipv6 };
    });
    return {
      tld,
      nameserver_count: nameservers.length,
      nameservers_with_ipv4: nameservers.filter((n) => n.ipv4.length).length,
      nameservers_with_ipv6: nameservers.filter((n) => n.ipv6.length).length,
      in_zone_nameservers: nameservers.filter((n) => n.host.endsWith(`.${tld}`)).length,
      nameservers,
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
    dataset: "tld_nameservers",
    version: "2026.11",
    license: "CC-BY-4.0",
    last_checked: checkedAt,
    schema: "https://opendomaindata.org/schemas/tld-nameservers.schema.json",
    upstream: {
      root_zone: ZONE_URL,
      root_zone_serial: serial,
    },
    count: records.length,
    records,
  };

  const hosts = new Set(records.flatMap((r) => r.nameservers.map((n) => n.host)));
  const noIpv6 = records.filter((r) => r.nameservers_with_ipv6 === 0).map((r) => r.tld);
  const allIpv6 = records.filter((r) => r.nameservers_with_ipv6 === r.nameserver_count).length;

  if (check) {
    const previous = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, "utf8")) : { records: [] };
    const body = (r) => JSON.stringify(r.nameservers);
    const before = new Map(previous.records.map((r) => [r.tld, body(r)]));
    const changed = records.filter((r) => before.get(r.tld) !== body(r)).map((r) => r.tld);
    const removed = previous.records.filter((r) => !ns.has(r.tld)).map((r) => r.tld);
    if (changed.length || removed.length) {
      console.error(
        `data/tld_nameservers.json (serial ${previous.upstream?.root_zone_serial}) differs from root zone serial ${serial}: ` +
          `${changed.length} TLD(s) changed or added${changed.length ? ` (${changed.slice(0, 20).join(", ")})` : ""}` +
          `${removed.length ? `, ${removed.length} removed (${removed.join(", ")})` : ""}. Run: npm run build:tld-nameservers`,
      );
      process.exit(1);
    }
    console.log(`tld_nameservers matches root zone serial ${serial} (${records.length} TLDs, ${hosts.size} name server hosts).`);
    return;
  }

  fs.writeFileSync(OUT_JSON, JSON.stringify(dataset, null, 2) + "\n");
  const lines = [
    [
      "tld",
      "nameserver_count",
      "nameservers_with_ipv4",
      "nameservers_with_ipv6",
      "in_zone_nameservers",
      "nameservers",
      "verification_status",
      "last_checked",
    ].join(","),
  ];
  for (const r of records) {
    lines.push(
      [
        r.tld,
        r.nameserver_count,
        r.nameservers_with_ipv4,
        r.nameservers_with_ipv6,
        r.in_zone_nameservers,
        r.nameservers.map((n) => n.host).join("|"),
        r.verification_status,
        r.last_checked,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  fs.writeFileSync(OUT_CSV, lines.join("\n") + "\n");

  const perCount = {};
  for (const r of records) perCount[r.nameserver_count] = (perCount[r.nameserver_count] ?? 0) + 1;
  console.log(`wrote ${records.length} TLDs from root zone serial ${serial}`);
  console.log(`  distinct name server hosts: ${hosts.size}`);
  console.log(`  every name server has IPv6: ${allIpv6}; at least one: ${records.length - noIpv6.length}; none: ${noIpv6.length}`);
  console.log(`  no IPv6 name server: ${noIpv6.join(" ")}`);
  console.log("  TLDs per name server count:", perCount);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
