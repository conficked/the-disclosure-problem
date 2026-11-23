import { FeatureImage } from "./FeatureImage";
import { formatIncidentDate, pad2 } from "@/lib/format";
import type { FeatureCandidate } from "@/lib/queries/records";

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

export function Featured({ record: r, position, of }: { record: FeatureCandidate; position: number; of: number }) {
  const href = `/records/${r.slug}`;
  return (
    <article className="feature">
      <span className="k">featured by war.gov · {position} of {of}</span>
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
        <a className="feature-go" href={href}>{r.type === "VID" ? "watch the video" : "read the document"} →</a>
      </div>
    </article>
  );
}
