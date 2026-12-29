const KPIS = [
  { label: '知识库', value: '12', delta: '+2 本周' },
  { label: '文档', value: '348', delta: '+24 本周' },
  { label: '问答次数', value: '1,284', delta: '+18.2% 较上周' },
  { label: 'Token', value: '1.26M', delta: '+9.4% 较上周' },
]

const RECENT = [
  { name: '产品使用手册 v2.1.pdf', kb: '产品手册库', status: '已就绪', dot: 'bg-good' },
  { name: '退款与售后 FAQ.docx', kb: '客户支持 FAQ', status: '已就绪', dot: 'bg-good' },
  { name: '接口鉴权规范.md', kb: '研发规范知识库', status: '处理中', dot: 'bg-warn' },
]

export function Dashboard({ onOpenChat }: { onOpenChat: () => void }) {
  return (
    <div>
      <h1 className="text-[22px] font-semibold leading-snug">2026年12月28日</h1>
      <p className="mt-0.5 text-[12px] text-ink-3">周一 · 近 7 天概览</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {KPIS.map((kpi) => (
          <div key={kpi.label} className="rounded-card border border-rule bg-card p-4">
            <p className="text-[12px] text-ink-3">{kpi.label}</p>
            <p className="mt-2.5 text-[26px] font-medium leading-none tabular-nums">{kpi.value}</p>
            <p className="mt-1.5 text-[11px] tabular-nums text-ink-2">{kpi.delta}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={onOpenChat} className="h-10 flex-1 rounded-control bg-ink text-[13px] font-medium text-paper transition-colors hover:bg-ink/90">
          开始提问
        </button>
        <button className="h-10 flex-1 rounded-control border border-rule bg-card text-[13px] text-ink-2 transition-colors hover:bg-raised">
          新建知识库
        </button>
      </div>

      <h2 className="mt-7 text-[15px] font-semibold">最近上传文档</h2>
      <div className="mt-3 space-y-2">
        {RECENT.map((doc) => (
          <div key={doc.name} className="rounded-card border border-rule bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">{doc.name}</p>
                <p className="mt-0.5 text-[11px] text-ink-3">{doc.kb}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-ink-2">
                <span className={`h-1.5 w-1.5 rounded-full ${doc.dot}`} />
                {doc.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
