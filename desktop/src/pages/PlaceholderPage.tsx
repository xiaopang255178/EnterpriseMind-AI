export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-card border border-dashed border-hairline bg-white p-12 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted">Coming soon</p>
      <h2 className="mt-3 text-[24px] font-medium tracking-tight">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink/60">
        {description} · 该模块将在后续阶段接入。
      </p>
    </div>
  )
}