import { useEffect, useState } from 'react'
import { analyticsOverview, analyticsTrend, type AnalyticsOverview, type AnalyticsTrend } from '../api'

function BarChart({ labels, values }: { labels: string[]; values: number[] }) {
  const w = 760
  const h = 240
  const padL = 40
  const padR = 16
  const padT = 20
  const padB = 28
  const max = Math.max(1, ...values)
  const niceMax = Math.ceil(max / 4) * 4 || 4
  const barSpace = (w - padL - padR) / Math.max(1, values.length)
  const barW = Math.min(36, barSpace * 0.5)
  const ticks = [0, 1, 2, 3, 4].map((i) => (niceMax / 4) * i)

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="近 7 天问答次数柱状图">
      {ticks.map((t) => {
        const y = padT + (1 - t / niceMax) * (h - padT - padB)
        return (
          <g key={t}>
            <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="currentColor" className="text-ink" strokeOpacity={t === 0 ? 0.18 : 0.08} />
            <text x={padL - 10} y={y + 3.5} textAnchor="end" className="fill-ink-3 font-mono text-[10px]">
              {t}
            </text>
          </g>
        )
      })}
      {values.map((v, i) => {
        const bh = (v / niceMax) * (h - padT - padB)
        const x = padL + barSpace * i + (barSpace - barW) / 2
        const y = h - padB - bh
        const isMax = v === max && v > 0
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={Math.max(bh, v > 0 ? 2 : 0)} rx="2" className={isMax ? 'fill-seal' : 'fill-ink/70'} />
            <text x={x + barW / 2} y={h - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">
              {labels[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <article className="rounded-card border border-rule bg-card p-5">
      <p className="text-[12px] text-ink-3">{label}</p>
      <p className="mt-3 text-[28px] font-medium leading-none tabular-nums">{value}</p>
      {sub ? <p className="mt-2 text-[12px] text-ink-2">{sub}</p> : null}
    </article>
  )
}

export function AnalyticsPage() {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null)
  const [trend, setTrend] = useState<AnalyticsTrend | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([analyticsOverview(), analyticsTrend(7)])
      .then(([o, t]) => {
        setOverview(o)
        setTrend(t)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  return (
    <div className="space-y-4">
      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="知识库" value={overview ? String(overview.knowledge_bases) : '—'} sub="可用知识库" />
        <Stat
          label="文档"
          value={overview ? String(overview.documents_total) : '—'}
          sub={overview ? `就绪 ${overview.documents_ready} · 失败 ${overview.documents_failed}` : ''}
        />
        <Stat label="文档成功率" value={overview ? `${overview.document_success_rate}%` : '—'} sub="已就绪 / 总数" />
        <Stat label="问答次数" value={overview ? String(overview.qa_count) : '—'} sub="累计回答" />
        <Stat label="好评" value={overview ? String(overview.feedback_up) : '—'} sub="有帮助" />
        <Stat label="需改进" value={overview ? String(overview.feedback_down) : '—'} sub="负向反馈" />
        <Stat label="模型配置" value={overview ? String(overview.model_configs) : '—'} sub="LLM 配置数" />
        <Stat label="活跃成员" value={overview ? String(overview.active_users) : '—'} sub="组织成员" />
      </section>

      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">01</span>
          <h3 className="text-[15px] font-semibold">近 7 天问答次数</h3>
        </div>
        <p className="mt-1 text-[12px] text-ink-3">按天统计的回答数量，朱砂色标记峰值</p>
        <div className="mt-5">{trend ? <BarChart labels={trend.labels} values={trend.qa} /> : <div className="h-48" />}</div>
      </section>

      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">02</span>
          <h3 className="text-[15px] font-semibold">近 7 天新增文档</h3>
        </div>
        {trend ? (
          <p className="mt-3 text-[13px] tabular-nums text-ink-2">
            {trend.labels.map((l, i) => `${l} ${trend.documents[i]}`).join(' · ')}
          </p>
        ) : null}
      </section>
    </div>
  )
}
