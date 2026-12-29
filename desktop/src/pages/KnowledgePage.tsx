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
        <div className="flex flex-wrap gap-5">
          {CHIPS.map((chip, i) => (
            <button
              key={chip}
              className={`border-b-2 pb-1.5 text-[13px] transition-colors ${
                i === 0
                  ? 'border-ink font-medium text-ink'
                  : 'border-transparent text-ink-3 hover:text-ink'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            placeholder="搜索知识库"
            className="h-9 w-56 rounded-control border border-rule bg-card px-3 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-ink-2"
          />
          <button className="h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90">
            新建知识库
          </button>
        </div>
      </section>

      <p className="text-[12px] tabular-nums text-ink-3">共 6 个知识库 · 320 篇文档</p>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {KBS.map((kb, i) => (
          <article
            key={kb.name}
            className="flex flex-col rounded-card border border-rule bg-card p-5 transition-colors hover:border-rule-strong"
          >
            <div className="flex items-center justify-between text-[12px] text-ink-3">
              <span>{kb.category}</span>
              <span className="font-mono text-[11px] tabular-nums">
                {kb.archived ? '已归档' : String(i + 1).padStart(2, '0')}
              </span>
            </div>
            <h3 className="mt-3 text-[17px] font-semibold">{kb.name}</h3>
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-2">{kb.description}</p>
            <div className="mt-3 flex flex-wrap gap-x-3 text-[12px] text-ink-3">
              {kb.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-rule pt-3 text-[12px] tabular-nums text-ink-3">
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
