export default function LoadingPage() {
  return (
    <section className="pg-page-frame space-y-4 py-6" role="status" aria-label="Opening page" aria-busy="true">
      <p className="text-sm font-medium text-neutral-600">Opening page…</p>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-7 w-44 rounded bg-neutral-200" />
        <div className="h-24 rounded-xl bg-neutral-100" />
        <div className="h-16 rounded-xl bg-neutral-100" />
        <div className="h-16 rounded-xl bg-neutral-100" />
      </div>
    </section>
  );
}
