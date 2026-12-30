import { useEffect, useMemo, useState } from 'react'
import {
  analyticsOverview,
  analyticsTrend,
  listAuditLogs,
  listDocuments,
  listKbs,
  type AnalyticsOverview,
  type AnalyticsTrend,
  type AuditLog,
  type DocumentItem,
  type Kb,
} from '../api'
import type { NavKey } from '../components/layout/AppShell'
import { docStatus, fmtTime } from '../lib/format'

const MODULE_LABEL: Record<string, string> = {
  'knowledge-bases': '知识库',
  documents: '文档',
  qa: '问答',
  models: '模型配置',
  users: '成员',
  roles: '角色',
  auth: '认证',
  audit: '审计',
  analytics: '统计',
}

const METHOD_LABEL: Record<string, string> = { post: '新建', patch: '更新', put: '更新', delete: '删除' }

function auditText(log: AuditLog): string {
  const method = log.action.split('_')[0]
  const mod = MODULE_LABEL[log.module] ?? log.module
  return `${mod} · ${METHOD_LABEL[method] ?? method}`
}

function TrendChart({ labels, values }: { labels: string[]; values: number[] }) {
  const w = 640
  const h = 220
  const padL = 40
  const padR = 16
  const padT = 20
  const padB = 28
  const maxValue = Math.max(0, ...values)
  const niceMax = Math.max(4, Math.ceil(maxValue / 4) * 4)
  const step = niceMax / 4
  const stepX = values.length > 1 ? (w - padL - padR) / (values.length - 1) : 0
  const points = values.map((v, i) => ({
    x: padL + i * stepX,
    y: padT + (1 - v / niceMax) * (h - padT - padB),
  }))
  const line = points.map((p) => `${p.x},${p.y}`).join(' ')
  const last = points[points.length - 1]
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round(i * step * 100) / 100)

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="近 7 天问答次数趋势">
      {ticks.map((t) => {
        const y = padT + (1 - t / niceMax) * (h - padT - padB)
        return (
          <g key={t}>
            <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="currentColor" className="text-ink" strokeOpacity={t === 0 ? 0.18 : 0.08} />
            <text x={padL - 10} y={y + 3.5} textAnchor="end" className="fill-ink-3 font-mono text-[10px]">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </text>
          </g>
        )
      })}

      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="text-ink" />

      {points.map((p, i) =>
        i === points.length - 1 ? (
          <circle key={i} cx={p.x} cy={p.y} r="4" className="fill-seal" />
        ) : (
          <circle key={i} cx={p.x} cy={p.y} r="2.5" className="fill-card stroke-ink" strokeWidth="1.5" />
        ),
      )}

      {last ? (
        <text x={last.x} y={last.y - 10} textAnchor="end" className="fill-seal font-mono text-[11px]">
          {values[values.length - 1]}
        </text>
      ) : null}

      {points.map((p, i) => (
        <text key={i} x={p.x} y={h - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">
          {labels[i]}
        </text>
      ))}
    </svg>
  )
}

function IndexMark({ n }: { n: string }) {
  return <span className="font-mono text-[11px] tabular-nums text-ink-3">{n}</span>
}

export function DashboardPage({ onNavigate }: { onNavigate: (key: NavKey) => void }) {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null)
  const [trend, setTrend] = useState<AnalyticsTrend | null>(null)
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [kbs, setKbs] = useState<Kb[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    Promise.all([
      analyticsOverview(),
      analyticsTrend(7),
      listAuditLogs({ page_size: 5 }),
      listDocuments({ page: 1, page_size: 5 }),
      listKbs(),
    ])
      .then(([o, t, l, d, k]) => {
        if (!alive) return
        setOverview(o)
        setTrend(t)
        setLogs(l.items)
        setDocs(d.items)
        setKbs(k)
      })
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [])

  const kbName = useMemo(() => Object.fromEntries(kbs.map((k) => [k.id, k.name])), [kbs])
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  const weekday = new Date().toLocaleDateString('zh-CN', { weekday: 'long' })

  const kpis = [
    { label: '知识库', value: overview ? String(overview.knowledge_bases) : '—', sub: '可用知识库' },
    {
      label: '文档总数',
      value: overview ? String(overview.documents_total) : '—',
      sub: overview ? `已就绪 ${overview.documents_ready} · 失败 ${overview.documents_failed}` : '',
    },
    { label: '问答次数', value: overview ? String(overview.qa_count) : '—', sub: '累计回答' },
    { label: '活跃成员', value: overview ? String(overview.active_users) : '—', sub: '组织成员' },
  ]

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold leading-snug">{today}</h2>
          <p className="mt-0.5 text-[12px] text-ink-3">{weekday} · 近 7 天概览</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => onNavigate('chat')} className="h-9 rounded-control border border-rule bg-card px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink">
            开始提问
          </button>
          <button onClick={() => onNavigate('knowledge')} className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90">
            新建知识库
          </button>
        </div>
      </section>

      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <article key={kpi.label} className="rounded-card border border-rule bg-card p-5">
            <p className="text-[12px] text-ink-3">{kpi.label}</p>
            <p className="mt-3 text-[30px] font-medium leading-none tabular-nums">{kpi.value}</p>
            <p className="mt-2 text-[12px] tabular-nums text-ink-2">{kpi.sub}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <article className="rounded-card border border-rule bg-card p-6 xl:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-2">
                <IndexMark n="01" />
                <h3 className="text-[15px] font-semibold">问答趋势</h3>
              </div>
              <p className="mt-1 text-[12px] text-ink-3">近 7 天 · 每日回答次数</p>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-ink-3">
              {trend && trend.labels.length > 0 ? `${trend.labels[0]} → ${trend.labels[trend.labels.length - 1]}` : ''}
            </span>
          </div>
          <div className="mt-5">
            {trend ? <TrendChart labels={trend.labels} values={trend.qa} /> : <div className="h-44" />}
          </div>
        </article>

        <article className="rounded-card border border-rule bg-card p-6">
          <div className="flex items-baseline gap-2">
            <IndexMark n="02" />
            <h3 className="text-[15px] font-semibold">最近活动</h3>
          </div>
          {logs.length === 0 ? (
            <p className="mt-4 text-[13px] text-ink-3">暂无操作记录</p>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {logs.map((log) => (
                <li key={log.id} className="flex gap-3 text-[13px] leading-relaxed">
                  <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-ink-3/60" />
                  <span className="min-w-0">
                    <span className="block text-ink-2">{auditText(log)}</span>
                    <span className="mt-0.5 block font-mono text-[11px] text-ink-3">{fmtTime(log.created_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <IndexMark n="03" />
              <h3 className="text-[15px] font-semibold">最近上传文档</h3>
            </div>
            <p className="mt-1 text-[12px] text-ink-3">文档解析与向量化状态</p>
          </div>
          <button onClick={() => onNavigate('documents')} className="text-[12px] text-ink-2 underline-offset-4 transition-colors hover:text-ink hover:underline">
            查看全部
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          {docs.length === 0 ? (
            <p className="text-[13px] text-ink-3">还没有上传文档</p>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule text-[12px] text-ink-3">
                  <th className="py-2 pr-4 font-normal">文档</th>
                  <th className="py-2 pr-4 font-normal">知识库</th>
                  <th className="py-2 pr-4 font-normal">状态</th>
                  <th className="py-2 font-normal">上传时间</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => {
                  const st = docStatus(doc.status)
                  return (
                    <tr key={doc.id} className="border-b border-rule/70 last:border-0">
                      <td className="py-3 pr-4 font-medium">{doc.filename}</td>
                      <td className="py-3 pr-4 text-ink-2">{kbName[doc.kb_id] ?? `#${doc.kb_id}`}</td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-[11px] tabular-nums text-ink-3">{fmtTime(doc.created_at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}
