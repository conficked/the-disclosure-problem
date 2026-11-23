const UNITS = ["B", "KB", "MB", "GB", "TB"];

export function formatBytes(n: number | null | undefined): string {
  if (n == null) return "—";
  let v = n;
  let i = 0;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  return `${i === 0 ? v : v.toFixed(v < 10 ? 2 : 1)} ${UNITS[i]}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export type IncidentDateFields = {
  incidentDatePublished: string | null;
  incidentDate: string | null;
  incidentYear: number | null;
  incidentDateStatus: "ok" | "pivot_fixed" | "corrected" | "partial" | "free_text" | "none";
};

export function formatIncidentDate(r: IncidentDateFields): string {
  switch (r.incidentDateStatus) {
    case "ok":
    case "partial":
      return r.incidentDate ?? "—";
    case "pivot_fixed":
      return `${r.incidentDate} (published as ${r.incidentDatePublished?.slice(0, 4)}, corrected to ${r.incidentYear})`;
    case "corrected":
      return `${r.incidentDate} (published as ${r.incidentDatePublished}, corrected)`;
    case "free_text":
      return r.incidentDatePublished ?? "—";
    case "none":
      return r.incidentDatePublished && r.incidentDatePublished !== "N/A" ? r.incidentDatePublished : "not stated";
  }
}

// Ledger cells: corrected dates get a marker; the full wording goes in the title attribute.
export function formatIncidentDateShort(r: IncidentDateFields): string {
  if (r.incidentDateStatus === "pivot_fixed" || r.incidentDateStatus === "corrected") return `${r.incidentDate} *`;
  return formatIncidentDate(r);
}

export function pad2(n: number | null | undefined): string {
  return n == null ? "--" : String(n).padStart(2, "0");
}
