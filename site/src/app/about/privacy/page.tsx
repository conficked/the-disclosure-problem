import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/config";

export const metadata: Metadata = pageMeta("privacy", "/about/privacy", "the disclosure problem has no accounts, no ads and no cookies; it counts page views with Cloudflare Web Analytics.");

export default function PrivacyPage() {
  return (
    <main>
      <h1 className="page-h">privacy</h1>
      <div className="method">
        <p>{SITE_NAME} has no accounts, no ads and no cookies, and stores nothing in your browser.</p>
        <p>the site runs Cloudflare Web Analytics, which counts page views, referring sites, countries, browsers and page load times. it sets no cookies, uses no local storage, and does not follow you to other sites. see <a href="https://www.cloudflare.com/web-analytics/" rel="noreferrer">Cloudflare Web Analytics</a>.</p>
        <p>the site is served by Cloudflare, which sees each visitor&apos;s IP address in order to deliver pages and to limit how fast any one address can request them. its handling is covered by <a href="https://www.cloudflare.com/privacypolicy/" rel="noreferrer">Cloudflare&apos;s privacy policy</a>.</p>
        <p>the site&apos;s typeface loads from Google Fonts, so your browser also requests it from Google.</p>
        <p>email sent to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> is read by the person who runs the site, and is used only to reply and to fix the record.</p>
      </div>
    </main>
  );
}
