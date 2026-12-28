const SOURCES = [
  '客户支持 FAQ · 退款与售后（第 3 页）',
  '产品使用手册 v2.1 · 订单管理（第 12 页）',
]

export function Chat() {
  return (
    <div className="flex min-h-[calc(100vh-190px)] flex-col">
      <div className="flex items-center gap-2">
        <span className="rounded-pill bg-soft-stone px-3 py-1 text-[11px]">产品手册库</span>
        <span className="rounded-pill bg-soft-stone px-3 py-1 text-[11px]">研发规范知识库</span>
        <button className="ml-auto text-[12px] text-action-blue">切换</button>
      </div>

      <div className="mt-4 flex-1 space-y-4">
        <div className="flex justify-end">
          <div className="max-w-[85%] rounded-[16px] rounded-br-[4px] bg-primary px-4 py-2.5 text-[13px] leading-relaxed text-white">
            退款流程怎么走？需要客户提供哪些材料？
          </div>
        </div>

        <div className="flex gap-2.5">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-deep-green text-[10px] font-medium text-white">
            AI
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">EnterpriseMind AI</p>
            <p className="mt-1 text-[13px] leading-relaxed">
              退款流程分为三步：订单详情发起申请 → 客服 24 小时内审核 → 原路退回。
              <span className="mx-0.5 rounded-chip bg-soft-stone px-1.5 font-mono text-[11px]">1</span>
              <span className="mx-0.5 rounded-chip bg-soft-stone px-1.5 font-mono text-[11px]">2</span>
            </p>

            <div className="mt-3 rounded-panel bg-soft-stone p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">来源引用</p>
              <ul className="mt-2 space-y-1.5">
                {SOURCES.map((s, i) => (
                  <li key={s} className="flex gap-2 text-[12px] text-ink/70">
                    <span className="font-mono text-[11px] text-muted">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-2.5 flex gap-2">
              <button className="rounded-pill border border-hairline px-3 py-1 text-[11px] text-ink/70">有帮助</button>
              <button className="rounded-pill border border-hairline px-3 py-1 text-[11px] text-ink/70">需改进</button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-pill border border-hairline bg-white p-1.5 pl-4">
        <input className="h-9 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted" placeholder="输入问题…" />
        <button className="rounded-pill bg-primary px-4 py-2 text-[12px] font-medium text-white">发送</button>
      </div>
    </div>
  )
}