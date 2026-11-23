// Redaction blocks mark something literally absent or withheld; never decoration.
export function Redacted({ width = 10, label }: { width?: number; label: string }) {
  return <span className="redacted" role="img" aria-label={label} title={label}>{"█".repeat(width)}</span>;
}

export function NotArchived({ officialUrl, note, linkLabel = "official copy" }: {
  officialUrl: string | null; note?: string | null; linkLabel?: string;
}) {
  return (
    <div className="not-archived">
      <pre className="ascii" aria-hidden="true">{"██████████████████████\n██████████████████████\n██████████████████████"}</pre>
      <p>
        {note ?? "not yet archived. this file has no hosted copy yet."}
        {officialUrl ? <> {linkLabel}: <a href={officialUrl} rel="noreferrer">{new URL(officialUrl).host}</a></> : null}
      </p>
    </div>
  );
}
