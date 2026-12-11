export function PageTitle({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-ink text-4xl leading-none font-extrabold [font-stretch:75%]">
        {children}
      </h1>
      {actions}
    </div>
  );
}

export function Loading() {
  return <p className="text-muted-foreground">Chargement…</p>;
}
