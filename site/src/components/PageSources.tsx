import { formatBytes } from "@/lib/format";

type Page = { page: number; url: string; bytes: number | null; sha256: string | null; note: string | null };

// Archives NZ download links carry a session token that expires, so its scans are named by file id, not linked.
export function PageSources({ pages, source }: { pages: Page[]; source: "nara" | "archives-nz" }) {
  if (!pages.length) return null;
  const nz = source === "archives-nz";
  return (
    <details className="page-sources">
      <summary>page sources · each of the {pages.length} pages and the {nz ? "Archives NZ scan file it reproduces" : "National Archives image it was made from"}</summary>
      <p className="dim">
        {nz
          ? "each page is Archives New Zealand's scan, unchanged. each row gives that scan's Archives NZ file id, with its size and SHA-256 hash, so any page can be checked against the original."
          : "this PDF is a reduced grayscale copy. each row links the official full-resolution image for that page, with its size and SHA-256 hash, so any page can be checked against the original."}
      </p>
      <table className="fates">
        <tbody>
          {pages.map((p) => (
            <tr key={p.page}>
              <td>p. {p.page}</td>
              <td>
                {nz ? <code>{p.url}</code> : <a href={`https://catalog.archives.gov/${p.url}`} rel="noreferrer">original image</a>}
                {p.note ? <span className="dim"> · missing or damaged at the National Archives; shown as a placeholder</span> : null}
              </td>
              <td className="dim">{formatBytes(p.bytes)}</td>
              <td className="dim"><code title={p.sha256 ?? undefined}>{p.sha256?.slice(0, 16)}…</code></td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
