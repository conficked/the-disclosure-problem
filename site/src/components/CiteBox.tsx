"use client";
import { useState } from "react";

export function CiteBox({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="cite">
      <p className="cite-text">{text}</p>
      <button
        type="button"
        className="btn"
        onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}
      >
        {copied ? "[ copied ]" : "[ copy citation ]"}
      </button>
    </div>
  );
}
