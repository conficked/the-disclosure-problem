import { FeatureImage } from "./FeatureImage";
import { formatIncidentDate, pad2 } from "@/lib/format";
import type { FeatureRecord } from "@/lib/queries/records";

// Whole sentences up to roughly `max` characters; one long sentence is cut at a word.
function excerpt(text: string, max = 340): string {
  const sentences = text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? [text];
  let out = "";
  for (const s of sentences) {
    if (out && (out + s).length > max) break;
    out += s;
  }
  out = out.trim();
  if (out.length <= max) return out;
  return `${out.slice(0, out.lastIndexOf(" ", max))}…`;
}

const ACTION: Record<string, string> = { VID: "watch the video", AUD: "listen to the recording", IMG: "view the image" };

// A random record each page load; video and audio stills are wide, so they sit above the text.
export function Featured({ record: r }: { record: FeatureRecord }) {
  const href = `/records/${r.slug}`;
  const wide = r.type === "VID" || r.type === "AUD";
  return (
    <article className={wide ? "feature wide" : "feature"}>
      <span className="k">{r.featured ? "featured by war.gov" : "from the archive"} · new pick each visit</span>
      <a className="feature-img" href={href} tabIndex={-1} aria-hidden="true">
        <FeatureImage src={r.thumbnailUrl} alt={r.imageAlt ?? ""} />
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
