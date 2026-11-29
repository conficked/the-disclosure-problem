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
  incidentDateStatus: "ok" | "pivot_fixed" | "corrected" | "partial" | "free_text" | "stated" | "document" | "estimated" | "none";
};

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatCount(n)} ${n === 1 ? one : many}`;
}

export function formatIncidentDate(r: IncidentDateFields): string {
  switch (r.incidentDateStatus) {
    case "ok":
    case "partial":
      return r.incidentDate ?? "—";
    case "pivot_fixed":
      return `${r.incidentDate} (published as ${r.incidentDatePublished?.slice(0, 4)}, corrected to ${r.incidentYear})`;
    case "corrected":
      return `${r.incidentDate} (published as ${r.incidentDatePublished}, corrected)`;
    case "stated":
      return `${r.incidentDate} (from the record's title or description; no published incident date)`;
    case "document":
      return `${r.incidentDate} (when the document was written, not the date of any incident it describes)`;
    case "estimated":
      return `${r.incidentYear} (estimated: the National Archives files Blue Book cases by date, and the files either side are from ${r.incidentYear})`;
    case "free_text":
      return r.incidentDatePublished ?? "—";
    case "none":
      return r.incidentDatePublished && r.incidentDatePublished !== "N/A" ? r.incidentDatePublished : "not stated";
  }
}

// Ledger cells: corrected dates get a marker; the full wording goes in the title attribute.
export function formatIncidentDateShort(r: IncidentDateFields): string {
  if (r.incidentDateStatus === "pivot_fixed" || r.incidentDateStatus === "corrected") return `${r.incidentDate} *`;
  if (r.incidentDateStatus === "stated") return r.incidentDate ?? "—";
  if (r.incidentDateStatus === "document") return `${r.incidentDate} doc`;
  if (r.incidentDateStatus === "estimated") return `c. ${r.incidentYear}`;
  return formatIncidentDate(r);
}

export function pad2(n: number | null | undefined): string {
  return n == null ? "--" : String(n).padStart(2, "0");
}

// A full stop after an initialism (U.S., D.C.) or a short title (Dr., Lt.) does not end a sentence.
const ABBREV = /(?:^|[\s("“])(?:(?:[A-Za-z]\.){2,}|[A-Z]\.|(?:Mr|Mrs|Ms|Dr|St|No|Jr|Sr|Lt|Col|Gen|Capt|Sgt|Cmdr|Adm|vs|etc)\.)$/;

function sentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (const m of text.matchAll(/[.!?]+["'”’)\]]*(?=\s|$)/g)) {
    const end = m.index + m[0].length;
    if (m[0].startsWith(".") && ABBREV.test(text.slice(start, m.index + 1))) continue;
    out.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) out.push(text.slice(start));
  return out;
}

// Whole sentences up to roughly `max` characters; one long sentence is cut at a word.
export function excerpt(text: string, max = 340): string {
  let out = "";
  for (const s of sentences(text)) {
    if (out && (out + s).length > max) break;
    out += s;
  }
  out = out.trim();
  if (out.length <= max) return out;
  return `${out.slice(0, out.lastIndexOf(" ", max))}…`;
}

// Same words in the same order, ignoring case, punctuation, quote style and spacing.
export function sameWords(a: string | null | undefined, b: string | null | undefined): boolean {
  const words = (s: string | null | undefined) => (s ?? "").toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? "";
  return words(a) === words(b);
}
