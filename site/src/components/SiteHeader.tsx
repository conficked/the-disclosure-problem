import { getDb } from "@/db/client";
import { NAV, SITE_NAME } from "@/lib/config";
import { totalRecords } from "@/lib/queries/records";
import { NavLink } from "./NavLink";

export async function SiteHeader() {
  const n = await totalRecords(getDb());
  return (
    <header className="top">
      <a className="mark" href="/">{SITE_NAME}</a>
      <nav aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.href} href={n.href}>{n.label}</NavLink>
        ))}
        <a href="/random">[ random ]</a>
      </nav>
      <form className="top-search" action="/search" role="search">
        <span aria-hidden="true">›</span>
        <input name="q" aria-label="Search the archive" placeholder={n ? `search ${n.toLocaleString("en-US")} records` : "search the archive"} />
      </form>
    </header>
  );
}
