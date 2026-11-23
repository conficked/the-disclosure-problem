"use client";
import { useState } from "react";

// DVIDS-hosted stills; records without one show a frame of the archived video instead, and anything
// that fails to load falls back to a text label.
export function VideoThumb({ src, videoSrc = null, label }: { src: string | null; videoSrc?: string | null; label: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || (!src && !videoSrc)) return <span className="vthumb-empty" aria-hidden="true">{label}</span>;
  if (!src) return <video src={`${videoSrc}#t=1`} preload="metadata" muted playsInline tabIndex={-1} onError={() => setFailed(true)} />;
  return <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
