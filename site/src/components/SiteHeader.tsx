import { NAV, SITE_NAME } from "@/lib/config";

export function SiteHeader() {
  return (
    <header className="top">
      <a className="mark" href="/">{SITE_NAME}</a>
      <nav aria-label="Main">
        {NAV.map((n) => (
          <a key={n.href} href={n.href}>{n.label}</a>
        ))}
        <a href="/random">[ random ]</a>
      </nav>
      <form action="/search" role="search">
        <input name="q" aria-label="Search" placeholder="search" />
      </form>
    </header>
  );
}
