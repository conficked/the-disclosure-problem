import { withParam, type SearchParams } from "@/lib/params";

export type FacetOption = { value: string | number; label?: string; n?: number };

export function Facet({ name, label, options, sp, path, allLabel = "all" }: {
  name: string;
  allLabel?: string;
  label: string;
  options: FacetOption[];
  sp: SearchParams;
  path: string;
}) {
  const current = sp[name];
  const cur = Array.isArray(current) ? current[0] : current;
  return (
    <div className="facet">
      <span className="facet-label">{label}</span>
      <a href={withParam(sp, name, undefined, path)} aria-current={cur == null ? "true" : undefined}>[ {allLabel} ]</a>
      {options.map((o) => (
        <a key={String(o.value)} href={withParam(sp, name, o.value, path)} aria-current={cur === String(o.value) ? "true" : undefined}>
          {o.label ?? String(o.value)}{o.n != null ? <span className="n"> {o.n}</span> : null}
        </a>
      ))}
    </div>
  );
}

export function Pager({ page, pages, sp, path, total, noun }: {
  page: number;
  pages: number;
  sp: SearchParams;
  path: string;
  total: number;
  noun: string;
}) {
  return (
    <nav className="pages" aria-label="Pages">
      <span className="dim">{total} {noun} · page {page} of {pages}</span>
      {page > 1 ? <a href={withParam(sp, "page", page > 2 ? page - 1 : undefined, path)}>[ prev ]</a> : null}
      {page < pages ? <a href={withParam(sp, "page", page + 1, path)}>[ next ]</a> : null}
    </nav>
  );
}
