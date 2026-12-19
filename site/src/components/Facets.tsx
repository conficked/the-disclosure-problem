import { withParam, type SearchParams } from "@/lib/params";

export type FacetOption = { value: string | number; label?: string; n?: number };
export type FacetDef = { name: string; label: string; options: FacetOption[]; cap?: number };

const CAP = 6;

function current(sp: SearchParams, name: string) {
  const v = sp[name];
  return Array.isArray(v) ? v[0] : v;
}

function relFor(href: string) {
  return href.includes("?") ? "nofollow" : undefined;
}

function Option({ o, name, sp, path }: { o: FacetOption; name: string; sp: SearchParams; path: string }) {
  const href = withParam(sp, name, o.value, path);
  return (
    <a href={href} rel={relFor(href)} aria-current={current(sp, name) === String(o.value) ? "true" : undefined}>
      {o.label ?? String(o.value)}{o.n != null ? <span className="n"> {o.n}</span> : null}
    </a>
  );
}

// Long option lists show the first few and fold the rest, unless the selected option is among them.
export function Facet({ name, label, options, sp, path, allLabel = "all", cap = CAP }: FacetDef & { sp: SearchParams; path: string; allLabel?: string }) {
  const cur = current(sp, name);
  const folded = options.length > cap + 1 ? options.slice(cap - 1) : [];
  const shown = folded.length ? options.slice(0, cap - 1) : options;
  const allHref = withParam(sp, name, undefined, path);
  return (
    <div className="facet">
      <span className="facet-label">{label}</span>
      <div className="facet-opts">
        <a href={allHref} rel={relFor(allHref)} aria-current={cur == null ? "true" : undefined}>[ {allLabel} ]</a>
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
  const sortDefaultHref = withParam(sp, "sort", undefined, path);
  const clear = sortCur ? withParam({}, "sort", sortCur, path) : path;
  return (
    <div className="filterbar">
      <div className="fb-line">
        <span className="fb-count">{total} {noun}</span>
        {sort ? (
          <span className="fb-sort">
            <span className="dim">sort</span>
            <a href={sortDefaultHref} rel={relFor(sortDefaultHref)} aria-current={sortCur == null ? "true" : undefined}>{sortDefault}</a>
            {sort.map((o) => <Option key={String(o.value)} o={o} name="sort" sp={sp} path={path} />)}
          </span>
        ) : null}
      </div>
      {active.length ? (
        <div className="fb-line fb-active">
          {active.map((a) => {
            const href = withParam(sp, a.name, undefined, path);
            return <a key={a.name} href={href} rel={relFor(href)} aria-label={`remove ${a.facet} ${a.label}`}><span className="dim">{a.facet}</span> {a.label} ×</a>;
          })}
          <a href={clear} rel={relFor(clear)} className="dim">[ clear all ]</a>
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
  const prevHref = page > 1 ? withParam(sp, "page", page > 2 ? page - 1 : undefined, path) : null;
  const nextHref = page < pages ? withParam(sp, "page", page + 1, path) : null;
  return (
    <nav className="pages" aria-label="Pages">
      <span className="dim">{total} {noun} · page {page} of {pages}</span>
      {prevHref ? <a href={prevHref} rel={relFor(prevHref)}>[ prev ]</a> : null}
      {nextHref ? <a href={nextHref} rel={relFor(nextHref)}>[ next ]</a> : null}
    </nav>
  );
}
