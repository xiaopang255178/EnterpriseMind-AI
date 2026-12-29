const KPIS = [
  { label: '知识库', value: '12', delta: '+2 本周' },
  { label: '文档总数', value: '348', delta: '+24 本周' },
  { label: '问答次数', value: '1,284', delta: '+18.2% 较上周' },
  { label: 'Token 用量', value: '1.26M', delta: '+9.4% 较上周' },
]

const RECENT_DOCS = [
  { name: '产品使用手册 v2.1.pdf', kb: '产品手册库', status: '已就绪', time: '10 分钟前' },
  { name: '退款与售后 FAQ.docx', kb: '客户支持 FAQ', status: '已就绪', time: '1 小时前' },
  { name: '接口鉴权规范.md', kb: '研发规范知识库', status: '处理中', time: '2 小时前' },
  { name: '发布流程与回滚清单.pdf', kb: '研发规范知识库', status: '已就绪', time: '昨天 18:20' },
  { name: '合同模板（2026 版）.docx', kb: '合同法务资料', status: '失败', time: '昨天 10:05' },
]

const ACTIVITIES = [
  { text: '管理员 创建了知识库「客户支持 FAQ」', time: '12 分钟前' },
  { text: '文档《产品使用手册 v2.1.pdf》处理完成', time: '1 小时前' },
  { text: '模型配置「DeepSeek-V3」连通性测试通过', time: '3 小时前' },
  { text: '问答会话「退款流程怎么走？」获得 3 条引用', time: '昨天 16:20' },
  { text: '新成员 lin@enterprisemind.ai 加入研发规范知识库', time: '昨天 09:42' },
]

const STATUS_DOT: Record<string, string> = {
  已就绪: 'bg-good',
  处理中: 'bg-warn',
  失败: 'bg-bad',
}

const SERIES = [120, 168, 145, 210, 248, 206, 305]
const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

function TrendChart() {
  const w = 640
  const h = 220
  const padL = 40
  const padR = 16
  const padT = 20
  const padB = 28
  const max = 320
  const stepX = (w - padL - padR) / (SERIES.length - 1)
  const points = SERIES.map((v, i) => ({
    x: padL + i * stepX,
    y: padT + (1 - v / max) * (h - padT - padB),
  }))
  const line = points.map((p) => `${p.x},${p.y}`).join(' ')
  const last = points[points.length - 1]
  const ticks = [0, 100, 200, 300]

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="近 7 天问答次数趋势">
      {ticks.map((t) => {
        const y = padT + (1 - t / max) * (h - padT - padB)
        return (
          <g key={t}>
            <line
              x1={padL}
              x2={w - padR}
              y1={y}
              y2={y}
              stroke="currentColor"
              className="text-ink"
              strokeOpacity={t === 0 ? 0.18 : 0.08}
            />
            <text x={padL - 10} y={y + 3.5} textAnchor="end" className="fill-ink-3 font-mono text-[10px]">
              {t}
            </text>
          </g>
        )
      })}

      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="text-ink"
      />

      {points.map((p, i) => {
        const isLast = i === points.length - 1
        return isLast ? (
          <circle key={i} cx={p.x} cy={p.y} r="4" className="fill-seal" />
        ) : (
          <circle key={i} cx={p.x} cy={p.y} r="2.5" className="fill-card stroke-ink" strokeWidth="1.5" />
        )
      })}

      <text x={last.x} y={last.y - 10} textAnchor="end" className="fill-seal font-mono text-[11px]">
        {SERIES[SERIES.length - 1]}
      </text>

      {points.map((p, i) => (
        <text key={i} x={p.x} y={h - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">
          {DAYS[i]}
        </text>
      ))}
    </svg>
  )
}

function IndexMark({ n }: { n: string }) {
  return <span className="font-mono text-[11px] tabular-nums text-ink-3">{n}</span>
}

export function DashboardPage() {
  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold leading-snug">2026年12月28日</h2>
          <p className="mt-0.5 text-[12px] text-ink-3">周一 · 近 7 天概览</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="h-9 rounded-control border border-rule bg-card px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink">
            开始提问
          </button>
          <button className="h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90">
            新建知识库
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((kpi) => (
          <article key={kpi.label} className="rounded-card border border-rule bg-card p-5">
            <p className="text-[12px] text-ink-3">{kpi.label}</p>
            <p className="mt-3 text-[30px] font-medium leading-none tabular-nums">{kpi.value}</p>
            <p className="mt-2 text-[12px] tabular-nums text-ink-2">{kpi.delta}</p>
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
              <p className="mt-1 text-[12px] text-ink-3">近 7 天 · 共 1,284 次问答</p>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-ink-3">12-22 → 12-28</span>
          </div>
          <div className="mt-5">
            <TrendChart />
          </div>
        </article>

        <article className="rounded-card border border-rule bg-card p-6">
          <div className="flex items-baseline gap-2">
            <IndexMark n="02" />
            <h3 className="text-[15px] font-semibold">最近活动</h3>
          </div>
          <ul className="mt-4 space-y-3.5">
            {ACTIVITIES.map((a) => (
              <li key={a.text} className="flex gap-3 text-[13px] leading-relaxed">
                <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-ink-3/60" />
                <span className="min-w-0">
                  <span className="block text-ink-2">{a.text}</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-ink-3">{a.time}</span>
                </span>
              </li>
            ))}
          </ul>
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
          <button className="text-[12px] text-ink-2 underline-offset-4 transition-colors hover:text-ink hover:underline">
            查看全部
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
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
              {RECENT_DOCS.map((doc) => (
                <tr key={doc.name} className="border-b border-rule/70 last:border-0">
                  <td className="py-3 pr-4 font-medium">{doc.name}</td>
                  <td className="py-3 pr-4 text-ink-2">{doc.kb}</td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[doc.status]}`} />
                      {doc.status}
                    </span>
                  </td>
                  <td className="py-3 font-mono text-[11px] tabular-nums text-ink-3">{doc.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
