#!/usr/bin/env node
/**
 * Build data/tld_registry.json from IANA's own publications.
 *
 * Sources (all fetched on each run, nothing cached):
 *   1. https://data.iana.org/TLD/tlds-alpha-by-domain.txt
 *      The list of TLDs delegated in the root zone, with a version line.
 *      This is the set of records: one per delegated TLD.
 *   2. https://www.iana.org/domains/root/db
 *      The Root Zone Database table: category, TLD manager and script per TLD.
 *   3. https://data.iana.org/rdap/dns.json
 *      The RDAP bootstrap registry (RFC 9224): the RDAP base URL for each TLD
 *      whose registry has registered one.
 *
 * The `country` field is not published in any of these sources. Values already
 * in data/tld_registry.json are kept for country-code TLDs (they came from the
 * cross-site feed, and those records keep "cross_site_feed" in `sources`); a TLD
 * with no stored value gets null.
 *
 * Usage:
 *   node scripts/build-tld-registry.mjs           # write data/tld_registry.json
 *   node scripts/build-tld-registry.mjs --check   # fail if the file differs from IANA today
 */

import fs from "node:fs";
import path from "node:path";
import { domainToUnicode } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "data", "tld_registry.json");
const check = process.argv.includes("--check");

const TLDS_TXT = "https://data.iana.org/TLD/tlds-alpha-by-domain.txt";
const ROOT_DB = "https://www.iana.org/domains/root/db";
const RDAP_BOOTSTRAP = "https://data.iana.org/rdap/dns.json";

// IANA's Root Zone Database publishes three categories.
const CATEGORY = {
  "generic": "generic",
  "country code": "country_code",
  "special use": "special_use",
};

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": "open-domain-data (+https://opendomaindata.org)" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

function parseRootDb(html) {
  const out = new Map();
  for (const row of html.match(/<tr>[\s\S]*?<\/tr>/g) ?? []) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (cells.length < 5) continue;
    const href = cells[0].match(/href="?\/domains\/root\/db\/([^"\s>]+)/);
    if (!href) continue;
    const tld = href[1].replace(/\.html$/, "").toLowerCase();
    const category = CATEGORY[decode(cells[2]).toLowerCase()];
    if (!category) throw new Error(`.${tld}: unknown category "${decode(cells[2])}"`);
    out.set(tld, {
      status: decode(cells[1]).toLowerCase(),
      type: category,
      operator: decode(cells[3]) || null,
      script: decode(cells[4]) || null,
    });
  }
  return out;
}

async function main() {
  const [txt, html, bootstrapRaw] = await Promise.all([get(TLDS_TXT), get(ROOT_DB), get(RDAP_BOOTSTRAP)]);

  const lines = txt.split("\n").map((l) => l.trim()).filter(Boolean);
  const versionLine = lines[0].startsWith("#") ? lines[0].replace(/^#\s*/, "") : null;
  const delegated = lines.filter((l) => !l.startsWith("#")).map((l) => l.toLowerCase());

  const db = parseRootDb(html);
  const bootstrap = JSON.parse(bootstrapRaw);
  const rdap = new Map();
  for (const [tlds, urls] of bootstrap.services) for (const t of tlds) rdap.set(t.toLowerCase(), urls[0] ?? null);

  const previous = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { records: [] };
  const countryOf = new Map(previous.records.filter((r) => r.country).map((r) => [r.tld, r.country]));

  const checkedAt = new Date().toISOString().slice(0, 10) + "T00:00:00Z";
  const problems = [];
  const records = delegated.map((tld) => {
    const row = db.get(tld);
    if (!row) problems.push(`.${tld} is delegated but missing from the Root Zone Database table`);
    else if (row.status !== "active") problems.push(`.${tld} is delegated but listed as "${row.status}"`);
    const is_idn = tld.startsWith("xn--");
    const country = row?.type === "country_code" ? countryOf.get(tld) ?? null : null;
    const rdap_base = rdap.get(tld) ?? null;
    const sources = ["iana"];
    if (rdap_base) sources.push("rdap");
    if (country) sources.push("cross_site_feed");
    return {
      tld,
      type: row?.type ?? "generic",
      operator: row?.operator ?? null,
      country,
      is_idn,
      unicode_tld: is_idn ? domainToUnicode(tld) || null : null,
      script: row?.script ?? null,
      rdap_base,
      iana_url: `${ROOT_DB}/${tld}.html`,
      sources,
      verification_status: "public_sources",
      last_checked: checkedAt,
    };
  });
  if (problems.length) {
    for (const p of problems) console.error("  " + p);
    throw new Error(`${problems.length} TLD(s) disagree between IANA sources; not writing`);
  }

  const dataset = {
    dataset: "tld_registry",
    version: "2026.11",
    license: "CC-BY-4.0",
    last_checked: checkedAt,
    schema: "https://opendomaindata.org/schemas/tld-registry.schema.json",
    upstream: {
      delegated_list: { url: TLDS_TXT, version: versionLine },
      root_zone_database: { url: ROOT_DB },
      rdap_bootstrap: { url: RDAP_BOOTSTRAP, publication: bootstrap.publication ?? null },
      country_names: "Kept from the earlier cross-site feed import; IANA does not publish them in these sources.",
    },
    count: records.length,
    records,
  };

  if (check) {
    const strip = (d) => JSON.stringify(d.records.map(({ last_checked, ...r }) => r));
    if (strip(previous) !== strip(dataset)) {
      console.error("data/tld_registry.json differs from IANA today. Run: npm run build:tld-registry");
      process.exit(1);
    }
    console.log(`tld_registry matches IANA (${records.length} TLDs).`);
    return;
  }

  fs.writeFileSync(OUT, JSON.stringify(dataset, null, 2) + "\n");
  const by = (k) => records.reduce((m, r) => ((m[r[k]] = (m[r[k]] ?? 0) + 1), m), {});
  console.log(`wrote ${records.length} TLDs (${versionLine})`);
  console.log("  type:", by("type"));
  console.log("  with rdap_base:", records.filter((r) => r.rdap_base).length);
  console.log("  idn:", records.filter((r) => r.is_idn).length);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
