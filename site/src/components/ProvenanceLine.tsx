import { formatBytes } from "@/lib/format";

const SOURCE: Record<string, string> = {
  wayback: "fetched from a Wayback Machine snapshot of the official URL (size-matched)",
  dvids: "fetched from DVIDS, the Defense Department's media distribution service",
  "already-local": "copied from the original official download",
  missing: "no copy archived yet",
  "war.gov": "downloaded from war.gov in a regular browser session",
  "war.gov-bundle": "extracted from the official war.gov release bundle",
  "navair-foia": "downloaded from the NAVAIR FOIA reading room, the Navy's official posting",
  "foia-blackvault": "a Defense Department FOIA release, copied from The Black Vault, the requester's published archive; no official reading-room copy could be reached",
  "foia-liberationtimes": "an Army FOIA release, copied from Liberation Times, which published the requester's copy with the requester's home address masked; the Army has posted no reading-room copy",
  "nara-catalog": "downloaded from the National Archives catalog, the official posting of Record Group 615",
  "cia-wayback": "fetched from an Internet Archive capture of the CIA reading room's own file, matched to the CIA's listed size and page count and to the capture's checksum, because cia.gov blocks automated downloads",
  "dia-wayback": "fetched from an Internet Archive capture of the DIA reading room's own file, matched to the capture's checksum and checked against the DIA's title, because dia.mil blocks automated downloads",
  "fbi-wayback": "fetched from an Internet Archive capture of the FBI Vault's own file, matched to the capture's checksum, because vault.fbi.gov blocks automated downloads",
  govinfo: "the section's text, taken from the official copy of the law on govinfo.gov (U.S. Government Publishing Office)",
  "govinfo-crec": "the full text of this item, from the Congressional Record on govinfo.gov (U.S. Government Publishing Office)",
  "ndl-kokkai": "the passages on UFOs and UAP from the official minutes, through the National Diet Library's minutes API, in the original Japanese; [\u2026] marks speeches left out. Statements made in public in the Diet may be reused under art. 40 of Japan's Copyright Act",
  "govinfo-crec-excerpt": "the passages on UAP from this item, from the Congressional Record on govinfo.gov (U.S. Government Publishing Office); [\u2026] marks text left out",
  "uk-hansard": "the full text of this item from Hansard, the official report of the UK Parliament, through Parliament's APIs. Contains Parliamentary information licensed under the Open Parliament Licence v3.0",
  "uk-hansard-excerpt": "the passages on UFOs from this item in Hansard, the official report of the UK Parliament, through Parliament's APIs; [\u2026] marks speeches left out. Contains Parliamentary information licensed under the Open Parliament Licence v3.0",
  "europarl": "the question and answer documents as published by the European Parliament on europarl.europa.eu, copied byte for byte; reuse is authorised provided the entire item is reproduced and the source is acknowledged",
  "bundestag-dip": "the document as published by the German Bundestag in its documentation system (DIP), copied byte for byte; Bundestag papers are official works without copyright (§ 5 UrhG) and may not be altered",
  "oireachtas": "the written question and answer from the Official Report of Dáil Éireann, taken from the Oireachtas open data XML and kept as plain text. Contains Oireachtas information licensed under the Oireachtas (Open Data) PSI Licence",
  "ca-hansard": "the written question and answer from the House of Commons Debates (Hansard) on ourcommons.ca, reproduced under the Speaker's permission for accurate, non-commercial reproduction; this is not the official version",
  "ca-committee": "the evidence of a House of Commons committee meeting on ourcommons.ca, reproduced under the Speaker's permission for accurate, non-commercial reproduction; this is not the official version",
  "ca-committee-excerpt": "excerpts from the evidence of a House of Commons committee meeting on ourcommons.ca, with omissions marked […], reproduced under the Speaker's permission for accurate, non-commercial reproduction; this is not the official version",
  "dgac-sefaa": "saved from SEFAA's site (Chile's DGAC) in a normal browser session, unchanged. DGAC allows reuse with credit: Fuente: Dirección General de Aeronáutica Civil, www.dgac.gob.cl",
  "argentina-gob": "saved from argentina.gob.ar in a normal browser session, unchanged; published under Creative Commons Attribution 4.0",
  "nrc-adams": "saved from the NRC's ADAMS document library in a normal browser session, unchanged; a U.S. government work",
  "aeronautica-difesa": "downloaded from the Italian Air Force's site, aeronautica.difesa.it, unchanged",
  "forsvaret-dk": "downloaded from the Danish Defence site, forsvaret.dk, unchanged",
  "defensa-bvd-wayback": "fetched from an Internet Archive capture of the Spanish Defence Ministry's virtual library's own download, while the library is offline; the library marks these files Public Domain",
  "internet-archive-nzdf": "a redacted copy from the New Zealand Defence Force's 2010 release to public libraries, scanned by a third party and posted on the Internet Archive (item NewZealandUFO); matched to the item's size and MD5. Crown copyright",
  "osd-js-foia-wayback": "fetched from an Internet Archive capture of the OSD and Joint Staff FOIA reading room's own file, unchanged, because esd.whs.mil blocks automated downloads",
  "nsa-wayback": "fetched from an Internet Archive capture of NSA's own file (on nsa.gov or media.defense.gov), unchanged, because those sites refuse automated downloads",
  "dgac-sefaa-download": "downloaded from SEFAA's site (Chile's DGAC), unchanged. DGAC allows reuse with credit: Fuente: Dirección General de Aeronáutica Civil, www.dgac.gob.cl",
  "house-gov": "downloaded from the House of Representatives' own site (oversight.house.gov or burlison.house.gov), unchanged; a U.S. government work",
  "house-gov-text": "the text of the member's press release on burlison.house.gov, kept as plain text; a U.S. government work",
  "ised-canada": "downloaded from ised-isde.canada.ca, unchanged. A copy of an official work published by the Government of Canada, reproduced for non-commercial use and not produced in affiliation with, or with the endorsement of, the Government of Canada",
  "ca-committee-minutes": "the minutes of a House of Commons committee meeting on ourcommons.ca, kept as plain text, reproduced under the Speaker's permission for accurate, non-commercial reproduction; this is not the official version",
  "onr-uk-text": "the text of the Office for Nuclear Regulation's FOI release page on onr.org.uk, kept as plain text. Contains public sector information licensed under the Open Government Licence v3.0",
  "gov-scot": "downloaded from gov.scot, unchanged. Contains public sector information licensed under the Open Government Licence v3.0",
  "uk-caselaw-text": "the text of the tribunal's decision from The National Archives' Find Case Law, kept as plain text; Open Justice Licence",
  "defence-au-wayback": "fetched from an Internet Archive capture of the Australian Department of Defence's own file on defence.gov.au, unchanged. © Commonwealth of Australia, Department of Defence; reproduced unaltered for non-commercial use",
  "youtube-publisher": "embedded from the publisher's own YouTube upload; not a government release, and not copied to this site",
};

// What the outside link is: the government's own posting, or wherever a non-official copy came from.
const LINK_LABEL: Record<string, string> = { "foia-blackvault": "copied from", "foia-liberationtimes": "copied from", "youtube-publisher": "original", "internet-archive-nzdf": "copied from" };

export function ProvenanceLine({ media }: {
  media: { filename: string; sourceKind: string | null; officialUrl: string | null; bytes: number | null; sha256: string | null; status: string };
}) {
  return (
    <div className="prov">
      <div className="prov-row"><span className="dim">file</span><span>{media.filename}{media.bytes != null ? <> · {formatBytes(media.bytes)}</> : null}</span></div>
      <div className="prov-row"><span className="dim">source</span><span>{SOURCE[media.sourceKind ?? ""] ?? media.sourceKind ?? "unknown"}</span></div>
      {media.officialUrl ? <div className="prov-row"><span className="dim">{LINK_LABEL[media.sourceKind ?? ""] ?? "official"}</span><span><a href={media.officialUrl} rel="noreferrer">{new URL(media.officialUrl).host}</a></span></div> : null}
      {media.sha256 ? <div className="prov-row"><span className="dim">sha256</span><span className="hash">{media.sha256}</span></div> : null}
    </div>
  );
}
