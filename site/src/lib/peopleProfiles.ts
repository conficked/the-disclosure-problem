import rawProfiles from "./peopleProfiles.generated.json";

export type PersonPortrait = {
  src: string;
  license: string | null;
  credit: string | null;
  sourceUrl: string | null;
  spriteIndex?: number;
};

export type PersonMonetization = {
  status: string;
  summary: string | null;
  publicFilings: {
    filing: string;
    entity: string;
    period: string;
    amount: string;
    detail: string;
    source: string | null;
  }[];
  revenueChannels: {
    category: string;
    item: string;
    period: string;
    detail: string;
    source: string | null;
  }[];
  notes: string | null;
};

export const MONETIZATION_STATUS_LABEL: Record<string, string> = {
  active_commercial: "commercial activity",
  partial_media: "media & publishing",
  nonprofit_salaried: "nonprofit / organizational",
  none_found: "none found",
};

export const CHANNEL_CATEGORY_LABEL: Record<string, string> = {
  book: "book",
  tv_film: "tv / film",
  podcast_media: "podcast / media",
  speaking: "speaking",
  subscription: "subscription",
  merch: "merch",
  company_venture: "venture",
  nonprofit_role: "nonprofit",
  consulting: "consulting",
  advertising: "advertising",
  donation: "donations",
  other_business: "other business",
};

export type PersonProfile = {
  personId: string;
  name: string;
  affiliation: string | null;
  roles: string | null;
  xHandle: string | null;
  primarySourceUrl: string | null;
  summary: string | null;
  lastResearched: string | null;
  born: string | null;
  website: string | null;
  portrait: PersonPortrait | null;
  education: { label: string; confidence: string | null }[];
  career: { date: string; text: string; notes: string | null }[];
  affiliations: string[];
  keyWorks: { year: string; title: string; kind: string | null }[];
  controversies: { title: string | null; detail: string; source: string | null }[];
  legal: { case: string; detail: string; source: string | null }[];
  monetization: PersonMonetization | null;
  sources: { title: string; url: string; kind: string | null; tier: number | null }[];
  openQuestions: string[];
  nameCollisions: string[];
};

const PROFILES = rawProfiles as Record<string, PersonProfile>;

export function getPersonProfile(personId: string): PersonProfile | null {
  return PROFILES[personId] ?? null;
}

export function personInitials(name: string): string {
  const parts = name
    .replace(/['"().]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function safeHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}
