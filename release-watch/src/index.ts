// Weekly check for new official UAP releases. Lists what is new and emails it; downloads nothing.
//   NARA     catalog items in Record Group 615
//   AARO     PDFs and videos under aaro.mil/Portals/136/, seen through Internet Archive captures
//            (aaro.mil and war.gov refuse automated requests)
//   war.gov  files under war.gov/medialink/ufo/, also through captures
//   Chile    SEFAA's case PDFs (DGAC), from its WordPress media list; new cases are posted monthly
//   Argentina and Italy  the PDFs linked from the Air Forces' UAP pages (yearly reports)
//   Spain    whether the Defence Ministry's virtual library is back from maintenance, so its UFO files can be fetched
// Every item ever observed is kept in KV, one key per source ("seen:<source>"), so each run reports only
// what appeared since. A source's first successful run records its baseline instead of listing everything,
// and a source that fails leaves its stored list untouched.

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
    // Without a sort the catalog repeats and skips items across pages.
    const q = new URLSearchParams({ q: "*", recordGroupNumber: "615", limit: "100", page: String(page), sort: "naId:asc" });
    const { hits: res } = (await getJson(`https://catalog.archives.gov/proxy/records/search?${q}`)).body;
    const hits = res.hits;
    if (!hits.length) {
      const unique = new Set(out.map((i) => i.key)).size;
      if (unique !== res.total.value) throw new Error(`catalog listed ${unique} of ${res.total.value} items`);
      return out;
    }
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

async function sefaa(): Promise<Item[]> {
  const out: Item[] = [];
  for (let page = 1; ; page++) {
    const q = new URLSearchParams({ mime_type: "application/pdf", per_page: "100", page: String(page), orderby: "id", order: "asc" });
    const r = await fetch(`https://sefaa.dgac.gob.cl/wp-json/wp/v2/media?${q}`, { headers: { "User-Agent": UA, Accept: "application/json" } });
    // WordPress answers 400 for a page past the end.
    if (r.status === 400 && page > 1) return out;
    if (!r.ok) throw new Error(`${r.status} ${r.statusText} from sefaa.dgac.gob.cl`);
    const rows: any[] = await r.json();
    for (const m of rows) {
      const url: string = m.source_url ?? m.guid?.rendered;
      out.push({ key: `url:${norm(url)}`, title: m.title?.rendered ?? url, url, note: `posted ${String(m.date).slice(0, 10)}` });
    }
    const total = Number(r.headers.get("X-WP-TotalPages") ?? 0);
    if (!rows.length || page >= total) return out;
  }
}

async function pdfLinks(page: string): Promise<Item[]> {
  const r = await fetch(page, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} from ${new URL(page).host}`);
  const html = await r.text();
  const out = new Map<string, Item>();
  for (const m of html.matchAll(/href="([^"]+\.pdf)"/gi)) {
    const url = new URL(m[1].replace(/&amp;/g, "&"), page).href;
    const n = norm(url);
    if (!out.has(n)) out.set(n, { key: `url:${n}`, title: decodeURIComponent(url.slice(url.lastIndexOf("/") + 1)), url, note: `linked from ${page}` });
  }
  if (!out.size) throw new Error(`no PDF links found on ${page}; the page layout may have changed`);
  return [...out.values()];
}

async function spainLibrary(): Promise<Item[]> {
  const url = "https://bibliotecavirtual.defensa.gob.es/BVMDefensa/exp_ovni/";
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  const html = r.ok ? await r.text() : "";
  // While down, every path answers with the same small maintenance page titled "Index".
  const down = !r.ok || (/<title>Index<\/title>/.test(html) && html.length < 5000);
  return down ? [] : [{ key: "spain:online", title: "Spain's Biblioteca Virtual de Defensa UFO collection is answering again: fetch the 62 missing dossiers", url, note: "was in maintenance since 2026-11-30" }];
}

async function run(env: Env) {
  const today = new Date().toISOString().slice(0, 10);
  const sources: [string, string, () => Promise<Item[]>][] = [
    ["nara", "NARA Record Group 615", nara],
    ["aaro", "AARO", () => captured("aaro.mil/Portals/136/*")],
    ["wargov", "war.gov UFO releases", () => captured("war.gov/medialink/ufo/*")],
    ["sefaa", "Chile SEFAA (DGAC) cases", sefaa],
    ["ciae", "Argentina CIAE reports", () => pdfLinks("https://www.argentina.gob.ar/fuerzaaerea/centro-de-identificacion-aeroespacial")],
    ["am", "Italy Aeronautica Militare UFO reports", () => pdfLinks("https://www.aeronautica.difesa.it/ovni/")],
    ["spainbvd", "Spain Defence library", spainLibrary],
  ];
  const lines: string[] = [];
  const baselines: string[] = [];
  const errors: string[] = [];
  let fresh = 0;
  for (const [id, name, fn] of sources) {
    try {
      const items = await fn();
      const stored = await env.STATE.get<string[]>(`seen:${id}`, "json");
      const seen = new Set(stored ?? []);
      if (!stored) {
        baselines.push(`${name}: baseline of ${items.length} items recorded`);
      } else {
        const now = items.filter((i) => !seen.has(i.key));
        fresh += now.length;
        if (now.length) lines.push(`${name}: ${now.length} new`, ...now.map((i) => `- ${i.title} (${i.note})\n  ${i.url}`), "");
      }
      for (const i of items) seen.add(i.key);
      await env.STATE.put(`seen:${id}`, JSON.stringify([...seen].sort()));
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await env.STATE.put("last_run", JSON.stringify({ date: today, new: fresh, baselines, errors }));
  if (!fresh && !baselines.length && !errors.length) return;

  const parts = [
    `${fresh} new item${fresh === 1 ? "" : "s"}`,
    ...(baselines.length ? [`${baselines.length} baseline${baselines.length === 1 ? "" : "s"}`] : []),
    ...(errors.length ? [`${errors.length} error${errors.length === 1 ? "" : "s"}`] : []),
  ];
  const subject = `UAP release watch: ${parts.join(", ")}`;
  let text = lines.join("\n");
  if (baselines.length) text += `${text ? "\n" : ""}${baselines.map((b) => `- ${b}`).join("\n")}\nLater reports list only what appears after ${today}.\n`;
  if (errors.length) text += `\nErrors (that source is checked again next week; nothing is lost):\n${errors.map((e) => `- ${e}`).join("\n")}\n`;
  text += "\nNothing has been downloaded. Ask before ingesting any of these.";
  await env.STATE.put(`report:${today}`, `${subject}\n\n${text}`, { expirationTtl: 400 * 86400 });
  await env.EMAIL.send({ from: { email: env.WATCH_FROM, name: "UAP release watch" }, to: env.WATCH_TO, subject, text });
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env));
  },
} satisfies ExportedHandler<Env>;
