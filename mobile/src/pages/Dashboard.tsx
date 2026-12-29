import { useEffect, useMemo, useState } from 'react'
import { analyticsOverview, listDocuments, listKbs, type AnalyticsOverview, type DocumentItem, type Kb } from '../api'
import { docStatus, fmtTime } from '../lib/format'

export function Dashboard({ onOpenChat, onOpenKnowledge }: { onOpenChat: () => void; onOpenKnowledge: () => void }) {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null)
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [kbs, setKbs] = useState<Kb[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([analyticsOverview(), listDocuments({ page: 1, page_size: 3 }), listKbs()])
      .then(([o, d, k]) => {
        setOverview(o)
        setDocs(d.items)
        setKbs(k)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  const kbName = useMemo(() => Object.fromEntries(kbs.map((k) => [k.id, k.name])), [kbs])
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  const weekday = new Date().toLocaleDateString('zh-CN', { weekday: 'long' })

  const kpis = [
    { label: '知识库', value: overview ? String(overview.knowledge_bases) : '—', sub: '可用' },
    { label: '文档', value: overview ? String(overview.documents_total) : '—', sub: overview ? `就绪 ${overview.documents_ready}` : '' },
    { label: '问答次数', value: overview ? String(overview.qa_count) : '—', sub: '累计' },
    { label: '活跃成员', value: overview ? String(overview.active_users) : '—', sub: '成员' },
  ]

  return (
    <div>
      <h1 className="text-[22px] font-semibold leading-snug">{today}</h1>
      <p className="mt-0.5 text-[12px] text-ink-3">{weekday} · 近 7 天概览</p>

      {error ? <p className="mt-3 rounded-control border border-rule bg-card px-3 py-2 text-[12px] text-bad">{error}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-card border border-rule bg-card p-4">
            <p className="text-[12px] text-ink-3">{kpi.label}</p>
            <p className="mt-2.5 text-[26px] font-medium leading-none tabular-nums">{kpi.value}</p>
            <p className="mt-1.5 text-[11px] tabular-nums text-ink-2">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={onOpenChat} className="h-10 flex-1 rounded-control bg-ink text-[13px] font-medium text-paper transition-colors hover:bg-ink/90">
          开始提问
        </button>
        <button onClick={onOpenKnowledge} className="h-10 flex-1 rounded-control border border-rule bg-card text-[13px] text-ink-2 transition-colors hover:bg-raised">
          知识库
        </button>
      </div>

      <h2 className="mt-7 text-[15px] font-semibold">最近上传文档</h2>
      {docs.length === 0 ? (
        <p className="mt-2 text-[12px] text-ink-3">还没有上传文档</p>
      ) : (
        <div className="mt-3 space-y-2">
          {docs.map((doc) => {
            const st = docStatus(doc.status)
            return (
              <div key={doc.id} className="rounded-card border border-rule bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{doc.filename}</p>
                    <p className="mt-0.5 text-[11px] text-ink-3">
                      {kbName[doc.kb_id] ?? `#${doc.kb_id}`} · {fmtTime(doc.created_at)}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-ink-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
