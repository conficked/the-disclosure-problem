const DISCLAIMER_RE = /presidential library administered by the national archives|records held by presidential libraries vary|inclusion in the holdings of a presidential library|do not necessarily represent the official positions of/i;

export function splitRecordDescription(text: string): {
  lead: string[];
  collapsed: string[];
  collapseLabel: string | null;
} {
  const paras = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paras.length <= 1) {
    return { lead: paras, collapsed: [], collapseLabel: null };
  }

  const disclaimers = paras.filter((p) => DISCLAIMER_RE.test(p));
  const substantive = paras.filter((p) => !DISCLAIMER_RE.test(p));

  if (disclaimers.length > 0 && substantive.length > 0) {
    return {
      lead: substantive,
      collapsed: disclaimers,
      collapseLabel: `archival provenance disclaimer (${disclaimers.length} ${disclaimers.length === 1 ? "paragraph" : "paragraphs"})`,
    };
  }

  if (text.length > 460) {
    const rest = paras.slice(1);
    return {
      lead: [paras[0]],
      collapsed: rest,
      collapseLabel: `read full description (${rest.length} more ${rest.length === 1 ? "paragraph" : "paragraphs"})`,
    };
  }

  return { lead: paras, collapsed: [], collapseLabel: null };
}

export function RecordDescription({
  text,
  sourceNote,
}: {
  text: string;
  sourceNote?: string | null;
}) {
  const { lead, collapsed, collapseLabel } = splitRecordDescription(text);
  return (
    <div className="lede">
      {lead.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {collapsed.length > 0 && collapseLabel ? (
        <details className="lede-more">
          <summary>{collapseLabel}</summary>
          <div className="lede-more-body">
            {collapsed.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </details>
      ) : null}
      {sourceNote ? <span className="lede-src">{sourceNote}</span> : null}
    </div>
  );
}
