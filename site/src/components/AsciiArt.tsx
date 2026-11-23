"use client";
import { Ascii, type MountOptions, type PieceName } from "ascii.rest/react";

// ascii.rest holds pieces still under prefers-reduced-motion on its own.
export function AsciiArt({ piece, options, label, className }: {
  piece: PieceName;
  options?: MountOptions;
  label: string;
  className?: string;
}) {
  return <Ascii piece={piece} options={options} label={label} className={["ascii", className].filter(Boolean).join(" ")} />;
}
