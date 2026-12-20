import {
  REGISTRARS_SCHEMA,
  API_CAPABILITIES_SCHEMA,
  DNS_CAPABILITIES_SCHEMA,
  PRICING_SCHEMA,
  AGENT_SIGNALS_SCHEMA,
  REGISTRARS,
  API_CAPABILITIES,
  DNS_CAPABILITIES,
  TLD_PRICING,
  RDAP_METADATA,
  SECURITY_CONTACTS,
  AGENT_SIGNALS,
  LANDSCAPE_SCHEMA,
  OWNERSHIP_SCHEMA,
  IANA_REGISTRAR_IDS_SCHEMA,
  IANA_REGISTRAR_ID_RECORDS,
  CCTLD_ELIGIBILITY_SCHEMA,
  CCTLD_ELIGIBILITY,
  TLD_REGISTRY_SCHEMA,
  TLD_DNSSEC_SCHEMA,
  TLD_DNSSEC,
  TLD_NAMESERVERS_SCHEMA,
  TLD_NAMESERVERS,
  TLD_RDAP_SCHEMA,
  TLD_RDAP,
  TLD_WHOIS_SCHEMA,
  TLD_WHOIS,
  TLD_LOOKUP_SCHEMA,
  TLD_LOOKUP,
  REGISTRAR_OWNERSHIP,
  TLD_REGISTRY,
  MCP_REGISTRY,
  MCP_REGISTRY_SCHEMA,
  MCP_TOOLS,
  MCP_TOOLS_SCHEMA,
  MCP_CHANGES,
  MCP_CHANGES_SCHEMA,
  type Dataset,
} from "./data";
import { LANDSCAPE_STATS } from "./landscape";

export type DatasetDetail = {
  fields: { f: string; t: string; r: boolean; d: string }[];
  schemaSlug: string;
  jsonHref: string;
  csvHref?: string;
  sources: [string, string, string][];
  records: unknown[];
  recordTableHeader: string[];
  rowRenderer: "registrar" | "api_caps" | "dns_caps" | "pricing" | "rdap" | "security" | "agent" | "landscape" | "ownership" | "tld_registry" | "iana_registrar_ids" | "tld_dnssec" | "tld_nameservers" | "cctld_eligibility" | "tld_rdap" | "tld_whois" | "tld_lookup" | "mcp_registry" | "mcp_tools" | "mcp_changes";
};

export function getDatasetDetail(slug: string): DatasetDetail | null {
  switch (slug) {
    case "registrars":
      return {
        fields: REGISTRARS_SCHEMA,
        schemaSlug: "registrar.schema.json",
        jsonHref: "/api/registrars.json",
        csvHref: "/api/registrars.csv",
        sources: [
          ["iana", "IANA accredited registrar list & RDAP bootstrap registry", "https://www.iana.org/assignments/registrar-ids"],
          ["rdap", "Live RDAP queries against each registrar service", "rdap.org/registrar/{iana_id}"],
          ["registrar_docs", "Published registrar documentation and status pages", "various"],
        ],
        records: REGISTRARS,
        recordTableHeader: ["id", "iana_id", "name", "country", "status", "verification_status", "last_checked"],
        rowRenderer: "registrar",
      };
    case "registrar-api-capabilities":
      return {
        fields: API_CAPABILITIES_SCHEMA,
        schemaSlug: "api-capabilities.schema.json",
        jsonHref: "/api/registrar_api_capabilities.json",
        sources: [
          ["registrar_docs", "Published registrar API documentation", "various"],
          ["submission", "Registrar-submitted capability matrix via PR", "github.com/open-domain-data/open-domain-data"],
        ],
        records: API_CAPABILITIES,
        recordTableHeader: ["registrar_id", "api_available", "auth_model", "scoped_tokens", "webhooks", "verification_status"],
        rowRenderer: "api_caps",
      };
    case "dns-capabilities":
      return {
        fields: DNS_CAPABILITIES_SCHEMA,
        schemaSlug: "dns-capabilities.schema.json",
        jsonHref: "/api/dns_capabilities.json",
        sources: [
          ["registrar_docs", "Registrar DNS documentation", "various"],
          ["rdap", "RDAP responses for record types", "rdap.org"],
        ],
        records: DNS_CAPABILITIES,
        recordTableHeader: ["registrar_id", "dnssec", "alias_aname", "caa", "api_record_management", "verification_status"],
        rowRenderer: "dns_caps",
      };
    case "tld-pricing":
      return {
        fields: PRICING_SCHEMA,
        schemaSlug: "pricing.schema.json",
        jsonHref: "/api/tld_pricing.json",
        sources: [
          ["registrar_docs", "Published registrar pricing pages", "various"],
        ],
        records: TLD_PRICING.slice(0, 24),
        recordTableHeader: ["registrar_id", "tld", "register_usd", "renew_usd", "transfer_usd", "verification_status"],
        rowRenderer: "pricing",
      };
    case "registrar-ownership":
      return {
        fields: OWNERSHIP_SCHEMA,
        schemaSlug: "registrar-ownership.schema.json",
        jsonHref: "/api/registrar_ownership.json",
        sources: [
          ["cross_site_feed", "Compiled ownership records citing corporate reporting per claim", "various (source_url per record)"],
        ],
        records: REGISTRAR_OWNERSHIP,
        recordTableHeader: ["brand_name", "relationship", "parent_group_name", "parent_type", "verification_status"],
        rowRenderer: "ownership",
      };
    case "iana-registrar-ids":
      return {
        fields: IANA_REGISTRAR_IDS_SCHEMA,
        schemaSlug: "iana-registrar-ids.schema.json",
        jsonHref: "/api/iana_registrar_ids.json",
        csvHref: "/api/iana_registrar_ids.csv",
        sources: [
          ["iana", "IANA Registrar IDs registry", "https://www.iana.org/assignments/registrar-ids"],
        ],
        records: IANA_REGISTRAR_ID_RECORDS.filter((r) => r.status === "accredited").slice(0, 24),
        recordTableHeader: ["iana_id", "name", "status", "rdap_base", "verification_status"],
        rowRenderer: "iana_registrar_ids",
      };
    case "cctld-eligibility":
      return {
        fields: CCTLD_ELIGIBILITY_SCHEMA,
        schemaSlug: "cctld-eligibility.schema.json",
        jsonHref: "/api/cctld_eligibility.json",
        csvHref: "/api/cctld_eligibility.csv",
        sources: [
          ["registry_policy", "Each registry's own rule page or policy document", "various (source_url per record)"],
        ],
        records: CCTLD_ELIGIBILITY,
        recordTableHeader: ["namespace", "country_code", "presence_rule", "rule_summary", "registry_sells_direct", "last_checked"],
        rowRenderer: "cctld_eligibility",
      };
    case "tld-rdap":
      return {
        fields: TLD_RDAP_SCHEMA,
        schemaSlug: "tld-rdap.schema.json",
        jsonHref: "/api/tld_rdap.json",
        csvHref: "/api/tld_rdap.csv",
        sources: [["iana", "IANA RDAP bootstrap file for the DNS (RFC 9224)", "data.iana.org/rdap/dns.json"]],
        records: TLD_RDAP.slice(0, 24),
        recordTableHeader: ["tld", "unicode_tld", "rdap_base_urls", "https", "last_checked"],
        rowRenderer: "tld_rdap",
      };
    case "tld-whois":
      return {
        fields: TLD_WHOIS_SCHEMA,
        schemaSlug: "tld-whois.schema.json",
        jsonHref: "/api/tld_whois.json",
        csvHref: "/api/tld_whois.csv",
        sources: [
          ["iana", "IANA Root Zone Database, WHOIS Server row per TLD", "iana.org/domains/root/db"],
          ["iana", "IANA delegated TLD list", "data.iana.org/TLD/tlds-alpha-by-domain.txt"],
        ],
        records: TLD_WHOIS.slice(0, 24),
        recordTableHeader: ["tld", "unicode_tld", "whois_server", "port43", "last_checked"],
        rowRenderer: "tld_whois",
      };
    case "tld-lookup":
      return {
        fields: TLD_LOOKUP_SCHEMA,
        schemaSlug: "tld-lookup.schema.json",
        jsonHref: "/api/tld_lookup.json",
        csvHref: "/api/tld_lookup.csv",
        sources: [
          ["iana", "IANA RDAP bootstrap file for the DNS (RFC 9224)", "data.iana.org/rdap/dns.json"],
          ["iana", "IANA Root Zone Database, WHOIS Server row per TLD", "iana.org/domains/root/db"],
          ["query", "RDAP and WHOIS (port 43) queries for nic.<tld>, one network", "scripts/build-tld-lookup.mjs"],
        ],
        records: TLD_LOOKUP.slice(0, 24),
        recordTableHeader: ["tld", "rdap", "whois", "record_returned_by", "last_checked"],
        rowRenderer: "tld_lookup",
      };
    case "tld-registry":
      return {
        fields: TLD_REGISTRY_SCHEMA,
        schemaSlug: "tld-registry.schema.json",
        jsonHref: "/api/tld_registry.json",
        sources: [
          ["iana", "IANA list of delegated TLDs and Root Zone Database", "data.iana.org/TLD/tlds-alpha-by-domain.txt, iana.org/domains/root/db"],
          ["rdap", "IANA RDAP bootstrap registry (RFC 9224)", "data.iana.org/rdap/dns.json"],
          ["cross_site_feed", "Territory names for country-code TLDs, from the earlier feed import", "best-domain-registrars.com"],
        ],
        records: TLD_REGISTRY.slice(0, 24),
        recordTableHeader: ["tld", "type", "operator", "rdap_base", "verification_status"],
        rowRenderer: "tld_registry",
      };
    case "tld-dnssec":
      return {
        fields: TLD_DNSSEC_SCHEMA,
        schemaSlug: "tld-dnssec.schema.json",
        jsonHref: "/api/tld_dnssec.json",
        csvHref: "/api/tld_dnssec.csv",
        sources: [
          ["iana", "DNS root zone file; algorithm and digest type names from IANA's DNSSEC registries", "https://www.internic.net/domain/root.zone"],
        ],
        records: TLD_DNSSEC.slice(0, 24).map((r) => ({
          tld: r.tld,
          signed: r.signed,
          ds_count: r.ds_records.length,
          algorithms: [...new Set(r.ds_records.map((d) => d.algorithm_mnemonic))].join(", "),
          verification_status: r.verification_status,
        })),
        recordTableHeader: ["tld", "signed", "ds_count", "algorithms", "verification_status"],
        rowRenderer: "tld_dnssec",
      };
    case "tld-nameservers":
      return {
        fields: TLD_NAMESERVERS_SCHEMA,
        schemaSlug: "tld-nameservers.schema.json",
        jsonHref: "/api/tld_nameservers.json",
        csvHref: "/api/tld_nameservers.csv",
        sources: [
          ["iana", "DNS root zone file: NS records and the A and AAAA records of each name server", "https://www.internic.net/domain/root.zone"],
        ],
        records: TLD_NAMESERVERS.slice(0, 24).map((r) => ({
          tld: r.tld,
          nameserver_count: r.nameserver_count,
          nameservers_with_ipv4: r.nameservers_with_ipv4,
          nameservers_with_ipv6: r.nameservers_with_ipv6,
          verification_status: r.verification_status,
        })),
        recordTableHeader: ["tld", "nameserver_count", "nameservers_with_ipv4", "nameservers_with_ipv6", "verification_status"],
        rowRenderer: "tld_nameservers",
      };
    case "registrar-mcp-registry":
      return {
        fields: MCP_REGISTRY_SCHEMA,
        schemaSlug: "registrar-mcp-registry.schema.json",
        jsonHref: "/api/registrar_mcp_registry.json",
        sources: [
          ["mcp_registry", "Official MCP Registry API", "https://registry.modelcontextprotocol.io/v0/servers"],
        ],
        records: MCP_REGISTRY,
        recordTableHeader: ["registrar_id", "server_name", "latest_version", "version_count", "first_published", "verification_status"],
        rowRenderer: "mcp_registry",
      };
    case "registrar-mcp-tools":
      return {
        fields: MCP_TOOLS_SCHEMA,
        schemaSlug: "registrar-mcp-tools.schema.json",
        jsonHref: "/api/registrar_mcp_tools.json",
        sources: [
          ["mcp_tools_list", "tools/list on the server endpoint, without sign-in", "https://modelcontextprotocol.io/specification/2025-06-18/server/tools"],
          ["mcp_published_tool_list", "Tool list the registrar serves at a public URL", "https://mcp.dynadot.com/mcp/tools"],
        ],
        records: MCP_TOOLS,
        recordTableHeader: ["registrar_id", "tool_name", "read_only_hint", "destructive_hint", "required_parameters", "verification_status"],
        rowRenderer: "mcp_tools",
      };
    case "registrar-mcp-changes":
      return {
        fields: MCP_CHANGES_SCHEMA,
        schemaSlug: "registrar-mcp-changes.schema.json",
        jsonHref: "/api/registrar_mcp_changes.json",
        sources: [
          ["mcp_registry", "Official MCP Registry API, compared read to read", "https://registry.modelcontextprotocol.io/v0/servers"],
          ["mcp_tools_list", "tools/list on the server endpoint, compared read to read", "https://modelcontextprotocol.io/specification/2025-06-18/server/tools"],
        ],
        records: MCP_CHANGES.map((r) => ({
          ...r,
          before: r.before === null ? null : JSON.stringify(r.before),
          after: r.after === null ? null : JSON.stringify(r.after),
        })),
        recordTableHeader: ["date", "registrar_id", "subject", "field", "before", "after"],
        rowRenderer: "mcp_changes",
      };
    case "rdap-metadata":
      return {
        fields: [
          { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
          { f: "base_url", t: "string · uri", r: true, d: "RDAP service base URL." },
          { f: "conformance", t: "string", r: true, d: "Reported RDAP conformance (e.g. rfc7483)." },
          { f: "iana_bootstrapped", t: "boolean", r: true, d: "Listed in the IANA RDAP bootstrap registry." },
          { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
          { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
          { f: "field_provenance", t: "object", r: false, d: "Per-field source_url, verification_status, last_checked and note." },
        ],
        schemaSlug: "rdap-metadata.schema.json",
        jsonHref: "/api/rdap_metadata.json",
        sources: [
          ["iana", "IANA RDAP bootstrap registry", "iana.org/assignments/rdap-dns/"],
          ["rdap", "Live RDAP service responses", "rdap.org"],
        ],
        records: RDAP_METADATA,
        recordTableHeader: ["registrar_id", "base_url", "conformance", "iana_bootstrapped", "verification_status"],
        rowRenderer: "rdap",
      };
    case "registrar-security-contacts":
      return {
        fields: [
          { f: "registrar_id", t: "string", r: true, d: "Foreign key to registrars.id." },
          { f: "abuse_email", t: "string", r: true, d: "Listed abuse contact email." },
          { f: "security_txt", t: "enum", r: true, d: "present | absent | unknown (RFC 9116 detection)." },
          { f: "policy_url", t: "string · uri | null", r: false, d: "Published abuse policy, if confirmed." },
          { f: "verification_status", t: "enum", r: true, d: "See verification statuses." },
          { f: "last_checked", t: "string · date-time", r: true, d: "ISO 8601 timestamp." },
          { f: "field_provenance", t: "object", r: false, d: "Per-field source_url, verification_status, last_checked and note." },
        ],
        schemaSlug: "security-contacts.schema.json",
        jsonHref: "/api/registrar_security_contacts.json",
        sources: [
          ["registrar_docs", "Published abuse and security pages", "various"],
          ["iana", "ICANN compliance contacts", "icann.org"],
        ],
        records: SECURITY_CONTACTS,
        recordTableHeader: ["registrar_id", "abuse_email", "security_txt", "verification_status"],
        rowRenderer: "security",
      };
    case "agent-capability-signals":
      return {
        fields: AGENT_SIGNALS_SCHEMA,
        schemaSlug: "agent-capability-signals.schema.json",
        jsonHref: "/api/agent_capability_signals.json",
        sources: [
          ["registrar_docs", "Published registrar API documentation", "various"],
          ["submission", "Capability signals submitted by registrars", "github.com/open-domain-data/open-domain-data"],
        ],
        records: AGENT_SIGNALS,
        recordTableHeader: ["registrar_id", "api_available", "scoped_tokens", "dns_api", "webhooks", "verification_status"],
        rowRenderer: "agent",
      };
    case "registrar-landscape":
      return {
        fields: LANDSCAPE_SCHEMA,
        schemaSlug: "registrar-landscape.schema.json",
        jsonHref: "/api/registrar_landscape.json",
        csvHref: "/api/registrar_landscape.csv",
        sources: [
          ["registrar_api_capabilities", "API-surface shares, computed from the API-capabilities dataset", "opendomaindata.org/datasets/registrar-api-capabilities"],
          ["dns_capabilities", "DNSSEC, DNS-API and TTL stats, computed from the DNS-capabilities dataset", "opendomaindata.org/datasets/dns-capabilities"],
          ["agent_capability_signals", "Agent-readiness shares (MCP, audit logs, approval flow), computed from the agent-signals dataset", "opendomaindata.org/datasets/agent-capability-signals"],
          ["rdap_metadata", "RDAP-conformance share, computed from the RDAP-metadata dataset", "opendomaindata.org/datasets/rdap-metadata"],
          ["registrar_security_contacts", "security.txt share, computed from the security-contacts dataset", "opendomaindata.org/datasets/registrar-security-contacts"],
        ],
        records: LANDSCAPE_STATS as unknown[],
        recordTableHeader: ["metric", "value", "percent", "headline", "edition"],
        rowRenderer: "landscape",
      };
    default:
      return null;
  }
}

export function datasetBySlug(slug: string, datasets: Dataset[]) {
  return datasets.find((d) => d.slug === slug) ?? null;
}
