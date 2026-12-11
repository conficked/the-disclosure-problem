import type { ReactNode } from "react";

export type RecordNote = { date: string; body: ReactNode };

// Editor's research notes, shown apart from the released record and its official description.
export const RECORD_NOTES: Record<string, RecordNote> = {
  "nara-uap-d001": {
    date: "2026-12-11",
    body: (
      <>
        <p>
          <strong>Who Biby and Schmid were.</strong> The release names them but doesn&apos;t say who they were. Robert Biby is
          very likely the Robert Biby (1944 to 2015) of Troy, Illinois, a retired Illinois State Police investigator whose{" "}
          <a href="https://www.nordikefuneralhome.com/obituaries/robert-biby">obituary</a> calls him &quot;an avid
          extra-terrestrial investigator.&quot; Kurt F. Schmid is very likely the Kurt F. Schmid (1948 to 2015) who was a retired Illinois
          State Police captain who worked in the White House drug policy office&apos;s HIDTA program and later led the{" "}
          <a href="https://obamawhitehouse.archives.gov/sites/default/files/ondcp/policy-and-research/hidta_2010.pdf">Chicago
          HIDTA</a>. The friend who says he guarded a body is not named in any source we found.
        </p>
        <p>
          <strong>What the records show.</strong> The Blue Book files for North Dakota from 1963 to 1968 record no crash,
          wreckage or recovery. The nearest report is a{" "}
          <a href="/records/bluebook-302554913">disc that &quot;appeared to land&quot; near Donnybrook in August 1966</a>,
          left as unidentified. We also found nothing in Canada&apos;s digitised federal UFO files, the Minot AFB unit
          history catalogue for 1963 to 1968, Leonard Stringfield&apos;s seven crash-retrieval reports, or the Minot Daily
          News for the same years.
        </p>
        <p>
          <strong>An earlier story.</strong> Forest Crawford&apos;s 1991 article{" "}
          <a href="https://web.archive.org/web/20231121/http://ufoexperiences.blogspot.com/2005/10/tau-ceti-connection.html">&quot;The
          Tau Ceti Connection&quot;</a> tells of a 1961 crash near Phoenix whose craft and two dead occupants were moved to
          a North Dakota base. The lead came from a 1989 UFO conference in St. Louis, near Biby&apos;s home. The details
          differ, but a similar story was in circulation well before this email.
        </p>
        <p className="dim">
          Not yet checked: Canadian border newspapers, the live Library and Archives Canada search, and the Minot unit
          histories, which are held only on microfilm.
        </p>
      </>
    ),
  },
};
