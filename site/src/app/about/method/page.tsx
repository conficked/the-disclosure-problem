import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { count, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { summaries } from "@/db/schema";
import { CONTACT_EMAIL, EVIDENCE_LABELS, REPORT_ERROR_URL, SITE_NAME, VERDICTS } from "@/lib/config";
import { formatBytes, formatCount, plural } from "@/lib/format";
import { evidenceMix } from "@/lib/queries/claims";
import { getSiteMeta, mediaProvenance } from "@/lib/queries/releases";
import { OpenFromHash } from "@/components/OpenFromHash";

export const metadata: Metadata = pageMeta("method and disclosures", "/about/method", "how the disclosure problem collects, checks and labels UAP records and claims, and where it falls short.");

function Block({ n, title, id, open, children }: { n: number; title: string; id: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="block method-block" id={id} open={open}>
      <summary><h2 data-n={String(n).padStart(2, "0")}>{title}</h2></summary>
      <div className="method">{children}</div>
    </details>
  );
}

export default async function MethodPage() {
  const db = getDb();
  const [meta, provenance, evidence, [{ n: summaryCount }], listedOnly] = await Promise.all([
    getSiteMeta(db), mediaProvenance(db), evidenceMix(db), db.select({ n: count() }).from(summaries),
    db.all<{ collection: string; n: number }>(sql`SELECT collection, count(*) AS n FROM records r
      WHERE collection IN ('usaf-bluebook', 'archives-nz') AND NOT EXISTS (SELECT 1 FROM record_media m WHERE m.record_id = r.id) GROUP BY collection`),
  ]);
  // The ai-summaries section describes summaries the site shows, so it appears only once there are some.
  let blockN = 0;
  const next = () => ++blockN;
  const prov = Object.fromEntries(provenance.map((p) => [p.sourceKind ?? "unknown", p]));
  const ev = Object.fromEntries(evidence.map((e) => [e.state, e.n]));
  const unheld = Object.fromEntries(listedOnly.map((r) => [r.collection, r.n]));
  return (
    <main>
      <OpenFromHash />
      <h1 className="page-h">method and disclosures</h1>
      <p className="lede">how {SITE_NAME} collects, checks, and labels what it shows, and where it falls short. open any section.</p>

      <Block n={next()} title="why this exists" id="why" open>
        <p>this is a personal research project. the aim is to understand the complexities of UAP and work through the problems that come with disclosure. i'm not a fanatic, and i tend to be more of a skeptic on this topic overall.</p>
        <p>one problem i see with disclosure is that the information is spread out across a lot of different sources, and once something gets released, the commentators in this space put out their own talking points, which are usually what take hold online, especially on X and YouTube. recently the US government has started releasing documents and data in one place, war.gov.</p>
        <p>even so, the data mostly gets dumped there and left for the public to interpret. most people aren't reading through the tranches, and from what i've seen, the ones who do usually have an angle.</p>
        <p>so i started this project independently, for myself, to put everything in one bucket and make disclosure easier to explore in depth.</p>
      </Block>

      <Block n={next()} title="sources and access" id="sources">
        <p>records come from the U.S. government's PURSUE releases on war.gov/UFO, along with the three Navy videos the Defense Department released in 2020. the site also brings in the National Archives' UAP Records Collection, the U.S. Air Force's Project Blue Book case files, a catalogue of the National Archives' other UFO records, the reports and videos published by the All-domain Anomaly Resolution Office (AARO), the U.S. laws that set up that collection and AARO, the full transcripts of the congressional UAP hearings, the Congressional Record's floor statements, amendments and explanatory statements on UAP, the Defense Department Inspector General's UAP evaluation summary, the Condon report, the FBI's UFO file, UFO collections from the CIA, the DIA and the NSA, New Zealand government UFO files from Archives New Zealand and the New Zealand Defence Force's 2010 release of its UFO files, the UFO and UAP questions and answers in the minutes of Japan's National Diet, in the original Japanese, the UK Parliament's debates, written answers and written questions on UFOs, from Hansard, written questions on UAP in Canada's House of Commons, European Parliament questions with the Commission's and Council's answers, Bundestag questions, answers and reports in German, written answers in Ireland's Dáil Éireann, the UFO and UAP files published by the governments of Chile, Argentina, Italy, Denmark and Spain, in their own languages, UAP reports, FOI answers and rulings from Canada, the UK and Australia, members of Congress's UAP letters and statements, and the U.S. Nuclear Regulatory Commission's records of drone sightings over nuclear plants. the files are copied here, apart from the exceptions below.</p>
        <p>the Project Blue Book files are made from the National Archives' scans and copied here as PDFs; {plural(unheld["usaf-bluebook"] ?? 0, "Blue Book file")} {unheld["usaf-bluebook"] === 1 ? "is" : "are"} listed but not copied yet, and link to the National Archives. Archives New Zealand files are copied where Archives NZ has digitised them; the other {formatCount(unheld["archives-nz"] ?? 0)} {unheld["archives-nz"] === 1 ? "is" : "are"} listed with a link to its catalogue. files from the UK National Archives and Library and Archives Canada stay with those archives, and each record links to the original. a few records come from FOIA requests or from footage published outside official channels, and each one says where it came from.</p>
        <p>claims, people, hearings and findings are compiled from hearing transcripts, official reports, FOIA releases and on-the-record statements, and every entry links to its source. news articles are linked, never copied. posts on X that bear on a person's claims are shown on that person's page, with a link to each post.</p>
      </Block>

      <Block n={next()} title="statuses" id="statuses">
        <table className="fates">
          <tbody>
            {Object.values(VERDICTS).map((v) => (
              <tr key={v.label}><td>{v.glyph} {v.label}</td><td>{v.definition}</td></tr>
            ))}
          </tbody>
        </table>
        <p>a status rates whether a claim is true, not whether it was said: the linked source already shows who said it. a claim is corroborated or contradicted only by a source other than the person making it, so an interview or a transcript cannot corroborate its own speaker. feelings, opinions, and statements of intent are unfalsifiable; a speaker's account of their own experience, with nothing independent on file, is unverified. the rule applies to every speaker alike, officials included.</p>
        <p>a sworn statement is still a claim. official silence is not corroboration. every claim shows whether its quote is exact or a paraphrase. AI summaries never assign or change a status.</p>
        <p>press reporting is not primary evidence. an article quoting an unnamed official is kept as a supporting row, but the claim stays unverified until the agency itself publishes something.</p>
        <p>an official finding of "no evidence" contradicts a claim only when the finding addresses that claim&apos;s specific subject, as AARO&apos;s 2024 historical report did for claims of crash-retrieval programs. when the claim rests on access the finding could not test, such as a program the claimant says is classified, the claim&apos;s notes say so. the status records what the official record says, not a verdict on the claimant&apos;s honesty.</p>
        <p>evidence rows are tagged supports, contradicts, official finding, or context. a claim's evidence state is computed from those rows:</p>
        <table className="fates">
          <tbody>
            {Object.entries(EVIDENCE_LABELS).map(([k, v]) => <tr key={k}><td>{v}</td><td>{plural(ev[k] ?? 0, "claim")}</td></tr>)}
          </tbody>
        </table>
        <p>⚑ marks a claim whose status is corroborated or contradicted with no supporting, contradicting, or official-finding row on file yet. the status then rests on the written notes until evidence is added.</p>
      </Block>

      {summaryCount > 0 ? <Block n={next()} title="ai summaries" id="ai">
        <p>document summaries are drafted by a language model and published without manual review of each one. every summary carries an "ai summary" badge, the model name and date, and a line saying which part of the document it read. most are based on the first pages of a document, not the whole file.</p>
        <p>summaries describe what a document is and says. they never judge whether anything in it is true and never grade a claim. image-only scans with no text layer get no summary.</p>
        <p>an error in a summary can be reported like any other; see data corrections.</p>
      </Block> : null}

      <Block n={next()} title="data corrections" id="corrections">
        <p>published values are kept and shown next to every correction.{REPORT_ERROR_URL ? <> to report an error anywhere on the site, email <a href={REPORT_ERROR_URL}>{CONTACT_EMAIL}</a>.</> : null}</p>
        <table className="fates">
          <tbody>
            <tr><td>{plural(Number(meta.incident_dates_corrected), "incident date")}</td><td>published with a two-digit-year error (for example 2057 for 1957). corrected by subtracting 100 years; every correction lands in 1945–1967.</td></tr>
            <tr><td>{plural(Number(meta.dates_corrected ?? 0), "incident date")}</td><td>published with a date that the record&apos;s own title or text contradicts, corrected by hand (for example DOW-UAP-D186, published as 2026-12-10, after its own release; its title says December 2010).</td></tr>
            <tr><td>{plural(Number(meta.dates_stated), "incident date")}</td><td>blank in the published data but given in the record&apos;s own title or description (for example &quot;Unresolved UAP Report, Kuwait, May 2022&quot;).</td></tr>
            <tr><td>{plural(Number(meta.dates_document), "document date")}</td><td>records with no published incident date (letters, memos, briefings, reports, including some reports of a sighting) are dated by when they were written, read from the title, the archive&apos;s description or the first date in the scan text; marked &quot;doc&quot;.</td></tr>
            <tr><td>{plural(Number(meta.dates_estimated), "estimated year")}</td><td>Blue Book case files whose date is illegible. the National Archives files the cases by date, so a file takes the year of the files either side when both agree and its scan text names no other year; marked &quot;c.&quot;. the rule picks the right year for 99.9% of the dated files.</td></tr>
            <tr><td>{plural(Number(meta.records_without_source_id), "record id")}</td><td>missing from the published data. derived from the record title or the archived file name.</td></tr>
          </tbody>
        </table>
      </Block>

      <Block n={next()} title="provenance of files" id="provenance">
        <table className="fates">
          <tbody>
            {prov.wayback ? <tr><td>{plural(prov.wayback.n, "file")}</td><td>fetched from Wayback Machine snapshots of the official URL, matched by size, because war.gov blocks automated downloads. {formatBytes(prov.wayback.bytes)}.</td></tr> : null}
            {prov.dvids ? <tr><td>{plural(prov.dvids.n, "file")}</td><td>fetched from DVIDS, the Defense Department's media distribution service. {formatBytes(prov.dvids.bytes)}.</td></tr> : null}
            {prov["already-local"] ? <tr><td>{plural(prov["already-local"].n, "file")}</td><td>the original official download.</td></tr> : null}
            {prov["war.gov"] ? <tr><td>{plural(prov["war.gov"].n, "file")}</td><td>downloaded from war.gov in a regular browser session, since war.gov blocks automated downloads. {formatBytes(prov["war.gov"].bytes)}.</td></tr> : null}
            {prov["war.gov-bundle"] ? <tr><td>{plural(prov["war.gov-bundle"].n, "file")}</td><td>extracted from the official war.gov release bundle and checked against the bundle's CRC. {formatBytes(prov["war.gov-bundle"].bytes)}.</td></tr> : null}
            {prov["navair-foia"] ? <tr><td>{plural(prov["navair-foia"].n, "file")}</td><td>downloaded from the NAVAIR FOIA reading room, the Navy's official posting of the 2020 videos. {formatBytes(prov["navair-foia"].bytes)}.</td></tr> : null}
            {prov["nara-catalog"] ? <tr><td>{plural(prov["nara-catalog"].n, "file")}</td><td>downloaded from the National Archives catalog, the official posting of Record Group 615. {formatBytes(prov["nara-catalog"].bytes)}.</td></tr> : null}
            {prov["cia-wayback"] ? <tr><td>{plural(prov["cia-wayback"].n, "file")}</td><td>fetched from Internet Archive captures of the CIA reading room's own files, because cia.gov blocks automated downloads. each matches the CIA's listed size and page count and the capture's checksum. {formatBytes(prov["cia-wayback"].bytes)}.</td></tr> : null}
            {prov["dia-wayback"] ? <tr><td>{plural(prov["dia-wayback"].n, "file")}</td><td>fetched from Internet Archive captures of the DIA reading room's own files, because dia.mil blocks automated downloads. each matches the capture's checksum and was checked against the DIA's title for that file; the DIA lists only rounded sizes. {formatBytes(prov["dia-wayback"].bytes)}.</td></tr> : null}
            {prov["fbi-wayback"] ? <tr><td>{plural(prov["fbi-wayback"].n, "file")}</td><td>fetched from Internet Archive captures of the FBI Vault's own files, because vault.fbi.gov blocks automated downloads. each matches the capture's checksum; where the Vault re-saved a file, every complete capture has the same text and page images. {formatBytes(prov["fbi-wayback"].bytes)}.</td></tr> : null}
            {prov["nara-bluebook"] ? <tr><td>{plural(prov["nara-bluebook"].n, "file")}</td><td>Project Blue Book case files, made from the National Archives' page scans (Record Group 341, image provided by Fold3). each file's pages are joined into one grayscale PDF, reduced to 1700 pixels wide, so the scans are smaller than the originals; the National Archives catalog entry linked on each record has the full-resolution images. {formatBytes(prov["nara-bluebook"].bytes)}.</td></tr> : null}
            {prov["govinfo-hearing"] ? <tr><td>{plural(prov["govinfo-hearing"].n, "file")}</td><td>congressional hearing transcripts as printed by the U.S. Government Publishing Office on govinfo.gov, the final official record of each hearing. {formatBytes(prov["govinfo-hearing"].bytes)}.</td></tr> : null}
            {prov["committee-transcript"] ? <tr><td>{plural(prov["committee-transcript"].n, "file")}</td><td>hearing transcripts posted by the committee itself, for hearings the Government Publishing Office has not printed. {formatBytes(prov["committee-transcript"].bytes)}.</td></tr> : null}
            {prov["dodig-wayback"] ? <tr><td>{plural(prov["dodig-wayback"].n, "file")}</td><td>fetched from an Internet Archive capture of the Defense Department Inspector General's own file, because defense.gov blocks automated downloads. it matches the capture's checksum. {formatBytes(prov["dodig-wayback"].bytes)}.</td></tr> : null}
            {prov["dtic-wayback"] ? <tr><td>{plural(prov["dtic-wayback"].n, "file")}</td><td>the Condon report as held by the Defense Technical Information Center (DTIC), fetched from Internet Archive captures of DTIC's own files, because DTIC blocks automated downloads. each matches the capture's checksum. DTIC's copy is marked approved for public release with unlimited distribution. {formatBytes(prov["dtic-wayback"].bytes)}.</td></tr> : null}
            {prov["nsa-wayback"] ? <tr><td>{plural(prov["nsa-wayback"].n, "file")}</td><td>NSA UFO documents that are on nsa.gov but not in the National Archives' copy of the NSA collection, fetched from Internet Archive captures of NSA's own files, because nsa.gov blocks automated downloads. each matches the capture's checksum. {formatBytes(prov["nsa-wayback"].bytes)}.</td></tr> : null}
            {prov["archives-nz"] ? <tr><td>{plural(prov["archives-nz"].n, "file")}</td><td>New Zealand government UFO files scanned by Archives New Zealand Te Rua Mahara o te Kāwanatanga, saved page by page in a normal browser session, because its site refuses scripted access. each file's scans are joined into one PDF unchanged, at full resolution, and each record lists every scan's Archives NZ file id, size and SHA-256. Archives NZ publishes digitised material under a Creative Commons Attribution 2.0 licence; material by others inside a file may carry its own copyright. {formatBytes(prov["archives-nz"].bytes)}.</td></tr> : null}
            {prov["internet-archive-nzdf"] ? <tr><td>{plural(prov["internet-archive-nzdf"].n, "file")}</td><td>the New Zealand Defence Force's 2010 release of its UFO files: copies of the files, redacted to remove members of the public's personal details, that NZDF gave to New Zealand public libraries. these are the scans in the Internet Archive item NewZealandUFO, uploaded by a third party in 2015, which NZDF pointed to when asked for the release. each matches the size and MD5 in the item's metadata. Crown copyright. the original files are held by Archives New Zealand or NZDF, and where an Archives NZ catalogue record matches by title and dates, the two records link to each other. {formatBytes(prov["internet-archive-nzdf"].bytes)}.</td></tr> : null}
            {prov["aaro-wayback"] ? <tr><td>{plural(prov["aaro-wayback"].n, "file")}</td><td>PDFs published by the All-domain Anomaly Resolution Office (AARO) on aaro.mil and defense.gov, fetched from Internet Archive captures of AARO's own files, because those sites refuse requests from here. each matches the capture's checksum. six AARO PDFs that the National Archives' copy already holds are not repeated. {formatBytes(prov["aaro-wayback"].bytes)}.</td></tr> : null}
            {prov["uk-hansard"] || prov["uk-hansard-excerpt"] ? <tr><td>{plural((prov["uk-hansard"]?.n ?? 0) + (prov["uk-hansard-excerpt"]?.n ?? 0), "text")}</td><td>UK Parliament debates, written answers and written questions on UFOs, taken from Hansard through Parliament's own APIs and kept as plain text. items titled as UFO business are kept whole; for the few others, only the speeches on UFOs and the ones either side are kept, and [\u2026] marks what is left out. contains Parliamentary information licensed under the Open Parliament Licence v3.0. {formatBytes((prov["uk-hansard"]?.bytes ?? 0) + (prov["uk-hansard-excerpt"]?.bytes ?? 0))}.</td></tr> : null}
            {prov["ca-hansard"] ? <tr><td>{plural(prov["ca-hansard"].n, "text")}</td><td>written questions on UAP in Canada's House of Commons, taken from the official Hansard XML on ourcommons.ca and kept as plain text. every House sitting from 1997 on was checked for the terms; the other matches were figures of speech. the House permits accurate, non-commercial reproduction of its proceedings that is not presented as official, and these copies are not the official version. {formatBytes(prov["ca-hansard"].bytes)}.</td></tr> : null}
            {prov["ca-committee"] || prov["ca-committee-excerpt"] ? <tr><td>{plural((prov["ca-committee"]?.n ?? 0) + (prov["ca-committee-excerpt"]?.n ?? 0), "text")}</td><td>evidence given to House of Commons committees on the February 2023 high-altitude objects, taken from the official committee evidence XML on ourcommons.ca and kept as plain text. the meetings of eight committees from February to April 2023 were checked; the two National Defence briefings on the objects are kept whole, and for the other meetings only the exchanges on the objects are kept, with […] marking what is left out. passing mentions were left out. the House permits accurate, non-commercial reproduction of its proceedings that is not presented as official, and these copies are not the official version. {formatBytes((prov["ca-committee"]?.bytes ?? 0) + (prov["ca-committee-excerpt"]?.bytes ?? 0))}.</td></tr> : null}
            {prov.europarl ? <tr><td>{plural(prov.europarl.n, "file")}</td><td>European Parliament written questions on UFOs and UAP and the Commission's or Council's answers, saved from europarl.europa.eu in a normal browser session and kept unchanged. every parliamentary term from 1994 on was searched; a question about a drone that turned out to be Russian was left out. the Parliament authorises reuse provided the entire item is reproduced and the source acknowledged. {formatBytes(prov.europarl.bytes)}.</td></tr> : null}
            {prov["bundestag-dip"] ? <tr><td>{plural(prov["bundestag-dip"].n, "file")}</td><td>German Bundestag questions, answers, plenary records and reports on UFOs and UAP, from the Bundestag's documentation system (DIP), unchanged. every document the search found was read; most hits were other acronyms (UFO for a cabin-crew union, UAP for the EU environment action programme) or figures of speech and are left out. Bundestag papers are official works without copyright. {formatBytes(prov["bundestag-dip"].bytes)}.</td></tr> : null}
            {prov.oireachtas ? <tr><td>{plural(prov.oireachtas.n, "text")}</td><td>written answers on UFOs and UAP in Ireland's Dáil Éireann, taken from the Oireachtas open data XML (the Official Report) and kept as plain text. every question and debate the open data holds, 1922 on, was checked for the terms. Oireachtas PSI Licence (CC BY 4.0). {formatBytes(prov.oireachtas.bytes)}.</td></tr> : null}
            {prov["dgac-sefaa"] ? <tr><td>{plural(prov["dgac-sefaa"].n, "file")}</td><td>case sheets and analysis reports from SEFAA, the anomalous aerial phenomena section of Chile's civil aviation authority (DGAC), saved in a normal browser session and kept unchanged. DGAC lets its documents be reproduced without asking, with the credit "Fuente: Dirección General de Aeronáutica Civil, www.dgac.gob.cl"; witnesses appear by initials only. a SpaceX statement SEFAA re-posted is left out. {formatBytes(prov["dgac-sefaa"].bytes)}.</td></tr> : null}
            {prov["argentina-gob"] ? <tr><td>{plural(prov["argentina-gob"].n, "file")}</td><td>the Argentine Air Force's yearly case reports, saved from argentina.gob.ar in a normal browser session, unchanged. argentina.gob.ar publishes its content under Creative Commons Attribution 4.0. {formatBytes(prov["argentina-gob"].bytes)}.</td></tr> : null}
            {prov["aeronautica-difesa"] ? <tr><td>{plural(prov["aeronautica-difesa"].n, "file")}</td><td>the Italian Air Force's UFO sighting reports, downloaded from aeronautica.difesa.it unchanged. the site states no reuse licence; it forbids altering what it publishes, and these copies are not altered. {formatBytes(prov["aeronautica-difesa"].bytes)}.</td></tr> : null}
            {prov["forsvaret-dk"] ? <tr><td>{plural(prov["forsvaret-dk"].n, "file")}</td><td>files downloaded from the Danish Defence site, forsvaret.dk, unchanged: the Air Force's UFO archive, released in 2009, and the Defence Command's 2026 reassessment of the Borris drone episode. the site states no reuse terms. {formatBytes(prov["forsvaret-dk"].bytes)}.</td></tr> : null}
            {prov["defensa-bvd-wayback"] ? <tr><td>{plural(prov["defensa-bvd-wayback"].n, "file")}</td><td>the Spanish Air Force's declassified UFO files as digitised by the Defence Ministry's Biblioteca Virtual de Defensa, which marks them Public Domain. the library has been offline, so these are fetched from Internet Archive captures of its own downloads; each matches the capture's checksum. files the Internet Archive never captured are not here yet. {formatBytes(prov["defensa-bvd-wayback"].bytes)}.</td></tr> : null}
            {prov["nrc-adams"] ? <tr><td>{plural(prov["nrc-adams"].n, "file")}</td><td>the U.S. Nuclear Regulatory Commission's FOIA release of drone sightings at licensed facilities and its notice for a withheld security advisory, saved from the NRC's ADAMS library in a normal browser session, unchanged. {formatBytes(prov["nrc-adams"].bytes)}.</td></tr> : null}
            {prov["osd-js-foia-wayback"] ? <tr><td>{plural(prov["osd-js-foia-wayback"].n, "file")}</td><td>files from the OSD and Joint Staff FOIA reading room (Washington Headquarters Services), fetched from Internet Archive captures of the reading room's own files, unchanged, because esd.whs.mil blocks automated downloads. {formatBytes(prov["osd-js-foia-wayback"].bytes)}.</td></tr> : null}
            {prov["dgac-sefaa-download"] ? <tr><td>{plural(prov["dgac-sefaa-download"].n, "file")}</td><td>SEFAA case sheets from its November 2026 post, downloaded from its site unchanged, on the same reuse terms as the files above. where SEFAA re-issued a case already here, both versions are kept and linked. {formatBytes(prov["dgac-sefaa-download"].bytes)}.</td></tr> : null}
            {prov["house-gov"] || prov["house-gov-text"] ? <tr><td>{plural((prov["house-gov"]?.n ?? 0) + (prov["house-gov-text"]?.n ?? 0), "file")}</td><td>letters and a press release from members of the U.S. House on UAP, and an ODNI memorandum one of them released, downloaded from oversight.house.gov and burlison.house.gov unchanged; the press release is kept as plain text. a member's letter or statement is that member's account, not a finding. {formatBytes((prov["house-gov"]?.bytes ?? 0) + (prov["house-gov-text"]?.bytes ?? 0))}.</td></tr> : null}
            {(() => { const k = ["ised-canada", "ca-committee-minutes", "onr-uk-text", "gov-scot", "uk-caselaw-text", "defence-au-wayback"].filter((x) => prov[x]); const n = k.reduce((a, x) => a + prov[x].n, 0); const b = k.reduce((a, x) => a + prov[x].bytes, 0); return n ? <tr><td>{plural(n, "file")}</td><td>UAP documents from other governments: Canada's Sky Canada report (Government of Canada, reproduced unchanged for non-commercial use) and the House of Commons science committee's minutes on it (Speaker's permission; not the official version); a UK Office for Nuclear Regulation FOI answer, a Transport Scotland FOI release (both Open Government Licence v3.0) and a First-tier Tribunal decision on MOD UAP requests (Open Justice Licence); and an Australian Department of Defence FOI release (Commonwealth of Australia copyright, unaltered, fetched from an Internet Archive capture of Defence's own file). web pages are kept as plain text of the official page. {formatBytes(b)}.</td></tr> : null; })()}
            {prov.govinfo ? <tr><td>{plural(prov.govinfo.n, "text")}</td><td>sections of U.S. law, cut from the official copies on govinfo.gov (U.S. Government Publishing Office) and kept as plain text, GPO's margin notes included. {formatBytes(prov.govinfo.bytes)}.</td></tr> : null}
            {prov["foia-blackvault"] ? <tr><td>{plural(prov["foia-blackvault"].n, "file")}</td><td>FOIA release letters and records as posted by The Black Vault, which obtained them from the Defense Department; the release itself is official, the copy is the requester's. {formatBytes(prov["foia-blackvault"].bytes)}.</td></tr> : null}
            {prov["foia-liberationtimes"] ? <tr><td>{plural(prov["foia-liberationtimes"].n, "file")}</td><td>an Army FOIA release as published by Liberation Times, which posted the requester's copy with the requester's home address masked; the release itself is official, the copy is the requester's. {formatBytes(prov["foia-liberationtimes"].bytes)}.</td></tr> : null}
            {prov["youtube-publisher"] ? <tr><td>{plural(prov["youtube-publisher"].n, "video")}</td><td>embedded from the publisher's YouTube upload and not archived here. these were not released by the government; the record names who published them.</td></tr> : null}
            {prov.missing ? <tr><td>{plural(prov.missing.n, "file")}</td><td>not yet archived. their record pages link to the official copy.</td></tr> : null}
          </tbody>
        </table>
        <p>every file page lists its SHA-256 hash so a copy can be checked against any other.</p>
      </Block>

      <Block n={next()} title="known gaps" id="gaps">
        <p>{plural(ev.none ?? 0, "claim")} {ev.none === 1 ? "has" : "have"} no evidence rows yet. they show "no evidence rows yet" rather than implying a check that has not happened.</p>
        <p>{plural(prov.missing?.n ?? 0, "file")} {prov.missing?.n === 1 ? "is" : "are"} not yet archived. other DoD media are not covered yet. NARA's record group is covered as of its catalog on 2026-11-23; items added to it since then are not. the CIA, DIA, FBI, UK and Canadian collections are covered as of 2026-11-23, and Project Blue Book as of the National Archives catalog on 2026-11-24. Blue Book files whose scans are not copied here yet link to the National Archives. the rest of the National Archives' UFO list (Air Force investigations outside Blue Book, the Roswell report source files, films, photographs and presidential library files) is listed from its catalog as of 2026-12-01 and is not copied here; in the Air Force's general photograph and intelligence series only the entries described as UFO records are listed, and the Avrocar test films (a real aircraft) are left out. image-only scans (all the CIA files, and some DIA, tranche and NARA files) are searched through text read by OCR (Tesseract); the other DIA files and the FBI file are searched through the text layer in the agency's own PDFs. that text is machine-read, so it has errors, especially on poor or handwritten pages; search results from it are labeled "machine-read (OCR)", and the scan itself is the record. LAC's own catalogue was not reachable, so the Canadian documents are only those its 2005 exhibit showed.</p>
      </Block>

      <Block n={next()} title="update history" id="updates">
        <table className="fates">
          <tbody>
            <tr><td>data built</td><td>{meta.built_at}</td></tr>
            <tr><td>source database sha256</td><td style={{ overflowWrap: "anywhere" }}>{meta.source_db_sha256}</td></tr>
            <tr><td>latest tranche</td><td>{meta.latest_tranche} · {meta.latest_release_date}</td></tr>
          </tbody>
        </table>
      </Block>
    </main>
  );
}
