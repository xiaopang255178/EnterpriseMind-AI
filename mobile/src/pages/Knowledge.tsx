const KBS = [
  { name: '产品手册库', category: '产品', desc: '产品说明书、功能指南与常见问题', docs: 86, updated: '10 分钟前' },
  { name: '研发规范知识库', category: '研发', desc: '接口规范、评审 Checklist 与发布流程', docs: 124, updated: '2 小时前' },
  { name: '客户支持 FAQ', category: '客服', desc: '高频问题、退款与售后流程', docs: 42, updated: '昨天' },
  { name: '合同法务资料', category: '法务', desc: '合同模板、合规条款说明', docs: 23, updated: '3 天前' },
]

export function Knowledge() {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">Knowledge Bases</p>
      <div className="mt-1 flex items-baseline justify-between">
        <h1 className="text-[24px] font-medium tracking-tight">知识库</h1>
        <span className="text-[12px] text-muted">共 6 个</span>
      </div>

      <input
        placeholder="搜索知识库…"
        className="mt-4 h-11 w-full rounded-pill border border-hairline bg-white px-4 text-[14px] outline-none placeholder:text-muted"
      />

      <div className="mt-4 space-y-3">
        {KBS.map((kb) => (
          <article key={kb.name} className="rounded-card border border-hairline bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-medium">{kb.name}</h2>
              <span className="rounded-chip bg-soft-stone px-2 py-0.5 text-[10px] text-ink/60">{kb.category}</span>
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink/60">{kb.desc}</p>
            <p className="mt-3 font-mono text-[10px] text-muted">
              {kb.docs} 篇文档 · {kb.updated}更新
            </p>
          </article>
        ))}
      </div>

      <button className="mt-4 w-full rounded-pill bg-primary px-4 py-3 text-[13px] font-medium text-white">
        新建知识库
      </button>
    </div>
  )
}