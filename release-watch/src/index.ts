// Weekly check for new official UAP releases. Lists what is new and emails it; downloads nothing.
//   NARA     catalog items in Record Group 615
//   AARO     PDFs and videos under aaro.mil/Portals/136/, seen through Internet Archive captures
//            (aaro.mil and war.gov refuse automated requests)
//   war.gov  files under war.gov/medialink/ufo/, also through captures
// Every item ever observed is kept in KV ("seen"), so each run reports only what appeared since the last.
// The first run records a baseline and reports its size instead of listing everything.

interface Env {
  STATE: KVNamespace;
  EMAIL: { send(m: { from: string | { email: string; name: string }; to: string; subject: string; text: string }): Promise<{ messageId: string }> };
  WATCH_FROM: string;
  WATCH_TO: string;
}

type Item = { key: string; title: string; url: string; note: string };

const UA = "UAP-records-archive/1.0 (research compilation)";
const FILES = /\.(pdf|mp4|mov|m4v|wav|mp3|zip)$/i;

async function getJson(url: string): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (!r.ok) throw new Error(`${r.status} ${r.statusText} from ${new URL(url).host}`);
      const body = await r.text();
      return body ? JSON.parse(body) : [];
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise((ok) => setTimeout(ok, 15000 * (attempt + 1)));
    }
  }
}

function norm(url: string): string {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return url.trim().toLowerCase();
  }
  let path = u.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {}
  return (u.hostname.replace(/^www\./, "").replace(/\.$/, "") + path).toLowerCase();
}

async function nara(): Promise<Item[]> {
  const out: Item[] = [];
  for (let page = 1; ; page++) {
    const q = new URLSearchParams({ q: "*", recordGroupNumber: "615", limit: "100", page: String(page) });
    const hits = (await getJson(`https://catalog.archives.gov/proxy/records/search?${q}`)).body.hits.hits;
    if (!hits.length) return out;
    for (const h of hits) {
      const rec = h._source?.record ?? {};
      out.push({
        key: `nara:${h._id}`,
        title: rec.title ?? "(untitled)",
        url: `https://catalog.archives.gov/id/${h._id}`,
        note: `${(rec.digitalObjects ?? []).length} files`,
      });
    }
  }
}

async function captured(prefix: string): Promise<Item[]> {
  const q = new URLSearchParams({ url: prefix, output: "json", filter: "statuscode:200", collapse: "urlkey", fl: "original,timestamp" });
  const rows: [string, string][] = (await getJson(`https://web.archive.org/cdx/search/cdx?${q}`)).slice(1);
  const out = new Map<string, Item>();
  for (const [original, ts] of rows) {
    const n = norm(original);
    if (!FILES.test(n) || out.has(n)) continue;
    const clean = original.split("?")[0];
    let title = clean.slice(clean.lastIndexOf("/") + 1);
    try {
      title = decodeURIComponent(title);
    } catch {}
    out.set(n, { key: `url:${n}`, title, url: clean, note: `first captured ${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}` });
  }
  return [...out.values()];
}

async function run(env: Env) {
  const today = new Date().toISOString().slice(0, 10);
  const stored = await env.STATE.get<string[]>("seen", "json");
  const seen = new Set(stored ?? []);
  const sources: [string, () => Promise<Item[]>][] = [
    ["NARA Record Group 615", nara],
    ["AARO", () => captured("aaro.mil/Portals/136/*")],
    ["war.gov UFO releases", () => captured("war.gov/medialink/ufo/*")],
  ];
  const lines: string[] = [];
  const errors: string[] = [];
  let fresh = 0;
  let observed = 0;
  for (const [name, fn] of sources) {
    try {
      const items = await fn();
      observed += items.length;
      const now = items.filter((i) => !seen.has(i.key));
      fresh += now.length;
      if (now.length) {
        lines.push(`${name}: ${now.length} new`, ...now.map((i) => `- ${i.title} (${i.note})\n  ${i.url}`), "");
      }
      for (const i of items) seen.add(i.key);
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await env.STATE.put("seen", JSON.stringify([...seen].sort()));
  await env.STATE.put("last_run", JSON.stringify({ date: today, new: stored ? fresh : 0, observed, errors }));

  let subject: string;
  let text: string;
  if (!stored) {
    subject = `UAP release watch: baseline recorded (${observed} items)`;
    text = `First run. Recorded ${observed} items already published, so later reports list only what appears after ${today}.`;
  } else if (fresh || errors.length) {
    subject = `UAP release watch: ${fresh} new item${fresh === 1 ? "" : "s"}${errors.length ? `, ${errors.length} error(s)` : ""}`;
    text = lines.join("\n");
  } else {
    return;
  }
  if (errors.length) text += `\n\nErrors:\n${errors.map((e) => `- ${e}`).join("\n")}`;
  text += "\n\nNothing has been downloaded. Ask before ingesting any of these.";
  await env.STATE.put(`report:${today}`, `${subject}\n\n${text}`, { expirationTtl: 400 * 86400 });
  await env.EMAIL.send({ from: { email: env.WATCH_FROM, name: "UAP release watch" }, to: env.WATCH_TO, subject, text });
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env));
  },
} satisfies ExportedHandler<Env>;
