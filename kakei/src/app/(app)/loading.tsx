export default function AppLoading() {
  return (
    <div className="space-y-9" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando tu libro…</span>

      <div className="flex items-start justify-between gap-5">
        <div className="space-y-3">
          <div className="h-3 w-28 animate-pulse rounded-sm bg-muted" />
          <div className="h-8 w-56 animate-pulse rounded-sm bg-muted" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-sm bg-muted" />
        </div>
        <div className="size-16 shrink-0 animate-pulse rounded-full bg-muted" />
      </div>

      <div className="h-36 animate-pulse rounded-xl bg-sidebar/25" />

      <div className="grid grid-cols-2 border-y border-border lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="space-y-2 border-border px-4 py-4 even:border-l sm:even:border-l-0 lg:not-last:border-r"
          >
            <div className="h-3 w-20 animate-pulse rounded-sm bg-muted" />
            <div className="h-5 w-28 animate-pulse rounded-sm bg-muted" />
          </div>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-72 animate-pulse rounded-xl bg-muted/60" />
        <div className="h-56 animate-pulse rounded-xl bg-muted/60" />
      </div>
    </div>
  );
}
