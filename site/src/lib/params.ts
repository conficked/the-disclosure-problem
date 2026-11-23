export type SearchParams = Record<string, string | string[] | undefined>;

export function one(sp: SearchParams, key: string): string | undefined {
  const v = sp[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.length <= 200 ? s : undefined;
}

export function int(sp: SearchParams, key: string): number | undefined {
  const s = one(sp, key);
  if (!s || !/^\d{1,6}$/.test(s)) return undefined;
  return Number(s);
}

export function bool(sp: SearchParams, key: string): boolean | undefined {
  const s = one(sp, key);
  return s === "1" ? true : s === "0" ? false : undefined;
}

export function oneOf<T extends string>(sp: SearchParams, key: string, values: readonly T[]): T | undefined {
  const s = one(sp, key);
  return values.includes(s as T) ? (s as T) : undefined;
}

// Builds a query string from the current params with one key changed; undefined removes it and resets paging.
export function withParam(sp: SearchParams, key: string, value: string | number | undefined, path: string): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (s != null && k !== key && k !== "page") q.set(k, s);
  }
  if (value != null && value !== "") q.set(key, String(value));
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}
