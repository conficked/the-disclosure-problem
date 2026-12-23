export const SITE_NAME = "the disclosure problem";
export const SITE_URL = "https://thedisclosureproblem.com";
export const SITE_DESCRIPTION =
  "A searchable archive of official UFO and UAP records from the Pentagon, AARO, the National Archives, Project Blue Book, the CIA, the FBI and foreign governments, with a board that checks whistleblower and official claims against the evidence.";

// Required before the launch gate: AI summaries auto-publish and must carry a working error-report link.
export const CONTACT_EMAIL = "contact@thedisclosureproblem.com";
export const REPORT_ERROR_URL: string | null = `mailto:${CONTACT_EMAIL}`;

export const VERDICTS = {
  corroborated: { glyph: "[✓]", label: "corroborated", definition: "Independent primary evidence supports the specific claim." },
  contradicted: { glyph: "[✗]", label: "contradicted", definition: "Primary evidence or an official finding conflicts with the claim." },
  unverified: { glyph: "[?]", label: "unverified", definition: "Insufficient public evidence to test the claim." },
  unfalsifiable: { glyph: "[~]", label: "unfalsifiable", definition: "Framed so that public evidence cannot test it." },
} as const;

export type Verdict = keyof typeof VERDICTS;

// Verdicts for the site's own physics breakdowns. Kept apart from claim verdicts and official findings.
export const BREAKDOWN_VERDICTS = {
  fits_mundane: { glyph: "[o]", label: "fits a mundane object", definition: "The measured inputs fit an ordinary object or effect. Identity may still be unknown." },
  does_not_fit: { glyph: "[!]", label: "doesn't fit a mundane object", definition: "No ordinary object fits the measured inputs within their error bars." },
  not_enough_data: { glyph: "[ ]", label: "not enough data", definition: "The inputs that would decide it are not in the video or the record." },
} as const;

export const EVIDENCE_LABELS: Record<string, string> = {
  has_evidence: "has evidence rows",
  contextual_only: "context only",
  none: "no evidence rows yet",
};

export const NAV = [
  { href: "/releases", label: "releases" },
  { href: "/records", label: "records" },
  { href: "/videos", label: "videos" },
  { href: "/cases", label: "cases" },
  { href: "/claims", label: "claims" },
  { href: "/people", label: "people" },
  { href: "/hearings", label: "hearings" },
  { href: "/findings", label: "findings" },
  { href: "/about/method", label: "method" },
] as const;

// Official releases archived alongside the PURSUE tranches. Records in a collection have no tranche.
// `held`: catalogue-only collections, whose files stay with that archive. `dated`: the date is the document's, not an incident's.
export const COLLECTIONS: Record<string, { label: string; short: string; held?: string; heldLink?: string; dated?: boolean }> = {
  "navy-2020": { label: "2020 Navy videos (Department of Defense, April 27, 2020)", short: "navy 2020" },
  foia: { label: "FOIA releases (Defense Department and Department of Energy records released to requesters)", short: "foia" },
  "osd-js-foia": { label: "OSD/JS FOIA reading room: DoD UFO and UAP records", short: "osd/js foia", dated: true },
  "faa-uap": { label: "FAA: UAP reporting notices, air traffic orders and AIM updates", short: "faa uap", dated: true },
  "nasa-uap": { label: "NASA: UAP Independent Study Team records and historical UFO information sheet", short: "nasa uap", dated: true },
  "outside-official": { label: "Footage published outside official channels (not a government release)", short: "unofficial" },
  "nara-rg615": { label: "National Archives UAP Records Collection (Record Group 615)", short: "nara rg 615", dated: true },
  "cia-ufo": { label: "CIA FOIA reading room: UFOs: Fact or Fiction?", short: "cia ufo", dated: true },
  "dia-aawsap": { label: "DIA FOIA reading room: AAWSAP and AATIP records", short: "dia aawsap", dated: true },
  "fbi-vault": { label: "FBI Vault: the FBI's UFO file and Project Blue Book file", short: "fbi vault" },
  "congress-hearings": { label: "U.S. congressional hearings on UAP: full transcripts", short: "hearings", dated: true },
  "official-reports": { label: "Official reports: Condon study, NAS review, Roswell report, ONR/Halt documents and DoD IG evaluation", short: "reports", dated: true },
  "nsa-ufo": { label: "NSA declassified UFO documents not in the National Archives' copy", short: "nsa ufo", dated: true },
  "aaro": { label: "AARO: documents and videos published by the All-domain Anomaly Resolution Office", short: "aaro", dated: true },
  "archives-nz": {
    label: "Archives New Zealand: government UFO files (CC BY 2.0)", short: "archives nz", dated: true,
    held: "this file is held at Archives New Zealand and is not copied here: it has not been digitised, or access to it is restricted.",
    heldLink: "Archives NZ catalogue entry",
  },
  "nzdf-ufo": { label: "New Zealand Defence Force: UFO files released in 2010 (redacted copies)", short: "nzdf ufo", dated: true, heldLink: "Internet Archive item" },
  "congress-uap": { label: "U.S. Congress: members' UAP letters and statements, and documents they released", short: "congress uap", dated: true },
  "other-gov-uap": { label: "Other governments: UAP reports, FOI answers and rulings (Canada, UK, Australia, Denmark)", short: "other govts", dated: true },
  "us-law": { label: "U.S. law: UAP sections of the National Defense Authorization Acts", short: "us law", dated: true },
  "japan-diet": { label: "Japan's National Diet: UFO and UAP questions and answers in the official minutes (in Japanese)", short: "japan diet", dated: true },
  "congress-record": { label: "Congressional Record: floor statements, amendments and explanatory statements on UAP", short: "cong. record", dated: true },
  "uk-hansard": { label: "UK Parliament: debates, written answers and written questions on UFOs, from Hansard (Open Parliament Licence)", short: "uk hansard", dated: true },
  "ca-hansard": { label: "Canada's House of Commons: written questions on UAP, from the official Hansard", short: "canada hansard", dated: true },
  "ca-committees": { label: "Canada's House of Commons committees: evidence on the February 2023 high-altitude objects", short: "canada committees", dated: true },
  "eu-parliament": { label: "European Parliament: written questions on UFOs and UAP, with the Commission's or Council's answers", short: "eu parliament", dated: true },
  "germany-bundestag": { label: "Germany's Bundestag: questions, answers and reports on UFOs and UAP, in German", short: "bundestag", dated: true },
  "ireland-oireachtas": { label: "Ireland's Dáil Éireann: written answers on UFOs and UAP, from the Official Report (CC BY 4.0)", short: "oireachtas", dated: true },
  "chile-sefaa": { label: "Chile: case files of the civil aviation authority's anomalous aerial phenomena section (DGAC SEFAA, formerly CEFAA), in Spanish", short: "chile sefaa", dated: true },
  "argentina-ciae": { label: "Argentina: the Air Force's yearly UAP case reports (CEFAe, now CIAE), in Spanish (CC BY 4.0)", short: "argentina ciae", dated: true },
  "italy-am": { label: "Italy: the Air Force's UFO sighting reports, 1972 to now, in Italian", short: "italy am", dated: true },
  "denmark-flyvevaabnet": { label: "Denmark: the Air Force's UFO archive, released 2009, in Danish", short: "denmark", dated: true },
  "spain-ea": { label: "Spain: the Air Force's declassified UFO files (expedientes OVNI), in Spanish", short: "spain ea", dated: true },
  "nrc-uas": { label: "U.S. Nuclear Regulatory Commission: drone sightings over licensed nuclear facilities", short: "nrc", dated: true },
  "uk-mod": {
    label: "UK National Archives UFO files (Ministry of Defence and Air Ministry)", short: "uk mod", dated: true,
    held: "this file is held at The National Archives (UK) and is not copied here, because TNA's terms don't allow its scans to be republished.", heldLink: "catalogue entry",
  },
  "ca-lac": {
    label: "Library and Archives Canada UFO files (from LAC's 2005 exhibit)", short: "canada lac",
    held: "this document is held at Library and Archives Canada and is not copied here.",
    heldLink: "archived copy of LAC's exhibit page",
  },
  "nara-uap": {
    label: "National Archives: other UFO records (Air Force investigations, Roswell report files, films, photographs, presidential libraries)", short: "nara ufo", dated: true,
    held: "this record is listed here from the National Archives catalog; its scans are on the National Archives site and are not copied here.",
    heldLink: "National Archives catalog entry",
  },
  "usaf-bluebook": {
    label: "Project Blue Book (U.S. Air Force, 1947–1969; National Archives Record Group 341)", short: "blue book",
    held: "this Project Blue Book file is listed here from the National Archives catalog; its page scans are on the National Archives site and are not copied here yet.",
    heldLink: "National Archives catalog entry",
  },
};
