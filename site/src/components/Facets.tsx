import { withParam, type SearchParams } from "@/lib/params";

export type FacetOption = { value: string | number; label?: string; n?: number };
export type FacetDef = { name: string; label: string; options: FacetOption[]; cap?: number };

const CAP = 6;

function current(sp: SearchParams, name: string) {
  const v = sp[name];
  return Array.isArray(v) ? v[0] : v;
}

function Option({ o, name, sp, path }: { o: FacetOption; name: string; sp: SearchParams; path: string }) {
  return (
    <a href={withParam(sp, name, o.value, path)} aria-current={current(sp, name) === String(o.value) ? "true" : undefined}>
      {o.label ?? String(o.value)}{o.n != null ? <span className="n"> {o.n}</span> : null}
    </a>
  );
}

// Long option lists show the first few and fold the rest, unless the selected option is among them.
export function Facet({ name, label, options, sp, path, allLabel = "all", cap = CAP }: FacetDef & { sp: SearchParams; path: string; allLabel?: string }) {
  const cur = current(sp, name);
  const folded = options.length > cap + 1 ? options.slice(cap - 1) : [];
  const shown = folded.length ? options.slice(0, cap - 1) : options;
  return (
    <div className="facet">
      <span className="facet-label">{label}</span>
      <div className="facet-opts">
        <a href={withParam(sp, name, undefined, path)} aria-current={cur == null ? "true" : undefined}>[ {allLabel} ]</a>
        {shown.map((o) => <Option key={String(o.value)} o={o} name={name} sp={sp} path={path} />)}
        {folded.length ? (
          <details className="facet-more" open={folded.some((o) => String(o.value) === cur) || undefined}>
            <summary>+ {folded.length} more</summary>
            <div className="facet-opts">{folded.map((o) => <Option key={String(o.value)} o={o} name={name} sp={sp} path={path} />)}</div>
          </details>
        ) : null}
      </div>
    </div>
  );
}

// The filters sit behind a toggle; the bar above them shows the count, the sort, and any filters in use.
export function FilterPanel({ sp, path, total, noun, sort, sortDefault, main, more = [] }: {
  sp: SearchParams;
  path: string;
  total: number;
  noun: string;
  sort?: FacetOption[];
  sortDefault?: string;
  main: FacetDef[];
  more?: FacetDef[];
}) {
  const active = [...main, ...more].flatMap((f) => {
    const cur = current(sp, f.name);
    if (cur == null) return [];
    const o = f.options.find((x) => String(x.value) === cur);
    return [{ name: f.name, facet: f.label, label: o?.label ?? cur }];
  });
  const sortCur = current(sp, "sort");
  const clear = sortCur ? withParam({}, "sort", sortCur, path) : path;
  return (
    <div className="filterbar">
      <div className="fb-line">
        <span className="fb-count">{total} {noun}</span>
        {sort ? (
          <span className="fb-sort">
            <span className="dim">sort</span>
            <a href={withParam(sp, "sort", undefined, path)} aria-current={sortCur == null ? "true" : undefined}>{sortDefault}</a>
            {sort.map((o) => <Option key={String(o.value)} o={o} name="sort" sp={sp} path={path} />)}
          </span>
        ) : null}
      </div>
      {active.length ? (
        <div className="fb-line fb-active">
          {active.map((a) => <a key={a.name} href={withParam(sp, a.name, undefined, path)} aria-label={`remove ${a.facet} ${a.label}`}><span className="dim">{a.facet}</span> {a.label} ×</a>)}
          <a href={clear} className="dim">[ clear all ]</a>
        </div>
      ) : null}
      <details className="filters">
        <summary>[ filter ]</summary>
        <div className="facets">
          {main.map((f) => <Facet key={f.name} {...f} sp={sp} path={path} />)}
          {more.length ? (
            <details className="more-filters" open={more.some((f) => current(sp, f.name) != null) || undefined}>
              <summary>more filters</summary>
              <div className="facets">{more.map((f) => <Facet key={f.name} {...f} sp={sp} path={path} />)}</div>
            </details>
          ) : null}
        </div>
      </details>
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
