export default function Loading() {
  return <div role="status" className="mx-auto max-w-6xl px-5 py-10">
    <span className="sr-only">Loading workspace…</span>
    <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
      <div className="h-8 w-44 rounded bg-tint"/>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        {[0, 1, 2, 3].map(item => <div key={item} className="space-y-3 bg-surface p-5"><div className="h-3 w-20 rounded bg-tint"/><div className="h-6 w-10 rounded bg-tint"/></div>)}
      </div>
      <div className="h-40 rounded-xl border border-line bg-surface"/>
    </div>
  </div>;
}
