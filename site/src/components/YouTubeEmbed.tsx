// Third-party footage is shown from the publisher's own upload, via YouTube's privacy-enhanced player,
// rather than copied to this site.
export function youtubeId(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (u.hostname.endsWith("youtube.com")) return u.searchParams.get("v");
  } catch {}
  return null;
}

export function YouTubeEmbed({ id, title, url }: { id: string; title: string; url: string }) {
  return (
    <figure className="player">
      <div className="yt">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
      <figcaption><a href={url} rel="noreferrer">watch on YouTube</a> · the publisher's upload</figcaption>
    </figure>
  );
}
