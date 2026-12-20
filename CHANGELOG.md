# Changelog

All notable changes to datasets, schemas and the website are recorded here.
Newest first. The format follows [Keep a Changelog](https://keepachangelog.com)
and the project uses [Semantic Versioning](https://semver.org/) for schemas and
calendar versioning (`YYYY.MM`) for datasets.

## 2026.12 - 2026-12-20

### `registrar_mcp_changes@2026.12` (new dataset)
- One dated row for each difference between two reads of
  `registrar_mcp_registry` or `registrar_mcp_tools`: a server or tool added
  or removed, or a tracked field that changed. Registry fields: latest
  version, version count, status, remote URLs, packages. Tool fields: title,
  the four annotations, required parameters.
- Each row carries the time of both reads (`previous_read`, `date`); the
  change happened between them. Rows say what was read, never why.
- `scripts/mcp-change-log.mjs`; `read-mcp-registry.mjs` and
  `read-mcp-tools.mjs` append rows before they rewrite their file.
- First rows, from the 2026-12-20 registry read against the 2026-12-16 one:
  `com.porkbun/mcp` latest version 0.65.24 to 0.65.32, published versions 58
  to 61. Kept from 2026-12-20; earlier reads were not compared.

### `registrar_mcp_registry@2026.12`
- Read again on 2026-12-20. Only Porkbun's record changed (above).

### `registrar_mcp_tools@2026.12`
- `npm run verify:mcp-tools` on 2026-12-20: unchanged since the 2026-12-17
  read (GoDaddy 57 tools, Dynadot 114).

## 2026.12 - 2026-12-17

### `registrar_mcp_tools@2026.12` (new dataset)
- One record per tool that a registrar's MCP server lists to a client that
  has not signed in: name, title, the behaviour annotations as published
  (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) and
  the parameters the input schema marks as required. A hint the server does
  not send is `null`. Descriptions are not copied.
- First read: 171 tools from 2 servers. GoDaddy (`mcp.godaddy.com`, 57 tools)
  answers `tools/list` without sign-in; Dynadot (114 tools) publishes its
  list at `mcp.dynadot.com/mcp/tools`.
- Cloudflare, Namecheap, Porkbun and Spaceship answer `initialize` with an
  OAuth sign-in challenge, so their tool lists are not read. `servers_checked`
  records all six servers.
- `scripts/read-mcp-tools.mjs` builds the file; `npm run verify:mcp-tools`
  exits non-zero and names the tools added or removed when a list has changed.
- The endpoint list moved to `scripts/mcp-endpoints.mjs`, shared with
  `verify-mcp.mjs`.
- Schema: `registrar-mcp-tools.schema.json`.

## 2026.12 - 2026-12-16

### `registrar_mcp_registry@2026.12` (new dataset)
- One record per MCP server in the official MCP Registry under a registrar's
  own domain, in reverse-DNS form (`porkbun.com` -> `com.porkbun`). The
  registry only lets an account that has verified control of a domain publish
  under its namespace.
- First read: 5 servers (Cloudflare, Namecheap, Porkbun, Dynadot, Spaceship).
  GoDaddy and Squarespace Domains have none under their domains;
  `registrars_checked` records every registrar looked up.
- `scripts/read-mcp-registry.mjs` builds the file; `npm run verify:mcp-registry`
  exits non-zero when the registry has changed since the last read.
- Schema: `registrar-mcp-registry.schema.json`.

### `agent_capability_signals@2026.12`
- Spaceship `mcp_interface` is now `true`. Its MCP tools reference
  (`mcp.spaceship.com/mcp`) was read on 2026-12-16; the server is in the MCP
  Registry as `com.spaceship.mcp/spaceship` and `verify-mcp.mjs` gets an OAuth
  sign-in challenge from it.

### `registrar_landscape@2026-Q4`
- Recomputed before release: native MCP interface 6 of 7.

## 2026.12 - 2026-12-15

### `agent_capability_signals@2026.12`
- `mcp_interface` re-read from each registrar's own documentation on
  2026-12-15. Now `true` for Porkbun, Dynadot, Namecheap and Cloudflare
  (Cloudflare's general API MCP server reaches its Registrar API); GoDaddy's
  stays `true` with its new endpoint, `mcp.godaddy.com`.
- Spaceship: its MCP pages could not be retrieved, so the June value (`false`)
  is withdrawn and the field is omitted; its provenance entry says why.
- `sandbox` is now `true` for Cloudflare (Registrar Sandbox) and Porkbun
  (sandbox API keys); `scoped_tokens` is now `true` for Porkbun
  (domain-scoped keys), here and in `registrar_api_capabilities`.
- `scripts/verify-mcp.mjs` probes all five endpoints and reports a server that
  answers `initialize` with a 401 Bearer challenge as live and sign-in
  protected, not as a regression.

### `registrar_landscape@2026-Q4` (new edition)
- Native MCP interface 5 of 7 (1 could not be determined; 6 of 7 after the
  2026-12-16 Spaceship read), sandbox 5 of 7,
  scoped API tokens 2 of 7. Every other stat is unchanged.
- A record that lacks a field counts as could-not-be-determined, not as `no`.
- The 2026-Q3 edition is kept unchanged in `data/archive/` and still renders
  at `/landscape/2026-q3`.

## 2026.12 - 2026-12-09

### Added
- `tld_lookup` (1,435 records, JSON and CSV, schema `tld-lookup.schema.json`):
  for each delegated top-level domain, whether a lookup of `nic.<tld>`
  returned the registry's record by RDAP, by WHOIS, by both or by neither.
  Queried on 2026-12-08 from one network, against delegated list version
  2026120800 and the RDAP bootstrap file published 2026-12-02T20:00:03Z.
  - RDAP: a GET for `domain/nic.<tld>` under the first base URL the bootstrap
    file lists. It counts when the body is an RDAP object (RFC 9083), whatever
    the HTTP status.
  - WHOIS: a query for `nic.<tld>` on TCP port 43 (RFC 3912) to the server
    IANA's record names, or to `whois.nic.<tld>` where it names none. It counts
    only when the reply carries the line `Domain Name: nic.<tld>`; a "TLD is
    not supported" or no-match notice does not.
  - Requests were paced per IP address; rows that hit a query limit or got no
    reply were asked twice more the same day, more slowly.
  - Result: 635 both, 258 RDAP only, 104 WHOIS only, 134 neither, and 304
    undetermined, where a service answered with a query limit. RDAP answered
    for 1,154 of the 1,205 listed services. WHOIS returned the record for 780
    TLDs; 80 of them name no server at IANA and answered at `whois.nic.<tld>`.
  - `verification_status` is `independently_tested`. A service that did not
    answer from this network may answer from another.
- `scripts/build-tld-lookup.mjs` (`npm run build:tld-lookup`) repeats the
  query from `tld_rdap` and `tld_whois`. `validate.mjs` checks that each record
  agrees with `tld_rdap`, that `record_returned_by` follows from the two
  outcomes, and that every delegated TLD appears once.

## 2026.11 - 2026-12-08

### Root zone and IANA datasets read again (serial 2026120800)
- `tld_registry`, `tld_dnssec`, `tld_nameservers` and `tld_rdap` rebuilt from
  IANA's delegated list (version 2026120800), the root zone file (serial
  2026120800) and the RDAP bootstrap file published 2026-12-02T20:00:03Z.
  Still 1,435 delegated TLDs.
- `.gf` (French Guiana) and `.mq` (Martinique) changed delegation between
  the two reads: the root now lists d.nic.fr, f.ext.nic.fr and g.ext.nic.fr
  in place of three mediaserv.net hosts, holds a DS record for each (algorithm
  13, ECDSAP256SHA256), and the bootstrap file registers rdap.nic.gf and
  rdap.nic.mq. Both are new in `tld_rdap` (1,205 TLDs).
- `tld_dnssec`: 1,351 TLDs with DS records, 84 without; 116 TLDs hold
  different DS records than at serial 2026112302. Five generic TLDs
  (.accountant, .aig, .axa, .baseball, .bid) added an algorithm 13 DS next to
  their algorithm 8 one. .gd, .la and .xn--q7ce6a still sign with algorithm 7;
  .firmdale and .gdn still have SHA-1 DS records only.
- `tld_nameservers`: 5,891 distinct hosts. Every name server of 1,200 TLDs
  has an IPv6 address, 1,419 have at least one, 16 have none. ns4.uz moved to
  a new IPv4 address.
- `iana_registrar_ids` rebuilt from the registry updated 2026-12-03: 4,510 IDs
  (3,324 accredited, 1,171 terminated, 15 reserved). New: 4904 Budget Domains
  Ltd. 1744 Domain Vault Limited is now terminated. 4899 SEAIONL INC
  (CERTPING) now has an RDAP base, rdap.certping.com.

- `tld_whois` is not rebuilt in this release. `npm run verify:tld-whois`
  on 2026-12-08 finds 23 TLDs whose WHOIS Server row changed since the
  2026-11-29 read: .gf and .mq name a new server, and 21 brand TLDs (among
  them .honda, .sony, .toyota and .panasonic) no longer name one. The next
  rebuild re-queries every server.

### Fixed
- `scripts/build-tld-registry.mjs` read no rows from the Root Zone Database
  page: IANA now serves it with unquoted attributes (`href=/domains/root/db/aaa`).
  The record link is matched with or without quotes.

## 2026.11 - 2026-11-29

### `tld_whois@2026.11` · new dataset · schema `tld-whois@2026.11`
- The WHOIS server that IANA's Root Zone Database record names for each
  delegated top-level domain, and the outcome of one port 43 query to it.
  One record per TLD: `tld`, `unicode_tld`, `whois_server`, `port43`,
  `iana_url`.
- 1,435 TLDs, every record read on 2026-11-29 against delegated list version
  2026112800, `verification_status: public_sources`. JSON and CSV.
- 844 records name a server and 591 print none. Each named server was sent a
  WHOIS query ([RFC 3912](https://www.rfc-editor.org/rfc/rfc3912)) for
  `nic.<tld>` on 2026-11-29 from one network, up to three attempts:
  781 `answered`, 51 `timeout`, 8 `unresolved`, 4 `refused`.
- `answered` means text came back; the text is not interpreted. A TLD whose
  record names no server may still operate one at an address IANA does not
  list. It covers registries, not registrars.
- `scripts/build-tld-whois.mjs` rebuilds both files
  (`npm run build:tld-whois`) and compares the committed servers with IANA
  (`npm run verify:tld-whois`).
- `scripts/validate.mjs` checks order, uniqueness, that `port43` is set
  exactly when a server is named, and that the envelope agrees with the
  records.

## 2026.11 - 2026-11-26

### `tld_rdap@2026.11` · new dataset · schema `tld-rdap@2026.11`
- The base URLs of the registry RDAP service that IANA's RDAP bootstrap file
  for the DNS ([RFC 9224](https://www.rfc-editor.org/rfc/rfc9224)) lists for
  each top-level domain. One record per TLD the file names: `tld`,
  `unicode_tld`, `rdap_base_urls`, `https`, `source_url`.
- 1,203 TLDs, copied from the bootstrap file published 2026-11-20T23:00:03Z
  (592 services) and read on 2026-11-26, `verification_status: public_sources`.
  JSON and CSV. Every record lists one base URL; two (`kg`, `mg`) list an
  `http` address only.
- The dataset states what is registered with IANA. No RDAP service is queried,
  and a TLD with no record may still operate a service at an address the file
  does not list. It covers registries; `rdap_metadata` covers registrars.
- `scripts/build-tld-rdap.mjs` rebuilds both files (`npm run build:tld-rdap`)
  and compares the committed file with the live bootstrap
  (`npm run verify:tld-rdap`).
- `scripts/validate.mjs` checks that records are sorted and unique and that
  the envelope agrees with them.

## 2026.11 - 2026-11-25

### `cctld_eligibility@2026.11` · new dataset · schema `cctld-eligibility@2026.11`
- Who may register a name under a country-code namespace, as the registry's
  own rule page or policy document states it. One record per namespace:
  `presence_rule` (enum), `rule_summary`, `registry_sells_direct`,
  `policy_version`, `source_url`.
- 33 namespaces under 26 country-code TLDs in 25 countries, all read on
  2026-11-24, `verification_status: public_sources`. JSON and CSV.
- `presence_rule` values: `none_stated` (18), `restricted_class` (5),
  `on_request` (2), `local_address` (2), `regional` (2),
  `local_connection` (2), `local_identifier` (1), `local_agent` (1).
- Coverage is partial by design and stated in the file: a namespace is added
  when its registry's rule has been read, never inferred from a neighbour.
- `scripts/validate.mjs` checks every record's `tld` against `tld_registry`
  and that `id`, `namespace` and `tld` agree.

## 2026.11 - 2026-11-24

### `dns_capabilities@2026.11`
- Every record read again on the registrar's own documentation on
  2026-11-24. Each field carries its own `field_provenance` entry with the
  page it was read from. No DNSSEC value changed.
- `record_types` completed from the registrars' pages: Cloudflare (19 types),
  Namecheap (adds ALIAS, MXE, URL Redirect), Porkbun (16 types), GoDaddy (the
  v3 API enum, adds SOA), Dynadot (adds NS; SRV and NS are subdomain-only),
  Squarespace Domains (adds DS, DNSKEY, HTTPS, PTR, SSHFP, SVCB).
- `ttl_min_seconds` removed for Namecheap, Dynadot, Squarespace Domains and
  Spaceship: no registrar page states a minimum. The field is optional in the
  schema; the site shows `unknown`.
- Spaceship's DNS pages refused the read. Its DNSSEC, ALIAS and CAA values
  keep their 2026-06-25 date; only `api_record_management` is re-dated.
- Notes record the limits each page states: Namecheap has no DNSSEC for some
  TLDs and gates API access (20 domains, a $50 balance or $50 spent in two
  years); GoDaddy gives five free DNSSEC credits per account; Squarespace
  Domains has no DNSSEC on .us and .au and turns it off with custom
  nameservers; Dynadot marks its older API as legacy.
- Fields earlier marked `independently_tested` were re-read from
  documentation only and are now `public_sources`, dated 2026-11-24.
- Replaced moved sources: GoDaddy CAA (help article 27288) and GoDaddy API
  (developer.godaddy.com/en/docs/api-users and the v3 OpenAPI file).
- The site reads `DNS_CAPABILITIES` from `data/dns_capabilities.json` instead
  of a hand-kept copy in `src/lib/data.ts`.

### Root zone and IANA datasets refreshed (serial 2026112302)
- `tld_registry`, `tld_dnssec` and `tld_nameservers` rebuilt from IANA's
  delegated list (version 2026112201) and the root zone file (serial
  2026112302): 1,435 TLDs, one fewer than at the earlier reads. `.xihuan`
  left the root zone between 2026-11-16 and 2026-11-23; IANA's Root Zone
  Database lists it as retired.
- `tld_dnssec`: 1,349 TLDs with DS records, 86 without. 3 TLDs (.gd, .la,
  .xn--q7ce6a) sign with algorithm 7, RSASHA1-NSEC3-SHA1.
- `tld_nameservers`: 5,894 distinct name server hosts; every name server of
  1,198 TLDs has an IPv6 address, 1,417 have at least one, 18 have none.
- `iana_registrar_ids` rebuilt from the registry updated 2026-11-20: 4,509 IDs
  (3,324 accredited, 1,170 terminated, 15 reserved). New: 4899 SEAIONL INC
  (CERTPING). IANA renamed 3866 to Active.Domains LLC, and the RDAP base of
  4314 (Namefort.com) moved from rdap.ignorre.com to rdap.namefort.com.

### `tld_registry@2026.11` · schema `tld-registry@2026.11`
- Built by `scripts/build-tld-registry.mjs` (`npm run build:tld-registry`)
  straight from IANA: the delegated list, the Root Zone Database and the RDAP
  bootstrap registry. One record per delegated TLD (562 before, imported
  from a peer feed). New fields `script` (ISO 15924) and `rdap_base` (1,203
  TLDs have one). `type` follows IANA's categories: `generic`, `country_code`,
  `special_use`.

### Catalog figures are read from the data files
- Record counts, versions, last-checked dates, formats and the predominant
  verification status shown on the site and in this README are now derived
  from the files in [`/data`](./data). The previous hand-written figures
  (2,841 registrars, 48,260 pricing rows, 612, 1,517 and 2,610 for other
  datasets, "~58k records" in total) did not match the published files and
  have been removed.
- New `scripts/build-catalog.mjs` (`npm run build:catalog`, checked in CI by
  `npm run verify:catalog`) regenerates the README dataset table and fails
  when the table, the CSV list or the dataset index drift from `/data`.
- CSV is listed only for the datasets that actually ship a CSV file.
- Removed changelog entries dated before this repository existed (2026-04-30
  to 2026-06-01). They described releases and a pull request that never
  happened.
- The developer page and home page no longer document a hosted REST API at
  `api.opendomaindata.org`. That host was never deployed; the files are served
  statically from this site under `/api/`.

## 2026.11 - 2026-11-16

### `tld_nameservers@2026.11` · new dataset · schema `tld-nameservers@2026.11`
- The name servers each TLD is delegated to, read from the
  [root zone file](https://www.internic.net/domain/root.zone) at serial
  2026111600: 1,436 delegated TLDs and 5,894 distinct name server hosts, each
  with the A and AAAA records the root zone holds for it.
- At that serial every name server of 1,198 TLDs has an IPv6 address, 1,418
  TLDs have at least one, and 18 have none (cd, ck, dj, et, fk, ge, gf, hm,
  kp, mh, mm, mp, mq, sl and four IDN ccTLDs). Two name server hosts have
  IPv6 addresses only.
- TLDs per name server count: 2 servers 14, 3 servers 80, 4 servers 499,
  5 servers 105, 6 servers 576, 7 or more 162. 945 TLDs use only host names
  under the TLD itself; 376 use none.
- This is the parent side of each delegation. A TLD's own zone can list a
  different set, and an address in the root does not show that the server
  answers on it.
- Built by `scripts/build-tld-nameservers.mjs`
  (`npm run build:tld-nameservers`). `npm run verify:tld-nameservers`
  compares the file with the root zone of the day and lists the TLDs whose
  delegation changed; it is not part of `npm run check`, because the root
  zone changes between releases.
- Published as JSON and CSV.

## 2026.11 - 2026-11-12

### `tld_dnssec@2026.11` · new dataset · schema `tld-dnssec@2026.11`
- DNSSEC delegation state of every TLD in the DNS root zone, read from the
  [root zone file](https://www.internic.net/domain/root.zone) at serial
  2026111200: 1,436 delegated TLDs, 1,350 with DS records in the root and 86
  without.
- Each record carries the DS records as the root holds them (key tag,
  algorithm, digest type, digest). Algorithm mnemonics and digest type names
  come from IANA's
  [DNSSEC algorithm numbers](https://www.iana.org/assignments/dns-sec-alg-numbers)
  and [DS digest types](https://www.iana.org/assignments/ds-rr-types)
  registries.
- TLDs per DS algorithm at that serial: RSASHA256 1,042, ECDSAP256SHA256 273,
  RSASHA512 28, ED25519 3, RSASHA1-NSEC3-SHA1 3, ECDSAP384SHA384 1.
- Built by `scripts/build-tld-dnssec.mjs` (`npm run build:tld-dnssec`).
  `npm run verify:tld-dnssec` compares the file with the root zone of the day
  and lists the TLDs whose DS records changed; it is not part of
  `npm run check`, because key rollovers change the root zone between
  releases.
- Published as JSON and CSV.

## 2026.11 - 2026-11-11

### `iana_registrar_ids@2026.11` · new dataset · schema `iana-registrar-ids@2026.11`
- Every ID in IANA's [Registrar IDs registry](https://www.iana.org/assignments/registrar-ids):
  4,508 records (3,323 accredited, 1,170 terminated, 15 reserved), each with
  the name and status IANA lists and the RDAP base URL where one is
  registered (3,331 IDs). Registry `updated` date at build time: 2026-11-03.
- Terminated and reserved IDs are included: an ID is never reassigned, so
  older RDAP and WHOIS records keep pointing at them.
- Built by `scripts/build-iana-registrar-ids.mjs` (`npm run build:registrar-ids`)
  straight from the registry's CSV; `npm run verify:registrar-ids` fails when
  the file no longer matches IANA. The same run checks every record in
  `registrars` against the registry (ID listed, accredited, same RDAP base).
- Published as JSON and CSV.

### Website
- Dataset pages print the dataset's last-updated date as `last_checked`
  instead of that date with a fixed `T04:12:00Z` time appended.
## 2026.08 — 2026-08-26

### Cross-site sync with the best-domain-registrars.com data feed
- New importer `scripts/import-bdr.mjs` (`npm run import:bdr`): imports
  **factual records only** from the peer's public `/data` feed, under the
  [cross-citation convention](./docs/cross-citation.md). Endpoint allowlist;
  the peer's editorial datasets (scores, rankings, recommendations,
  methodology) are refused in code; `api-access.json` is refused as circular
  (it mirrors this project's own `registrar_api_capabilities`); records whose
  `source_url` points at opendomaindata.org are dropped (loop prevention);
  field-level conflict rules never overwrite `independently_tested` values.
- New editorial firewall `scripts/check-neutrality.mjs`
  (`npm run verify:neutrality`, part of `npm run check`): fails CI if any
  score/rank/recommendation-shaped key appears anywhere under `/data`.
- New weekly workflow `.github/workflows/import.yml`: runs the importer plus
  the full local gate and opens a **PR** for maintainer review — the pipeline
  has no path around governance.
- New registrar identity crosswalk `data/crosswalks/bdr-registrar-ids.json`
  (7 matched ids, 16 peer registrars reported as unmatched).
- `scripts/sync-data.mjs` now also generates `/api/sync-manifest.json`:
  per-file version, record count, byte size and sha256 for drift monitoring
  by consuming sites.

### `tld_pricing@2026.08` · schema `pricing@2026.08`
- Imported 600 pricing rows (7 registrars × their tracked TLDs) from the peer
  feed with `sources: ["registrar_docs", "cross_site_feed"]` and per-row
  `source_url`; 1 existing row updated; the conflict rules kept both
  `registrar_verified` Porkbun rows (an import never overwrites a
  higher-verification value).
- Schema: `tld` pattern now admits multi-label TLDs (e.g. `co.uk`); new
  optional `source_url` field; `sources` enum gains `cross_site_feed`.

### `registrar_ownership@2026.08` · new dataset · schema `registrar-ownership@2026.08`
- Corporate ownership of retail registrar brands: 20 records (brand →
  owning group, relationship, parent type), imported from the peer feed
  (published there under CC BY 4.0). Facts about who owns what — no
  judgement about whether that ownership is good or bad.

### `tld_registry@2026.08` · new dataset · schema `tld-registry@2026.08`
- IANA Root Zone Database facts per TLD: 562 records (classification,
  registry operator, country for ccTLDs, IDN flags, canonical IANA URL).
  Primary source IANA; compiled via the peer feed.

### Schemas
- `registrar`, `api-capabilities`, `dns-capabilities`, `pricing`: `sources`
  enum extended with `cross_site_feed` (values imported from another neutral
  site's machine-readable feed, always alongside a canonical `source_url`).

## 2026.06 — 2026-06-28

### `registrar_api_capabilities@2026.06` · schema `api-capabilities@2026.06`
- Added per-field provenance (`field_provenance`) to all seven sample records and
  to the JSON Schema. `auth_model`, `scoped_tokens`, `sandbox_url`,
  `openapi_spec`, `rate_limit` and `api_available` now each carry their own
  `source_url`, `verification_status`, `last_checked` and `note`, citing primary
  registrar documentation. No capability values changed.
- Re-verified two facts live on 2026-06-28:
  - **Porkbun** — the public pricing endpoint (`/api/json/v3/pricing/get`)
    returned `SUCCESS` on an unauthenticated request, so `api_available` is marked
    `independently_tested`.
  - **GoDaddy** — the Get Started page documents that production access to the
    Availability API requires 50+ domains, while the Management and DNS APIs
    require 1+ domain or a Domain Pro Plan. The `rate_limit` note was corrected to
    reflect the current tiers.

## 2026.06 — 2026-06-25

### `rdap_metadata@2026.06` · schema `rdap-metadata@2026.06` (new)
- Expanded the sample from 3 to 7 registrars (added GoDaddy, Dynadot, Spaceship
  and Squarespace Domains), matching the coverage of the other agent-facing
  datasets.
- Published the dataset's **first JSON Schema** (`rdap-metadata.schema.json`) and
  wired it into `validate.mjs`; the dataset was previously unvalidated.
- Added per-field provenance (`field_provenance`) to every record.
- Live-probed all seven RDAP base URLs and aligned them to the IANA
  registrar-ids registry. This corrected Porkbun — the previous
  `rdap.porkbun.com` returns HTTP 404, while the IANA value
  `cart-before.porkbun.horse/rdap/` returns a valid RDAP object — and brought the
  dataset into agreement with the registrars dataset's `rdap_base`.

### `registrar_security_contacts@2026.06` · schema `security-contacts@2026.06` (new)
- Expanded the sample from 3 to 7 registrars.
- Published the dataset's **first JSON Schema** (`security-contacts.schema.json`)
  and wired it into `validate.mjs`.
- Added per-field provenance. The new registrars' abuse contacts were read from
  **registry RDAP records** (the ICANN RDDS abuse field) and marked
  `independently_tested` where the sponsoring registrar's IANA ID matched.
  Squarespace Domains' abuse contact is left `unknown` rather than guessed,
  because its own namesake domains are sponsored by a different registrar and no
  primary record was resolvable. `security.txt` presence is verified where the
  `.well-known` path is reachable and left `unknown` where it is anti-bot blocked.

## 2026.06 — 2026-06-22

### `registrars@2026.06` · schema `registrar@2026.06`
- Added per-field provenance (`field_provenance`) to the registrar schema. A
  record can now carry, for any field, its own `source_url`,
  `verification_status`, `last_checked` and a `note` describing how that field
  was checked. Field-level provenance is authoritative over the record-level
  fields for the field it describes.
- Backfilled `field_provenance` for `iana_id`, `name`, `status` and `rdap_base`
  across the sample registrars, with each field carrying the status that matches
  how it was actually checked: `iana_id`, `name` and `status` are read from the
  IANA registrar-ids registry CSV (`public_sources`), while `rdap_base` is
  resolved from IANA and then `independently_tested` by issuing a live RDAP query
  and confirming a valid RDAP response.
- Corrected `rdap_base` for every sample registrar against the IANA registry:
  Porkbun's base is `cart-before.porkbun.horse`, not `rdap.porkbun.com`;
  Cloudflare carries the `/rdap/v1/` path; and the IANA RDAP bases for GoDaddy,
  Dynadot and Squarespace Domains were filled in (`rdap.godaddy.com/v1/`,
  `rdap.dynadot.com/`, `rdap.squarespace.domains/`).
- Filled in Spaceship's `rdap_base` (`rdap.spaceship.com`) from the IANA
  registry — the previous pass had left it blank — and confirmed the endpoint
  answers RDAP, upgrading it to `independently_tested`.
- Added `scripts/verify-rdap.mjs` (`npm run verify:rdap`): resolves every
  record against the IANA CSV, fails on any `rdap_base` drift, and probes each
  endpoint for a valid RDAP response. This is the reproducible evidence behind
  the `independently_tested` status on `rdap_base`.
- Documented the per-field status model in [`docs/data-dictionary.md`](./docs/data-dictionary.md).

### Sample expansion — 2026-06-21
- Expanded the shipped illustrative sample from 3 to 7 registrars, adding
  GoDaddy (IANA 146), Dynadot (IANA 472), Spaceship (IANA 3862) and Squarespace
  Domains (IANA 895) to `registrars`, `registrar_api_capabilities` and
  `agent_capability_signals`. IANA IDs and entity names are sourced from the
  IANA registrar-ID registry; API and agent-capability facts are from each
  registrar's public documentation and are marked `public_sources`.
- Added an `mcp_interface` signal to `agent_capability_signals` recording
  whether a registrar publishes an official Model Context Protocol server for
  domain operations. It is descriptive only — **no scoring or ranking.**

## Initial release - 2026-06-02

- First public commit of the site, schemas and an illustrative sample:
  three registrars in `registrars`, `registrar_api_capabilities`,
  `dns_capabilities`, `rdap_metadata`, `registrar_security_contacts` and
  `agent_capability_signals`, and five rows in `tld_pricing`.
