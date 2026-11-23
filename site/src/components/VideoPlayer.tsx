"use client";
import { useState } from "react";
import { AsciiArt } from "./AsciiArt";
import { formatBytes } from "@/lib/format";
import { LARGE_FILE_BYTES } from "@/lib/media";

export function VideoPlayer({ src, poster, bytes, officialUrl, label }: {
  src: string;
  poster?: string | null;
  bytes: number | null;
  officialUrl?: string | null;
  label: string;
}) {
  const [buffering, setBuffering] = useState(false);
  const [failed, setFailed] = useState(false);
  const large = (bytes ?? 0) > LARGE_FILE_BYTES;
  return (
    <figure className="player">
      {large ? <p className="warn">large file: {formatBytes(bytes)}. it streams on play; nothing downloads until you press play.</p> : null}
      {failed ? (
        <div className="nosignal">
          <AsciiArt piece="tv-static" label="no signal" />
          <p>the video did not load.{officialUrl ? <> try the <a href={officialUrl} rel="noreferrer">official copy</a>.</> : null}</p>
        </div>
      ) : (
        <video
          controls
          preload="metadata"
          playsInline
          poster={poster ?? undefined}
          src={src}
          aria-label={label}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onCanPlay={() => setBuffering(false)}
          onError={() => setFailed(true)}
        />
      )}
      <figcaption>
        {buffering ? <span className="dim">buffering… </span> : null}
        <a href={src} download>download</a> · {formatBytes(bytes)}
        {officialUrl ? <> · <a href={officialUrl} rel="noreferrer">official copy</a></> : null}
      </figcaption>
    </figure>
  );
}
