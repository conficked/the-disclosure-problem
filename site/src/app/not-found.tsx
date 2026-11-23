import { AsciiArt } from "@/components/AsciiArt";

export default function NotFound() {
  return (
    <main>
      <div className="nosignal">
        <AsciiArt piece="tv-static" label="no signal" />
        <p>no signal. nothing on file at this address.</p>
        <a href="/">back to the latest release</a>
      </div>
    </main>
  );
}
