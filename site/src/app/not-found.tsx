import type { Metadata } from "next";
import { AsciiArt } from "@/components/AsciiArt";

export const metadata: Metadata = { title: "not found" };

export default function NotFound() {
  return (
    <main>
      <div className="nosignal">
        <h1 className="sr-only">page not found</h1>
        <AsciiArt piece="tv-static" label="no signal" />
        <p>no signal. nothing on file at this address.</p>
        <a href="/">back to the front page</a>
      </div>
    </main>
  );
}
