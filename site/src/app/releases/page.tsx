import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { bar } from "@/lib/ascii";
import { formatBytes, pad2 } from "@/lib/format";
import { listReleases } from "@/lib/queries/releases";

export const metadata: Metadata = pageMeta("releases", "/releases", "each PURSUE tranche of U.S. government UAP records as published on war.gov/UFO, with how much of it is archived here.");

export default async function ReleasesPage() {
  const releases = await listReleases(getDb());
  const max = Math.max(...releases.map((r) => r.recordCount));
  return (
    <main>
      <h1 className="page-h">releases</h1>
      <p className="lede">each PURSUE tranche as published on war.gov/UFO. archive progress is the share of files with a hosted copy here.</p>
      {releases.map((r, i) => {
        const files = r.hostedMediaCount + r.missingMediaCount;
        return (
          <Section key={r.tranche} n={releases.length - i} title={`tranche ${pad2(r.tranche)}`} aside={<a href={`/releases/${r.tranche}`}>ledger</a>}>
            <pre className="bars wrap">
              <span className="row">{`released   ${r.releaseDate}`}</span>
              <span className="row">{`records    ${bar(r.recordCount, max, 24)}  ${r.recordCount}`}</span>
              <span className="row">{`archived   ${bar(r.hostedMediaCount, files, 24)}  ${r.hostedMediaCount}/${files} · ${formatBytes(r.hostedMediaBytes)}`}</span>
              <span className="row">{`types      ${Object.entries(r.types).map(([k, v]) => `${k.toLowerCase()} ${v}`).join(" · ")}`}</span>
              <span className="row">{`agencies   ${Object.entries(r.agencies).map(([k, v]) => `${k} ${v}`).join(" · ")}`}</span>
            </pre>
          </Section>
        );
      })}
    </main>
  );
}
