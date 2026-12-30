import { useEffect, useMemo, useState } from 'react'
import { deleteConversation, listConversations, type Conversation } from '../api'
import { fmtTime } from '../lib/format'

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7l1 12.5h9l1-12.5" />
      <path d="M10 11v5M14 11v5" />
    </svg>
  )
}

function withinRange(iso: string, days: number): boolean {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return false
  return Date.now() - t <= days * 24 * 60 * 60 * 1000
}

export function History({
  onOpenConversation,
  onNewChat,
}: {
  onOpenConversation: (id: number) => void
  onNewChat: () => void
}) {
  const [items, setItems] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<'' | '7' | '30'>('')
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<number | null>(null)

  useEffect(() => {
    listConversations()
      .then(setItems)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items
      .filter((c) => (q ? c.title.toLowerCase().includes(q) : true))
      .filter((c) => (range === '' ? true : withinRange(c.updated_at || c.created_at, Number(range))))
      .sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime())
  }, [items, query, range])

  async function remove(id: number) {
    if (deleting != null) return
    setDeleting(id)
    setError('')
    try {
      await deleteConversation(id)
      setItems((prev) => prev.filter((c) => c.id !== id))
      setConfirmId(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[21px] font-semibold leading-snug tracking-[-0.01em]">会话记录</h1>
          <p className="mt-0.5 text-[12px] text-ink-3">共 {items.length} 条 · 打开后可继续追问</p>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="ai-gradient inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium text-white shadow-[0_8px_24px_-12px_rgba(99,102,241,0.9)] active:opacity-95"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          新对话
        </button>
      </div>

      <div className="relative mt-4">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M20 20l-4.2-4.2" />
          </svg>
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索会话标题"
          className="h-11 w-full rounded-[12px] border border-rule bg-card pl-9 pr-3 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-seal/70"
        />
      </div>

      <div className="mt-3 flex gap-2">
        {([['', '全部'], ['7', '近 7 天'], ['30', '近 30 天']] as const).map(([v, label]) => {
          const active = range === v
          return (
            <button
              key={label}
              type="button"
              onClick={() => setRange(v)}
              className={`h-8 rounded-[8px] border px-3 text-[12px] transition-colors ${
                active ? 'border-seal/60 bg-seal/15 text-ink' : 'border-rule bg-card text-ink-2 active:bg-raised'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {error ? (
        <p className="mt-3 rounded-[10px] border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-[12.5px] text-bad">{error}</p>
      ) : null}

      {loading ? (
        <p className="mt-5 text-[13px] text-ink-3">正在加载…</p>
      ) : filtered.length === 0 ? (
        <div className="mt-4 rounded-[14px] border border-dashed border-rule-strong bg-card/60 px-4 py-8 text-center">
          <p className="text-[13px] text-ink-3">{items.length === 0 ? '还没有会话，去「AI 问答」提第一个问题' : '没有符合条件的会话'}</p>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-[14px] border border-rule bg-card">
          {filtered.map((c, i) => (
            <div key={c.id} className={`flex items-center gap-2 px-3.5 py-3 ${i > 0 ? 'border-t border-rule' : ''}`}>
              {confirmId === c.id ? (
                <>
                  <p className="min-w-0 flex-1 truncate text-[12.5px] text-ink-2">确认删除这条会话？</p>
                  <button
                    type="button"
                    onClick={() => setConfirmId(null)}
                    className="h-8 shrink-0 rounded-[8px] border border-rule px-2.5 text-[12px] text-ink-2 active:bg-raised"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(c.id)}
                    disabled={deleting === c.id}
                    className="h-8 shrink-0 rounded-[8px] bg-bad/15 px-2.5 text-[12px] text-bad disabled:opacity-50"
                  >
                    {deleting === c.id ? '删除中…' : '删除'}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => onOpenConversation(c.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-seal/15 text-seal">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{c.title || '未命名会话'}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-ink-3">
                        {fmtTime(c.updated_at || c.created_at)}
                        {c.kb_id != null ? ` · 知识库 #${c.kb_id}` : ' · 全部知识库'}
                      </span>
                    </span>
                    <span className="shrink-0 text-ink-3">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9 6l6 6-6 6" />
                      </svg>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmId(c.id)}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-ink-3 transition-colors active:bg-raised active:text-bad"
                    aria-label="删除会话"
                  >
                    <TrashIcon />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}