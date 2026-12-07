export default function Loading() {
  return <div role="status" className="mx-auto max-w-6xl px-6 py-12 text-sm text-muted">
    <p className="mb-4">Loading workspace…</p><div className="h-24 animate-pulse rounded-xl border border-line bg-white motion-reduce:animate-none" />
  </div>;
}
