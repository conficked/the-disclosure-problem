import type { Verdict } from "../types";

export const VERDICT_META: Record<
  Verdict,
  { glyph: string; label: string; short: string; def: string }
> = {
  corroborated: {
    glyph: "[✓]",
    label: "corroborated",
    short: "✓",
    def: "Independent primary evidence supports the specific claim.",
  },
  contradicted: {
    glyph: "[✗]",
    label: "contradicted",
    short: "✗",
    def: "Primary evidence or an official finding conflicts with the claim.",
  },
  unverified: {
    glyph: "[?]",
    label: "unverified",
    short: "?",
    def: "Insufficient public evidence to test the claim.",
  },
  unfalsifiable: {
    glyph: "[~]",
    label: "unfalsifiable",
    short: "~",
    def: "Framed so that public evidence cannot test it.",
  },
};

export const VERDICT_ORDER: Verdict[] = [
  "corroborated",
  "contradicted",
  "unverified",
  "unfalsifiable",
];

export function VerdictBar({
  mix,
  large = false,
}: {
  mix: Record<Verdict, number>;
  large?: boolean;
}) {
  const total =
    mix.corroborated + mix.contradicted + mix.unverified + mix.unfalsifiable;
  if (total <= 0) {
    return <span className={`sbar ${large ? "sbar-lg" : ""}`} aria-hidden="true" />;
  }
  return (
    <span
      className={`sbar ${large ? "sbar-lg" : ""}`}
      role="img"
      aria-label={`Verdicts: ${mix.corroborated} corroborated, ${mix.contradicted} contradicted, ${mix.unverified} unverified, ${mix.unfalsifiable} unfalsifiable`}
    >
      <span className="sbar-fill">
        {VERDICT_ORDER.map((v) =>
          mix[v] > 0 ? (
            <span
              key={v}
              className={`seg v-${v}`}
              style={{ flexGrow: mix[v] }}
              title={`${VERDICT_META[v].label}: ${mix[v]} (${((mix[v] / total) * 100).toFixed(1)}%)`}
            />
          ) : null
        )}
      </span>
    </span>
  );
}
