import { CONTACT_EMAIL } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="foot">
      <div>primary records first. a sworn statement is still a claim.</div>
      <div className="foot-links">
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <a href="/about/method">method and disclosures</a>
        <a href="/about/privacy">privacy</a>
      </div>
    </footer>
  );
}
