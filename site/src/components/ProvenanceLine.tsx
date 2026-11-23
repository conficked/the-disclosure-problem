import { formatBytes } from "@/lib/format";

const SOURCE: Record<string, string> = {
  wayback: "fetched from a Wayback Machine snapshot of the official URL (size-matched)",
  dvids: "fetched from DVIDS, the Defense Department's media distribution service",
  "already-local": "copied from the original official download",
  missing: "no copy archived yet",
  "war.gov": "downloaded from war.gov in a regular browser session",
  "war.gov-bundle": "extracted from the official war.gov release bundle",
  "navair-foia": "downloaded from the NAVAIR FOIA reading room, the Navy's official posting",
};

export function ProvenanceLine({ media }: {
  media: { filename: string; sourceKind: string | null; officialUrl: string | null; bytes: number | null; sha256: string | null; githubReleaseUrl: string | null; status: string };
}) {
  return (
    <div className="prov">
      <div><span className="dim">file</span> {media.filename} · {formatBytes(media.bytes)}</div>
      <div><span className="dim">source</span> {SOURCE[media.sourceKind ?? ""] ?? media.sourceKind ?? "unknown"}</div>
      {media.officialUrl ? <div><span className="dim">official</span> <a href={media.officialUrl} rel="noreferrer">{new URL(media.officialUrl).host}</a></div> : null}
      {media.sha256 ? <div className="hash"><span className="dim">sha256</span> {media.sha256}</div> : null}
      {media.githubReleaseUrl ? <div><span className="dim">backup</span> <a href={media.githubReleaseUrl} rel="noreferrer">github release copy</a></div> : null}
    </div>
  );
}
