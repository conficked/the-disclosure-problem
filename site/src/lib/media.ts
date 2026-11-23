export type PlayerKind = "video" | "image" | "pdf" | "other";

export function mediaUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

// records.type AUD rows are mp4 video, so the player follows the mime type.
export function playerKind(mime: string | null): PlayerKind {
  if (!mime) return "other";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  return "other";
}

export const LARGE_FILE_BYTES = 500 * 1024 * 1024;
