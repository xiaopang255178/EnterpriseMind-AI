import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { askIntent } from '../intents'
import { renderAnswerWithCites } from '../rag'
import { copyText, fmtInt, qaLimitOf, tierById, currentOrg } from '../lib'
import type { SourceRef, Turn } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import FoldSend from '../components/FoldSend'
import {
  Button,
  ButtonGroup,
  Chip,
  ChipGroup,
  FilterChip,
  Icon,
  IconButton,
  ListRow,
  Modal,
  Page,
  StackList,
  TextField,
  Chevron,
} from '../components/ui'

type TimeFilter = '全部' | '近 7 天' | '近 30 天'
const TIME_FILTERS: TimeFilter[] = ['全部', '近 7 天', '近 30 天']

// 输入框提示词（需求描述文本）
const ASK_HINT =
  'Add the "Command button" animated component to my project.\n' +
  'How it should look and move: https://designbookmark.com/motion#db-command-button\n' +
  'Code: https://designbookmark.com/motion-src/react/command-button.tsx (one React file, Tailwind v4 classes, `motion` for the springs, MIT).\n' +
  '1. Read that file first, then look at my project.\n' +
  '2. If it uses React, save it in my components folder and install `motion` if it is missing. Otherwise rebuild it with what my project uses and keep the same spring values.\n' +
  '3. Use my colors, fonts and corner radius, and write real text for my product in place of the demo text.\n' +
  '4. If I did not say where it goes, ask me before you add it to a page.\n' +
  '5. Run the project, check that it works, then tell me in simple words where to see it.'

export function AskPage() {
  const { state, mutate, notify, navigate, actions } = useStore()
  const initialConv = state.conversations.find((c) => c.id === state.activeConversationId) ?? null
  const openedFromHistory = state.activeConversationId !== null && state.activeConversationId !== 'conv-format'

  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [selectedKbId, setSelectedKbId] = useState<string>(() => initialConv?.kbId ?? state.kbs[0]?.id ?? '')
  const [scopeAll, setScopeAll] = useState(!openedFromHistory)
  const loadedConvRef = useRef<Set<string>>(new Set())
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('全部')
  const [sourceFilter, setSourceFilter] = useState('全部数据源')
  const [sourceModal, setSourceModal] = useState<SourceRef | null>(null)
  const [answerModal, setAnswerModal] = useState(false)

  const activeConv = state.conversations.find((c) => c.id === state.activeConversationId) ?? null
  const latestTurn: Turn | null = activeConv && activeConv.turns.length ? activeConv.turns[activeConv.turns.length - 1] : null
  const activeKb = state.kbs.find((k) => k.id === selectedKbId) ?? state.kbs[0] ?? null

  // 来自驾驶舱推荐的预设问题：填入输入框并把检索范围切到推荐的知识库
  useEffect(() => {
    const preset = askIntent.preset
    if (!preset) return
    askIntent.preset = null
    setQuestion(preset.question)
    if (preset.kbId) setSelectedKbId(preset.kbId)
    setScopeAll(preset.scopeAll ?? false)
    setTimeFilter('全部')
    setSourceFilter('全部数据源')
    mutate((d) => {
      d.activeConversationId = null
    })
  }, [mutate])

  // 从会话记录 / 刷新后恢复：按会话 id 向后端拉取消息并转换为轮次
  useEffect(() => {
    const id = state.activeConversationId
    if (!id || !/^\d+$/.test(id)) return
    if (loadedConvRef.current.has(id)) return
    loadedConvRef.current.add(id)
    actions.loadConversation(id).catch(() => {
      loadedConvRef.current.delete(id)
      notify('加载会话消息失败，请稍后重试', { tone: 'error' })
    })
  }, [state.activeConversationId, actions, notify])

  const sourceOptions = useMemo(() => {
    const names = Array.from(new Set((latestTurn?.sources ?? []).map((s) => s.sourceName)))
    return ['全部数据源', ...names]
  }, [latestTurn])

  useEffect(() => {
    if (!sourceOptions.includes(sourceFilter)) setSourceFilter('全部数据源')
  }, [sourceOptions, sourceFilter])

  const filteredSources = useMemo(() => {
    let refs = latestTurn?.sources ?? []
    if (timeFilter !== '全部') {
      const days = timeFilter === '近 7 天' ? 7 : 30
      refs = refs.filter((r) => {
        const doc = state.docs.find((d) => d.id === r.docId)
        if (!doc) return true
        return Date.now() - doc.indexedAt <= days * 86_400_000
      })
    }
    if (sourceFilter !== '全部数据源') refs = refs.filter((r) => r.sourceName === sourceFilter)
    return refs
  }, [latestTurn, timeFilter, sourceFilter, state.docs])

  const kbChipList = useMemo(() => {
    const base = state.kbs.slice(0, 4)
    if (activeKb && !base.some((k) => k.id === activeKb.id)) return [...base, activeKb]
    return base
  }, [state.kbs, activeKb])

  const remaining = Math.max(0, state.due.dailyLimit - state.due.dailyUsed)
  const monthly = useMemo(() => {
    const org = currentOrg(state)
    const tier = tierById(state, org.tierId)
    return qaLimitOf(org, tier)
  }, [state])

  const ask = async (): Promise<boolean> => {
    const q = question.trim()
    if (!q) {
      notify('请先输入一个关于企业知识的问题')
      return false
    }
    if (asking) return false
    const kbIds = scopeAll ? state.kbs.map((k) => k.id) : activeKb ? [activeKb.id] : []
    if (kbIds.length === 0) {
      notify('请先选择至少一个知识库')
      return false
    }
    const org = currentOrg(state)
    if (monthly !== null && org.qaUsed >= monthly && !state.settings.apiKey) {
      notify('本月问答额度已用完：可升级套餐或兑换额度', {
        actionLabel: '去兑换',
        onAction: () => navigate('/app/redeem', 'slide'),
        tone: 'error',
      })
      return false
    }
    if (state.due.dailyUsed >= state.due.dailyLimit) {
      notify('今日额度已用完：可兑换 / 升级套餐，或在系统设置填自己的 API Key', {
        actionLabel: '去兑换',
        onAction: () => navigate('/app/redeem', 'slide'),
        tone: 'error',
      })
      return false
    }

    setAsking(true)
    try {
      const kbParam = scopeAll ? null : activeKb ? Number(activeKb.id) : null
      const convParam = state.activeConversationId && /^\d+$/.test(state.activeConversationId) ? Number(state.activeConversationId) : null
      const res = await actions.ask(q, kbParam, convParam)
      setQuestion('')
      setTimeFilter('全部')
      setSourceFilter('全部数据源')
      const n = res.citations?.length ?? 0
      if (n > 0) {
        notify(`已回答 · 置信度 ${Math.round((res.confidence ?? 0) * 100)}% · 响应 ${res.latency_ms ?? 0}ms`)
      } else {
        notify(res.refused ? '未在所选知识库找到足够依据，请尝试更换知识库范围或换一种问法' : '已回答，但未匹配到可引用的来源')
      }
      return true
    } catch (e) {
      notify(e instanceof Error ? e.message : '提问失败，请稍后重试', { tone: 'error' })
      return false
    } finally {
      setAsking(false)
    }
  }

  // 纸飞机发送按钮：发送失败时进入「重试」状态
  const sendByButton = async () => {
    const ok = await ask()
    if (!ok) throw new Error('发送未完成')
  }

  const startNewConversation = () => {
    mutate((d) => {
      d.activeConversationId = null
    })
    setQuestion('')
    setTimeFilter('全部')
    setSourceFilter('全部数据源')
    notify('已开始新对话，输入问题后点击「发送」')
  }

  const toggleFeedback = async (kind: 'up' | 'down') => {
    if (!latestTurn || !activeConv) return
    const next = latestTurn.feedback === kind ? null : kind
    if (next) {
      try {
        await actions.rate(latestTurn.id, kind)
      } catch (e) {
        notify(e instanceof Error ? e.message : '反馈提交失败，请稍后重试', { tone: 'error' })
        return
      }
    }
    mutate((d) => {
      const conv = d.conversations.find((c) => c.id === activeConv.id)
      const t = conv?.turns.find((x) => x.id === latestTurn.id)
      if (t) t.feedback = next
    })
    notify(next === 'up' ? '感谢反馈，已标记为有帮助' : next === 'down' ? '已记录需改进，我们会用于优化检索质量' : '已取消反馈')
  }

  const toggleBookmark = () => {
    if (!latestTurn || !activeConv) return
    const next = !latestTurn.bookmarked
    mutate((d) => {
      const conv = d.conversations.find((c) => c.id === activeConv.id)
      const t = conv?.turns.find((x) => x.id === latestTurn.id)
      if (t) t.bookmarked = next
    })
    notify(next ? '已收藏这条回答' : '已取消收藏')
  }

  const copyAnswer = async () => {
    if (!latestTurn) return
    const sourceLines = latestTurn.sources.map((s, i) => `[${i + 1}] ${s.name}（${s.sourceName}）`).join('\n')
    const text = `${latestTurn.question}\n\n${latestTurn.answer}${sourceLines ? `\n\n来源：\n${sourceLines}` : ''}`
    const ok = await copyText(text)
    notify(ok ? '已复制回答与来源引用' : '复制失败，请手动选择文本复制', ok ? undefined : { tone: 'error' })
  }

  const openOriginal = (ref: SourceRef) => {
    const src = state.sources.find((s) => s.id === ref.sourceId)
    if (src?.status === 'failed') {
      notify(`源端读取失败：${src.error ?? '连接异常'}，仅展示索引摘要`, { tone: 'error' })
      return
    }
    notify(`已从「${ref.sourceName}」按需读取原文；原文不会存储在本平台`)
  }

  const latencyText = latestTurn ? (latestTurn.latencyMs > 0 ? `${latestTurn.latencyMs}ms` : '—') : '—'
  const metricsLatency = latencyText
  const metricsSources = latestTurn ? `${latestTurn.sources.length} 条` : '—'
  const metricsConfidence = latestTurn ? `${latestTurn.confidence}%` : '—'

  return (
    <Page title="AI 问答" actions={<WorkspaceBell />}>
      {/* 提问行：居中输入框 + 发送按钮（纸飞机） */}
      <div className="ask-top-row">
        <TextFieldAsk
          value={question}
          onValueChange={setQuestion}
          onSubmit={() => {
            void ask()
          }}
        />
        <FoldSend
          className="ask-send"
          label="发送"
          pendingLabel="发送中"
          successLabel="已发送"
          retryLabel="重试"
          width={116}
          height={56}
          onSend={sendByButton}
        />
      </div>

      {/* 响应指标 */}
      <div className="ask-metrics-row">
        <ChipGroup className="ask-metrics">
          <Chip>响应 {metricsLatency}</Chip>
          <Chip>来源 {metricsSources}</Chip>
          <Chip>置信度 {metricsConfidence}</Chip>
        </ChipGroup>
      </div>

      <div className="sources-heading-row">
        <h3 className="section-heading sources-heading">来源引用（{filteredSources.length} 条）</h3>
      </div>

      {/* 范围筛选 + 来源引用列表 */}
      <div className="ask-filter-row">
        <ChipGroup>
          <FilterChip label="全部知识库" selected={scopeAll} onClick={() => setScopeAll(true)} />
          <FilterChip
            label={`时间范围：${timeFilter}`}
            selected={false}
            onClick={() => setTimeFilter(TIME_FILTERS[(TIME_FILTERS.indexOf(timeFilter) + 1) % TIME_FILTERS.length])}
          />
          <FilterChip
            label={`来源：${sourceFilter}`}
            selected={false}
            onClick={() => {
              const idx = sourceOptions.indexOf(sourceFilter)
              setSourceFilter(sourceOptions[(idx + 1) % sourceOptions.length])
            }}
          />
        </ChipGroup>

        <div className="grow ask-citations">
          {filteredSources.length > 0 ? (
            <StackList>
              {filteredSources.map((ref) => (
                <ListRow
                  key={ref.docId}
                  icon="description"
                  title={ref.name}
                  subtitle={ref.supporting}
                  onClick={() => setSourceModal(ref)}
                  trailing={<Chevron />}
                />
              ))}
            </StackList>
          ) : (
            <div className="inline-empty">
              <Icon name="filter_alt_off" size={20} />
              <span>{latestTurn ? '当前筛选下没有来源引用，试试切换时间范围或数据源' : '提交问题后，引用的远程文档会出现在这里'}</span>
            </div>
          )}
        </div>
      </div>

      {/* 知识库选择 + 新对话 / Ask AI */}
      <div className="h-row between ask-kb-row">
        <ChipGroup>
          {kbChipList.map((kb) => (
            <FilterChip
              key={kb.id}
              label={kb.name}
              selected={!scopeAll && activeKb?.id === kb.id}
              onClick={() => {
                setSelectedKbId(kb.id)
                setScopeAll(false)
              }}
            />
          ))}
        </ChipGroup>
        <ButtonGroup>
          <Button variant="text" onClick={startNewConversation}>
            新对话
          </Button>
        </ButtonGroup>
      </div>

      <h2 className="section-heading sh-lg ask-question">{latestTurn ? latestTurn.question : '开始一个新问题'}</h2>

      {/* 回答卡 + 查看全部会话 */}
      <div className="answer-row">
        {latestTurn ? (
          <button
            type="button"
            className="filled-card answer-card pressable"
            style={{ minHeight: 200 }}
            onClick={() => setAnswerModal(true)}
            aria-label="查看回答详情与全部来源"
          >
            <div className="filled-card-head">
              <h3 className="filled-card-title">
                AI 回答 · 置信度 {latestTurn.confidence}% · 响应 {latencyText}
              </h3>
              <span className="answer-badge">
                <Icon name="verified" size={18} />
                {latestTurn.confidence >= 85 ? '高置信度' : latestTurn.confidence >= 60 ? '中置信度' : '依据不足'}
              </span>
            </div>
            <p className="answer-body">
              {renderAnswerWithCites(latestTurn.answer).map((part, i) =>
                part.cite ? (
                  <span key={i} className="cite-mark" aria-label={`引用来源 ${part.cite}`}>
                    {part.cite}
                  </span>
                ) : (
                  <span key={i}>{part.text}</span>
                ),
              )}
            </p>
            <div className="answer-foot">
              <span className="answer-source-chip">
                <Icon name="link" size={16} />
                {latestTurn.sources.length > 0 ? latestTurn.sources.map((s) => s.name).join(' · ') : '暂无来源引用'}
              </span>
              <span className="answer-meta">
                <Icon name="schedule" size={16} />
                {latencyText} · {latestTurn.sources.length} 条来源
              </span>
            </div>
            {latestTurn.readFailed ? (
              <div className="answer-fail">
                <Icon name="cloud_off" size={16} />
                源端读取失败，仅展示索引摘要
              </div>
            ) : null}
          </button>
        ) : (
          <div className="filled-card answer-card answer-empty" style={{ minHeight: 200 }}>
            <div className="filled-card-head">
              <h3 className="filled-card-title">等待提问</h3>
              <span className="answer-badge">
                <Icon name="auto_awesome" size={18} />
                RAG 就绪
              </span>
            </div>
            <p className="answer-body muted">
              {activeKb
                ? `当前检索范围：${scopeAll ? '全部知识库' : activeKb.name}。在上方输入问题后按 Enter 或点击「发送」，回答会附带来源引用、置信度与响应耗时。`
                : '请先在「知识库」中创建知识库，再回来提问。'}
            </p>
            <div className="answer-foot">
              <span className="answer-source-chip">
                <Icon name="shield" size={16} />
                文档不落本平台，仅按需读取原文
              </span>
            </div>
          </div>
        )}
        <Button variant="text" icon="history" onClick={() => navigate('/app/history', 'slide')}>
          查看全部会话
        </Button>
      </div>

      {/* 反馈与收藏 */}
      <div className="h-row between ask-feedback-row">
        <ButtonGroup>
          <Button variant="text" disabled={!latestTurn} onClick={copyAnswer}>
            复制
          </Button>
          {latestTurn?.feedback === 'up' ? (
            <Button variant="tonal" icon="thumb_up" onClick={() => toggleFeedback('up')}>
              有帮助
            </Button>
          ) : (
            <Button variant="text" disabled={!latestTurn} onClick={() => toggleFeedback('up')}>
              有帮助
            </Button>
          )}
          {latestTurn?.feedback === 'down' ? (
            <Button variant="tonal" icon="thumb_down" onClick={() => toggleFeedback('down')}>
              需改进
            </Button>
          ) : (
            <Button variant="text" disabled={!latestTurn} onClick={() => toggleFeedback('down')}>
              需改进
            </Button>
          )}
        </ButtonGroup>
        <IconButton
          icon={latestTurn?.bookmarked ? 'bookmark' : 'bookmark_border'}
          label="收藏这条回答"
          size="m"
          selected={!!latestTurn?.bookmarked}
          disabled={!latestTurn}
          onClick={toggleBookmark}
        />
      </div>

      <div className="ask-quota-row">
        <Chip icon="bolt" error={remaining <= 0}>
          今日平台额度 {fmtInt(state.due.dailyUsed)} / {fmtInt(state.due.dailyLimit)} · 剩余 {fmtInt(remaining)} 次
        </Chip>
        <span className="hint-text">
          本月已用 {fmtInt(currentOrg(state).qaUsed)} / {monthly === null ? '不限' : fmtInt(monthly)} 次 · 自配 API Key 不消耗平台额度
        </span>
      </div>

      {/* 来源详情 */}
      <Modal
        open={!!sourceModal}
        title={sourceModal ? sourceModal.name : '来源引用'}
        icon="description"
        onClose={() => setSourceModal(null)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setSourceModal(null)}>
              关闭
            </Button>
            <Button variant="outlined" icon="open_in_new" onClick={() => sourceModal && openOriginal(sourceModal)}>
              按需读取原文
            </Button>
          </>
        }
      >
        {sourceModal ? (
          <>
            <div className="h-row wrap">
              <Chip icon="tag">文档 #{sourceModal.docNumber}</Chip>
              <Chip icon="database">{sourceModal.sourceName}</Chip>
              <Chip icon="target">相关度 {sourceModal.relevance}%</Chip>
            </div>
            <div className="source-snippet">{sourceModal.snippet}</div>
            {state.sources.find((s) => s.id === sourceModal.sourceId)?.status === 'failed' ? (
              <div className="modal-note is-error">
                该文档所在数据源「{sourceModal.sourceName}」当前读取失败，回答只展示已建立的索引摘要。可前往「文档管理」更新凭据后重试。
              </div>
            ) : (
              <div className="modal-note">平台仅保存连接信息与向量索引；点击「按需读取原文」时才会从你的服务器实时读取。</div>
            )}
          </>
        ) : null}
      </Modal>

      {/* 回答详情 */}
      <Modal
        open={answerModal && !!latestTurn}
        title="回答详情"
        icon="fact_check"
        onClose={() => setAnswerModal(false)}
        size="lg"
        actions={
          <Button variant="filled" onClick={() => setAnswerModal(false)}>
            完成
          </Button>
        }
      >
        {latestTurn ? (
          <>
            <div className="h-row wrap">
              <Chip icon="verified">置信度 {latestTurn.confidence}%</Chip>
              <Chip icon="schedule">响应 {latencyText}</Chip>
              <Chip icon="link">{latestTurn.sources.length} 条来源</Chip>
              {latestTurn.readFailed ? <Chip icon="cloud_off" error>源端读取失败</Chip> : null}
            </div>
            <div className="modal-question">{latestTurn.question}</div>
            <div className="source-snippet is-answer">{latestTurn.answer}</div>
            {latestTurn.readFailed ? (
              <div className="modal-note is-error">源端读取失败，仅展示索引摘要。</div>
            ) : null}
            <div className="field-label">来源引用</div>
            {latestTurn.sources.length ? (
              <StackList>
                {latestTurn.sources.map((s) => (
                  <ListRow
                    key={s.docId}
                    icon="description"
                    title={s.name}
                    subtitle={`${s.supporting} · 相关度 ${s.relevance}%`}
                    onClick={() => {
                      setAnswerModal(false)
                      setSourceModal(s)
                    }}
                    trailing={<Chevron />}
                  />
                ))}
              </StackList>
            ) : (
              <div className="modal-note">本次回答没有匹配到可引用的文档片段。</div>
            )}
          </>
        ) : null}
      </Modal>
    </Page>
  )
}

/* 提问输入框：填充样式、多行、Enter 发送 / Shift+Enter 换行 */
function TextFieldAsk({
  value,
  onValueChange,
  onSubmit,
}: {
  value: string
  onValueChange: (v: string) => void
  onSubmit: () => void
}) {
  return (
    <TextField
      variant="filled"
      className="ask-input"
      label={ASK_HINT}
      leadingIcon="edit"
      supportingText="按 Enter 发送，Shift+Enter 换行"
      textarea
      rows={1}
      value={value}
      onValueChange={onValueChange}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          e.preventDefault()
          onSubmit()
        }
      }}
    />
  )
}
