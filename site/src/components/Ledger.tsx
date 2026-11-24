export type Column<T> = {
  key: string;
  label: string;
  render: (row: T) => React.ReactNode;
  className?: string;
  // Shown before the value when rows are stacked on phones, where the column headings are hidden.
  tag?: string | ((row: T) => string | undefined);
};

// stack: on phones each row becomes a short block instead of a row of columns.
export function Ledger<T>({ columns, rows, rowKey, caption, stack = true }: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption?: string;
  stack?: boolean;
}) {
  return (
    <div className={stack ? "ledger stack" : "ledger"}>
      <table>
        {caption ? <caption>{caption}</caption> : null}
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => <td key={c.key} className={c.className} data-tag={typeof c.tag === "function" ? c.tag(r) : c.tag}>{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
