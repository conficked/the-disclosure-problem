import { VERDICTS, type Verdict } from "@/lib/config";

export function VerdictBadge({ status }: { status: string }) {
  const v = VERDICTS[status as Verdict];
  if (!v) return <span className="verdict">{status}</span>;
  return (
    <span className="verdict" title={v.definition}>
      <span className="g" aria-hidden="true">{v.glyph}</span>
      {v.label}
    </span>
  );
}
