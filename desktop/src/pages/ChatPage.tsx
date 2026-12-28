const KB_SCOPE = [
  { name: '产品手册库', docs: 86, checked: true },
  { name: '研发规范知识库', docs: 124, checked: true },
  { name: '客户支持 FAQ', docs: 42, checked: false },
]

const CONVERSATIONS = [
  { title: '退款流程怎么走？', time: '10:24', active: true },
  { title: '发布流程与回滚检查', time: '昨天' },
  { title: '接口鉴权规范是什么', time: '昨天' },
  { title: '如何邀请新成员', time: '2 天前' },
]

const SOURCES = [
  {
    index: 1,
    doc: '客户支持 FAQ · 退款与售后',
    snippet: '用户提交退款申请后，客服应在 24 小时内完成审核……',
    meta: '第 3 页 · 相似度 0.92',
  },
  {
    index: 2,
    doc: '产品使用手册 v2.1 · 订单管理',
    snippet: '在「订单详情」页面点击「申请退款」，系统会自动创建退款工单……',
    meta: '第 12 页 · 相似度 0.87',
  },
  {
    index: 3,
    doc: '合同法务资料 · 售后条款',
    snippet: '已支付订单在 7 天内可申请全额退款，超过 7 天按比例退款……',
    meta: '第 2 页 · 相似度 0.81',
  },
]

function Citation({ n }: { n: number }) {
  return (
    <span className="mx-0.5 inline-block rounded-chip bg-soft-stone px-1.5 align-middle font-mono text-[11px] text-ink/70">
      {n}
    </span>
  )
}

export function ChatPage() {
  return (
    <div
      className="grid gap-4 xl:grid-cols-[270px_minmax(0,1fr)_300px]"
      style={{ minHeight: 'calc(100vh - 140px)' }}
    >
      <aside className="flex flex-col rounded-card border border-hairline bg-white p-4">
        <p className="px-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">知识库范围</p>
        <div className="mt-3 space-y-1">
          {KB_SCOPE.map((kb) => (
            <label
              key={kb.name}
              className="flex cursor-pointer items-center gap-2.5 rounded-chip px-2 py-2 text-[13px] hover:bg-soft-stone"
            >
              <input type="checkbox" defaultChecked={kb.checked} className="h-4 w-4 accent-primary" />
              <span className="flex-1 truncate">{kb.name}</span>
              <span className="font-mono text-[11px] text-muted">{kb.docs}</span>
            </label>
          ))}
        </div>

        <button className="mt-4 w-full rounded-pill bg-primary px-4 py-2.5 text-[13px] font-medium text-white">
          ＋ 新建会话
        </button>

        <p className="mt-6 px-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">会话记录</p>
        <div className="mt-2 flex-1 space-y-1 overflow-y-auto">
          {CONVERSATIONS.map((c) => (
            <button
              key={c.title}
              className={`w-full rounded-chip px-3 py-2 text-left text-[13px] ${
                c.active ? 'bg-soft-stone font-medium' : 'hover:bg-soft-stone/60'
              }`}
            >
              <span className="block truncate">{c.title}</span>
              <span className="mt-0.5 block text-[11px] text-muted">{c.time}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="flex min-h-[560px] flex-col rounded-card border border-hairline bg-white">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <div>
            <h2 className="text-[15px] font-medium">知识库问答</h2>
            <p className="mt-0.5 text-[12px] text-muted">已启用 2 个知识库 · 回答附带来源引用</p>
          </div>
          <div className="flex gap-1.5">
            <span className="rounded-pill bg-soft-stone px-2.5 py-1 text-[11px]">产品手册库</span>
            <span className="rounded-pill bg-soft-stone px-2.5 py-1 text-[11px]">研发规范知识库</span>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex justify-end">
            <div className="max-w-[78%] rounded-[18px] rounded-br-[6px] bg-primary px-4 py-3 text-[14px] leading-relaxed text-white">
              退款流程怎么走？需要客户提供哪些材料？
            </div>
          </div>

          <div className="flex gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-deep-green text-[12px] font-medium text-white">
              AI
            </span>
            <div className="max-w-[86%]">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">EnterpriseMind AI</p>
              <p className="mt-1.5 text-[14px] leading-relaxed">
                退款流程分为三步：在「订单详情」发起申请，客服在 24 小时内审核，审核通过后原路退回。
                <Citation n={1} />
                <Citation n={2} />
                <Citation n={3} />
              </p>
              <p className="mt-3 text-[14px] leading-relaxed">
                客户需提供：订单号、支付凭证截图、退款原因说明。
                <Citation n={1} />
              </p>
              <div className="mt-3 flex gap-2">
                <button className="rounded-pill border border-hairline px-3 py-1 text-[12px] text-ink/70 transition-colors hover:bg-soft-stone">
                  有帮助
                </button>
                <button className="rounded-pill border border-hairline px-3 py-1 text-[12px] text-ink/70 transition-colors hover:bg-soft-stone">
                  需改进
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-hairline p-4">
          <div className="flex items-end gap-2 rounded-panel border border-hairline bg-canvas-soft p-2 pl-4">
            <input
              className="h-10 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted"
              placeholder="输入问题，按 Enter 发送…"
            />
            <button className="rounded-pill bg-primary px-5 py-2.5 text-[13px] font-medium text-white">发送</button>
          </div>
          <p className="mt-2 px-1 text-[11px] text-muted">回答由 AI 生成，请结合来源引用核对重要信息。</p>
        </div>
      </section>

      <aside className="flex flex-col rounded-card border border-hairline bg-white p-5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">来源引用</p>
          <span className="font-mono text-[11px] text-muted">3 条</span>
        </div>
        <div className="mt-4 space-y-3 overflow-y-auto">
          {SOURCES.map((s) => (
            <article key={s.index} className="rounded-panel bg-soft-stone p-4">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-chip bg-white font-mono text-[11px] text-ink/70">
                  {s.index}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium leading-snug">{s.doc}</p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-ink/60">{s.snippet}</p>
                  <p className="mt-2 font-mono text-[10px] text-muted">{s.meta}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-muted">引用片段按相似度排序，点击可定位到原文位置。</p>
      </aside>
    </div>
  )
}