import { CONTACT_EMAIL } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="foot">
      <div>an independent research project</div>
      <div className="foot-links">
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <a href="/about/method">method and disclosures</a>
        <a href="/about/api">api &amp; mcp</a>
        <a href="/rss.xml">rss</a>
        <a href="/about/privacy">privacy</a>
      </div>
    </footer>
  );
}
