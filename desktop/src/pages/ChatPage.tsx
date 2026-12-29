import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ask,
  deleteConversation,
  listConversations,
  listKbs,
  listMessages,
  sendFeedback,
  type ChatMessage,
  type Conversation,
  type Kb,
} from '../api'
import { fmtTime } from '../lib/format'

export function ChatPage() {
  const [kbs, setKbs] = useState<Kb[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [kbId, setKbId] = useState<number | ''>('')
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [rated, setRated] = useState<Record<number, 'up' | 'down'>>({})
  const endRef = useRef<HTMLDivElement>(null)

  async function loadConversations() {
    setConversations(await listConversations())
  }

  useEffect(() => {
    Promise.all([listKbs(), listConversations()])
      .then(([k, c]) => {
        setKbs(k)
        setConversations(c)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  async function selectConversation(conv: Conversation) {
    setActiveId(conv.id)
    setError('')
    try {
      setMessages(await listMessages(conv.id))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function newConversation() {
    setActiveId(null)
    setMessages([])
    setError('')
  }

  async function submitAsk() {
    const q = question.trim()
    if (!q || asking) return
    setAsking(true)
    setError('')
    try {
      const res = await ask({ question: q, kb_id: kbId === '' ? null : kbId, conversation_id: activeId })
      setQuestion('')
      setActiveId(res.conversation_id)
      const [msgs] = await Promise.all([listMessages(res.conversation_id), loadConversations()])
      setMessages(msgs)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setAsking(false)
    }
  }

  async function rate(messageId: number, rating: 'up' | 'down') {
    try {
      await sendFeedback(messageId, rating)
      setRated((prev) => ({ ...prev, [messageId]: rating }))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function removeConversation(conv: Conversation) {
    if (!window.confirm(`删除会话「${conv.title}」？`)) return
    try {
      await deleteConversation(conv.id)
      if (activeId === conv.id) newConversation()
      await loadConversations()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const lastAssistant = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i]
    }
    return null
  }, [messages])

  const citations = lastAssistant?.citations ?? []

  return (
    <div className="grid gap-4 xl:grid-cols-[264px_minmax(0,1fr)_300px]" style={{ minHeight: 'calc(100vh - 136px)' }}>
      <aside className="flex flex-col rounded-card border border-rule bg-card p-4">
        <p className="px-1 text-[12px] text-ink-3">知识库范围</p>
        <div className="mt-2 space-y-0.5">
          <button
            onClick={() => setKbId('')}
            className={`flex h-9 w-full items-center justify-between rounded-control px-2 text-left text-[13px] transition-colors ${
              kbId === '' ? 'bg-raised text-ink' : 'text-ink-2 hover:bg-raised/60'
            }`}
          >
            <span>全部知识库</span>
          </button>
          {kbs.map((kb) => (
            <button
              key={kb.id}
              onClick={() => setKbId(kb.id)}
              className={`flex h-9 w-full items-center justify-between gap-2 rounded-control px-2 text-left text-[13px] transition-colors ${
                kbId === kb.id ? 'bg-raised text-ink' : 'text-ink-2 hover:bg-raised/60'
              }`}
            >
              <span className="flex-1 truncate">{kb.name}</span>
              <span className="font-mono text-[11px] tabular-nums text-ink-3">{kb.document_count}</span>
            </button>
          ))}
        </div>

        <button
          onClick={newConversation}
          className="mt-4 h-9 w-full rounded-control bg-ink text-[13px] font-medium text-paper transition-colors hover:bg-ink/90"
        >
          新建会话
        </button>

        <p className="mt-6 px-1 text-[12px] text-ink-3">会话记录</p>
        <div className="mt-2 flex-1 space-y-0.5 overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="px-2 text-[12px] text-ink-3">暂无会话</p>
          ) : (
            conversations.map((c) => (
              <div key={c.id} className={`group rounded-control transition-colors ${activeId === c.id ? 'bg-raised' : 'hover:bg-raised/60'}`}>
                <button onClick={() => selectConversation(c)} className="block w-full px-3 pb-1 pt-2 text-left">
                  <span className="block truncate text-[13px] font-medium text-ink">{c.title}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-3">{fmtTime(c.updated_at)}</span>
                </button>
                <button
                  onClick={() => removeConversation(c)}
                  className="px-3 pb-2 text-[11px] text-ink-3 transition-colors hover:text-bad"
                >
                  删除
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="flex min-h-[560px] flex-col rounded-card border border-rule bg-card">
        <div className="flex items-center justify-between gap-4 border-b border-rule px-6 py-4">
          <div>
            <h2 className="text-[15px] font-semibold">知识库问答</h2>
            <p className="mt-0.5 text-[12px] text-ink-3">
              {kbId === '' ? '范围：全部知识库' : `范围：${kbs.find((k) => k.id === kbId)?.name ?? ''}`} · 回答附带来源引用
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {messages.length === 0 ? (
            <p className="text-[13px] text-ink-3">在下方输入问题开始提问，系统会检索知识库并给出带引用的回答。</p>
          ) : (
            messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[78%] rounded-[12px] rounded-br-[4px] bg-ink px-4 py-3 text-[14px] leading-relaxed text-paper">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-rule bg-paper text-[11px] font-medium text-ink-2">
                    EM
                  </span>
                  <div className="max-w-[86%]">
                    <p className="text-[12px] text-ink-3">EnterpriseMind AI</p>
                    <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed">{m.content}</p>
                    {m.citations.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.citations.map((c) => (
                          <span key={c.index} className="inline-flex items-center gap-1 rounded-chip bg-raised px-1.5 font-mono text-[11px] text-ink-2">
                            [{c.index}] {c.source || `文档 ${c.document_id}`}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="mt-3 flex gap-4">
                      <button
                        onClick={() => rate(m.id, 'up')}
                        className={`text-[12px] transition-colors ${rated[m.id] === 'up' ? 'text-seal' : 'text-ink-3 hover:text-ink'}`}
                      >
                        有帮助
                      </button>
                      <button
                        onClick={() => rate(m.id, 'down')}
                        className={`text-[12px] transition-colors ${rated[m.id] === 'down' ? 'text-seal' : 'text-ink-3 hover:text-ink'}`}
                      >
                        需改进
                      </button>
                    </div>
                  </div>
                </div>
              ),
            )
          )}
          <div ref={endRef} />
        </div>

        {error ? <p className="px-6 pb-2 text-[12px] text-bad">{error}</p> : null}

        <div className="border-t border-rule p-4">
          <div className="flex items-end gap-2 rounded-control border border-rule bg-paper p-1.5 pl-3">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitAsk()
              }}
              className="h-10 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-3"
              placeholder="输入问题，按 Enter 发送"
            />
            <button
              onClick={submitAsk}
              disabled={asking || !question.trim()}
              className="h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-50"
            >
              {asking ? '回答中…' : '发送'}
            </button>
          </div>
          <p className="mt-2 px-1 text-[11px] text-ink-3">回答由 AI 生成，请结合来源引用核对重要信息。</p>
        </div>
      </section>

      <aside className="flex flex-col rounded-card border border-rule bg-card p-5">
        <div className="flex items-center justify-between">
          <p className="text-[12px] text-ink-3">来源引用</p>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">{citations.length} 条</span>
        </div>
        {citations.length === 0 ? (
          <p className="mt-3 text-[12px] text-ink-3">回答生成后在此显示引用来源</p>
        ) : (
          <div className="mt-3 space-y-2.5 overflow-y-auto">
            {citations.map((s) => (
              <article key={s.index} className="rounded-control border border-rule bg-paper p-3.5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-3">
                    {String(s.index).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium leading-snug">{s.source || `文档 ${s.document_id}`}</p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-ink-2">{s.snippet}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-ink-3">引用片段按相似度排序，点击可定位到原文位置。</p>
      </aside>
    </div>
  )
}
