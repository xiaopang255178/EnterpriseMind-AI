type Kb = {
  name: string
  category: string
  description: string
  docs: number
  updated: string
  members: number
  tags: string[]
  archived?: boolean
}

const KBS: Kb[] = [
  {
    name: '产品手册库',
    category: '产品',
    description: '产品说明书、功能指南与常见问题，面向售前与客户成功团队。',
    docs: 86,
    updated: '10 分钟前',
    members: 12,
    tags: ['FAQ', '使用指南'],
  },
  {
    name: '研发规范知识库',
    category: '研发',
    description: '接口规范、代码评审 Checklist、发布流程与架构决策记录。',
    docs: 124,
    updated: '2 小时前',
    members: 38,
    tags: ['ADR', '流程'],
  },
  {
    name: '客户支持 FAQ',
    category: '客服',
    description: '高频问题、退款与售后流程、标准回复话术。',
    docs: 42,
    updated: '昨天',
    members: 9,
    tags: ['话术', '售后'],
  },
  {
    name: '合同法务资料',
    category: '法务',
    description: '合同模板、合规条款说明、审批注意事项。',
    docs: 23,
    updated: '3 天前',
    members: 5,
    tags: ['模板', '合规'],
  },
  {
    name: '人力资源制度',
    category: '人事',
    description: '入职、请假、考勤与绩效制度文档。',
    docs: 18,
    updated: '5 天前',
    members: 64,
    tags: ['制度'],
  },
  {
    name: '市场品牌资料',
    category: '市场',
    description: '品牌规范、宣传物料与活动复盘（已归档）。',
    docs: 27,
    updated: '2 周前',
    members: 7,
    tags: ['品牌'],
    archived: true,
  },
]

const CHIPS = ['全部', '产品', '研发', '客服', '法务', '人事']

export function KnowledgePage() {
  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((chip, i) => (
            <button
              key={chip}
              className={`rounded-pill px-4 py-2 text-[13px] transition-colors ${
                i === 0 ? 'bg-primary text-white' : 'border border-hairline bg-white text-ink/70 hover:bg-soft-stone'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            placeholder="搜索知识库…"
            className="h-9 w-52 rounded-pill border border-hairline bg-white px-4 text-[13px] outline-none placeholder:text-muted focus:border-ink/40"
          />
          <button className="rounded-pill bg-primary px-5 py-2.5 text-[13px] font-medium text-white">新建知识库</button>
        </div>
      </section>

      <p className="text-[12px] text-muted">共 6 个知识库 · 320 篇文档</p>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {KBS.map((kb) => (
          <article
            key={kb.name}
            className="flex flex-col rounded-card border border-hairline bg-white p-6 transition-colors hover:border-muted/60"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-chip bg-soft-stone px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/60">
                {kb.category}
              </span>
              {kb.archived ? (
                <span className="rounded-chip bg-soft-stone px-2.5 py-1 text-[11px] text-muted">已归档</span>
              ) : null}
            </div>
            <h3 className="mt-4 text-[20px] font-medium tracking-tight">{kb.name}</h3>
            <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ink/60">{kb.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {kb.tags.map((tag) => (
                <span key={tag} className="rounded-chip bg-pale-green px-2 py-0.5 text-[11px] text-ink/70">
                  {tag}
                </span>
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4 text-[12px] text-muted">
              <span>
                {kb.docs} 篇文档 · {kb.members} 位成员
              </span>
              <span>{kb.updated}更新</span>
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}