import { formatBytes } from "@/lib/format";

// Plain-text files (statute sections, press releases and transcripts) are small, so the page shows them inline.
export async function StatuteText({ src, bytes }: { src: string; bytes: number | null }) {
  const res = await fetch(src).catch(() => null);
  const text = res?.ok ? await res.text() : null;
  return (
    <figure className="statute">
      {text ? <pre tabIndex={0}>{text}</pre> : <p className="dim">the text could not be loaded here.</p>}
      <figcaption><a href={src} download>download text</a>{bytes ? <> · {formatBytes(bytes)}</> : null}</figcaption>
    </figure>
  );
}
