export function Section({ n, title, aside, children, id }: {
  n: number;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section className="block" id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      <h2 data-n={String(n).padStart(2, "0")} id={id ? `${id}-h` : undefined}>
        {title}
        {aside ? <span className="aside">{aside}</span> : null}
      </h2>
      {children}
    </section>
  );
}
