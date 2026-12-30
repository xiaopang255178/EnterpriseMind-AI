import { useEffect, useMemo, useState } from 'react'
import { analyticsOverview, analyticsTrend, listDocuments, listKbs, type AnalyticsOverview, type AnalyticsTrend, type DocumentItem, type Kb } from '../api'
import { docStatus, fmtTime } from '../lib/format'

function TrendBars({ labels, values }: { labels: string[]; values: number[] }) {
  const max = Math.max(1, ...values)
  return (
    <div className="flex h-20 items-end gap-1.5">
      {values.map((v, i) => (
        <div key={`${labels[i] ?? i}-${i}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className="font-mono text-[10px] tabular-nums text-ink-3">{v}</span>
          <div className="flex h-12 w-full items-end justify-center">
            <div
              className={`w-[60%] max-w-[18px] rounded-t-[3px] ${v > 0 ? 'bg-seal/80' : 'bg-raised'}`}
              style={{ height: v > 0 ? `${Math.max(12, Math.round((v / max) * 100))}%` : '3px' }}
            />
          </div>
          <span className="max-w-full truncate text-[10px] text-ink-3">{labels[i] ?? ''}</span>
        </div>
      ))}
    </div>
  )
}

export function Dashboard({
  onOpenChat,
  onOpenKnowledge,
}: {
  onOpenChat: () => void
  onOpenKnowledge: () => void
  onOpenHistory?: () => void
}) {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null)
  const [trend, setTrend] = useState<AnalyticsTrend | null>(null)
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [kbs, setKbs] = useState<Kb[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([analyticsOverview(), analyticsTrend(7), listDocuments({ page: 1, page_size: 4 }), listKbs()])
      .then(([o, t, d, k]) => {
        setOverview(o)
        setTrend(t)
        setDocs(d.items)
        setKbs(k)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  const kbName = useMemo(() => Object.fromEntries(kbs.map((k) => [k.id, k.name])), [kbs])
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  const weekday = new Date().toLocaleDateString('zh-CN', { weekday: 'long' })

  const kpis = [
    { label: '知识库', value: overview ? String(overview.knowledge_bases) : '—', sub: '可用知识库' },
    { label: '文档总数', value: overview ? String(overview.documents_total) : '—', sub: overview ? `已就绪 ${overview.documents_ready}` : '' },
    { label: '问答次数', value: overview ? String(overview.qa_count) : '—', sub: '累计回答' },
    { label: '活跃成员', value: overview ? String(overview.active_users) : '—', sub: '组织成员' },
  ]

  return (
    <div>
      <section className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[21px] font-semibold leading-snug tracking-[-0.01em]">{today}</h1>
          <p className="mt-0.5 text-[12px] text-ink-3">{weekday} · 近 7 天概览</p>
        </div>
      </section>

      {error ? (
        <p className="mt-3 rounded-control border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-[12.5px] text-bad">{error}</p>
      ) : null}

      {/* KPI：一组共享底线的四栏指标 */}
      <section className="mt-4 grid grid-cols-2 overflow-hidden rounded-[14px] border border-rule bg-card">
        {kpis.map((kpi, i) => (
          <div
            key={kpi.label}
            className={`p-4 ${i === 1 || i === 3 ? 'border-l border-rule' : ''} ${i >= 2 ? 'border-t border-rule' : ''}`}
          >
            <p className="text-[12px] text-ink-3">{kpi.label}</p>
            <p className="mt-2.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] tabular-nums text-ink">{kpi.value}</p>
            <p className="mt-1.5 truncate text-[11px] tabular-nums text-ink-2">{kpi.sub}</p>
          </div>
        ))}
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenChat}
          className="ai-gradient flex h-11 items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-medium text-white shadow-[0_8px_24px_-12px_rgba(99,102,241,0.9)] active:opacity-95"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 3.5l1.6 4.3 4.3 1.6-4.3 1.6L11 15.3 9.4 11 5.1 9.4l4.3-1.6z" />
            <path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
          </svg>
          开始提问
        </button>
        <button
          type="button"
          onClick={onOpenKnowledge}
          className="flex h-11 items-center justify-center gap-2 rounded-[10px] border border-rule bg-card text-[13.5px] text-ink-2 transition-colors active:bg-raised"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l9 5-9 5-9-5z" />
            <path d="M3 12.5l9 5 9-5" />
            <path d="M3 17l9 5 9-5" />
          </svg>
          知识库
        </button>
      </div>

      {/* 问答趋势 */}
      <section className="mt-4 rounded-[14px] border border-rule bg-card p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[14px] font-semibold">问答趋势</h2>
          <span className="font-mono text-[10.5px] tabular-nums text-ink-3">近 7 天 · 每日回答次数</span>
        </div>
        <div className="mt-3">
          {trend && trend.labels.length > 0 ? <TrendBars labels={trend.labels} values={trend.qa} /> : <div className="h-20" />}
        </div>
      </section>

      {/* 最近上传文档 */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">最近上传文档</h2>
          <span className="text-[11px] tabular-nums text-ink-3">共 {overview ? overview.documents_total : '—'} 篇</span>
        </div>
        {docs.length === 0 ? (
          <p className="mt-2.5 rounded-[14px] border border-dashed border-rule-strong bg-card/60 px-4 py-5 text-center text-[12.5px] text-ink-3">还没有上传文档</p>
        ) : (
          <div className="mt-2.5 overflow-hidden rounded-[14px] border border-rule bg-card">
            {docs.map((doc, i) => {
              const st = docStatus(doc.status)
              return (
                <div key={doc.id} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-rule' : ''}`}>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-seal/15 text-seal">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M8 3h8l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
                      <path d="M15.5 3v4.5H20" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{doc.filename}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-3">
                      {kbName[doc.kb_id] ?? `#${doc.kb_id}`} · {fmtTime(doc.created_at)}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-ink-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}