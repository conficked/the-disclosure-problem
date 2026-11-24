import { FeatureImage } from "./FeatureImage";
import { mediaBaseUrl } from "@/lib/env";
import { excerpt, formatIncidentDate, pad2 } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import type { FeatureRecord } from "@/lib/queries/records";

const ACTION: Record<string, string> = { VID: "watch the video", AUD: "listen to the recording", IMG: "view the image" };

// A random record each page load; video and audio stills are wide, so they sit above the text.
export function Featured({ record: r }: { record: FeatureRecord }) {
  const href = `/records/${r.slug}`;
  const wide = r.type === "VID" || r.type === "AUD";
  // Video stills are full URLs; document and image previews are paths in our media store.
  const src = r.thumbnailUrl && !/^https?:/.test(r.thumbnailUrl) ? mediaUrl(mediaBaseUrl(), r.thumbnailUrl) : r.thumbnailUrl;
  return (
    <article className={wide ? "feature wide" : "feature"}>
      <span className="k">{r.featured ? "featured by war.gov" : "from the archive"}</span>
      <a className="feature-img" href={href} tabIndex={-1} aria-hidden="true">
        <FeatureImage src={src} alt={r.imageAlt ?? ""} />
      </a>
      <div className="feature-text">
        <h2><a href={href}>{r.title}</a></h2>
        <p className="feature-meta">
          {r.agency ?? "agency not stated"} · incident {formatIncidentDate(r)}
          {r.releaseTranche != null ? <> · tranche {pad2(r.releaseTranche)}</> : null}
        </p>
        {r.description ? <p className="feature-excerpt">{excerpt(r.description)}</p> : null}
        <a className="feature-go" href={href}>{ACTION[r.type ?? ""] ?? "read the document"} →</a>
      </div>
    </article>
  );
}
