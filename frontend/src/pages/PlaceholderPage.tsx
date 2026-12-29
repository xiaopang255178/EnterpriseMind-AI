export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-card border border-dashed border-rule-strong bg-card/70 px-8 py-16 text-center">
      <p className="font-mono text-[12px] text-ink-3">待接入</p>
      <h2 className="mt-2 text-[18px] font-semibold">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-3">
        {description}，该模块将在后续阶段接入。
      </p>
    </div>
  )
}
