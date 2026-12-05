// Bot bursts of thousands of list-page requests a minute overload D1, so list data is
// held per isolate and in the colo's Cache API for a few minutes. Data only changes on deploy.
const TTL = 300;
const mem = new Map<string, { at: number; value: unknown }>();

export async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < TTL * 1000) return hit.value as T;
  const url = `https://data-cache.thedisclosureproblem.com/${encodeURIComponent(key)}`;
  const edge = typeof caches === "undefined" ? null : (caches as unknown as { default: Cache }).default;
  const res = edge ? await edge.match(url).catch(() => undefined) : undefined;
  let value: T;
  if (res) {
    value = (await res.json()) as T;
  } else {
    value = await load();
    await edge?.put(url, new Response(JSON.stringify(value), { headers: { "cache-control": `max-age=${TTL}` } })).catch(() => {});
  }
  if (mem.size > 500) mem.clear();
  mem.set(key, { at: Date.now(), value });
  return value;
}
