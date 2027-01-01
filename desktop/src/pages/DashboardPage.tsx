import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { askIntent } from '../intents'
import { cn, fmtInt, relativeTime } from '../lib'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chip,
  ChipGroup,
  Icon,
  IconButton,
  ListRow,
  Page,
  StackList,
  Chevron,
  LinearProgress,
} from '../components/ui'

export function DashboardPage() {
  const { state, navigate, notify } = useStore()
  const [selectedKbId, setSelectedKbId] = useState<string>('')
  const [refreshedAt, setRefreshedAt] = useState<number>(() => Date.now() - 2 * 60_000)
  const [refreshing, setRefreshing] = useState(false)

  const activeKbs = useMemo(() => state.kbs, [state.kbs])
  const recommendations = useMemo(
    () =>
      state.kbs.slice(0, 3).map((k) => ({
        key: k.id,
        icon: k.category === '研发' ? 'terminal' : k.category === '人事' ? 'badge' : 'help',
        title: k.category || '推荐知识库',
        subtitle: `推荐知识库：${k.name} ·「${k.name}里有哪些主要内容？」`,
        question: `${k.name}里有哪些主要内容？`,
        kbId: k.id,
      })),
    [state.kbs],
  )
  const selectedKb = state.kbs.find((k) => k.id === selectedKbId) ?? state.kbs[0]
  const matrixKbs = useMemo(() => [...state.kbs].sort((a, b) => b.score - a.score).slice(0, 3), [state.kbs])
  const detailKbs = useMemo(() => [...state.kbs].sort((a, b) => b.coverage - a.coverage).slice(0, 2), [state.kbs])
  const trend = state.stats.trend.length > 1 ? state.stats.trend : [0, 0]
  const trendMax = Math.max(...trend, 1)

  const refresh = () => {
    if (refreshing) return
    setRefreshing(true)
    window.setTimeout(() => {
      setRefreshedAt(Date.now())
      setRefreshing(false)
      notify('驾驶舱数据已刷新')
    }, 550)
  }

  const goAsk = (question: string, kbId: string) => {
    askIntent.preset = { question, kbId, scopeAll: false }
    navigate('/app/ask', 'slide')
  }

  if (!selectedKb) {
    return (
      <Page title="首页" actions={<WorkspaceBell />}>
        <div className="empty-state">
          <div className="empty-title">还没有知识库</div>
          <div className="empty-desc">先新建一个知识库并连接数据源，驾驶舱会在这里汇总覆盖度与健康度。</div>
        </div>
      </Page>
    )
  }

  return (
    <Page title="首页" actions={<WorkspaceBell />}>
      {/* 工具栏 */}
      <div className="dash-toolbar">
        <span className="eyebrow">工作区 · 总览</span>
        <IconButton
          icon="refresh"
          label="刷新驾驶舱数据"
          size="m"
          className={cn(refreshing && 'is-spinning')}
          onClick={refresh}
        />
        <Button variant="filled" icon="auto_awesome" grow onClick={() => navigate('/app/ask', 'slide')}>
          去提问
        </Button>
      </div>

      <div className="dash-title-row">
        <h2 className="headline-lg">知识库驾驶舱</h2>
        <span className="muted body-sm">更新于 {relativeTime(refreshedAt)}</span>
      </div>

      <ChipGroup>
        <Chip icon="library_books">{activeKbs.length} 个知识库</Chip>
        <Chip icon="description">{fmtInt(state.stats.docsIndexed)} 篇文档</Chip>
        <Chip icon="database">{fmtInt(state.stats.sources)} 个数据源</Chip>
        <Chip icon="forum">本月 {fmtInt(state.stats.qaMonth)} 次问答</Chip>
      </ChipGroup>

      {/* 三面板：为你推荐 / 知识健康度 */}
      <div className="dash-panels">
        <section className="dash-panel" aria-label="为你推荐">
          <div className="dash-panel-head">
            <h3 className="section-heading sh-sm">为你推荐</h3>
            <span className="panel-hint">从常用场景开始</span>
          </div>
          <StackList>
            {recommendations.length > 0 ? (
              recommendations.map((r) => (
                <ListRow
                  key={r.key}
                  icon={r.icon}
                  title={r.title}
                  subtitle={r.subtitle}
                  onClick={() => goAsk(r.question, r.kbId)}
                  trailing={<Chevron />}
                />
              ))
            ) : (
              <div className="inline-empty">
                <Icon name="auto_awesome" size={20} />
                <span>还没有推荐提问：先到「知识库」新建一个知识库。</span>
              </div>
            )}
          </StackList>
        </section>

        <section className="dash-panel" aria-label="知识健康度">
          <div className="dash-panel-head">
            <h3 className="section-heading sh-sm">知识健康度</h3>
            <span className="panel-hint">{selectedKb.name}</span>
          </div>
          <div className="health-chips">
            <ChipGroup>
              <Chip>覆盖 {selectedKb.dims.coverage}</Chip>
              <Chip>时效 {selectedKb.dims.timeliness}</Chip>
            </ChipGroup>
            <ChipGroup>
              <Chip>引用率 {selectedKb.dims.citation}</Chip>
              <Chip>满意度 {selectedKb.dims.satisfaction}</Chip>
            </ChipGroup>
            <ChipGroup>
              <Chip icon="database">数据源健康 {selectedKb.dims.sourceHealth}</Chip>
            </ChipGroup>
          </div>
          <div className="health-meter">
            <div className="h-row between">
              <span className="body-sm muted">综合健康度</span>
              <span className="body-sm bold num">{selectedKb.score} / 100</span>
            </div>
            <LinearProgress value={selectedKb.score} label="综合健康度" />
            <p className="hint-text">健康度由覆盖、时效、引用率、满意度与数据源健康五个维度加权计算。</p>
          </div>
        </section>
      </div>

      {/* 知识库覆盖矩阵 */}
      <section className="dash-panel matrix-panel" aria-label="知识库覆盖矩阵">
        <div className="matrix-head-row">
          <div className="matrix-intro">
            <h3 className="section-heading sh-sm">知识库覆盖矩阵</h3>
            <p className="hint-text">按 5 个维度综合评分，点击知识库可切换右侧健康度与下方摘要。</p>
          </div>
          <div className="grow">
            <StackList>
              {matrixKbs.map((k, idx) => (
                <ListRow
                  key={k.id}
                  icon="library_books"
                  title={k.name}
                  subtitle={
                    idx === 0
                      ? `综合 ${k.score} 分 · 5 个维度（覆盖 / 时效 / 引用 / 满意度 / 数据源）`
                      : `综合 ${k.score} 分`
                  }
                  selected={k.id === selectedKb.id}
                  onClick={() => setSelectedKbId(k.id)}
                />
              ))}
            </StackList>
          </div>
        </div>

        <StackList>
          {detailKbs.map((k) => (
            <ListRow
              key={k.id}
              icon="library_books"
              title={k.name}
              subtitle={`文档 ${k.docs} · 数据源 ${k.sources} · 问答 ${k.qaCount} 次 · 覆盖 ${k.coverage}%`}
              selected={k.id === selectedKb.id}
              onClick={() => setSelectedKbId(k.id)}
            />
          ))}
        </StackList>

        <ChipGroup>
          <Chip selected>已选中：{selectedKb.name}</Chip>
          <Chip>覆盖 {selectedKb.coverage}%</Chip>
          <Chip>问答 {selectedKb.qaCount} 次</Chip>
        </ChipGroup>

        <div className="trend-line">
          <span className="trend-text">
            近 7 天问答 {trend[0]} → {trend[trend.length - 1]} <span className="trend-up">↑</span>
          </span>
          <span className="trend-bars" aria-hidden="true">
            {trend.map((v, i) => (
              <span
                key={i}
                className={cn('trend-bar', i === trend.length - 1 && 'is-last')}
                style={{ height: `${Math.max(16, Math.round((v / trendMax) * 100))}%` }}
              />
            ))}
          </span>
          <span className="hint-text">近 7 天每日问答次数，数据来自分析接口</span>
        </div>
      </section>
    </Page>
  )
}
