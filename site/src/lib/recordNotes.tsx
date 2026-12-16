import type { ReactNode } from "react";

export type RecordNote = { date: string; body: ReactNode };

// Editor's research notes, shown apart from the released record and its official description.
export const RECORD_NOTES: Record<string, RecordNote> = {
  "nara-uap-d001": {
    date: "2026-12-16",
    body: (
      <>
        <p>
          <strong>Why this email is in a presidential library.</strong> This file was never classified and is not an
          official military or intelligence report. It is a personal Hotmail message sent to a friend who worked in the
          White House drug policy office. Under the Presidential Records Act, emails sent to White House accounts are
          archived automatically. When the National Archives searched George W. Bush Library emails for mentions of
          UFOs, this casual message turned up alongside another informal 2004 email (
          <a href="/records/nara-uap-d002">NARA-UAP-D002</a>). Being saved in the archive does not mean the government
          verified or believed the story.
        </p>
        <p>
          <strong>Who Biby and Schmid were.</strong> The release names both men without explaining who they were. Robert
          Biby (1944 to 2015) of Troy, Illinois, was a retired Illinois State Police investigator. His{" "}
          <a href="https://www.nordikefuneralhome.com/obituaries/robert-biby">obituary</a> calls him &quot;an avid
          extra-terrestrial investigator&quot; who attended UFO conventions across the Southwest and wrote
          children&apos;s books about extraterrestrials. Kurt F. Schmid (1948 to 2015) was a retired Illinois State
          Police captain who worked in the White House Office of National Drug Control Policy, running the{" "}
          <a href="https://obamawhitehouse.archives.gov/sites/default/files/ondcp/policy-and-research/hidta_2010.pdf">
            HIDTA
          </a>{" "}
          counter-drug program. His work had nothing to do with defense, intelligence, or UFOs. The two were former
          state-police colleagues, and the friend who supposedly guarded a body is never named.
        </p>
        <p>
          <strong>Clues inside the email.</strong> The message reads like friendly teasing between two former
          colleagues, with the subject line &quot;By the way...&quot; and a smiley face at the end. Biby lists things
          the body supposedly was not, including &quot;a high altitude test dummy from Project Mogul.&quot; That mixes
          up two separate Air Force explanations for the 1947 Roswell incident in New Mexico: Project Mogul balloons
          (made public in 1994) and high-altitude crash dummies (published in 1997). Project Mogul did not use test
          dummies, and neither program took place in North Dakota in the 1960s. The email also claims that whenever
          anyone questioned the friend&apos;s clearance, he simply had them phone his boss at the Pentagon, who would
          tell them &quot;he&apos;s cleared for that.&quot; Real classified clearances do not work that way.
        </p>
        <p>
          <strong>What the records show.</strong> Project Blue Book files for North Dakota from 1963 to 1968 record no
          crash, wreckage, or recovery. The closest report is a{" "}
          <a href="/records/bluebook-302554913">disc that &quot;appeared to land&quot; near Donnybrook in August 1966</a>
          , left as unidentified. We also found nothing in Canada&apos;s digitized federal UFO files, the Minot AFB unit
          history catalogue for 1963 to 1968, Leonard Stringfield&apos;s seven crash-retrieval reports, or the Minot
          Daily News for those years.
        </p>
        <p>
          <strong>An earlier story.</strong> Forest Crawford&apos;s 1991 article{" "}
          <a href="https://web.archive.org/web/20231121/http://ufoexperiences.blogspot.com/2005/10/tau-ceti-connection.html">
            &quot;The Tau Ceti Connection&quot;
          </a>{" "}
          tells of a 1961 crash near Phoenix whose craft and two dead occupants were moved to a North Dakota base. That
          lead came from a 1989 UFO conference in St. Louis, near Biby&apos;s home in Troy. The details differ, but a
          very similar story was already circulating years before this email.
        </p>
        <p className="dim">
          Not yet checked: Canadian border newspapers, the live Library and Archives Canada search, and the Minot unit
          histories, which are held only on microfilm.
        </p>
      </>
    ),
  },
};
