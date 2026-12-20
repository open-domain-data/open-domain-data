import type { Metadata } from "next";
import Link from "next/link";
import { DATASETS, SCHEMAS } from "@/lib/data";
import { DocShell, PageHead, H2A } from "@/components/DocShell";
import { InlineCode } from "@/components/Atoms";
import { CodeBlock, Mt } from "@/components/CodeBlock";
import { IcDownload, IcFile } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Developers",
  description: "Static JSON files, CSV downloads, JSON Schema files, catalog indexes, llms.txt and citation examples.",
  alternates: { canonical: "/developers" },
};

/** Catalog-level files, generated at build from /data. */
const INDEXES: [string, string][] = [
  ["/api/index.json", "Every dataset with its version, record count, formats and file URLs."],
  ["/api/provenance.json", "Per-field provenance across the catalog: source, verification status and check date."],
  ["/api/sync-manifest.json", "Name, version, record count, byte size and sha256 of every published file, for detecting drift."],
];

const schemaFor = (dataset: string) => SCHEMAS.find((s) => s.used === dataset)?.slug;

export default function DevelopersPage() {
  const registrarsVersion = DATASETS.find((d) => d.name === "registrars")?.ver;
  const side = [
    {
      h: "API reference",
      links: [
        { label: "Introduction", href: "#introduction", active: true },
        { label: "Dataset files", href: "#static" },
        { label: "Catalog indexes", href: "#indexes" },
        { label: "Downloads", href: "#downloads" },
        { label: "Schemas", href: "#schemas" },
        { label: "Access", href: "#auth" },
        { label: "Formats", href: "#formats" },
        { label: "Citations", href: "#citations" },
        { label: "Roadmap", href: "#roadmap" },
      ],
    },
    {
      h: "Resources",
      links: [
        { label: "llms.txt", href: "/llms.txt", mono: true },
        { label: "GitHub", href: "https://github.com/open-domain-data/open-domain-data", mono: false },
      ],
    },
  ];

  return (
    <DocShell groups={side}>
      <PageHead
        crumb={[{ label: "developers" }]}
        title="Developer reference"
        desc="Every dataset is a static file. Open data: no account, key or authentication is needed to read it."
      />

      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
        <span className="od-eyebrow">base url</span>
        <InlineCode>https://opendomaindata.org/api</InlineCode>
      </div>

      <H2A id="introduction">Introduction</H2A>
      <p className="od-body" style={{ maxWidth: 640 }}>
        Each dataset is published as one static JSON file, with a CSV copy where the table below lists one. The files
        are the same ones contributors edit in <InlineCode>/data</InlineCode> on GitHub, copied at build time. Every
        file carries its dataset <InlineCode>version</InlineCode>, a <InlineCode>last_checked</InlineCode> timestamp
        and a <InlineCode>count</InlineCode> equal to the number of records it contains. There is no query API: fetch
        the whole file and filter locally.
      </p>

      <H2A id="static">Static JSON endpoints</H2A>
      <div className="od-table--bordered">
        <table className="od-table">
          <thead>
            <tr>
              <th>Dataset</th>
              <th>JSON</th>
              <th>CSV</th>
              <th>Schema</th>
            </tr>
          </thead>
          <tbody>
            {DATASETS.map((d) => (
              <tr key={d.slug}>
                <td>
                  <Link href={`/datasets/${d.slug}`} className="od-table__name">
                    {d.name}
                  </Link>
                </td>
                <td className="mono" style={{ fontSize: 12 }}>
                  <a className="od-link" href={`/api/${d.name}.json`}>
                    /api/{d.name}.json
                  </a>
                </td>
                <td className="mono" style={{ fontSize: 12 }}>
                  {d.fmts.includes("csv") ? (
                    <a className="od-link" href={`/api/${d.name}.csv`}>
                      /api/{d.name}.csv
                    </a>
                  ) : (
                    <span style={{ color: "var(--od-ink-4)" }}>JSON only</span>
                  )}
                </td>
                <td className="mono" style={{ fontSize: 12 }}>
                  {schemaFor(d.name) ? (
                    <Link className="od-link" href={`/schemas/${schemaFor(d.name)}`}>
                      {schemaFor(d.name)}
                    </Link>
                  ) : (
                    <span style={{ color: "var(--od-ink-4)" }}>none</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <H2A id="indexes">Catalog indexes</H2A>
      <div className="od-table--bordered">
        <table className="od-table">
          <thead>
            <tr>
              <th>File</th>
              <th>Contents</th>
            </tr>
          </thead>
          <tbody>
            {INDEXES.map(([path, desc]) => (
              <tr key={path}>
                <td className="mono" style={{ fontSize: 12 }}>
                  <a className="od-link" href={path}>
                    {path}
                  </a>
                </td>
                <td style={{ color: "var(--od-ink-2)" }}>{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <H2A id="downloads">Bulk downloads</H2A>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {DATASETS.map((d) => (
          <a key={d.slug} className="od-dl" href={`/api/${d.name}.json`}>
            <IcDownload s={14} /> {d.name}.json <span className="sz">· {d.records} records</span>
          </a>
        ))}
      </div>

      <H2A id="schemas">Schemas</H2A>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {SCHEMAS.map((s) => (
          <Link key={s.slug} className="od-dl" href={`/schemas/${s.slug}`}>
            <IcFile s={14} /> {s.slug}
          </Link>
        ))}
      </div>

      <H2A id="auth">Access</H2A>
      <p className="od-body" style={{ maxWidth: 640 }}>
        Reads are public and need no token. There are no accounts and nothing to sign up for. Files change only when a
        pull request is merged, so cache them by <InlineCode>version</InlineCode> and re-fetch when{" "}
        <InlineCode>/api/sync-manifest.json</InlineCode> reports a new hash. Corrections go through GitHub.
      </p>

      <div style={{ maxWidth: 640, marginTop: 16 }}>
        <div className="od-eyebrow" style={{ marginBottom: 8 }}>
          {"// example"}
        </div>
        <CodeBlock
          tabs={[
            {
              label: "cURL",
              content: (
                <>
                  <Mt>curl</Mt> -s https://opendomaindata.org/api/registrars.json
                </>
              ),
            },
          ]}
        />
      </div>

      <H2A id="formats">Formats</H2A>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {(
          [
            ["JSON", "every dataset"],
            ["CSV", `${DATASETS.filter((d) => d.fmts.includes("csv")).map((d) => d.name).join(" and ")} only`],
            ["JSON Schema", "one per dataset, under /schemas"],
            ["llms.txt", "plain-text index for language models"],
          ] as const
        ).map(([n, d]) => (
          <div key={n} style={{ border: "1px solid var(--od-line)", borderRadius: 8, padding: "12px 14px", minWidth: 200 }}>
            <span className="od-chip">{n}</span>
            <p className="od-micro" style={{ marginTop: 8 }}>
              {d}
            </p>
          </div>
        ))}
      </div>

      <H2A id="citations">Citation</H2A>
      <p className="od-body" style={{ maxWidth: 640 }}>
        Cite the dataset, version and retrieval date. Example:
      </p>
      <div
        style={{
          background: "var(--od-panel)",
          border: "1px solid var(--od-line)",
          borderRadius: 8,
          padding: "14px 16px",
          fontFamily: "var(--od-mono)",
          fontSize: 12.5,
          color: "var(--od-ink-2)",
          lineHeight: 1.7,
          marginTop: 10,
        }}
      >
        Open Domain Data (2026). <span style={{ color: "var(--od-ink)" }}>registrars</span>, v{registrarsVersion}.
        <br />
        opendomaindata.org/datasets/registrars. Retrieved YYYY-MM-DD. CC-BY-4.0.
      </div>

      <H2A id="roadmap">Roadmap</H2A>
      <p className="od-body" style={{ maxWidth: 640 }}>
        Under discussion, with no dates: an OpenAPI description of the static files, language client packages, and an
        MCP server exposing the catalog to AI agents. Nothing here is available yet; specifics will be decided in the
        open via GitHub issues.
      </p>
    </DocShell>
  );
}
