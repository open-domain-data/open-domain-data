import tldPricingJson from "../../data/tld_pricing.json";
import registrarOwnershipJson from "../../data/registrar_ownership.json";
import cctldEligibilityJson from "../../data/cctld_eligibility.json";
import tldRegistryJson from "../../data/tld_registry.json";
import tldDnssecJson from "../../data/tld_dnssec.json";
import ianaRegistrarIdsJson from "../../data/iana_registrar_ids.json";
import registrarsJson from "../../data/registrars.json";
import apiCapabilitiesJson from "../../data/registrar_api_capabilities.json";
import dnsCapabilitiesJson from "../../data/dns_capabilities.json";
import rdapMetadataJson from "../../data/rdap_metadata.json";
import securityContactsJson from "../../data/registrar_security_contacts.json";
import agentSignalsJson from "../../data/agent_capability_signals.json";
import landscapeJson from "../../data/registrar_landscape.json";
import tldNameserversJson from "../../data/tld_nameservers.json";
import tldRdapJson from "../../data/tld_rdap.json";
import tldWhoisJson from "../../data/tld_whois.json";
import tldLookupJson from "../../data/tld_lookup.json";
import mcpRegistryJson from "../../data/registrar_mcp_registry.json";
import mcpToolsJson from "../../data/registrar_mcp_tools.json";
import mcpChangesJson from "../../data/registrar_mcp_changes.json";

export type VerificationStatus =
  | "unknown"
  | "public_sources"
  | "independently_tested"
  | "registrar_submitted"
  | "registrar_verified"
  | "deprecated";

export type RegistrarStatus = "active" | "inactive" | "terminated";

export type Dataset = {
  name: string;
  slug: string;
  desc: string;
  /** Record count, formatted for display. Read from the data file. */
  records: string;
  recordsCount: number;
  fmts: string[];
  ver: string;
  /** The verification status most records in the file carry. */
  status: VerificationStatus;
  updated: string;
  license: string;
};

type DataFile = {
  version: string;
  last_checked: string;
  records: { verification_status?: string }[];
};

/**
 * Datasets that also ship as CSV. Every other dataset is published as JSON
 * only; scripts/build-catalog.mjs fails if this list and the files in /data
 * disagree.
 */
export const CSV_DATASETS = ["registrars", "registrar_landscape", "iana_registrar_ids", "tld_dnssec", "tld_nameservers", "cctld_eligibility", "tld_rdap", "tld_whois", "tld_lookup"] as const;

/**
 * Count, version, date and status come from the data file itself, never from
 * prose. A catalog that states a figure its own files do not contain is the
 * one error a dataset site cannot afford, because anyone who downloads the
 * file can check it.
 */
function facts(name: string, file: DataFile, fallbackStatus: VerificationStatus) {
  const tally = new Map<string, number>();
  for (const r of file.records) {
    if (r.verification_status) tally.set(r.verification_status, (tally.get(r.verification_status) ?? 0) + 1);
  }
  const mode = [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  return {
    records: file.records.length.toLocaleString("en-US"),
    recordsCount: file.records.length,
    fmts: (CSV_DATASETS as readonly string[]).includes(name) ? ["json", "csv"] : ["json"],
    ver: file.version,
    status: (mode ?? fallbackStatus) as VerificationStatus,
    updated: file.last_checked.slice(0, 10),
  };
}

const FILES: Record<string, DataFile> = {
  registrars: registrarsJson as unknown as DataFile,
  registrar_api_capabilities: apiCapabilitiesJson as unknown as DataFile,
  dns_capabilities: dnsCapabilitiesJson as unknown as DataFile,
  tld_pricing: tldPricingJson as unknown as DataFile,
  rdap_metadata: rdapMetadataJson as unknown as DataFile,
  registrar_security_contacts: securityContactsJson as unknown as DataFile,
  agent_capability_signals: agentSignalsJson as unknown as DataFile,
  registrar_ownership: registrarOwnershipJson as unknown as DataFile,
  tld_registry: tldRegistryJson as unknown as DataFile,
  iana_registrar_ids: ianaRegistrarIdsJson as unknown as DataFile,
  tld_dnssec: tldDnssecJson as unknown as DataFile,
  tld_nameservers: tldNameserversJson as unknown as DataFile,
  cctld_eligibility: cctldEligibilityJson as unknown as DataFile,
  tld_rdap: tldRdapJson as unknown as DataFile,
  tld_whois: tldWhoisJson as unknown as DataFile,
  tld_lookup: tldLookupJson as unknown as DataFile,
  registrar_mcp_registry: mcpRegistryJson as unknown as DataFile,
  registrar_mcp_tools: mcpToolsJson as unknown as DataFile,
  registrar_mcp_changes: mcpChangesJson as unknown as DataFile,
  registrar_landscape: landscapeJson as unknown as DataFile,
};

const DESCRIBED: { name: string; slug: string; desc: string; fallbackStatus: VerificationStatus; license: string }[] = [
  {
    name: "registrars",
    slug: "registrars",
    desc: "Canonical registrar entities — IANA ID, name, RDAP base, status, jurisdiction, with per-field provenance.",
    fallbackStatus: "independently_tested",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_api_capabilities",
    slug: "registrar-api-capabilities",
    desc: "Documented API surface per registrar — auth model, scoped tokens, sandbox, rate limits, with per-field provenance.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "dns_capabilities",
    slug: "dns-capabilities",
    desc: "DNS feature support per registrar — DNSSEC, ALIAS/ANAME, CAA, API record management.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_pricing",
    slug: "tld-pricing",
    desc: "Register, renew and transfer prices by registrar and TLD, normalized to USD.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "rdap_metadata",
    slug: "rdap-metadata",
    desc: "IANA bootstrap, RDAP service URLs and response conformance per TLD and registrar.",
    fallbackStatus: "independently_tested",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_security_contacts",
    slug: "registrar-security-contacts",
    desc: "Abuse and security contact records, plus RFC 9116 security.txt presence detection.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "agent_capability_signals",
    slug: "agent-capability-signals",
    desc: "Machine-readable signals about programmatic access: API presence, scoped tokens, OAuth, sandbox, audit logs and an official MCP server.",
    fallbackStatus: "registrar_submitted",
    license: "CC-BY-4.0",
  },
  {
    name: "iana_registrar_ids",
    slug: "iana-registrar-ids",
    desc: "Every ID in IANA's Registrar IDs registry: name, status (accredited, terminated, reserved) and RDAP base URL, exactly as IANA lists them.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_ownership",
    slug: "registrar-ownership",
    desc: "Corporate ownership of retail registrar brands — brand, owning group, relationship, with a primary source per claim.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_registry",
    slug: "tld-registry",
    desc: "Every TLD delegated in the root zone, from IANA's own publications: category, registry operator, script, RDAP base URL, ccTLD territory and IDN form.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_dnssec",
    slug: "tld-dnssec",
    desc: "DNSSEC delegation state of every TLD in the DNS root zone: whether the root holds DS records for it, and each DS record's key tag, algorithm and digest type.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_nameservers",
    slug: "tld-nameservers",
    desc: "Name servers every TLD is delegated to in the DNS root zone, with the IPv4 and IPv6 addresses the root holds for each.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "cctld_eligibility",
    slug: "cctld-eligibility",
    desc: "Who may register under a country-code namespace, as the registry's own rule page or policy document states it: the kind of presence condition, a one-line summary, the policy version and the source.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_rdap",
    slug: "tld-rdap",
    desc: "The registry RDAP base URLs IANA's bootstrap file (RFC 9224) lists for each top-level domain. A copy of what is registered with IANA; no service is queried.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_whois",
    slug: "tld-whois",
    desc: "The WHOIS server IANA's Root Zone Database record names for each delegated top-level domain, and the outcome of one port 43 query to it. The registry's server only.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "tld_lookup",
    slug: "tld-lookup",
    desc: "For each delegated top-level domain, whether a lookup of nic.<tld> returned the registry's record by RDAP, by WHOIS, by both or by neither, from one network on one day.",
    fallbackStatus: "independently_tested",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_mcp_registry",
    slug: "registrar-mcp-registry",
    desc: "MCP servers published in the official MCP Registry under each registrar's own domain: name, versions, publish dates and endpoints.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_mcp_tools",
    slug: "registrar-mcp-tools",
    desc: "Tools that registrar MCP servers list to a client that has not signed in, with the read-only and destructive annotations each server publishes.",
    fallbackStatus: "independently_tested",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_mcp_changes",
    slug: "registrar-mcp-changes",
    desc: "One dated row for each difference between two reads of registrar_mcp_registry or registrar_mcp_tools: a server or tool added or removed, or a version, annotation or required parameter that changed.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
  {
    name: "registrar_landscape",
    slug: "registrar-landscape",
    desc: "Quarterly aggregate statistics computed over the tracked registrar set — API, DNS, RDAP, security and agent-readiness capability shares. Derived from the primary datasets; reports facts, not rankings.",
    fallbackStatus: "public_sources",
    license: "CC-BY-4.0",
  },
];

export const DATASETS: Dataset[] = DESCRIBED.map(({ fallbackStatus, ...d }) => ({
  ...d,
  ...facts(d.name, FILES[d.name], fallbackStatus),
}));

/** Total records across every published dataset, read from the files. */
export const TOTAL_RECORDS = DATASETS.reduce((n, d) => n + d.recordsCount, 0);

export const VERIF_STATUSES: { k: VerificationStatus; desc: string }[] = [
  { k: "unknown", desc: "No verification has been attempted for this record." },
  { k: "public_sources", desc: "Compiled from public documentation, pricing pages and registries." },
  { k: "independently_tested", desc: "Confirmed against live endpoints by Open Domain Data." },
  { k: "registrar_submitted", desc: "Submitted by the registrar; not yet independently checked." },
  { k: "registrar_verified", desc: "Submitted by the registrar and confirmed against live endpoints." },
  { k: "deprecated", desc: "No longer maintained; retained for historical reference." },
];

export const METHODS = [
  { t: "Public documentation", d: "Registrar help centers, API references and published pricing pages.", icon: "book" },
  { t: "RDAP endpoints", d: "Live queries against registrar and registry RDAP services.", icon: "terminal" },
  { t: "IANA / ICANN references", d: "Accreditation lists and the IANA RDAP bootstrap registry.", icon: "shield" },
  { t: "Registrar submissions", d: "Structured submissions received via pull request or correction form.", icon: "pr" },
  { t: "Independent checks", d: "Automated probes confirming documented capabilities against live services.", icon: "check" },
] as const;

export const CHANGELOG = [
  { date: "2026-12-20", ds: "registrar_mcp_changes", ver: "2026.12", body: "New dataset. One dated row for each difference between two reads of registrar_mcp_registry or registrar_mcp_tools: a server or tool added or removed, or a tracked field that changed (registry: latest version, version count, status, remote URLs, packages; tools: title, the four annotations, required parameters). Each row carries the time of both reads; the change happened between them. read-mcp-registry.mjs and read-mcp-tools.mjs append the rows before rewriting their file. First rows from the 2026-12-20 registry read: Porkbun's com.porkbun/mcp went from 0.65.24 to 0.65.32 and from 58 to 61 published versions since the 2026-12-16 read. The 2026-12-20 tool lists were unchanged from 2026-12-17. registrar_mcp_registry was read again on 2026-12-20." },
  { date: "2026-12-17", ds: "registrar_mcp_tools", ver: "2026.12", body: "New dataset. One record per tool that a registrar's MCP server lists to a client that has not signed in: name, title, the behaviour annotations as published (readOnlyHint, destructiveHint, idempotentHint, openWorldHint; null when the server does not send one) and the required parameters. First read: 171 tools from 2 servers, GoDaddy (57, read with tools/list) and Dynadot (114, from the list it publishes at mcp.dynadot.com/mcp/tools). Cloudflare, Namecheap, Porkbun and Spaceship answer with an OAuth sign-in challenge, so their lists are not read; servers_checked records all six. Built by scripts/read-mcp-tools.mjs; npm run verify:mcp-tools names the tools added or removed since the last read. Schema: registrar-mcp-tools.schema.json." },
  { date: "2026-12-16", ds: "registrar_mcp_registry", ver: "2026.12", body: "New dataset. One record per MCP server published in the official MCP Registry under a registrar's own domain in reverse-DNS form (porkbun.com -> com.porkbun); the registry only lets an account that has verified control of a domain publish there. First read: 5 servers, for Cloudflare, Namecheap, Porkbun, Dynadot and Spaceship; GoDaddy and Squarespace Domains have none under their domains. registrars_checked lists every registrar looked up. Built by scripts/read-mcp-registry.mjs; npm run verify:mcp-registry reports when the registry has changed. Schema: registrar-mcp-registry.schema.json." },
  { date: "2026-12-16", ds: "agent_capability_signals", ver: "2026.12", body: "Spaceship mcp_interface is now true: its MCP tools reference (mcp.spaceship.com/mcp) was read on 2026-12-16, the server is in the official MCP Registry as com.spaceship.mcp/spaceship, and verify-mcp.mjs gets an OAuth sign-in challenge from it. registrar_landscape@2026-Q4 is recomputed before release: native MCP interface 6 of 7." },
  { date: "2026-12-15", ds: "agent_capability_signals", ver: "2026.12", body: "Re-read mcp_interface from each registrar's own documentation on 2026-12-15. Porkbun, Dynadot, Namecheap and Cloudflare now publish an official MCP server (Cloudflare's is its general API server, which reaches the Registrar API); GoDaddy's moved to mcp.godaddy.com. Spaceship's MCP pages could not be retrieved, so its June value is withdrawn and the field is omitted (unknown). Cloudflare and Porkbun now document a sandbox, and Porkbun domain-scoped keys (also corrected in registrar_api_capabilities). verify-mcp.mjs probes all five endpoints: GoDaddy completes the handshake, the other four answer with an OAuth sign-in challenge." },
  { date: "2026-12-15", ds: "registrar_landscape", ver: "2026-Q4", body: "New edition. Recomputed from agent_capability_signals@2026.12: native MCP interface 5 of 7 (one could not be determined), sandbox 5 of 7, scoped API tokens 2 of 7; every other stat is unchanged. A record without a field now counts as could-not-be-determined instead of no. The 2026-Q3 edition stays published unchanged at /landscape/2026-q3." },
  { date: "2026-12-09", ds: "tld_lookup", ver: "2026.12", body: "New dataset. tld_lookup records, for each of the 1,435 delegated top-level domains, whether a lookup of nic.<tld> returned the registry's record by RDAP, by WHOIS, by both or by neither. Queried on 2026-12-08 from one network against delegated list version 2026120800: RDAP at the first base URL of the bootstrap file published 2026-12-02T20:00:03Z, WHOIS on port 43 at the server IANA's record names or, where it names none, at whois.nic.<tld>. An RDAP reply counts when its body is an RDAP object (RFC 9083); a WHOIS reply only when it carries the line Domain Name: nic.<tld>. Result: 635 both, 258 RDAP only, 104 WHOIS only, 134 neither, and 304 undetermined because a service answered with a query limit. RDAP answered for 1,154 of 1,205 listed services; WHOIS returned the record for 780 TLDs, 80 of them at whois.nic.<tld> with no server at IANA. verification_status independently_tested. Rebuilt by scripts/build-tld-lookup.mjs. Schema: tld-lookup.schema.json." },
  { date: "2026-12-08", ds: "tld_registry", ver: "2026.11", body: "tld_registry, tld_dnssec, tld_nameservers, tld_rdap and iana_registrar_ids read again on 2026-12-08: delegated list version 2026120800, root zone serial 2026120800, RDAP bootstrap published 2026-12-02T20:00:03Z, Registrar IDs registry updated 2026-12-03. .gf and .mq changed delegation to d.nic.fr, f.ext.nic.fr and g.ext.nic.fr, gained a DS record (algorithm 13) and an RDAP service (rdap.nic.gf, rdap.nic.mq). 1,351 TLDs now have DS records and 84 do not; 116 TLDs hold different DS records than at the previous read. 4,510 registrar IDs, with 4904 Budget Domains Ltd new and 1744 Domain Vault Limited terminated. The tld_registry builder now reads the Root Zone Database page IANA serves with unquoted attributes." },
  { date: "2026-11-29", ds: "tld_whois", ver: "2026.11", body: "New dataset. tld_whois lists the WHOIS server that IANA's Root Zone Database record names for each delegated top-level domain, and the outcome of one port 43 query (RFC 3912) to it. 1,435 TLDs ship in the first release, read on 2026-11-29 against delegated list version 2026112800, with verification_status public_sources. 844 records name a server and 591 print none. Each named server was queried for nic.<tld> on 2026-11-29 from one network, up to three attempts: 781 answered, 51 timeout, 8 unresolved, 4 refused. answered means text came back; the text is not interpreted. A TLD whose record names no server may still operate one at an address IANA does not list. Rebuilt by scripts/build-tld-whois.mjs, which also compares the committed servers with IANA (npm run verify:tld-whois). Schema: tld-whois.schema.json." },
  { date: "2026-11-26", ds: "tld_rdap", ver: "2026.11", body: "New dataset. tld_rdap lists the base URLs of the registry RDAP service that IANA's RDAP bootstrap file for the DNS (RFC 9224) names for each top-level domain. 1,203 TLDs ship in the first release, copied from the bootstrap file published 2026-11-20T23:00:03Z and read on 2026-11-26, with verification_status public_sources. Two records (kg, mg) list an http address only. The dataset states what is registered with IANA: no RDAP service is queried, and a TLD with no record may still operate a service at an address the file does not list. It covers registries; rdap_metadata covers registrars. Rebuilt by scripts/build-tld-rdap.mjs, which also compares the committed file with the live bootstrap (npm run verify:tld-rdap). Schema: tld-rdap.schema.json." },
  { date: "2026-11-25", ds: "cctld_eligibility", ver: "2026.11", body: "New dataset. cctld_eligibility records who may register a name under a country-code namespace, as the registry's own rule page or policy document states it. Each record carries the kind of presence condition as an enum (none_stated, on_request, local_address, regional, local_identifier, local_connection, local_agent, restricted_class), a one- or two-sentence summary restating the source, whether the registry registers names for the public itself where the source states it, the policy version where the document carries one, and the source URL. 33 namespaces under 26 country-code TLDs in 25 countries ship in the first release, all read on 2026-11-24 with verification_status public_sources. It is not a complete list of country-code TLDs: a namespace is added when its registry's rule has been read. Schema: cctld-eligibility.schema.json." },
  { date: "2026-11-24", ds: "dns_capabilities", ver: "2026.11", body: "Every record was read again on the registrar's own documentation on 2026-11-24, and each field now carries the page it was read from. No DNSSEC value changed. Record types were incomplete for six registrars and are now the full lists those pages print (Porkbun 16, Cloudflare 19). Three minimum-TTL figures (Namecheap 60, Dynadot 300, Squarespace Domains 300) are removed because no registrar page states them; the Spaceship figure is removed for the same reason. Spaceship's DNS pages refused the read, so its DNSSEC, ALIAS and CAA values keep their 2026-06-25 date and only its API field is re-dated. Notes now carry the limits the pages state: Namecheap offers no DNSSEC on some TLDs and gates API access (20 domains or $50), GoDaddy gives five free DNSSEC credits per account, Squarespace Domains has no DNSSEC on .us and .au, and Dynadot marks its older API as legacy. Earlier fields recorded as independently tested were re-read from documentation only and are now marked public_sources. Two cited pages had moved and are replaced (GoDaddy CAA, GoDaddy API). The site now reads this dataset from the data file instead of a copy." },
  { date: "2026-11-24", ds: "tld_registry", ver: "2026.11", body: "tld_registry, tld_dnssec, tld_nameservers and iana_registrar_ids rebuilt from IANA's delegated list (version 2026112201), the root zone file (serial 2026112302) and the Registrar IDs registry (updated 2026-11-20). 1,435 TLDs: .xihuan left the root zone between 2026-11-16 and 2026-11-23 and IANA lists it as retired. 1,349 TLDs have DS records and 86 do not. 4,509 registrar IDs, with 4899 SEAIONL INC (CERTPING) new and the RDAP base of 4314 (Namefort.com) moved to rdap.namefort.com." },
  { date: "2026-11-16", ds: "tld_nameservers", ver: "2026.11", body: "New dataset. tld_nameservers lists, for each of the 1,436 TLDs delegated in the DNS root zone (serial 2026111600), the name servers the root delegates it to and the IPv4 and IPv6 addresses the root holds for each: 5,894 distinct name server hosts. At that serial every name server of 1,198 TLDs has an IPv6 address, 1,418 TLDs have at least one, and 18 have none. Built by scripts/build-tld-nameservers.mjs from the root zone file IANA publishes. This is the parent side of each delegation; a TLD's own zone can list a different set." },
  { date: "2026-11-12", ds: "tld_dnssec", ver: "2026.11", body: "New dataset. tld_dnssec records, for each of the 1,436 TLDs delegated in the DNS root zone (serial 2026111200), whether the root holds DS records for it and what those records are: key tag, algorithm, digest type and digest. 1,350 TLDs have DS records and 86 have none. Built by scripts/build-tld-dnssec.mjs from the root zone file IANA publishes; algorithm and digest type names come from IANA's registries. A DS record in the root shows the parent side of the chain of trust; it does not show that a registrar accepts DS records from registrants." },
  { date: "2026-11-11", ds: "iana_registrar_ids", ver: "2026.11", body: "New dataset. iana_registrar_ids mirrors IANA's Registrar IDs registry in full: 4,508 IDs (3,323 accredited, 1,170 terminated, 15 reserved), each with the name and status IANA lists and the RDAP base URL where one is registered (3,331 IDs). Built by scripts/build-iana-registrar-ids.mjs from the registry's CSV (registry updated 2026-11-03) and re-checkable with npm run verify:registrar-ids. The same run checks the tracked registrars in the registrars dataset against the registry. Schema: iana-registrar-ids.schema.json. Published as JSON and CSV." },
  { date: "2026-11-10", ds: "tld_registry", ver: "2026.11", body: "tld_registry now covers every TLD delegated in the root zone: 1,436 records (was 562), built by scripts/build-tld-registry.mjs from IANA's list of delegated TLDs (version 2026110900), the Root Zone Database and the RDAP bootstrap registry (publication 2026-10-28). Two new fields: script (ISO 15924) and rdap_base (1,203 TLDs have one). type follows IANA's current categories: generic, country_code and special_use (.arpa); .biz, .name and .pro, previously generic_restricted, are generic as IANA lists them today. Seven records that were not delegated TLDs were removed: .an and .tp (retired) and .bl, .bq, .eh, .mf and .um (eligible, never delegated). Twelve operator names were corrected: eleven carried HTML entities, line breaks or doubled spaces from the earlier import, and .ne's manager is now Niger Télécoms SA (NIGERTELECOMS) as IANA lists it. The weekly cross-site import no longer writes this dataset." },
  { date: "2026-08-26", ds: "registrar_ownership", ver: "2026.08", body: "New dataset. registrar_ownership records the corporate ownership of retail registrar brands: brand name, relationship (subsidiary or independent), owning group and whether that group is publicly listed or privately held. Twenty brands ship in the first release, each carrying a primary source URL to corporate reporting and verification_status public_sources. The dataset states who owns what and nothing else — it carries no judgement about consolidation, and the verify:neutrality CI check applies to it like any other dataset. Schema: registrar-ownership.schema.json, proposed and discussed in issue #19." },
  { date: "2026-08-26", ds: "tld_registry", ver: "2026.08", body: "New dataset. tld_registry publishes IANA Root Zone Database facts per TLD: classification (generic, country_code, sponsored, infrastructure), registry operator, territory for ccTLDs, IDN flags and the canonical IANA URL. 562 TLDs ship in the first release with verification_status public_sources; the primary source is the IANA Root Zone Database. Schema: tld-registry.schema.json, proposed and discussed in issue #18." },
  { date: "2026-08-26", ds: "tld_pricing", ver: "2026.08", body: "Expanded from 5 to 605 records across the seven tracked registrars, imported from a peer site's machine-readable feed under the cross-citation convention (sources gains the cross_site_feed value). Each imported row carries the registrar's own pricing page as source_url and enters as public_sources. Field-level conflict rules protected existing higher-verification values: both registrar_verified Porkbun rows were kept unchanged. The pricing schema now admits multi-label TLDs (for example co.uk) and an optional per-row source_url." },
  { date: "2026-07-04", ds: "registrar_landscape", ver: "2026-Q3", body: "New quarterly dataset. registrar_landscape publishes aggregate capability statistics computed over the registrar set Open Domain Data tracks, derived deterministically from the primary datasets (registrar_api_capabilities@2026.06, dns_capabilities@2026.06, agent_capability_signals@2026.05, rdap_metadata@2026.06, registrar_security_contacts@2026.06). It counts capabilities; it does not score, order or recommend registrars. Thirteen stats ship in the 2026-Q3 edition, five of them headline: public-API coverage (6 of 7), OAuth 2.0 API auth (0 of 7), scoped API tokens (1 of 7), machine-readable OpenAPI spec (1 of 7) and native agent/MCP interface (1 of 7). Every stat is computed by scripts/build-landscape.mjs and re-checked in CI (verify:landscape), carries a denominator-explicit statement, a methodology line, the source dataset+version+field, a full registrar-id breakdown, and a stable canonical URL. Coverage is small and stated on every stat: percentages describe the tracked sample, not the whole registrar industry." },
  { date: "2026-06-28", ds: "registrar_api_capabilities", ver: "2026.06", body: "Added per-field provenance (field_provenance) to all seven sample records and to the JSON Schema — auth_model, scoped_tokens, sandbox_url, openapi_spec, rate_limit and api_available now each carry their own source_url, verification_status, last_checked and note, all citing primary registrar documentation. No capability values changed. Two facts were re-verified live on 2026-06-28: Porkbun's v3 API (its public pricing endpoint returned SUCCESS on an unauthenticated request, marking api_available independently_tested) and GoDaddy's production-access tiers (the Get Started page states the Availability API requires 50+ domains while the Management and DNS APIs require 1+ domain or a Domain Pro Plan — the rate_limit note was corrected to reflect this). This brings api_available provenance coverage to four of the agent-facing datasets (registrars, dns_capabilities, registrar_api_capabilities, plus rdap_metadata and security_contacts)." },
  { date: "2026-06-25", ds: "rdap_metadata", ver: "2026.06", body: "Expanded the sample from 3 to 7 registrars (added GoDaddy, Dynadot, Spaceship, Squarespace Domains) and published the first JSON Schema for the dataset (rdap-metadata.schema.json), wired into validate.mjs. Added per-field provenance (field_provenance) to every record. All seven RDAP base URLs were live-probed and aligned to the IANA registrar-ids registry — this also corrected porkbun (the previous rdap.porkbun.com returns 404; cart-before.porkbun.horse/rdap/ is the working IANA value) and brought the dataset into agreement with the registrars dataset rdap_base." },
  { date: "2026-06-25", ds: "registrar_security_contacts", ver: "2026.06", body: "Expanded the sample from 3 to 7 registrars and published the first JSON Schema (security-contacts.schema.json), wired into validate.mjs. Added per-field provenance. The new registrars' abuse contacts were read from registry RDAP records (the ICANN RDDS abuse field) and are independently_tested where the sponsoring registrar IANA ID matched; Squarespace Domains' abuse contact is left unknown rather than guessed because its namesake domains are sponsored by another registrar. security.txt presence is verified where reachable and left unknown where the .well-known path is anti-bot blocked." },
  { date: "2026-06-25", ds: "dns_capabilities", ver: "2026.06", body: "Expanded the dns_capabilities sample from 3 to 7 registrars so it covers the same set as the rest of the catalog (added GoDaddy, Dynadot, Spaceship and Squarespace Domains). Added a field_provenance object to the schema and every record: DNSSEC, CAA, API record management and record-type values now each carry their own source_url, verification_status, last_checked and note. Recorded the precise nuances rather than rounding them off — Dynadot's DNSSEC is partial because its own nameservers are not DNSSEC-configured, and Squarespace Domains has no public DNS-management API. Added a cross-dataset coverage check to scripts/validate.mjs so the sample registrar sets can no longer drift apart silently." },
  { date: "2026-06-23", ds: "agent_capability_signals", ver: "2026.05", body: "Published the first JSON Schema for this dataset (agent-capability-signals.schema.json) and wired it into CI validation — the signals are now schema-checked on every PR. Added per-field provenance (field_provenance) to all seven sample records: each signal carries its own source_url, verification_status, last_checked and a note on how it was checked. No signal values changed. Re-verified the standout signals against primary sources: Cloudflare scoped API tokens (permission groups + resource scopes) and account-level audit logs, Cloudflare's published OpenAPI schema, and GoDaddy's official read-only Domains MCP server (search + availability)." },
  { date: "2026-06-22", ds: "registrars", ver: "2026.06", body: "Added per-field provenance (field_provenance) to the registrar schema and sample records: each field carries its own source_url, verification_status, last_checked and a note on how it was checked. IANA-registry fields (iana_id, name, status) are public_sources; rdap_base is resolved from IANA and independently_tested via a live RDAP probe. Corrected rdap_base for every sample registrar against the IANA registry, filled in Spaceship's rdap_base (rdap.spaceship.com), and added scripts/verify-rdap.mjs to make the RDAP verification reproducible and to fail on drift from IANA." },
];

export const REGISTRARS_SCHEMA = [
  { f: "id", t: "string", r: true, d: "Stable slug identifier (lowercase)." },
  { f: "iana_id", t: "integer", r: true, d: "IANA-assigned registrar ID." },
  { f: "name", t: "string", r: true, d: "Legal entity name." },
  { f: "rdap_base", t: "string · uri", r: false, d: "RDAP service base URL, if published." },
  { f: "status", t: "enum", r: true, d: "active | inactive | terminated" },
  { f: "country", t: "string · ISO 3166", r: false, d: "Primary jurisdiction." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance: iana | rdap | registrar_docs | submission." },
  { f: "verification_status", t: "enum", r: true, d: "Record-level verification status. See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp of last check." },
  { f: "field_provenance", t: "object", r: false, d: "Per-field provenance: maps a field name to its source_url, verification_status and last_checked. Authoritative over the record-level fields for the field it describes." },
];

export const API_CAPABILITIES_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "api_available", t: "boolean", r: true, d: "Whether a public registrar API exists." },
  { f: "auth_model", t: "enum", r: false, d: "api_key | oauth2 | basic | other | none." },
  { f: "scoped_tokens", t: "boolean", r: false, d: "Token scopes are supported." },
  { f: "oauth_support", t: "boolean", r: false, d: "OAuth 2.0 flows are supported." },
  { f: "webhooks", t: "boolean", r: false, d: "Webhook event delivery is supported." },
  { f: "sandbox_url", t: "string · uri", r: false, d: "Sandbox / test environment URL." },
  { f: "openapi_spec", t: "string · uri", r: false, d: "Published OpenAPI / Swagger document URL." },
  { f: "rate_limit", t: "string", r: false, d: "Documented rate limit, free text." },
  { f: "docs_url", t: "string · uri", r: true, d: "Canonical documentation URL." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
  { f: "field_provenance", t: "object", r: false, d: "Per-field source_url, verification_status, last_checked and note." },
];

export const DNS_CAPABILITIES_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "dnssec", t: "enum", r: true, d: "supported | unsupported | partial." },
  { f: "alias_aname", t: "boolean", r: false, d: "ALIAS / ANAME apex records supported." },
  { f: "caa", t: "boolean", r: false, d: "CAA records supported." },
  { f: "api_record_management", t: "boolean", r: false, d: "Records editable via API." },
  { f: "record_types", t: "array · enum", r: false, d: "Supported record types." },
  { f: "ttl_min_seconds", t: "integer", r: false, d: "Minimum TTL the registrar allows." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const PRICING_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "tld", t: "string", r: true, d: "Top-level domain (without leading dot)." },
  { f: "register_usd", t: "number", r: false, d: "First-year register price in USD." },
  { f: "renew_usd", t: "number", r: false, d: "Annual renewal price in USD." },
  { f: "transfer_usd", t: "number", r: false, d: "Transfer-in price in USD." },
  { f: "promotional", t: "boolean", r: false, d: "Whether register_usd is a promotional price." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const RDAP_METADATA_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "base_url", t: "string · uri", r: true, d: "RDAP service base URL from the IANA registrar-ids registry." },
  { f: "conformance", t: "string", r: true, d: "Reported RDAP conformance level (e.g. rfc7483)." },
  { f: "iana_bootstrapped", t: "boolean", r: true, d: "RDAP base URL is published in the IANA registrar-ids registry." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
  { f: "field_provenance", t: "object", r: false, d: "Per-field source_url, verification_status, last_checked and note." },
];

export const SECURITY_CONTACTS_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "abuse_email", t: "string", r: true, d: "Registrar abuse contact email, or 'unknown' when not resolvable." },
  { f: "security_txt", t: "enum", r: true, d: "present | absent | unknown (RFC 9116 .well-known presence)." },
  { f: "policy_url", t: "string · uri | null", r: false, d: "Published abuse/acceptable-use policy URL, if confirmed." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
  { f: "field_provenance", t: "object", r: false, d: "Per-field source_url, verification_status, last_checked and note." },
];

export const AGENT_SIGNALS_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "api_available", t: "boolean", r: true, d: "A public registrar API exists." },
  { f: "scoped_tokens", t: "boolean", r: false, d: "Per-scope / least-privilege API tokens are supported." },
  { f: "oauth_support", t: "boolean", r: false, d: "OAuth 2.0 authorization flows are supported." },
  { f: "dns_api", t: "boolean", r: false, d: "DNS records are editable through the API." },
  { f: "webhooks", t: "boolean", r: false, d: "Webhook / event delivery is supported." },
  { f: "audit_logs", t: "boolean", r: false, d: "An account-level audit-log surface exists." },
  { f: "human_approval_flow", t: "boolean", r: false, d: "A built-in human-approval step before write actions exists." },
  { f: "sandbox", t: "boolean", r: false, d: "A sandbox / test environment exists." },
  { f: "openapi_spec", t: "boolean", r: false, d: "A public OpenAPI / Swagger document exists." },
  { f: "mcp_interface", t: "boolean", r: false, d: "An official Model Context Protocol server for domain operations is published." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
  { f: "field_provenance", t: "object", r: false, d: "Per-field provenance: maps a field name to its source_url, verification_status and last_checked. Authoritative over the record-level fields for the field it describes." },
];

export const OWNERSHIP_SCHEMA = [
  { f: "id", t: "string", r: true, d: "Stable slug identifier for the brand." },
  { f: "registrar_id", t: "string | null", r: false, d: "Foreign key to registrars.id when the brand has a canonical registrar record; null otherwise." },
  { f: "brand_name", t: "string", r: true, d: "Consumer-facing brand name." },
  { f: "relationship", t: "enum", r: true, d: "subsidiary | brand | independent." },
  { f: "parent_group_id", t: "string | null", r: false, d: "Slug of the owning corporate group; null when independent." },
  { f: "parent_group_name", t: "string | null", r: false, d: "Name of the owning corporate group; null when independent." },
  { f: "parent_type", t: "enum | null", r: false, d: "public | private; null when unknown or independent." },
  { f: "source_url", t: "string · uri", r: false, d: "Primary source for the ownership claim." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const CCTLD_ELIGIBILITY_SCHEMA = [
  { f: "id", t: "string", r: true, d: "Stable identifier: the namespace with dots replaced by hyphens." },
  { f: "namespace", t: "string", r: true, d: "Registrable namespace without the leading dot, in ASCII (A-label for an IDN)." },
  { f: "unicode_namespace", t: "string | null", r: false, d: "Unicode form when the namespace is an IDN; null otherwise." },
  { f: "tld", t: "string", r: true, d: "The country-code TLD the namespace sits under. Foreign key to tld_registry.tld." },
  { f: "country_code", t: "string", r: true, d: "ISO 3166-1 alpha-2 code." },
  { f: "presence_rule", t: "enum", r: true, d: "none_stated | on_request | local_address | regional | local_identifier | local_connection | local_agent | restricted_class." },
  { f: "rule_summary", t: "string", r: true, d: "The rule in one or two sentences, restating the source." },
  { f: "registry_sells_direct", t: "boolean | null", r: false, d: "Whether the registry registers names for the public itself; null where the source read did not establish it." },
  { f: "policy_version", t: "string | null", r: false, d: "Title, version or effective date of the policy document read; null for an undated web page." },
  { f: "source_url", t: "string · uri", r: true, d: "The registry's own rule page or policy document." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];
export const TLD_RDAP_SCHEMA = [
  { f: "tld", t: "string", r: true, d: "TLD label without the leading dot (A-label for an IDN TLD)." },
  { f: "unicode_tld", t: "string | null", r: false, d: "Unicode form of the label when it is an IDN; null otherwise." },
  { f: "rdap_base_urls", t: "array · uri", r: true, d: "Base URLs of the registry's RDAP service, in the order the bootstrap file lists them." },
  { f: "https", t: "boolean", r: true, d: "At least one base URL uses the https scheme." },
  { f: "source_url", t: "string · uri", r: true, d: "The bootstrap file the record was copied from." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];
export const TLD_WHOIS_SCHEMA = [
  { f: "tld", t: "string", r: true, d: "TLD label without the leading dot (A-label for an IDN TLD)." },
  { f: "unicode_tld", t: "string | null", r: false, d: "Unicode form of the label when it is an IDN; null otherwise." },
  { f: "whois_server", t: "string | null", r: true, d: "Host in the WHOIS Server row of IANA's record; null where the record prints a dash." },
  { f: "port43", t: "enum | null", r: true, d: "answered | no_text | refused | timeout | unresolved | error. One query for nic.<tld>, one network, one day; the text is not interpreted. null when no server is named." },
  { f: "iana_url", t: "string · uri", r: true, d: "The IANA record the server was read from." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const TLD_LOOKUP_SCHEMA = [
  { f: "tld", t: "string", r: true, d: "TLD label without the leading dot (A-label for an IDN TLD)." },
  { f: "unicode_tld", t: "string | null", r: true, d: "Unicode form of the label when it is an IDN; null otherwise." },
  { f: "rdap_base_url", t: "string | null", r: true, d: "First base URL IANA's RDAP bootstrap file lists; null where it lists none." },
  { f: "rdap", t: "enum | null", r: true, d: "answered | rate_limited | http_other | timeout | unresolved | tls_error | error. answered: the body was an RDAP object (RFC 9083), any HTTP status. null when no service is listed." },
  { f: "rdap_http_status", t: "integer | null", r: true, d: "HTTP status of the RDAP reply; null when there was none." },
  { f: "whois_server", t: "string", r: true, d: "Host asked on port 43: the one IANA's record names, or whois.nic.<tld> where it names none." },
  { f: "whois_server_listed", t: "boolean", r: true, d: "True when IANA's record names whois_server." },
  { f: "whois", t: "enum", r: true, d: "record | text | rate_limited | no_text | refused | timeout | unresolved | error. record: the reply had the line Domain Name: nic.<tld>." },
  { f: "record_returned_by", t: "enum", r: true, d: "both | rdap_only | whois_only | neither | undetermined. undetermined: a protocol that did not return the record answered with a query limit." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp of the query day." },
];

export const TLD_REGISTRY_SCHEMA = [
  { f: "tld", t: "string", r: true, d: "TLD label without the leading dot (IANA A-label for IDN TLDs)." },
  { f: "type", t: "enum", r: true, d: "IANA category: generic | country_code | special_use (sponsored, infrastructure, generic_restricted and test are kept for the earlier classification)." },
  { f: "operator", t: "string | null", r: false, d: "Registry operator (sponsoring organisation) as listed by IANA." },
  { f: "country", t: "string | null", r: false, d: "Territory name for country-code TLDs; null for generic TLDs." },
  { f: "is_idn", t: "boolean", r: false, d: "The TLD is an internationalised (non-ASCII) label." },
  { f: "unicode_tld", t: "string | null", r: false, d: "Unicode form of the TLD when is_idn is true." },
  { f: "script", t: "string | null", r: false, d: "ISO 15924 script code of the label as listed by IANA." },
  { f: "rdap_base", t: "string · uri | null", r: false, d: "RDAP base URL from the IANA RDAP bootstrap registry (RFC 9224); null when none is registered." },
  { f: "iana_url", t: "string · uri", r: false, d: "Canonical IANA Root Zone Database page for the TLD." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const TLD_DNSSEC_SCHEMA = [
  { f: "tld", t: "string", r: true, d: "TLD label without the leading dot (A-label for IDN TLDs)." },
  { f: "signed", t: "boolean", r: true, d: "The root zone holds at least one DS record for the TLD." },
  { f: "ds_records", t: "array · object", r: true, d: "DS records as the root zone holds them: key_tag, algorithm, algorithm_mnemonic, digest_type, digest_type_name, digest." },
  { f: "algorithms", t: "array · integer", r: true, d: "Distinct DNSSEC algorithm numbers across the DS records." },
  { f: "digest_types", t: "array · integer", r: true, d: "Distinct DS digest type numbers across the DS records." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const IANA_REGISTRAR_IDS_SCHEMA = [
  { f: "iana_id", t: "integer", r: true, d: "The registrar ID. IDs are assigned once and never reused." },
  { f: "name", t: "string", r: true, d: "Registrar name exactly as IANA lists it." },
  { f: "status", t: "enum", r: true, d: "accredited | terminated | reserved." },
  { f: "rdap_base", t: "string · uri | null", r: true, d: "RDAP base URL listed for the ID; null when the registry lists none." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const TLD_NAMESERVERS_SCHEMA = [
  { f: "tld", t: "string", r: true, d: "TLD label without the leading dot (A-label for IDN TLDs)." },
  { f: "nameserver_count", t: "integer", r: true, d: "Number of NS records for the TLD in the root zone." },
  { f: "nameservers_with_ipv4", t: "integer", r: true, d: "Name servers with at least one A record in the root zone." },
  { f: "nameservers_with_ipv6", t: "integer", r: true, d: "Name servers with at least one AAAA record in the root zone." },
  { f: "in_zone_nameservers", t: "integer", r: true, d: "Name servers whose host name is under the TLD itself." },
  { f: "nameservers", t: "array · object", r: true, d: "host, ipv4 and ipv6 for each name server, as the root zone holds them." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const MCP_REGISTRY_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "namespace", t: "string", r: true, d: "The registrar's domain in reverse-DNS form (porkbun.com -> com.porkbun)." },
  { f: "server_name", t: "string", r: true, d: "Registry name of the server, under the namespace." },
  { f: "title", t: "string | null", r: false, d: "Display title as published in the registry." },
  { f: "description", t: "string | null", r: false, d: "Description as published in the registry, verbatim." },
  { f: "latest_version", t: "string", r: true, d: "Version the registry marks as latest." },
  { f: "version_count", t: "integer", r: true, d: "Number of versions published under this name." },
  { f: "first_published", t: "string · date-time | null", r: false, d: "When the first version was published." },
  { f: "latest_published", t: "string · date-time | null", r: false, d: "When the latest version was published." },
  { f: "registry_status", t: "string | null", r: false, d: "Registry status of the latest version." },
  { f: "remote_urls", t: "array · uri", r: false, d: "Remote endpoints listed by the latest version." },
  { f: "packages", t: "array · string", r: false, d: "Installable packages, as registryType:identifier." },
  { f: "repository_url", t: "string · uri | null", r: false, d: "Source repository listed by the latest version." },
  { f: "website_url", t: "string · uri | null", r: false, d: "Website listed by the latest version." },
  { f: "source_url", t: "string · uri", r: true, d: "Registry API query the record was read from." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance (mcp_registry)." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const MCP_TOOLS_SCHEMA = [
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "endpoint", t: "string · uri", r: true, d: "The MCP server endpoint the tool belongs to." },
  { f: "tool_name", t: "string", r: true, d: "Tool name as listed by the server." },
  { f: "title", t: "string | null", r: false, d: "Display title as listed by the server." },
  { f: "read_only_hint", t: "boolean | null", r: true, d: "readOnlyHint as published; null when not sent." },
  { f: "destructive_hint", t: "boolean | null", r: true, d: "destructiveHint as published; null when not sent." },
  { f: "idempotent_hint", t: "boolean | null", r: true, d: "idempotentHint as published; null when not sent." },
  { f: "open_world_hint", t: "boolean | null", r: true, d: "openWorldHint as published; null when not sent." },
  { f: "required_parameters", t: "array · string", r: true, d: "Parameters the input schema marks as required." },
  { f: "source_url", t: "string · uri", r: true, d: "The endpoint, or the URL of a published tool list." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance (mcp_tools_list, mcp_published_tool_list)." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
  { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
];

export const MCP_CHANGES_SCHEMA = [
  { f: "date", t: "string · date-time", r: true, d: "When the later read was taken." },
  { f: "previous_read", t: "string · date-time", r: true, d: "When the earlier read was taken; the change happened between the two." },
  { f: "dataset", t: "enum", r: true, d: "registrar_mcp_registry | registrar_mcp_tools." },
  { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
  { f: "subject", t: "string", r: true, d: "Server name or tool name." },
  { f: "change", t: "enum", r: true, d: "added | removed | changed." },
  { f: "field", t: "string | null", r: true, d: "The field that changed; null for added and removed." },
  { f: "before", t: "any", r: true, d: "Value in the earlier read; null for added and removed." },
  { f: "after", t: "any", r: true, d: "Value in the later read; null for added and removed." },
  { f: "source_url", t: "string · uri", r: true, d: "Where the later read was taken." },
  { f: "sources", t: "array · enum", r: true, d: "Provenance of the later read." },
  { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
];

export const LANDSCAPE_SCHEMA = [
  { f: "id", t: "string", r: true, d: "Stable slug for the stat; last path segment of its canonical URL." },
  { f: "edition", t: "string", r: true, d: "Quarterly edition the stat belongs to (e.g. 2026-Q3)." },
  { f: "headline", t: "boolean", r: true, d: "True for the headline stats designed to be quoted." },
  { f: "metric", t: "string", r: true, d: "Short label for the capability measured." },
  { f: "statement", t: "string", r: true, d: "Denominator-explicit sentence stating the result, safe to quote verbatim." },
  { f: "value", t: "string", r: true, d: "Human-readable value (e.g. '6 of 7', '300 s (median)')." },
  { f: "numerator", t: "number | null", r: true, d: "Count meeting the condition, or the computed value for non-share stats." },
  { f: "denominator", t: "number | null", r: false, d: "Size of the tracked set. Null for non-share stats." },
  { f: "percent", t: "number | null", r: false, d: "numerator / denominator as a percentage. Null for non-share stats." },
  { f: "unit", t: "string", r: true, d: "Unit of the value (registrars, seconds)." },
  { f: "methodology", t: "string", r: true, d: "One line stating exactly how the value is counted from the source dataset." },
  { f: "computed_from", t: "array · object", r: true, d: "The primary dataset(s), version(s) and field(s) the stat is computed from." },
  { f: "breakdown", t: "object", r: true, d: "Maps each outcome label to the registrar ids in that group — the full audit trail." },
  { f: "canonical_url", t: "string · uri", r: true, d: "Stable, citable URL for the stat." },
];

export const SCHEMAS = [
  { name: "registrar", slug: "registrar.schema.json", fields: REGISTRARS_SCHEMA.length, ver: "2026.06", used: "registrars" },
  { name: "api-capabilities", slug: "api-capabilities.schema.json", fields: API_CAPABILITIES_SCHEMA.length, ver: "2026.05", used: "registrar_api_capabilities" },
  { name: "dns-capabilities", slug: "dns-capabilities.schema.json", fields: DNS_CAPABILITIES_SCHEMA.length, ver: "2026.05", used: "dns_capabilities" },
  { name: "pricing", slug: "pricing.schema.json", fields: PRICING_SCHEMA.length, ver: "2026.06", used: "tld_pricing" },
  { name: "rdap-metadata", slug: "rdap-metadata.schema.json", fields: RDAP_METADATA_SCHEMA.length, ver: "2026.06", used: "rdap_metadata" },
  { name: "security-contacts", slug: "security-contacts.schema.json", fields: SECURITY_CONTACTS_SCHEMA.length, ver: "2026.06", used: "registrar_security_contacts" },
  { name: "agent-capability-signals", slug: "agent-capability-signals.schema.json", fields: AGENT_SIGNALS_SCHEMA.length, ver: "2026.12", used: "agent_capability_signals" },
  { name: "registrar-landscape", slug: "registrar-landscape.schema.json", fields: LANDSCAPE_SCHEMA.length, ver: "2026-Q3", used: "registrar_landscape" },
  { name: "iana-registrar-ids", slug: "iana-registrar-ids.schema.json", fields: IANA_REGISTRAR_IDS_SCHEMA.length, ver: "2026.11", used: "iana_registrar_ids" },
  { name: "registrar-ownership", slug: "registrar-ownership.schema.json", fields: OWNERSHIP_SCHEMA.length, ver: "2026.08", used: "registrar_ownership" },
  { name: "tld-dnssec", slug: "tld-dnssec.schema.json", fields: TLD_DNSSEC_SCHEMA.length, ver: "2026.11", used: "tld_dnssec" },
  { name: "tld-registry", slug: "tld-registry.schema.json", fields: TLD_REGISTRY_SCHEMA.length, ver: "2026.11", used: "tld_registry" },
  { name: "tld-nameservers", slug: "tld-nameservers.schema.json", fields: TLD_NAMESERVERS_SCHEMA.length, ver: "2026.11", used: "tld_nameservers" },
  { name: "cctld-eligibility", slug: "cctld-eligibility.schema.json", fields: CCTLD_ELIGIBILITY_SCHEMA.length, ver: "2026.11", used: "cctld_eligibility" },
  { name: "tld-rdap", slug: "tld-rdap.schema.json", fields: TLD_RDAP_SCHEMA.length, ver: "2026.11", used: "tld_rdap" },
  { name: "tld-whois", slug: "tld-whois.schema.json", fields: TLD_WHOIS_SCHEMA.length, ver: "2026.11", used: "tld_whois" },
  { name: "tld-lookup", slug: "tld-lookup.schema.json", fields: TLD_LOOKUP_SCHEMA.length, ver: "2026.12", used: "tld_lookup" },
  { name: "registrar-mcp-registry", slug: "registrar-mcp-registry.schema.json", fields: MCP_REGISTRY_SCHEMA.length, ver: "2026.12", used: "registrar_mcp_registry" },
  { name: "registrar-mcp-tools", slug: "registrar-mcp-tools.schema.json", fields: MCP_TOOLS_SCHEMA.length, ver: "2026.12", used: "registrar_mcp_tools" },
  { name: "registrar-mcp-changes", slug: "registrar-mcp-changes.schema.json", fields: MCP_CHANGES_SCHEMA.length, ver: "2026.12", used: "registrar_mcp_changes" },
];

export type FieldProvenance = {
  source_url: string;
  verification_status: VerificationStatus;
  last_checked: string;
  note?: string;
};

export type Registrar = {
  id: string;
  iana_id: number;
  name: string;
  rdap_base: string;
  status: RegistrarStatus;
  country: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
  website: string;
  aliases: string[];
  field_provenance?: Record<string, FieldProvenance>;
};

// The IANA registrar-ids registry is the authoritative source for a
// registrar's IANA ID, legal name, accreditation status and RDAP base URL.
// We cite the machine-readable CSV (the .xhtml is the human-facing mirror).
const IANA_REGISTRAR_IDS = "https://www.iana.org/assignments/registrar-ids/registrar-ids-1.csv";

/**
 * Provenance for the fields that come straight from the IANA registry.
 *
 * These are read from a published registry, so their honest status is
 * `public_sources` — we did NOT independently test the registrar entity, we
 * recorded what IANA publishes. `status` is a derived mapping (IANA's
 * "Accredited" -> our "active") so it is also public_sources.
 *
 * `rdap_base` is special: the VALUE comes from IANA, but we additionally
 * probe the endpoint to confirm it answers RDAP. That probe is genuine
 * independent testing, so rdap_base earns `independently_tested` and is given
 * its own provenance via rdapProvenance() below.
 */
function ianaProvenance(checked: string): Record<string, FieldProvenance> {
  return {
    iana_id: {
      source_url: IANA_REGISTRAR_IDS,
      verification_status: "public_sources",
      last_checked: checked,
      note: "Read from the IANA registrar-ids registry CSV.",
    },
    name: {
      source_url: IANA_REGISTRAR_IDS,
      verification_status: "public_sources",
      last_checked: checked,
      note: "Legal name as published by IANA.",
    },
    status: {
      source_url: IANA_REGISTRAR_IDS,
      verification_status: "public_sources",
      last_checked: checked,
      note: "Mapped from IANA accreditation status (Accredited -> active).",
    },
  };
}

/**
 * Provenance for an rdap_base that we resolved from IANA and then confirmed by
 * issuing a live RDAP query and checking the response is a valid RDAP object
 * (rdapConformance / RDAP errorCode). `tested` records the probe result.
 */
function rdapProvenance(checked: string): FieldProvenance {
  return {
    source_url: IANA_REGISTRAR_IDS,
    verification_status: "independently_tested",
    last_checked: checked,
    note: "Value from IANA; endpoint probed with a live RDAP query and returned a valid RDAP object.",
  };
}

const IANA_CHECKED = "2026-06-22T00:00:00Z";

// Combined IANA + RDAP-probe provenance for a fully-confirmed registrar record.
function confirmedProvenance(): Record<string, FieldProvenance> {
  return { ...ianaProvenance(IANA_CHECKED), rdap_base: rdapProvenance(IANA_CHECKED) };
}

export const REGISTRARS: Registrar[] = [
  {
    id: "cloudflare-registrar",
    iana_id: 1910,
    name: "Cloudflare, Inc.",
    rdap_base: "https://rdap.cloudflare.com/rdap/v1/",
    status: "active",
    country: "US",
    sources: ["iana", "rdap", "registrar_docs"],
    verification_status: "independently_tested",
    last_checked: "2026-06-22T00:00:00Z",
    website: "https://www.cloudflare.com/products/registrar/",
    aliases: ["cloudflare", "cf-registrar"],
    field_provenance: confirmedProvenance(),
  },
  {
    id: "namecheap",
    iana_id: 1068,
    name: "NameCheap, Inc.",
    rdap_base: "https://rdap.namecheap.com/",
    status: "active",
    country: "US",
    sources: ["iana", "rdap", "registrar_docs"],
    verification_status: "independently_tested",
    last_checked: "2026-06-22T00:00:00Z",
    website: "https://www.namecheap.com",
    aliases: ["namecheap-inc", "namecheap"],
    field_provenance: confirmedProvenance(),
  },
  {
    id: "porkbun",
    iana_id: 1861,
    name: "Porkbun LLC",
    rdap_base: "https://cart-before.porkbun.horse/rdap/",
    status: "active",
    country: "US",
    sources: ["iana", "rdap", "registrar_docs", "submission"],
    verification_status: "independently_tested",
    last_checked: "2026-06-22T00:00:00Z",
    website: "https://porkbun.com",
    aliases: ["porkbun-llc", "porkbun"],
    field_provenance: confirmedProvenance(),
  },
  {
    id: "godaddy",
    iana_id: 146,
    name: "GoDaddy.com, LLC",
    rdap_base: "https://rdap.godaddy.com/v1/",
    status: "active",
    country: "US",
    sources: ["iana", "rdap", "registrar_docs"],
    verification_status: "independently_tested",
    last_checked: "2026-06-22T00:00:00Z",
    website: "https://www.godaddy.com",
    aliases: ["go-daddy", "godaddy-com"],
    field_provenance: confirmedProvenance(),
  },
  {
    id: "dynadot",
    iana_id: 472,
    name: "Dynadot Inc",
    rdap_base: "https://rdap.dynadot.com/",
    status: "active",
    country: "US",
    sources: ["iana", "rdap", "registrar_docs"],
    verification_status: "independently_tested",
    last_checked: "2026-06-22T00:00:00Z",
    website: "https://www.dynadot.com",
    aliases: ["dynadot-inc", "dynadot-llc"],
    field_provenance: confirmedProvenance(),
  },
  {
    id: "spaceship",
    iana_id: 3862,
    name: "Spaceship, Inc.",
    rdap_base: "https://rdap.spaceship.com/",
    status: "active",
    country: "US",
    sources: ["iana", "rdap"],
    verification_status: "independently_tested",
    last_checked: IANA_CHECKED,
    website: "https://www.spaceship.com",
    aliases: ["spaceship-inc"],
    field_provenance: confirmedProvenance(),
  },
  {
    id: "squarespace-domains",
    iana_id: 895,
    name: "Squarespace Domains II LLC",
    rdap_base: "https://rdap.squarespace.domains/",
    status: "active",
    country: "US",
    sources: ["iana", "registrar_docs"],
    verification_status: "independently_tested",
    last_checked: "2026-06-22T00:00:00Z",
    website: "https://www.squarespace.com/domains",
    aliases: ["squarespace", "squarespace-domains-ii"],
    field_provenance: confirmedProvenance(),
  },
];

export type ApiCapabilityRecord = {
  registrar_id: string;
  api_available: boolean;
  auth_model: "api_key" | "oauth2" | "basic" | "other" | "none";
  scoped_tokens: boolean;
  oauth_support: boolean;
  webhooks: boolean;
  sandbox_url: string | null;
  openapi_spec: string | null;
  rate_limit: string;
  docs_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
  field_provenance?: Record<string, FieldProvenance>;
};

export const API_CAPABILITIES: ApiCapabilityRecord[] = [
  {
    registrar_id: "cloudflare-registrar",
    api_available: true,
    auth_model: "api_key",
    scoped_tokens: true,
    oauth_support: false,
    webhooks: false,
    sandbox_url: null,
    openapi_spec: "https://developers.cloudflare.com/api/",
    rate_limit: "1200 req/5min per account",
    docs_url: "https://developers.cloudflare.com/registrar/",
    sources: ["registrar_docs"],
    verification_status: "public_sources",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      api_available: {
        source_url: "https://developers.cloudflare.com/registrar/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Domain registration and management are exposed through the Cloudflare API; the Registrar product is documented as API-accessible.",
      },
      scoped_tokens: {
        source_url: "https://developers.cloudflare.com/fundamentals/api/get-started/create-token/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Cloudflare issues scoped, revocable API tokens with per-resource permissions, distinct from the legacy global API key.",
      },
      openapi_spec: {
        source_url: "https://developers.cloudflare.com/api/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Public, machine-readable API reference for the Cloudflare API.",
      },
      rate_limit: {
        source_url: "https://developers.cloudflare.com/fundamentals/api/reference/limits/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Documented global limit of 1200 requests per five minutes per account.",
      },
    },
  },
  {
    registrar_id: "namecheap",
    api_available: true,
    auth_model: "api_key",
    scoped_tokens: false,
    oauth_support: false,
    webhooks: false,
    sandbox_url: "https://api.sandbox.namecheap.com",
    openapi_spec: null,
    rate_limit: "20 req/min per IP",
    docs_url: "https://www.namecheap.com/support/api/intro/",
    sources: ["registrar_docs"],
    verification_status: "public_sources",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      auth_model: {
        source_url: "https://www.namecheap.com/support/api/intro/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Authentication uses an API key together with a whitelisted client IP address; there is no scoped-token or OAuth model.",
      },
      sandbox_url: {
        source_url: "https://www.namecheap.com/support/api/intro/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "A separate sandbox environment is documented at api.sandbox.namecheap.com for testing before production.",
      },
      rate_limit: {
        source_url: "https://www.namecheap.com/support/api/intro/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Documented per-IP request limits (per-minute, per-hour and per-day caps).",
      },
    },
  },
  {
    registrar_id: "porkbun",
    api_available: true,
    auth_model: "api_key",
    scoped_tokens: false,
    oauth_support: false,
    webhooks: false,
    sandbox_url: null,
    openapi_spec: null,
    rate_limit: "10 req/10s",
    docs_url: "https://porkbun.com/api/json/v3/documentation",
    sources: ["registrar_docs", "submission"],
    verification_status: "registrar_submitted",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      api_available: {
        source_url: "https://api.porkbun.com/api/json/v3/pricing/get",
        verification_status: "independently_tested",
        last_checked: "2026-06-28T00:00:00Z",
        note: "The public pricing endpoint returned HTTP 200 with status SUCCESS on a live unauthenticated request on 2026-06-28, confirming the v3 API is live.",
      },
      auth_model: {
        source_url: "https://porkbun.com/api/json/v3/documentation",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Authentication uses an API key plus a secret key, sent via the X-API-Key / X-Secret-API-Key headers or apikey / secretapikey in the JSON body.",
      },
      rate_limit: {
        source_url: "https://porkbun.com/api/json/v3/documentation",
        verification_status: "registrar_submitted",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Approximately 10 requests per 10 seconds per the documentation; not independently load-tested.",
      },
    },
  },
  {
    registrar_id: "godaddy",
    api_available: true,
    auth_model: "api_key",
    scoped_tokens: false,
    oauth_support: false,
    webhooks: false,
    sandbox_url: "https://api.ote-godaddy.com",
    openapi_spec: null,
    rate_limit: "documented per endpoint; production access to the Availability API requires 50+ domains, while the Management and DNS APIs require 1+ domain or a Domain Pro Plan",
    docs_url: "https://developer.godaddy.com/doc/endpoint/domains",
    sources: ["registrar_docs"],
    verification_status: "public_sources",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      api_available: {
        source_url: "https://developer.godaddy.com/doc/endpoint/domains",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Public Domains API with separate OTE (test) and production base URLs.",
      },
      sandbox_url: {
        source_url: "https://developer.godaddy.com/getstarted",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "OTE test environment documented at api.ote-godaddy.com.",
      },
      rate_limit: {
        source_url: "https://developer.godaddy.com/getstarted",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Get Started page states production access to the Availability API is limited to accounts with 50 or more domains, while Management and DNS APIs require 1 or more domains or an active Domain Pro Plan (verified 2026-06-28).",
      },
    },
  },
  {
    registrar_id: "dynadot",
    api_available: true,
    auth_model: "api_key",
    scoped_tokens: false,
    oauth_support: false,
    webhooks: false,
    sandbox_url: "https://api-sandbox.dynadot.com",
    openapi_spec: null,
    rate_limit: "varies by account tier; one concurrent request per account",
    docs_url: "https://www.dynadot.com/domain/api",
    sources: ["registrar_docs"],
    verification_status: "public_sources",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      auth_model: {
        source_url: "https://www.dynadot.com/domain/api",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Authentication uses an account API key passed as a request parameter; no scoped tokens or OAuth.",
      },
      sandbox_url: {
        source_url: "https://www.dynadot.com/domain/api",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Sandbox environment documented at api-sandbox.dynadot.com.",
      },
      rate_limit: {
        source_url: "https://www.dynadot.com/domain/api",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Documented as one concurrent API request per account, with throughput varying by account tier.",
      },
    },
  },
  {
    registrar_id: "spaceship",
    api_available: true,
    auth_model: "api_key",
    scoped_tokens: false,
    oauth_support: false,
    webhooks: false,
    sandbox_url: null,
    openapi_spec: null,
    rate_limit: "documented per endpoint (e.g. 300 req/300s per user for record listing)",
    docs_url: "https://docs.spaceship.dev/",
    sources: ["registrar_docs"],
    verification_status: "public_sources",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      api_available: {
        source_url: "https://docs.spaceship.dev/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Documented REST API alongside an official Terraform provider at docs.spaceship.dev.",
      },
      auth_model: {
        source_url: "https://docs.spaceship.dev/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Authentication uses an API key and secret sent via request headers.",
      },
      rate_limit: {
        source_url: "https://docs.spaceship.dev/",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "Rate limits are documented per endpoint (for example 300 requests per 300 seconds per user for DNS record listing).",
      },
    },
  },
  {
    registrar_id: "squarespace-domains",
    api_available: false,
    auth_model: "none",
    scoped_tokens: false,
    oauth_support: false,
    webhooks: false,
    sandbox_url: null,
    openapi_spec: null,
    rate_limit: "n/a — no public domain API",
    docs_url: "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
    sources: ["registrar_docs"],
    verification_status: "public_sources",
    last_checked: "2026-06-28T00:00:00Z",
    field_provenance: {
      api_available: {
        source_url: "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
        verification_status: "public_sources",
        last_checked: "2026-06-28T00:00:00Z",
        note: "No public domain-management API; Squarespace domains are administered only through the Squarespace dashboard.",
      },
    },
  },
];

export type DnsCapabilityRecord = {
  registrar_id: string;
  dnssec: "supported" | "unsupported" | "partial";
  alias_aname: boolean;
  caa: boolean;
  api_record_management: boolean;
  record_types: string[];
  ttl_min_seconds?: number;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
  field_provenance?: Record<string, FieldProvenance>;
};

// Read from the dataset itself, so the site cannot drift from data/dns_capabilities.json.
export const DNS_CAPABILITIES = dnsCapabilitiesJson.records as DnsCapabilityRecord[];

export type PricingRecord = {
  registrar_id: string;
  tld: string;
  register_usd: number | null;
  renew_usd: number | null;
  transfer_usd: number | null;
  promotional: boolean;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
  source_url?: string;
};

// The canonical records live in /data; the site reads the same file the API
// serves so the two can never drift apart.
export const TLD_PRICING: PricingRecord[] = tldPricingJson.records as PricingRecord[];

export type OwnershipRecord = {
  id: string;
  registrar_id: string | null;
  brand_name: string;
  relationship: "subsidiary" | "brand" | "independent";
  parent_group_id: string | null;
  parent_group_name: string | null;
  parent_type: "public" | "private" | null;
  source_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};

export const REGISTRAR_OWNERSHIP: OwnershipRecord[] = registrarOwnershipJson.records as OwnershipRecord[];

export type IanaRegistrarId = {
  iana_id: number;
  name: string;
  status: "accredited" | "terminated" | "reserved";
  rdap_base: string | null;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};
export type CctldEligibilityRecord = {
  id: string;
  namespace: string;
  unicode_namespace: string | null;
  tld: string;
  country_code: string;
  presence_rule:
    | "none_stated"
    | "on_request"
    | "local_address"
    | "regional"
    | "local_identifier"
    | "local_connection"
    | "local_agent"
    | "restricted_class";
  rule_summary: string;
  registry_sells_direct: boolean | null;
  policy_version: string | null;
  source_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};

export type McpRegistryRecord = {
  registrar_id: string;
  namespace: string;
  server_name: string;
  title: string | null;
  description: string | null;
  latest_version: string;
  version_count: number;
  first_published: string | null;
  latest_published: string | null;
  registry_status: string | null;
  remote_urls: string[];
  packages: string[];
  repository_url: string | null;
  website_url: string | null;
  source_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};

export const IANA_REGISTRAR_ID_RECORDS: IanaRegistrarId[] = ianaRegistrarIdsJson.records as IanaRegistrarId[];
export const MCP_REGISTRY: McpRegistryRecord[] = mcpRegistryJson.records as McpRegistryRecord[];

export type McpToolRecord = {
  registrar_id: string;
  endpoint: string;
  tool_name: string;
  title: string | null;
  read_only_hint: boolean | null;
  destructive_hint: boolean | null;
  idempotent_hint: boolean | null;
  open_world_hint: boolean | null;
  required_parameters: string[];
  source_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};

export const MCP_TOOLS: McpToolRecord[] = mcpToolsJson.records as McpToolRecord[];

export type McpChangeRecord = {
  date: string;
  previous_read: string;
  dataset: "registrar_mcp_registry" | "registrar_mcp_tools";
  registrar_id: string;
  subject: string;
  change: "added" | "removed" | "changed";
  field: string | null;
  before: unknown;
  after: unknown;
  source_url: string;
  sources: string[];
  verification_status: VerificationStatus;
};

export const MCP_CHANGES: McpChangeRecord[] = mcpChangesJson.records as McpChangeRecord[];

export type TldRegistryRecord = {
  tld: string;
  type: "generic" | "country_code" | "special_use" | "sponsored" | "infrastructure" | "generic_restricted" | "test";
  operator: string | null;
  country: string | null;
  is_idn: boolean;
  unicode_tld: string | null;
  script: string | null;
  rdap_base: string | null;
  iana_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};
export const CCTLD_ELIGIBILITY: CctldEligibilityRecord[] = cctldEligibilityJson.records as CctldEligibilityRecord[];

export type TldRdapRecord = {
  tld: string;
  unicode_tld: string | null;
  rdap_base_urls: string[];
  https: boolean;
  source_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};
export type TldWhoisRecord = {
  tld: string;
  unicode_tld: string | null;
  whois_server: string | null;
  port43: "answered" | "no_text" | "refused" | "timeout" | "unresolved" | "error" | null;
  iana_url: string;
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};

export const TLD_RDAP: TldRdapRecord[] = tldRdapJson.records as TldRdapRecord[];

export const TLD_REGISTRY: TldRegistryRecord[] = tldRegistryJson.records as TldRegistryRecord[];

export type TldDnssecRecord = {
  tld: string;
  signed: boolean;
  ds_records: {
    key_tag: number;
    algorithm: number;
    algorithm_mnemonic: string;
    digest_type: number;
    digest_type_name: string;
    digest: string;
  }[];
  algorithms: number[];
  digest_types: number[];
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};
export const TLD_WHOIS: TldWhoisRecord[] = tldWhoisJson.records as TldWhoisRecord[];
export type TldLookupRecord = {
  tld: string;
  unicode_tld: string | null;
  rdap_base_url: string | null;
  rdap: "answered" | "rate_limited" | "http_other" | "timeout" | "unresolved" | "tls_error" | "error" | null;
  rdap_http_status: number | null;
  whois_server: string;
  whois_server_listed: boolean;
  whois: "record" | "text" | "rate_limited" | "no_text" | "refused" | "timeout" | "unresolved" | "error";
  record_returned_by: "both" | "rdap_only" | "whois_only" | "neither" | "undetermined";
  verification_status: VerificationStatus;
  last_checked: string;
};
export const TLD_LOOKUP: TldLookupRecord[] = tldLookupJson.records as TldLookupRecord[];

export type TldNameserversRecord = {
  tld: string;
  nameserver_count: number;
  nameservers_with_ipv4: number;
  nameservers_with_ipv6: number;
  in_zone_nameservers: number;
  nameservers: { host: string; ipv4: string[]; ipv6: string[] }[];
  sources: string[];
  verification_status: VerificationStatus;
  last_checked: string;
};

export const TLD_DNSSEC: TldDnssecRecord[] = tldDnssecJson.records as TldDnssecRecord[];
export const TLD_NAMESERVERS: TldNameserversRecord[] = tldNameserversJson.records as TldNameserversRecord[];

export const RDAP_METADATA = [
  { registrar_id: "cloudflare-registrar", base_url: "https://rdap.cloudflare.com/rdap/v1/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
  { registrar_id: "namecheap", base_url: "https://rdap.namecheap.com/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
  { registrar_id: "porkbun", base_url: "https://cart-before.porkbun.horse/rdap/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
  { registrar_id: "godaddy", base_url: "https://rdap.godaddy.com/v1/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
  { registrar_id: "dynadot", base_url: "https://rdap.dynadot.com/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
  { registrar_id: "spaceship", base_url: "https://rdap.spaceship.com/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
  { registrar_id: "squarespace-domains", base_url: "https://rdap.squarespace.domains/", conformance: "rfc7483", iana_bootstrapped: true, last_checked: "2026-06-25T00:00:00Z", verification_status: "independently_tested" as VerificationStatus },
];

export const SECURITY_CONTACTS = [
  { registrar_id: "cloudflare-registrar", abuse_email: "registrar-abuse@cloudflare.com", security_txt: "present", policy_url: "https://www.cloudflare.com/abuse/" as string | null, last_checked: "2026-05-25T04:12:00Z", verification_status: "public_sources" as VerificationStatus },
  { registrar_id: "namecheap", abuse_email: "abuse@namecheap.com", security_txt: "present", policy_url: "https://www.namecheap.com/legal/general/abuse-policy/" as string | null, last_checked: "2026-05-25T04:12:00Z", verification_status: "public_sources" as VerificationStatus },
  { registrar_id: "porkbun", abuse_email: "abuse@porkbun.com", security_txt: "absent", policy_url: "https://porkbun.com/abuse" as string | null, last_checked: "2026-05-25T04:12:00Z", verification_status: "public_sources" as VerificationStatus },
  { registrar_id: "godaddy", abuse_email: "abuse@godaddy.com", security_txt: "unknown", policy_url: null as string | null, last_checked: "2026-06-25T00:00:00Z", verification_status: "public_sources" as VerificationStatus },
  { registrar_id: "dynadot", abuse_email: "abuse@dynadot.com", security_txt: "absent", policy_url: null as string | null, last_checked: "2026-06-25T00:00:00Z", verification_status: "public_sources" as VerificationStatus },
  { registrar_id: "spaceship", abuse_email: "abuse@spaceship.com", security_txt: "unknown", policy_url: null as string | null, last_checked: "2026-06-25T00:00:00Z", verification_status: "public_sources" as VerificationStatus },
  { registrar_id: "squarespace-domains", abuse_email: "unknown", security_txt: "present", policy_url: null as string | null, last_checked: "2026-06-25T00:00:00Z", verification_status: "unknown" as VerificationStatus },
];

export type AgentSignalRecord = {
  registrar_id: string;
  api_available: boolean;
  scoped_tokens: boolean;
  oauth_support: boolean;
  dns_api: boolean;
  webhooks: boolean;
  audit_logs: boolean;
  human_approval_flow: boolean;
  sandbox: boolean;
  openapi_spec: boolean;
  mcp_interface: boolean;
  last_checked: string;
  verification_status: VerificationStatus;
  field_provenance?: Record<string, FieldProvenance>;
};

export const AGENT_SIGNALS: AgentSignalRecord[] = [
  {
    registrar_id: "cloudflare-registrar", api_available: true, scoped_tokens: true, oauth_support: false, dns_api: true, webhooks: false, audit_logs: true, human_approval_flow: false, sandbox: false, openapi_spec: true, mcp_interface: false, last_checked: "2026-06-21T12:00:00Z", verification_status: "public_sources" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://developers.cloudflare.com/registrar/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Public registrar API documented at the canonical docs URL."
          },
          "scoped_tokens": {
              "source_url": "https://developers.cloudflare.com/fundamentals/api/reference/permissions/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-23T00:00:00Z",
              "note": "Cloudflare API tokens are created with explicit permission groups and resource scopes (least-privilege), per the API token permissions reference."
          },
          "oauth_support": {
              "source_url": "https://developers.cloudflare.com/registrar/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No OAuth 2.0 authorization flow documented; authentication is via API key/secret."
          },
          "dns_api": {
              "source_url": "https://developers.cloudflare.com/api/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-23T00:00:00Z",
              "note": "Cloudflare exposes a full DNS records API."
          },
          "webhooks": {
              "source_url": "https://developers.cloudflare.com/registrar/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No webhook/event-delivery mechanism documented in the public API."
          },
          "audit_logs": {
              "source_url": "https://developers.cloudflare.com/fundamentals/account/account-security/audit-logs/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-23T00:00:00Z",
              "note": "Cloudflare records all user-initiated account actions in account-level audit logs, retrievable via API."
          },
          "human_approval_flow": {
              "source_url": "https://developers.cloudflare.com/registrar/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No built-in human-approval / confirmation step documented for write actions via the API."
          },
          "sandbox": {
              "source_url": "https://developers.cloudflare.com/registrar/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public sandbox / test environment documented."
          },
          "openapi_spec": {
              "source_url": "https://developers.cloudflare.com/api/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-23T00:00:00Z",
              "note": "Cloudflare publishes a machine-readable OpenAPI schema for its API."
          },
          "mcp_interface": {
              "source_url": "https://developers.cloudflare.com/registrar/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No official Model Context Protocol server for domain operations published as of this check."
          }
      },
  },
  {
    registrar_id: "namecheap", api_available: true, scoped_tokens: false, oauth_support: false, dns_api: true, webhooks: false, audit_logs: false, human_approval_flow: false, sandbox: true, openapi_spec: false, mcp_interface: false, last_checked: "2026-06-21T12:00:00Z", verification_status: "registrar_submitted" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Public registrar API documented at the canonical docs URL."
          },
          "scoped_tokens": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "API uses an account-level key without documented per-scope token permissions."
          },
          "oauth_support": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No OAuth 2.0 authorization flow documented; authentication is via API key/secret."
          },
          "dns_api": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "DNS records are manageable through the registrar API."
          },
          "webhooks": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No webhook/event-delivery mechanism documented in the public API."
          },
          "audit_logs": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No account-level audit-log surface documented for domain operations."
          },
          "human_approval_flow": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No built-in human-approval / confirmation step documented for write actions via the API."
          },
          "sandbox": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "A sandbox / OTE test environment is documented."
          },
          "openapi_spec": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No published OpenAPI / Swagger specification found."
          },
          "mcp_interface": {
              "source_url": "https://www.namecheap.com/support/api/intro/",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No official Model Context Protocol server for domain operations published as of this check."
          }
      },
  },
  {
    registrar_id: "porkbun", api_available: true, scoped_tokens: false, oauth_support: false, dns_api: true, webhooks: false, audit_logs: false, human_approval_flow: false, sandbox: false, openapi_spec: false, mcp_interface: false, last_checked: "2026-06-21T12:00:00Z", verification_status: "registrar_submitted" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Public registrar API documented at the canonical docs URL."
          },
          "scoped_tokens": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "API uses an account-level key without documented per-scope token permissions."
          },
          "oauth_support": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No OAuth 2.0 authorization flow documented; authentication is via API key/secret."
          },
          "dns_api": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "DNS records are manageable through the registrar API."
          },
          "webhooks": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No webhook/event-delivery mechanism documented in the public API."
          },
          "audit_logs": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No account-level audit-log surface documented for domain operations."
          },
          "human_approval_flow": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No built-in human-approval / confirmation step documented for write actions via the API."
          },
          "sandbox": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public sandbox / test environment documented."
          },
          "openapi_spec": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No published OpenAPI / Swagger specification found."
          },
          "mcp_interface": {
              "source_url": "https://porkbun.com/api/json/v3/documentation",
              "verification_status": "registrar_submitted",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No official Model Context Protocol server for domain operations published as of this check."
          }
      },
  },
  {
    registrar_id: "godaddy", api_available: true, scoped_tokens: false, oauth_support: false, dns_api: true, webhooks: false, audit_logs: false, human_approval_flow: false, sandbox: true, openapi_spec: false, mcp_interface: true, last_checked: "2026-06-21T12:00:00Z", verification_status: "public_sources" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Public registrar API documented at the canonical docs URL."
          },
          "scoped_tokens": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "API uses an account-level key without documented per-scope token permissions."
          },
          "oauth_support": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No OAuth 2.0 authorization flow documented; authentication is via API key/secret."
          },
          "dns_api": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "DNS records are manageable through the registrar API."
          },
          "webhooks": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No webhook/event-delivery mechanism documented in the public API."
          },
          "audit_logs": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No account-level audit-log surface documented for domain operations."
          },
          "human_approval_flow": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No built-in human-approval / confirmation step documented for write actions via the API."
          },
          "sandbox": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "A sandbox / OTE test environment is documented."
          },
          "openapi_spec": {
              "source_url": "https://developer.godaddy.com/doc/endpoint/domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No published OpenAPI / Swagger specification found."
          },
          "mcp_interface": {
              "source_url": "https://developer.godaddy.com/mcp",
              "verification_status": "public_sources",
              "last_checked": "2026-06-23T00:00:00Z",
              "note": "GoDaddy publishes an official, read-only Domains MCP server (search + availability) at api.godaddy.com/v1/domains/mcp."
          }
      },
  },
  {
    registrar_id: "dynadot", api_available: true, scoped_tokens: false, oauth_support: false, dns_api: true, webhooks: false, audit_logs: false, human_approval_flow: false, sandbox: true, openapi_spec: false, mcp_interface: false, last_checked: "2026-06-21T12:00:00Z", verification_status: "public_sources" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Public registrar API documented at the canonical docs URL."
          },
          "scoped_tokens": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "API uses an account-level key without documented per-scope token permissions."
          },
          "oauth_support": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No OAuth 2.0 authorization flow documented; authentication is via API key/secret."
          },
          "dns_api": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "DNS records are manageable through the registrar API."
          },
          "webhooks": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No webhook/event-delivery mechanism documented in the public API."
          },
          "audit_logs": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No account-level audit-log surface documented for domain operations."
          },
          "human_approval_flow": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No built-in human-approval / confirmation step documented for write actions via the API."
          },
          "sandbox": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "A sandbox / OTE test environment is documented."
          },
          "openapi_spec": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No published OpenAPI / Swagger specification found."
          },
          "mcp_interface": {
              "source_url": "https://www.dynadot.com/domain/api",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No official Model Context Protocol server for domain operations published as of this check."
          }
      },
  },
  {
    registrar_id: "spaceship", api_available: true, scoped_tokens: false, oauth_support: false, dns_api: true, webhooks: false, audit_logs: false, human_approval_flow: false, sandbox: false, openapi_spec: false, mcp_interface: false, last_checked: "2026-06-21T12:00:00Z", verification_status: "public_sources" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Public registrar API documented at the canonical docs URL."
          },
          "scoped_tokens": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "API uses an account-level key without documented per-scope token permissions."
          },
          "oauth_support": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No OAuth 2.0 authorization flow documented; authentication is via API key/secret."
          },
          "dns_api": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "DNS records are manageable through the registrar API."
          },
          "webhooks": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No webhook/event-delivery mechanism documented in the public API."
          },
          "audit_logs": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No account-level audit-log surface documented for domain operations."
          },
          "human_approval_flow": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No built-in human-approval / confirmation step documented for write actions via the API."
          },
          "sandbox": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public sandbox / test environment documented."
          },
          "openapi_spec": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No published OpenAPI / Swagger specification found."
          },
          "mcp_interface": {
              "source_url": "https://docs.spaceship.dev/",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No official Model Context Protocol server for domain operations published as of this check."
          }
      },
  },
  {
    registrar_id: "squarespace-domains", api_available: false, scoped_tokens: false, oauth_support: false, dns_api: false, webhooks: false, audit_logs: false, human_approval_flow: false, sandbox: false, openapi_spec: false, mcp_interface: false, last_checked: "2026-06-21T12:00:00Z", verification_status: "public_sources" as VerificationStatus,
    field_provenance: {
          "api_available": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "Squarespace Domains documents no public programmatic domain API; account actions are dashboard-only."
          },
          "scoped_tokens": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "oauth_support": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "dns_api": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "webhooks": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "audit_logs": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "human_approval_flow": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "sandbox": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "openapi_spec": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          },
          "mcp_interface": {
              "source_url": "https://support.squarespace.com/hc/en-us/sections/360001172391-Domains",
              "verification_status": "public_sources",
              "last_checked": "2026-06-21T12:00:00Z",
              "note": "No public domain API, so this signal does not apply."
          }
      },
  },
];

export const STATUS_KIND: Record<string, "ok" | "info" | "warn" | "muted" | "dang"> = {
  unknown: "muted",
  public_sources: "muted",
  independently_tested: "info",
  registrar_submitted: "warn",
  registrar_verified: "ok",
  deprecated: "dang",
  active: "ok",
  inactive: "muted",
  terminated: "dang",
};

export const SITE = {
  name: "Open Domain Data",
  domain: "opendomaindata.org",
  github: "https://github.com/open-domain-data/open-domain-data",
  license: "CC BY 4.0",
  version: "v2026.05",
  description:
    "Versioned, machine-readable datasets for domain registrars, DNS capabilities, TLD pricing, RDAP metadata, API coverage and domain infrastructure research.",
};
