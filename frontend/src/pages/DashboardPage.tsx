const KPIS = [
  { label: '知识库', value: '12', delta: '+2 本周', tone: 'bg-soft-stone' },
  { label: '文档总数', value: '348', delta: '+24 本周', tone: 'bg-pale-green' },
  { label: '问答次数', value: '1,284', delta: '+18.2%', tone: 'bg-pale-blue' },
  { label: 'Token 用量', value: '1.26M', delta: '+9.4%', tone: 'border border-hairline bg-white' },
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

const STATUS_TONE: Record<string, string> = {
  已就绪: 'bg-[#e7f6ec] text-success',
  处理中: 'bg-[#fdf3e1] text-warning',
  失败: 'bg-[#fdecec] text-danger',
}

function TrendChart() {
  const values = [120, 168, 145, 210, 248, 206, 305]
  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const w = 640
  const h = 200
  const padX = 20
  const padY = 24
  const max = 320
  const stepX = (w - padX * 2) / (values.length - 1)
  const points = values.map((v, i) => ({
    x: padX + i * stepX,
    y: h - padY - (v / max) * (h - padY * 2),
  }))
  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')
  const area = `${padX},${h - padY} ${polyline} ${w - padX},${h - padY}`

  return (
    <div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-52 w-full text-ink"
        preserveAspectRatio="none"
        role="img"
        aria-label="近 7 天问答次数趋势"
      >
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={r}
            x1={padX}
            x2={w - padX}
            y1={padY + (h - padY * 2) * r}
            y2={padY + (h - padY * 2) * r}
            stroke="currentColor"
            strokeOpacity="0.08"
          />
        ))}
        <polygon points={area} fill="currentColor" opacity="0.07" />
        <polyline
          points={polyline}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#fff" stroke="currentColor" strokeWidth="2" />
        ))}
      </svg>
      <div className="mt-2 flex justify-between px-2 font-mono text-[10px] text-muted">
        {days.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.28px] text-muted">Overview</p>
          <h2 className="mt-2 text-[34px] font-medium leading-tight tracking-[-0.02em]">下午好，管理员</h2>
          <p className="mt-1 text-[14px] text-ink/60">今天是 2026年12月28日 · 让我们看看知识库的运行情况。</p>
        </div>
        <div className="flex gap-2">
          <button className="rounded-pill border border-hairline bg-white px-5 py-2.5 text-[13px] transition-colors hover:bg-soft-stone">
            开始提问
          </button>
          <button className="rounded-pill bg-primary px-5 py-2.5 text-[13px] font-medium text-white">
            新建知识库
          </button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((kpi) => (
          <article key={kpi.label} className={`rounded-card p-6 ${kpi.tone}`}>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">{kpi.label}</p>
            <p className="mt-4 text-[38px] leading-none tracking-[-0.03em]">{kpi.value}</p>
            <p className="mt-3 text-[12px] text-ink/60">{kpi.delta}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <article className="rounded-card border border-hairline bg-white p-6 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-medium">问答趋势</h3>
              <p className="mt-0.5 text-[12px] text-muted">近 7 天 · 共 1,284 次问答</p>
            </div>
            <span className="font-mono text-[11px] text-muted">2026-12-22 → 12-28</span>
          </div>
          <div className="mt-6">
            <TrendChart />
          </div>
        </article>

        <article className="rounded-card border border-hairline bg-white p-6">
          <h3 className="text-[15px] font-medium">最近活动</h3>
          <ul className="mt-5 space-y-4">
            {ACTIVITIES.map((a) => (
              <li key={a.text} className="flex gap-3 text-[13px] leading-relaxed">
                <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                <span className="min-w-0">
                  <span className="block text-ink/80">{a.text}</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted">{a.time}</span>
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="rounded-card border border-hairline bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[15px] font-medium">最近上传文档</h3>
            <p className="mt-0.5 text-[12px] text-muted">文档解析与向量化状态</p>
          </div>
          <button className="rounded-pill border border-hairline px-4 py-1.5 text-[12px] text-ink/70 transition-colors hover:bg-soft-stone">
            查看全部
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-hairline font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <th className="py-2.5 pr-4 font-normal">文档</th>
                <th className="py-2.5 pr-4 font-normal">知识库</th>
                <th className="py-2.5 pr-4 font-normal">状态</th>
                <th className="py-2.5 font-normal">上传时间</th>
              </tr>
            </thead>
            <tbody>
              {RECENT_DOCS.map((doc) => (
                <tr key={doc.name} className="border-b border-hairline/60 last:border-0">
                  <td className="py-3 pr-4 font-medium">{doc.name}</td>
                  <td className="py-3 pr-4 text-ink/60">{doc.kb}</td>
                  <td className="py-3 pr-4">
                    <span className={`rounded-pill px-2.5 py-1 text-[11px] ${STATUS_TONE[doc.status]}`}>{doc.status}</span>
                  </td>
                  <td className="py-3 font-mono text-[11px] text-muted">{doc.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}