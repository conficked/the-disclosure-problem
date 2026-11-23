import { env } from "cloudflare:workers";

export function mediaBaseUrl(): string {
  const base = env.MEDIA_BASE_URL;
  if (!base) throw new Error("MEDIA_BASE_URL is not set");
  return base.replace(/\/+$/, "");
}
