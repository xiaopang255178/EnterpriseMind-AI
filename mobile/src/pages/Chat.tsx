import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ask,
  listConversations,
  listKbs,
  listMessages,
  sendFeedback,
  type ChatMessage,
  type Conversation,
  type Kb,
} from '../api'

export function Chat() {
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

  async function openConversation(conv: Conversation) {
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

  const lastAssistant = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i]
    }
    return null
  }, [messages])

  const citations = lastAssistant?.citations ?? []

  return (
    <div className="flex min-h-[calc(100vh-190px)] flex-col">
      <div className="flex items-center gap-2 text-[12px] text-ink-3">
        <select
          value={kbId}
          onChange={(e) => setKbId(e.target.value === '' ? '' : Number(e.target.value))}
          className="h-8 max-w-[160px] rounded-control border border-rule bg-card px-2 text-[12px] text-ink-2 outline-none"
        >
          <option value="">全部知识库</option>
          {kbs.map((kb) => (
            <option key={kb.id} value={kb.id}>
              {kb.name}
            </option>
          ))}
        </select>
        <button onClick={newConversation} className="ml-auto text-[12px] text-ink-2 underline underline-offset-2">
          新对话
        </button>
      </div>

      {conversations.length > 0 ? (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {conversations.slice(0, 8).map((c) => (
            <button
              key={c.id}
              onClick={() => openConversation(c)}
              className={`shrink-0 rounded-chip border px-2 py-1 text-[11px] transition-colors ${
                activeId === c.id ? 'border-ink-2 text-ink' : 'border-rule text-ink-3'
              }`}
            >
              {c.title.length > 10 ? `${c.title.slice(0, 10)}…` : c.title}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex-1 space-y-4">
        {messages.length === 0 ? (
          <p className="text-[13px] text-ink-3">在下方输入问题开始提问，回答会附带来源引用。</p>
        ) : (
          messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-[12px] rounded-br-[4px] bg-ink px-4 py-2.5 text-[13px] leading-relaxed text-paper">
                  {m.content}
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex gap-2.5">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-rule bg-card text-[10px] font-medium text-ink-2">
                  EM
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-3">EnterpriseMind AI</p>
                  <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed">{m.content}</p>
                  {m.citations.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.citations.map((c) => (
                        <span key={c.index} className="rounded-chip bg-raised px-1.5 font-mono text-[11px] text-ink-2">
                          [{c.index}] {c.source || `文档 ${c.document_id}`}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-2.5 flex gap-4">
                    <button
                      onClick={() => rate(m.id, 'up')}
                      className={`text-[12px] ${rated[m.id] === 'up' ? 'text-seal' : 'text-ink-3'}`}
                    >
                      有帮助
                    </button>
                    <button
                      onClick={() => rate(m.id, 'down')}
                      className={`text-[12px] ${rated[m.id] === 'down' ? 'text-seal' : 'text-ink-3'}`}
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

      {citations.length > 0 ? (
        <div className="mt-3 rounded-control border border-rule bg-card p-3">
          <p className="text-[12px] text-ink-3">来源引用</p>
          <ul className="mt-2 space-y-1.5">
            {citations.map((c) => (
              <li key={c.index} className="flex gap-2 text-[12px] text-ink-2">
                <span className="font-mono text-[11px] text-ink-3">{String(c.index).padStart(2, '0')}</span>
                <span className="min-w-0">
                  {c.source || `文档 ${c.document_id}`} · {c.snippet}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? <p className="mt-2 text-[12px] text-bad">{error}</p> : null}

      <div className="mt-4 flex items-center gap-2 rounded-control border border-rule bg-card p-1.5 pl-3">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitAsk()
          }}
          className="h-9 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-3"
          placeholder="输入问题"
        />
        <button
          onClick={submitAsk}
          disabled={asking || !question.trim()}
          className="h-9 rounded-control bg-ink px-4 text-[12px] font-medium text-paper disabled:opacity-50"
        >
          {asking ? '回答中…' : '发送'}
        </button>
      </div>
    </div>
  )
}
