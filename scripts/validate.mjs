#!/usr/bin/env node
/**
 * Validate every dataset record in /data against its JSON Schema in /schemas.
 * Exits non-zero on any failure so it can run in CI.
 *
 * Mapping: a dataset's file in /data is validated against the schema referenced
 * by SCHEMA_BY_DATASET below. Missing schemas warn but do not fail.
 */
import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = dirname(fileURLToPath(import.meta.url)) + "/..";
const dataDir = join(root, "data");
const schemaDir = join(root, "schemas");

const SCHEMA_BY_DATASET = {
  "registrars.json": "registrar.schema.json",
  "registrar_api_capabilities.json": "api-capabilities.schema.json",
  "dns_capabilities.json": "dns-capabilities.schema.json",
  "tld_pricing.json": "pricing.schema.json",
  "rdap_metadata.json": "rdap-metadata.schema.json",
  "registrar_security_contacts.json": "security-contacts.schema.json",
  "agent_capability_signals.json": "agent-capability-signals.schema.json",
  "registrar_landscape.json": "registrar-landscape.schema.json",
  "registrar_ownership.json": "registrar-ownership.schema.json",
  "iana_registrar_ids.json": "iana-registrar-ids.schema.json",
  "tld_registry.json": "tld-registry.schema.json",
  "tld_dnssec.json": "tld-dnssec.schema.json",
  "tld_nameservers.json": "tld-nameservers.schema.json",
  "cctld_eligibility.json": "cctld-eligibility.schema.json",
  "tld_rdap.json": "tld-rdap.schema.json",
  "tld_whois.json": "tld-whois.schema.json",
  "tld_lookup.json": "tld-lookup.schema.json",
  "registrar_mcp_registry.json": "registrar-mcp-registry.schema.json",
  "registrar_mcp_tools.json": "registrar-mcp-tools.schema.json",
  "registrar_mcp_changes.json": "registrar-mcp-changes.schema.json",
};

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

let failed = 0;
let passed = 0;
let skipped = 0;

for (const entry of await readdir(dataDir)) {
  if (!entry.endsWith(".json")) continue;
  const schemaFile = SCHEMA_BY_DATASET[entry];
  if (schemaFile === undefined) {
    console.warn(`!  ${entry}: not registered in SCHEMA_BY_DATASET; skipping.`);
    skipped++;
    continue;
  }
  if (schemaFile === null) {
    console.log(`-  ${entry}: no published schema yet; skipping.`);
    skipped++;
    continue;
  }
  const schema = JSON.parse(await readFile(join(schemaDir, schemaFile), "utf8"));
  const data = JSON.parse(await readFile(join(dataDir, entry), "utf8"));
  const records = Array.isArray(data.records) ? data.records : [data];
  const validate = ajv.compile(schema);
  let local = 0;
  for (const [i, rec] of records.entries()) {
    if (!validate(rec)) {
      failed++;
      local++;
      console.error(`x  ${entry}[${i}]:`);
      for (const err of validate.errors ?? []) {
        console.error(`     ${err.instancePath || "/"} ${err.message}`);
      }
    }
  }
  if (local === 0) {
    passed++;
    console.log(`ok ${entry}: ${records.length} records validate against ${schemaFile}`);
  }
}

// ---------------------------------------------------------------------------
// Cross-dataset coverage: the per-registrar capability datasets ship the same
// illustrative registrar sample as registrars.json. They must cover exactly the
// same registrar ids — otherwise a consumer fetching one dataset gets a subset
// of the registrars the rest of the catalog describes. This check keeps the
// sample sets from drifting apart silently (which they had: dns_capabilities,
// rdap_metadata and security_contacts trailed the others at 3 records).
const COVERAGE_MUST_MATCH_REGISTRARS = [
  "registrar_api_capabilities.json",
  "agent_capability_signals.json",
  "dns_capabilities.json",
];

async function registrarIds(file) {
  const data = JSON.parse(await readFile(join(dataDir, file), "utf8"));
  const records = Array.isArray(data.records) ? data.records : [data];
  return new Set(records.map((r) => r.registrar_id ?? r.id));
}

const baseIds = await registrarIds("registrars.json");
for (const file of COVERAGE_MUST_MATCH_REGISTRARS) {
  const ids = await registrarIds(file);
  const missing = [...baseIds].filter((id) => !ids.has(id));
  const extra = [...ids].filter((id) => !baseIds.has(id));
  if (missing.length || extra.length) {
    failed++;
    console.error(`x  ${file}: registrar coverage does not match registrars.json`);
    if (missing.length) console.error(`     missing: ${missing.join(", ")}`);
    if (extra.length) console.error(`     unknown: ${extra.join(", ")}`);
  } else {
    console.log(`ok ${file}: registrar coverage matches registrars.json (${ids.size})`);
  }
}

// ---------------------------------------------------------------------------
// cctld_eligibility: every record must sit under a country-code TLD that
// tld_registry knows, and its id, namespace and tld must agree with each
// other. A record filed under the wrong TLD would attach one registry's rule
// to another registry's namespace, which the schema alone cannot catch.
{
  const file = "cctld_eligibility.json";
  const data = JSON.parse(await readFile(join(dataDir, file), "utf8"));
  const registry = JSON.parse(await readFile(join(dataDir, "tld_registry.json"), "utf8"));
  const typeByTld = new Map(registry.records.map((r) => [r.tld, r.type]));
  const problems = [];
  const seen = new Set();
  for (const rec of data.records) {
    if (seen.has(rec.id)) problems.push(`${rec.id}: listed twice`);
    seen.add(rec.id);
    if (rec.id !== rec.namespace.replaceAll(".", "-")) problems.push(`${rec.id}: id does not match namespace ${rec.namespace}`);
    if (rec.namespace.split(".").pop() !== rec.tld) problems.push(`${rec.id}: namespace ${rec.namespace} is not under tld ${rec.tld}`);
    if (typeByTld.get(rec.tld) !== "country_code") problems.push(`${rec.id}: tld ${rec.tld} is not a country-code TLD in tld_registry.json`);
    if ((rec.unicode_namespace !== null) !== rec.namespace.includes("xn--")) problems.push(`${rec.id}: unicode_namespace is set exactly when the namespace is an IDN`);
    if (!rec.source_url.startsWith("https://")) problems.push(`${rec.id}: source_url is not https`);
  }
  if (data.count !== data.records.length) problems.push(`count is ${data.count} but the file has ${data.records.length} records`);
  if (problems.length) {
    failed++;
    console.error(`x  ${file}: cross-checks failed`);
    for (const p of problems) console.error(`     ${p}`);
  } else {
    console.log(`ok ${file}: ${data.records.length} namespaces under ${new Set(data.records.map((r) => r.tld)).size} country-code TLDs, each known to tld_registry.json`);
  }
}

// ---------------------------------------------------------------------------
// tld_rdap: the file is a copy of one IANA publication, so its envelope and
// its records must agree. A TLD listed twice, records out of order, a count
// that does not match, or an https flag that contradicts the URLs would each
// pass the per-record schema.
{
  const file = "tld_rdap.json";
  const data = JSON.parse(await readFile(join(dataDir, file), "utf8"));
  const problems = [];
  let previous = "";
  for (const rec of data.records) {
    if (rec.tld <= previous) problems.push(`${rec.tld}: out of order or listed twice`);
    previous = rec.tld;
    if ((rec.unicode_tld !== null) !== rec.tld.startsWith("xn--")) problems.push(`${rec.tld}: unicode_tld is set exactly when the label is an IDN`);
    if (rec.https !== rec.rdap_base_urls.some((u) => u.startsWith("https://"))) problems.push(`${rec.tld}: https does not match rdap_base_urls`);
    if (rec.source_url !== data.upstream.primary_source) problems.push(`${rec.tld}: source_url is not the file's primary source`);
    if (rec.last_checked !== data.last_checked) problems.push(`${rec.tld}: last_checked differs from the file's`);
  }
  if (data.count !== data.records.length) problems.push(`count is ${data.count} but the file has ${data.records.length} records`);
  if (Number.isNaN(Date.parse(data.upstream.publication)) || Date.parse(data.upstream.publication) > Date.parse(data.last_checked) + 86_400_000) {
    problems.push(`upstream.publication ${data.upstream.publication} is not a time before last_checked`);
  }
  if (problems.length) {
    failed++;
    console.error(`x  ${file}: cross-checks failed`);
    for (const p of problems) console.error(`     ${p}`);
  } else {
    console.log(`ok ${file}: ${data.records.length} TLDs, sorted and unique, from the bootstrap published ${data.upstream.publication}`);
  }
}

// ---------------------------------------------------------------------------
// tld_whois: one record per delegated TLD from one read of IANA. A TLD listed
// twice, records out of order, a count that does not match, a port43 outcome
// with no server to ask, or a record that points at another TLD's IANA page
// would each pass the per-record schema.
{
  const file = "tld_whois.json";
  const data = JSON.parse(await readFile(join(dataDir, file), "utf8"));
  const problems = [];
  let previous = "";
  for (const rec of data.records) {
    if (rec.tld <= previous) problems.push(`${rec.tld}: out of order or listed twice`);
    previous = rec.tld;
    if ((rec.unicode_tld !== null) !== rec.tld.startsWith("xn--")) problems.push(`${rec.tld}: unicode_tld is set exactly when the label is an IDN`);
    if (rec.whois_server === null && rec.port43 !== null) problems.push(`${rec.tld}: port43 is set but no server is named`);
    if (rec.whois_server !== null && data.upstream.port43_queried && rec.port43 === null) problems.push(`${rec.tld}: server named but no port43 outcome`);
    if (rec.iana_url !== `${data.upstream.primary_source}/${rec.tld}.html`) problems.push(`${rec.tld}: iana_url is not this TLD's record`);
    if (rec.last_checked !== data.last_checked) problems.push(`${rec.tld}: last_checked differs from the file's`);
  }
  if (data.count !== data.records.length) problems.push(`count is ${data.count} but the file has ${data.records.length} records`);
  if (problems.length) {
    failed++;
    console.error(`x  ${file}: cross-checks failed`);
    for (const p of problems.slice(0, 40)) console.error(`     ${p}`);
  } else {
    console.log(`ok ${file}: ${data.records.length} TLDs, sorted and unique, delegated list version ${data.upstream.delegated_list_version}`);
  }
}

// ---------------------------------------------------------------------------
// tld_lookup: one record per delegated TLD. The per-record schema cannot see
// a record listed twice, an RDAP outcome for a TLD with no listed service,
// a base URL that disagrees with tld_rdap, or a record_returned_by that does
// not follow from the two outcomes.
{
  const file = "tld_lookup.json";
  const data = JSON.parse(await readFile(join(dataDir, file), "utf8"));
  const rdap = JSON.parse(await readFile(join(dataDir, "tld_rdap.json"), "utf8"));
  const whois = JSON.parse(await readFile(join(dataDir, "tld_whois.json"), "utf8"));
  const base = new Map(rdap.records.map((r) => [r.tld, r.rdap_base_urls[0]]));
  const delegated = new Set(whois.records.map((r) => r.tld));
  const problems = [];
  let previous = "";
  for (const rec of data.records) {
    if (rec.tld <= previous) problems.push(`${rec.tld}: out of order or listed twice`);
    previous = rec.tld;
    if (!delegated.has(rec.tld)) problems.push(`${rec.tld}: not in tld_whois, so not a delegated TLD of the same read`);
    if ((rec.unicode_tld !== null) !== rec.tld.startsWith("xn--")) problems.push(`${rec.tld}: unicode_tld is set exactly when the label is an IDN`);
    if ((rec.rdap_base_url ?? null) !== (base.get(rec.tld) ?? null)) problems.push(`${rec.tld}: rdap_base_url differs from tld_rdap`);
    if ((rec.rdap === null) !== (rec.rdap_base_url === null)) problems.push(`${rec.tld}: rdap is null exactly when no service is listed`);
    if (!rec.whois_server_listed && rec.whois_server !== `whois.nic.${rec.tld}`) problems.push(`${rec.tld}: an unlisted server must be whois.nic.${rec.tld}`);
    const viaRdap = rec.rdap === "answered";
    const viaWhois = rec.whois === "record";
    const expected =
      (!viaRdap && rec.rdap === "rate_limited") || (!viaWhois && rec.whois === "rate_limited")
        ? "undetermined"
        : viaRdap && viaWhois ? "both" : viaRdap ? "rdap_only" : viaWhois ? "whois_only" : "neither";
    if (rec.record_returned_by !== expected) problems.push(`${rec.tld}: record_returned_by is ${rec.record_returned_by}, the outcomes give ${expected}`);
    if (rec.last_checked !== data.last_checked) problems.push(`${rec.tld}: last_checked differs from the file's`);
  }
  if (data.count !== data.records.length) problems.push(`count is ${data.count} but the file has ${data.records.length} records`);
  if (data.records.length !== delegated.size) problems.push(`${data.records.length} records, but tld_whois lists ${delegated.size} delegated TLDs`);
  if (problems.length) {
    failed++;
    console.error(`x  ${file}: cross-checks failed`);
    for (const p of problems.slice(0, 40)) console.error(`     ${p}`);
  } else {
    console.log(`ok ${file}: ${data.records.length} TLDs, sorted and unique, agrees with tld_rdap, queried ${data.upstream.queried}`);
  }
}

console.log(`\nvalidate: ${passed} passed, ${failed} failed, ${skipped} skipped.`);
process.exit(failed > 0 ? 1 : 0);
