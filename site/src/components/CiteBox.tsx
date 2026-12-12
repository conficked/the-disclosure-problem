"use client";
import { useEffect, useState } from "react";

function pageFromHash(hash: string): number | null {
  const m = /^#(?:page|p)=(\d+)$/.exec(hash);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n > 1 ? n : null;
}

export function CiteBox({ text, title, recordUrl }: { text: string; title?: string; recordUrl?: string }) {
  const [copied, setCopied] = useState<"cite" | "md" | null>(null);
  const [page, setPage] = useState<number | null>(null);

  useEffect(() => {
    setPage(pageFromHash(window.location.hash));
    const onHash = () => setPage(pageFromHash(window.location.hash));
    const onPage = (e: Event) => {
      const p = (e as CustomEvent<{ page?: number }>).detail?.page;
      setPage(p && p > 1 ? p : null);
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("tdp:pagechange", onPage);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("tdp:pagechange", onPage);
    };
  }, []);

  const activeUrl = recordUrl ? (page ? `${recordUrl}#page=${page}` : recordUrl) : null;
  const displayText = recordUrl && page
    ? text.replace(`${recordUrl}.`, `${recordUrl}#page=${page} (p. ${page}).`)
    : text;
  const markdownText = title && activeUrl
    ? `[${title.replace(/[\[\]]/g, "")}${page ? ` (p. ${page})` : ""}](${activeUrl})`
    : null;

  const copy = (kind: "cite" | "md", value: string) => {
    navigator.clipboard.writeText(value).then(() => setCopied(kind), () => setCopied(null));
  };

  return (
    <div className="cite">
      <p className="cite-text">{displayText}</p>
      <div className="cite-actions">
        <button type="button" className="btn" onClick={() => copy("cite", displayText)}>
          {copied === "cite" ? "[ copied ]" : "[ copy citation ]"}
        </button>
        {markdownText ? (
          <>
            {" "}
            <button type="button" className="btn" onClick={() => copy("md", markdownText)}>
              {copied === "md" ? "[ copied ]" : "[ copy markdown ]"}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
