const KBS = [
  { name: '产品手册库', category: '产品', desc: '产品说明书、功能指南与常见问题', docs: 86, updated: '10 分钟前' },
  { name: '研发规范知识库', category: '研发', desc: '接口规范、评审 Checklist 与发布流程', docs: 124, updated: '2 小时前' },
  { name: '客户支持 FAQ', category: '客服', desc: '高频问题、退款与售后流程', docs: 42, updated: '昨天' },
  { name: '合同法务资料', category: '法务', desc: '合同模板、合规条款说明', docs: 23, updated: '3 天前' },
]

export function Knowledge() {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h1 className="text-[20px] font-semibold">知识库</h1>
        <span className="text-[12px] tabular-nums text-ink-3">共 6 个</span>
      </div>

      <input
        placeholder="搜索知识库"
        className="mt-4 h-10 w-full rounded-control border border-rule bg-card px-3 text-[14px] text-ink outline-none placeholder:text-ink-3 focus:border-ink-2"
      />

      <div className="mt-4 space-y-2.5">
        {KBS.map((kb, i) => (
          <article key={kb.name} className="rounded-card border border-rule bg-card p-4">
            <div className="flex items-center justify-between text-[12px] text-ink-3">
              <span>{kb.category}</span>
              <span className="font-mono text-[11px] tabular-nums">{String(i + 1).padStart(2, '0')}</span>
            </div>
            <h2 className="mt-2 text-[15px] font-semibold">{kb.name}</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{kb.desc}</p>
            <p className="mt-3 border-t border-rule pt-2.5 font-mono text-[11px] tabular-nums text-ink-3">
              {kb.docs} 篇文档 · {kb.updated}更新
            </p>
          </article>
        ))}
      </div>

      <button className="mt-4 h-10 w-full rounded-control bg-ink text-[13px] font-medium text-paper transition-colors hover:bg-ink/90">
        新建知识库
      </button>
    </div>
  )
}
