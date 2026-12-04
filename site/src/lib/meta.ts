import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "./config";
import { excerpt } from "./format";

export const IMAGE = { url: "/og.png", width: 1200, height: 630, alt: SITE_NAME };

// Child metadata replaces the layout's openGraph and twitter objects whole, so each page builds its own.
export function pageMeta(title: string, path: string, description?: string | null): Metadata {
  const desc = description ? excerpt(description.replace(/\s+/g, " ").trim(), 200) : SITE_DESCRIPTION;
  const full = `${title} · ${SITE_NAME}`;
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, title: full, description: desc, url: path, images: [IMAGE] },
    twitter: { card: "summary_large_image", title: full, description: desc, images: ["/og.png"] },
  };
}
