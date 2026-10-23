export default function MetricsLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando tus métricas…</span>

      <div className="space-y-3">
        <div className="h-7 w-32 animate-pulse rounded-sm bg-muted" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded-sm bg-muted" />
      </div>

      <div className="flex flex-wrap gap-1">
        {Array.from({ length: 11 }, (_, index) => (
          <div
            key={index}
            className="h-8 w-20 animate-pulse rounded-md bg-muted/70"
          />
        ))}
      </div>

      <div className="h-24 animate-pulse rounded-xl bg-muted/60" />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-3 bg-card p-4 sm:p-5">
            <div className="h-3 w-20 animate-pulse rounded-sm bg-muted" />
            <div className="h-6 w-28 animate-pulse rounded-sm bg-muted" />
            <div className="h-3 w-32 max-w-full animate-pulse rounded-sm bg-muted" />
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <div className="h-5 w-24 animate-pulse rounded-sm bg-muted" />
        <div className="h-[300px] animate-pulse rounded-xl bg-muted/60" />
      </div>

      <div className="space-y-3">
        <div className="h-5 w-48 animate-pulse rounded-sm bg-muted" />
        <div className="h-72 animate-pulse rounded-xl bg-muted/60" />
      </div>
    </div>
  );
}
