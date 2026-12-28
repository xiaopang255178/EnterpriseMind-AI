const KPIS = [
  { label: '知识库', value: '12', tone: 'bg-soft-stone' },
  { label: '文档', value: '348', tone: 'bg-pale-green' },
  { label: '问答次数', value: '1,284', tone: 'bg-pale-blue' },
  { label: 'Token', value: '1.26M', tone: 'border border-hairline bg-white' },
]

const RECENT = [
  { name: '产品使用手册 v2.1.pdf', kb: '产品手册库', status: '已就绪', tone: 'text-success' },
  { name: '退款与售后 FAQ.docx', kb: '客户支持 FAQ', status: '已就绪', tone: 'text-success' },
  { name: '接口鉴权规范.md', kb: '研发规范知识库', status: '处理中', tone: 'text-warning' },
]

export function Dashboard({ onOpenChat }: { onOpenChat: () => void }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">Overview</p>
      <h1 className="mt-2 text-[28px] font-medium leading-tight tracking-[-0.02em]">下午好，管理员</h1>
      <p className="mt-1 text-[13px] text-ink/60">今天是 2026年12月28日</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {KPIS.map((kpi) => (
          <div key={kpi.label} className={`rounded-card p-4 ${kpi.tone}`}>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{kpi.label}</p>
            <p className="mt-3 text-[28px] leading-none tracking-[-0.02em]">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex gap-2">
        <button onClick={onOpenChat} className="flex-1 rounded-pill bg-primary px-4 py-3 text-[13px] font-medium text-white">
          开始提问
        </button>
        <button className="flex-1 rounded-pill border border-hairline bg-white px-4 py-3 text-[13px]">
          新建知识库
        </button>
      </div>

      <h2 className="mt-7 text-[15px] font-medium">最近上传文档</h2>
      <div className="mt-3 space-y-2">
        {RECENT.map((doc) => (
          <div key={doc.name} className="rounded-panel bg-soft-stone p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">{doc.name}</p>
                <p className="mt-0.5 text-[11px] text-muted">{doc.kb}</p>
              </div>
              <span className={`shrink-0 text-[11px] ${doc.tone}`}>{doc.status}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}