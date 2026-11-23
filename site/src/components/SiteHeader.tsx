import { NAV, SITE_NAME } from "@/lib/config";
import { NavLink } from "./NavLink";

export function SiteHeader() {
  return (
    <header className="top">
      <a className="mark" href="/">{SITE_NAME}</a>
      <nav aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.href} href={n.href}>{n.label}</NavLink>
        ))}
        <a href="/random">[ random ]</a>
      </nav>
      <form action="/search" role="search">
        <input name="q" aria-label="Search" placeholder="search" />
      </form>
    </header>
  );
}
