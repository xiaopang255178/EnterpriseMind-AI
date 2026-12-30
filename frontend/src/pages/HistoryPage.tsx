import { useEffect, useMemo, useState } from 'react'
import { deleteConversation, listConversations, listKbs, type Conversation, type Kb } from '../api'
import { fmtTime } from '../lib/format'

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

export function HistoryPage({ onOpen }: { onOpen: (id: number) => void }) {
  const [convs, setConvs] = useState<Conversation[]>([])
  const [kbs, setKbs] = useState<Kb[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<'' | '7' | '30'>('')

  async function load() {
    try {
      setError('')
      setConvs(await listConversations())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    listKbs()
      .then(setKbs)
      .catch(() => setKbs([]))
  }, [])

  const kbName = useMemo(() => Object.fromEntries(kbs.map((k) => [k.id, k.name])), [kbs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const cutoff = range === '' ? 0 : Date.now() - Number(range) * 86400000
    return convs.filter((c) => {
      if (cutoff && new Date(c.updated_at).getTime() < cutoff) return false
      return !q || c.title.toLowerCase().includes(q)
    })
  }, [convs, query, range])

  async function remove(c: Conversation) {
    if (!window.confirm(`删除会话「${c.title}」？该操作不可恢复。`)) return
    try {
      await deleteConversation(c.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center gap-2">
        <label className="inline-flex h-9 w-64 items-center gap-2 rounded-[10px] border border-rule bg-card px-3 text-ink-3 transition-colors focus-within:border-seal/60">
          <SearchIcon />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索会话标题"
            className="h-full min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none placeholder:text-ink-3"
          />
        </label>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as '' | '7' | '30')}
          className="h-9 rounded-[10px] border border-rule bg-card px-3 text-[12.5px] text-ink-2 outline-none transition-colors hover:border-rule-strong focus:border-seal/60"
          aria-label="时间范围"
        >
          <option value="">全部时间</option>
          <option value="7">近 7 天</option>
          <option value="30">近 30 天</option>
        </select>
        <span className="ml-auto text-[12px] tabular-nums text-ink-3">共 {filtered.length} 个会话</span>
      </section>

      {error ? <p className="rounded-[12px] border border-bad/30 bg-bad/10 px-4 py-3 text-[12.5px] text-bad">{error}</p> : null}

      {loading ? (
        <p className="text-[13px] text-ink-3">正在加载…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-rule-strong bg-card/60 px-6 py-12 text-center text-[13px] text-ink-3">
          还没有会话。去「AI 问答」提出第一个问题。
        </div>
      ) : (
        <div className="overflow-hidden rounded-[16px] border border-rule bg-card">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-rule text-[12px] text-ink-3">
                <th className="px-5 py-3 font-normal">会话</th>
                <th className="px-4 py-3 font-normal">知识库范围</th>
                <th className="px-4 py-3 font-normal">最近更新</th>
                <th className="px-5 py-3 text-right font-normal">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-rule/70 transition-colors last:border-0 hover:bg-raised/40">
                  <td className="max-w-[360px] px-5 py-3">
                    <button type="button" onClick={() => onOpen(c.id)} className="block w-full truncate text-left font-medium text-ink transition-colors hover:text-seal">
                      {c.title}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-[12.5px] text-ink-2">{c.kb_id ? kbName[c.kb_id] ?? `知识库 #${c.kb_id}` : '全部知识库'}</td>
                  <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-ink-3">{fmtTime(c.updated_at)}</td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-4 text-[12px]">
                      <button type="button" onClick={() => onOpen(c.id)} className="text-seal transition-colors hover:text-ink">
                        打开
                      </button>
                      <button type="button" onClick={() => remove(c)} className="text-ink-3 transition-colors hover:text-bad">
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
