import { getDb } from "@/db/client";
import { NAV, SITE_NAME } from "@/lib/config";
import { totalRecords } from "@/lib/queries/records";
import { NavLink } from "./NavLink";

export async function SiteHeader() {
  const n = await totalRecords(getDb());
  return (
    <header className="top">
      <div className="top-bar">
        <div className="top-brand">
          <a className="mark" href="/">{SITE_NAME}</a>
          <a className="nav-random nav-random-mobile" href="/random">random ↻</a>
        </div>
        <form className="top-search" action="/search" role="search">
          <span aria-hidden="true">›</span>
          <input
            name="q"
            aria-label="Search the archive"
            placeholder={n ? `search ${n.toLocaleString("en-US")} records` : "search the archive"}
          />
        </form>
      </div>
      <nav className="top-nav" aria-label="Main">
        <div className="top-nav-links">
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href}>{item.label}</NavLink>
          ))}
        </div>
        <a className="nav-random nav-random-desktop" href="/random">random ↻</a>
      </nav>
    </header>
  );
}
