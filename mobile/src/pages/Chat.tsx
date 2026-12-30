import { useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react'
import {
  ask,
  listDocuments,
  listKbs,
  listMessages,
  sendFeedback,
  uploadDocument,
  type ChatMessage,
  type Citation,
  type DocumentItem,
  type Kb,
} from '../api'

/* ── 小图标 ── */
function I({ className = 'h-4 w-4', children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  )
}
const SparkIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M11 3.5l1.6 4.3 4.3 1.6-4.3 1.6L11 15.3 9.4 11 5.1 9.4l4.3-1.6z" />
    <path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
  </I>
)
const FocusIcon = (p: { className?: string }) => (
  <I {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 4v3M12 17v3M4 12h3M17 12h3" />
  </I>
)
const ChevronDown = (p: { className?: string }) => (
  <I {...p}>
    <path d="M6 9l6 6 6-6" />
  </I>
)
const PaperclipIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.1-7.1" />
  </I>
)
const BookIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M12 6.5C10.5 5.2 8.5 4.7 5 5v13c3.5-.3 5.5.2 7 1.5 1.5-1.3 3.5-1.8 7-1.5V5c-3.5-.3-5.5.2-7 1.5z" />
    <path d="M12 6.5v13" />
  </I>
)
const SlidersIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M4 6h8M16 6h4M4 12h3M11 12h9M4 18h10M18 18h2" />
    <circle cx="14" cy="6" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="16" cy="18" r="2" />
  </I>
)
const CopyIcon = (p: { className?: string }) => (
  <I {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h9a1 1 0 0 1 1 1v1" />
  </I>
)
const ThumbUpIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M7 10v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z" />
    <path d="M7 10l3.6-6.4a1.6 1.6 0 0 1 2.9 1V9h5.2a2 2 0 0 1 1.9 2.4l-1.2 6a2 2 0 0 1-2 1.6H7" />
  </I>
)
const ThumbDownIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M7 14V4H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1z" />
    <path d="M7 14l3.6 6.4a1.6 1.6 0 0 0 2.9-1V15h5.2a2 2 0 0 0 1.9-2.4l-1.2-6a2 2 0 0 0-2-1.6H7" />
  </I>
)
const BookmarkIcon = ({ filled, className = 'h-4 w-4' }: { filled: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M6 4h12v17l-6-4-6 4z" />
  </svg>
)
const RefreshIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
    <path d="M20 20v-4h-4" />
  </I>
)
const BoltIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M13 2.5L4.5 14H11l-1 7.5L19 10h-6.5z" />
  </I>
)
const LayersIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M12 3l9 5-9 5-9-5z" />
    <path d="M3 13l9 5 9-5" />
  </I>
)
const ShieldIcon = (p: { className?: string }) => (
  <I {...p}>
    <path d="M12 3l8 3v6c0 4.8-3.4 7.8-8 9-4.6-1.2-8-4.2-8-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </I>
)
const HistoryMini = (p: { className?: string }) => (
  <I {...p}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
    <path d="M3.5 4.5v4h4" />
    <path d="M12 8v4.2l2.8 1.8" />
  </I>
)

/* ── 工具函数 ── */
function confidenceOf(citations: number, refused = false): number {
  if (refused || citations <= 0) return 0
  return Math.min(0.96, Math.round((0.62 + 0.07 * Math.min(citations, 5)) * 100) / 100)
}

function fmtLatency(ms: number): string {
  return ms < 1000 ? `${Math.max(1, Math.round(ms))}ms` : `${(ms / 1000).toFixed(1)}s`
}

function fmtWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  return sameDay ? `今天 ${hm}` : `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
}

const FOLLOWUPS: string[][] = [
  ['能给出更具体的操作步骤吗？', '相关的制度依据是什么？', '这个要求适用于哪些岗位？', '还有哪些需要注意的地方？'],
  ['请用一句话总结要点', '这个规定从什么时候开始执行？', '有没有例外情况？', '相关的流程由哪个部门负责？'],
  ['能否举一个实际例子？', '如果不符合要求会怎样？', '需要提交哪些材料？', '在哪里可以找到原始文档？'],
]

const FALLBACK_SUGGESTIONS = ['公司有哪些主要制度？', '如何申请系统权限？', '新人入职需要了解什么？', '最近更新了哪些文档？']

/* ── 子组件 ── */
function ConfidenceBadge({ conf, refused }: { conf: number; refused: boolean }) {
  const pct = Math.round(conf * 100)
  const tone =
    refused || conf <= 0
      ? { dot: 'bg-ink-3', label: '未找到依据' }
      : conf >= 0.85
        ? { dot: 'bg-good', label: '高置信度' }
        : conf >= 0.65
          ? { dot: 'bg-warn', label: '中等置信度' }
          : { dot: 'bg-bad', label: '低置信度' }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rule bg-raised/60 px-2 py-0.5 text-[10.5px]">
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      <span className="text-ink-2">{tone.label}</span>
      <span className="font-mono tabular-nums text-ink">{pct}%</span>
    </span>
  )
}

function Kpi({ label, value, icon, tint }: { label: string; value: string; icon: ReactNode; tint: string }) {
  return (
    <div className="px-3 py-3">
      <p className="font-mono text-[19px] font-medium leading-none tracking-[-0.02em] tabular-nums text-ink">{value}</p>
      <div className="mt-2 flex items-center justify-between gap-1">
        <span className="truncate text-[11px] text-ink-3">{label}</span>
        <span className={tint}>{icon}</span>
      </div>
    </div>
  )
}

function AnswerBody({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const nodes: ReactNode[] = []
  let items: string[] = []
  let key = 0
  const flush = () => {
    if (!items.length) return
    const current = items
    items = []
    nodes.push(
      <ul key={`ul-${key++}`} className="my-2 space-y-1.5">
        {current.map((it, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-ink-3" />
            <span className="min-w-0">{it}</span>
          </li>
        ))}
      </ul>,
    )
  }
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      flush()
      continue
    }
    const bullet = line.match(/^[-*•]\s+(.*)$/)
    const numbered = line.match(/^\d+[.、)]\s+(.*)$/)
    if (bullet || numbered) {
      items.push((bullet ? bullet[1] : numbered ? numbered[1] : line).replace(/\*\*/g, ''))
      continue
    }
    flush()
    const clean = line.replace(/\*\*/g, '')
    const isHeading = clean.length <= 24 && /[：:]$/.test(clean)
    if (isHeading) {
      nodes.push(
        <p key={`h-${key++}`} className="mt-3.5 text-[13px] font-semibold text-ink first:mt-0">
          {clean}
        </p>,
      )
    } else {
      nodes.push(
        <p key={`p-${key++}`} className="mt-2 leading-[1.75] first:mt-0">
          {clean}
        </p>,
      )
    }
  }
  flush()
  return <>{nodes}</>
}

/* ── 主页面 ── */
export function Chat({
  initialConversationId = null,
  avatarChar = '我',
  onOpenHistory,
  onOpenKnowledge,
}: {
  initialConversationId?: number | null
  avatarChar?: string
  onOpenHistory?: () => void
  onOpenKnowledge?: () => void
}) {
  const [kbs, setKbs] = useState<Kb[]>([])
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [activeId, setActiveId] = useState<number | null>(initialConversationId)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [kbId, setKbId] = useState<number | ''>('')
  const [days, setDays] = useState<'' | '7' | '30'>('')
  const [docId, setDocId] = useState<number | ''>('')
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [uploading, setUploading] = useState(false)
  const [rated, setRated] = useState<Record<number, 'up' | 'down'>>({})
  const [meta, setMeta] = useState<{ latencyMs: number | null; confidence: number | null }>({ latencyMs: null, confidence: null })
  const [copied, setCopied] = useState(false)
  const [bookmarks, setBookmarks] = useState<Record<number, boolean>>({})
  const [showAllSources, setShowAllSources] = useState(false)
  const [followupIdx, setFollowupIdx] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listKbs()
      .then(setKbs)
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    listDocuments({ kb_id: kbId === '' ? undefined : kbId, page: 1, page_size: 50 })
      .then((p) => {
        setDocs(p.items)
        setDocId('')
      })
      .catch(() => setDocs([]))
  }, [kbId])

  useEffect(() => {
    if (initialConversationId == null) return
    setActiveId(initialConversationId)
    setError('')
    listMessages(initialConversationId)
      .then((msgs) => {
        setMessages(msgs)
        const lastA = [...msgs].reverse().find((m) => m.role === 'assistant')
        if (lastA) setMeta({ latencyMs: null, confidence: confidenceOf(lastA.citations?.length ?? 0) })
      })
      .catch((e: Error) => setError(e.message))
  }, [initialConversationId])

  useEffect(() => {
    try {
      setBookmarks(JSON.parse(localStorage.getItem('em.mobile.bookmarks') || '{}'))
    } catch {
      setBookmarks({})
    }
  }, [])

  useEffect(() => {
    if (messages.length > 0) endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const lastAssistant = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i]
    }
    return null
  }, [messages])

  const lastUser = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') return messages[i]
    }
    return null
  }, [messages])

  const citations: Citation[] = lastAssistant?.citations ?? []
  const conf = meta.confidence ?? (lastAssistant ? confidenceOf(citations.length) : null)
  const confPct = conf == null ? null : Math.round(conf * 100)

  const earlier = useMemo(() => {
    if (!lastAssistant || !lastUser) return []
    const idx = messages.findIndex((m) => m.id === lastUser.id)
    return idx > 0 ? messages.slice(0, idx) : []
  }, [messages, lastAssistant, lastUser])

  const suggested = useMemo(() => {
    const out: string[] = []
    kbs.slice(0, 2).forEach((k) => out.push(`「${k.name}」里有哪些主要内容？`))
    for (const s of FALLBACK_SUGGESTIONS) {
      if (out.length >= 4) break
      out.push(s)
    }
    return out.slice(0, 4)
  }, [kbs])

  const followups = FOLLOWUPS[followupIdx % FOLLOWUPS.length]
  const kb = kbId === '' ? null : kbs.find((k) => k.id === kbId) ?? null
  const hasFilter = kbId !== '' || days !== '' || docId !== ''

  async function submitAsk(raw?: string) {
    const q = (raw ?? question).trim()
    if (!q || asking) return
    setAsking(true)
    setError('')
    setNotice('')
    const startedAt = performance.now()
    try {
      const res = await ask({
        question: q,
        kb_id: kbId === '' ? null : kbId,
        conversation_id: activeId,
        days: days === '' ? null : Number(days),
        document_id: docId === '' ? null : docId,
      })
      const elapsed = Math.round(performance.now() - startedAt)
      setQuestion('')
      setActiveId(res.conversation_id)
      setShowAllSources(false)
      setCopied(false)
      const msgs = await listMessages(res.conversation_id)
      setMessages(msgs)
      setMeta({
        latencyMs: res.latency_ms ?? elapsed,
        confidence: res.confidence ?? confidenceOf(res.citations?.length ?? 0, res.refused),
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setAsking(false)
    }
  }

  function newConversation() {
    setActiveId(null)
    setMessages([])
    setError('')
    setNotice('')
    setRated({})
    setMeta({ latencyMs: null, confidence: null })
    setCopied(false)
    setShowAllSources(false)
  }

  function clearFilters() {
    setKbId('')
    setDays('')
    setDocId('')
  }

  async function rate(messageId: number, rating: 'up' | 'down') {
    try {
      await sendFeedback(messageId, rating)
      setRated((prev) => ({ ...prev, [messageId]: rating }))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function copyAnswer() {
    if (!lastAssistant) return
    const text = lastAssistant.content
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('复制失败，请手动选择文本复制')
    }
  }

  function toggleBookmark(messageId: number) {
    setBookmarks((prev) => {
      const next = { ...prev, [messageId]: !prev[messageId] }
      try {
        localStorage.setItem('em.mobile.bookmarks', JSON.stringify(next))
      } catch {
        /* 忽略本地存储失败 */
      }
      return next
    })
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const targetKb = kbId !== '' ? kbId : kbs[0]?.id
    if (!targetKb) {
      setNotice('请先创建知识库，再上传附件')
      return
    }
    setUploading(true)
    setNotice('')
    setError('')
    try {
      await uploadDocument(targetKb, file)
      const kbName = kbs.find((k) => k.id === targetKb)?.name ?? ''
      setNotice(`已上传「${file.name}」到知识库「${kbName}」，解析完成后即可被检索`)
      const page = await listDocuments({ kb_id: kbId === '' ? undefined : kbId, page: 1, page_size: 50 })
      setDocs(page.items)
    } catch (err) {
      setNotice((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submitAsk()
    }
  }

  return (
    <div className="space-y-3.5">
      {/* ── 提问卡片 ── */}
      <section className="rounded-[16px] border border-rule bg-card p-3.5 transition-colors focus-within:border-seal/70">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          placeholder="输入关于企业知识的问题…"
          className="block w-full resize-none bg-transparent px-0.5 pt-0.5 text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink-3"
        />
        <div className="mt-2.5 flex items-center gap-2">
          <label className="relative inline-flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-rule bg-raised/60 pl-2.5 pr-7 text-[12.5px] text-ink-2">
            <span className="shrink-0 text-ink-3">
              <FocusIcon className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1 truncate">{kb ? kb.name : '全部知识库'}</span>
            <span className="pointer-events-none absolute right-2 text-ink-3">
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
            <select
              value={kbId === '' ? '' : String(kbId)}
              onChange={(e) => setKbId(e.target.value === '' ? '' : Number(e.target.value))}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label="知识库范围"
            >
              <option value="">全部知识库</option>
              {kbs.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-rule bg-raised/60 px-2.5 text-[12.5px] text-ink-2 transition-colors active:bg-raised disabled:opacity-50"
          >
            <PaperclipIcon className="h-3.5 w-3.5 text-ink-3" />
            {uploading ? '上传中…' : '附件'}
          </button>
          <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={pickFile} />
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={newConversation}
            className="h-9 rounded-[10px] px-2.5 text-[12.5px] text-ink-3 transition-colors active:bg-raised active:text-ink"
          >
            新对话
          </button>
          {onOpenHistory ? (
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] text-ink-3 transition-colors active:bg-raised active:text-ink"
            >
              <HistoryMini className="h-3.5 w-3.5" />
              历史会话
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => submitAsk()}
            disabled={asking || !question.trim()}
            className="ai-gradient ml-auto inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-medium text-white shadow-[0_8px_24px_-12px_rgba(99,102,241,0.9)] transition-opacity active:opacity-95 disabled:opacity-40"
          >
            <SparkIcon className="h-4 w-4" />
            {asking ? '回答中…' : 'Ask AI'}
          </button>
        </div>
        {notice ? <p className="mt-2 px-0.5 text-[12px] leading-relaxed text-ink-3">{notice}</p> : null}
      </section>

      {/* ── 已接入来源（知识库） ── */}
      <div>
        <div className="flex items-center justify-between">
          <p className="text-[12px] text-ink-3">来源知识库</p>
          {onOpenKnowledge ? (
            <button
              type="button"
              onClick={onOpenKnowledge}
              className="inline-flex items-center gap-1 text-[12px] text-ink-3 transition-colors active:text-ink"
            >
              <SlidersIcon className="h-3.5 w-3.5" />
              管理知识库
            </button>
          ) : null}
        </div>
        {kbs.length === 0 ? (
          <p className="mt-2 text-[12px] text-ink-3">还没有知识库，先在「知识库」里创建一个再开始提问</p>
        ) : (
          <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
            {kbs.slice(0, 8).map((k) => {
              const active = kbId === k.id
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKbId(active ? '' : k.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[9px] border bg-card px-2.5 text-[12px] transition-colors ${
                    active ? 'border-seal/60 text-ink' : 'border-rule text-ink-2 active:bg-raised'
                  }`}
                  title={`${k.document_count} 篇文档`}
                >
                  <span className="grid h-4.5 w-4.5 place-items-center rounded-[5px] bg-seal/15 text-seal" style={{ width: 18, height: 18 }}>
                    <BookIcon className="h-3 w-3" />
                  </span>
                  <span className="max-w-[110px] truncate">{k.name}</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${k.document_count > 0 ? 'bg-good' : 'bg-ink-3'}`} />
                </button>
              )
            })}
            {kbs.length > 8 ? <span className="self-center px-1 text-[12px] text-ink-3">+{kbs.length - 8}</span> : null}
          </div>
        )}
      </div>

      {/* ── 推荐问题（仅空会话显示） ── */}
      {messages.length === 0 ? (
        <div>
          <p className="text-[12px] text-ink-3">推荐问题</p>
          <div className="mt-2 grid grid-cols-1 gap-2">
            {suggested.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => submitAsk(s)}
                disabled={asking}
                className="flex h-10 items-center gap-2 rounded-[10px] border border-rule bg-card px-3 text-left text-[12.5px] text-ink-2 transition-colors active:bg-raised disabled:opacity-50"
              >
                <SparkIcon className="h-3.5 w-3.5 shrink-0 text-seal" />
                <span className="min-w-0 truncate">{s}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* ── 筛选条 ── */}
      <div>
        <div className="flex items-center justify-between">
          <p className="text-[12px] text-ink-3">检索范围</p>
          {hasFilter ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-[12px] text-seal transition-opacity active:opacity-80"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              清空筛选
            </button>
          ) : null}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select
            value={kbId === '' ? '' : String(kbId)}
            onChange={(e) => setKbId(e.target.value === '' ? '' : Number(e.target.value))}
            className="h-9 min-w-0 rounded-[9px] border border-rule bg-card px-2.5 text-[12px] text-ink-2 outline-none focus:border-seal/60"
            aria-label="知识库"
          >
            <option value="">知识库：全部</option>
            {kbs.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
          <select
            value={days}
            onChange={(e) => setDays(e.target.value as '' | '7' | '30')}
            className="h-9 min-w-0 rounded-[9px] border border-rule bg-card px-2.5 text-[12px] text-ink-2 outline-none focus:border-seal/60"
            aria-label="时间范围"
          >
            <option value="">时间范围：全部</option>
            <option value="7">近 7 天</option>
            <option value="30">近 30 天</option>
          </select>
          <select
            value={docId === '' ? '' : String(docId)}
            onChange={(e) => setDocId(e.target.value === '' ? '' : Number(e.target.value))}
            className="col-span-2 h-9 min-w-0 rounded-[9px] border border-rule bg-card px-2.5 text-[12px] text-ink-2 outline-none focus:border-seal/60"
            aria-label="来源文档"
          >
            <option value="">来源文档：全部</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── 更早的消息 ── */}
      {earlier.length > 0 ? (
        <details className="rounded-[14px] border border-rule bg-card px-3.5 py-3">
          <summary className="cursor-pointer select-none text-[12px] text-ink-3">更早的消息（{earlier.length} 条）</summary>
          <div className="mt-3 space-y-3">
            {earlier.map((m) => (
              <div key={m.id} className="text-[12.5px] leading-relaxed">
                <p className="text-[11px] text-ink-3">
                  {m.role === 'user' ? '提问' : 'AI 回答'} · {fmtWhen(m.created_at)}
                </p>
                <p className={`mt-0.5 whitespace-pre-wrap ${m.role === 'user' ? 'text-ink' : 'text-ink-2'}`}>
                  {m.role === 'user' ? m.content : `${m.content.slice(0, 200)}${m.content.length > 200 ? '…' : ''}`}
                </p>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {/* ── 回答卡 ── */}
      {lastAssistant && lastUser ? (
        <article className="rounded-[16px] border border-rule bg-card">
          {/* 问题 */}
          <div className="flex items-start gap-2.5 px-4 pb-3.5 pt-3.5">
            <span className="ai-gradient grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white">
              {avatarChar}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium leading-snug text-ink">{lastUser.content}</p>
              <p className="mt-1 text-[11px] text-ink-3">{fmtWhen(lastUser.created_at)}</p>
            </div>
          </div>
          <div className="border-t border-rule" />

          {/* 回答 */}
          <div className="px-4 pb-4 pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-seal/15 text-seal">
                  <SparkIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-ink">AI 回答</p>
                  <p className="text-[11px] text-ink-3">
                    {fmtWhen(lastAssistant.created_at)}
                    {meta.latencyMs != null ? ` · ${fmtLatency(meta.latencyMs)}` : ''}
                  </p>
                </div>
              </div>
              <ConfidenceBadge conf={conf ?? 0} refused={citations.length === 0} />
            </div>

            <div className="mt-3 text-[13.5px] leading-[1.75] text-ink-2">
              <AnswerBody text={lastAssistant.content} />
            </div>

            {citations.length > 0 ? (
              <div className="mt-4">
                <p className="text-[12px] font-medium text-ink">相关来源</p>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5">
                  {citations.map((c) => (
                    <span key={c.index} className="inline-flex max-w-full items-center gap-1.5 text-[12px] text-seal">
                      <span className="font-mono text-[10px]">[{c.index}]</span>
                      <span className="max-w-[78vw] truncate">{c.source || `文档 ${c.document_id}`}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-4 flex items-center justify-between border-t border-rule pt-3">
              <div className="flex items-center gap-3.5 text-[12px]">
                <button type="button" onClick={copyAnswer} className="inline-flex items-center gap-1 text-ink-3 transition-colors active:text-ink">
                  <CopyIcon className="h-3.5 w-3.5" /> {copied ? '已复制' : '复制'}
                </button>
                <button
                  type="button"
                  onClick={() => rate(lastAssistant.id, 'up')}
                  className={`inline-flex items-center gap-1 transition-colors ${rated[lastAssistant.id] === 'up' ? 'text-good' : 'text-ink-3 active:text-ink'}`}
                >
                  <ThumbUpIcon className="h-3.5 w-3.5" /> 有帮助
                </button>
                <button
                  type="button"
                  onClick={() => rate(lastAssistant.id, 'down')}
                  className={`inline-flex items-center gap-1 transition-colors ${rated[lastAssistant.id] === 'down' ? 'text-bad' : 'text-ink-3 active:text-ink'}`}
                >
                  <ThumbDownIcon className="h-3.5 w-3.5" /> 需改进
                </button>
              </div>
              <button
                type="button"
                onClick={() => toggleBookmark(lastAssistant.id)}
                className={`grid h-8 w-8 place-items-center rounded-[8px] transition-colors active:bg-raised ${
                  bookmarks[lastAssistant.id] ? 'text-seal' : 'text-ink-3 active:text-ink'
                }`}
                title={bookmarks[lastAssistant.id] ? '取消收藏' : '收藏回答'}
                aria-label="收藏回答"
              >
                <BookmarkIcon filled={!!bookmarks[lastAssistant.id]} />
              </button>
            </div>
          </div>
        </article>
      ) : (
        <section className="rounded-[16px] border border-dashed border-rule-strong bg-card/60 px-5 py-8 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-[12px] bg-seal/15 text-seal">
            <SparkIcon className="h-5 w-5" />
          </span>
          <p className="mt-3.5 text-[14px] font-medium text-ink">开始第一个问题</p>
          <p className="mx-auto mt-1.5 max-w-[300px] text-[12.5px] leading-relaxed text-ink-3">
            输入问题或点击上方推荐问题，系统会检索知识库并给出回答、置信度与来源引用。
          </p>
        </section>
      )}

      <div ref={endRef} />

      {asking ? (
        <section className="flex items-center gap-2.5 rounded-[14px] border border-rule bg-card px-4 py-3.5 text-[13px] text-ink-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-seal" />
          正在检索知识库并生成回答…
        </section>
      ) : null}

      {error ? (
        <p className="rounded-[12px] border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-[12.5px] text-bad">{error}</p>
      ) : null}

      {/* ── 指标 + 来源引用 ── */}
      {lastAssistant ? (
        <>
          <section className="grid grid-cols-3 divide-x divide-rule overflow-hidden rounded-[14px] border border-rule bg-card">
            <Kpi label="响应时间" value={meta.latencyMs != null ? fmtLatency(meta.latencyMs) : '—'} icon={<BoltIcon className="h-4 w-4" />} tint="text-seal" />
            <Kpi label="引用来源" value={String(citations.length)} icon={<LayersIcon className="h-4 w-4" />} tint="text-[#7dd3fc]" />
            <Kpi label="置信度" value={confPct != null ? `${confPct}%` : '—'} icon={<ShieldIcon className="h-4 w-4" />} tint="text-good" />
          </section>

          <section className="overflow-hidden rounded-[14px] border border-rule bg-card">
            <div className="flex items-center justify-between border-b border-rule px-4 py-3">
              <p className="text-[13px] font-medium text-ink">来源引用</p>
              <span className="text-[11px] text-ink-3">{citations.length} 条</span>
            </div>
            {citations.length === 0 ? (
              <p className="px-4 py-5 text-[12.5px] leading-relaxed text-ink-3">本次回答未找到可引用的知识库片段。</p>
            ) : (
              <div className="divide-y divide-rule">
                {(showAllSources ? citations : citations.slice(0, 3)).map((c) => (
                  <article key={c.index} className="flex gap-3 px-4 py-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[7px] border border-rule bg-raised font-mono text-[10px] text-ink-2">
                      {c.index}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-ink">{c.source || `文档 ${c.document_id}`}</p>
                      <p className="mt-0.5 text-[11px] text-ink-3">文档 #{c.document_id}</p>
                      <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-ink-2">{c.snippet}</p>
                    </div>
                  </article>
                ))}
                {citations.length > 3 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllSources((v) => !v)}
                    className="block w-full px-4 py-2.5 text-left text-[12px] text-seal transition-colors active:bg-raised/60"
                  >
                    {showAllSources ? '收起来源' : `+${citations.length - 3} 条更多来源`}
                  </button>
                ) : null}
              </div>
            )}
          </section>
        </>
      ) : null}

      {/* ── 继续追问 ── */}
      {lastAssistant && lastUser ? (
        <section className="rounded-[14px] border border-rule bg-card px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-ink">继续追问</p>
            <button
              type="button"
              onClick={() => setFollowupIdx((i) => i + 1)}
              className="grid h-8 w-8 place-items-center rounded-[8px] text-ink-3 transition-colors active:bg-raised active:text-ink"
              title="换一组"
              aria-label="换一组追问"
            >
              <RefreshIcon className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {followups.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => submitAsk(f)}
                disabled={asking}
                className="min-h-9 rounded-[10px] border border-rule bg-raised/40 px-3 py-1.5 text-left text-[12.5px] text-ink-2 transition-colors active:border-rule-strong active:text-ink disabled:opacity-50"
              >
                {f}
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}