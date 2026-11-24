"use client";
import { useState } from "react";

// Preview image; if it fails to load, the alt text stands in for it.
export function FeatureImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) return <span className="feature-img-empty">{alt || "no preview"}</span>;
  return <img src={src} alt={alt} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
