import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createKb, listKbs, type Kb } from '../api'

const fieldCls =
  'h-11 w-full rounded-[10px] border border-rule bg-raised/60 px-3 text-[13.5px] text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-seal/70'

export function Knowledge() {
  const [kbs, setKbs] = useState<Kb[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', category: '', description: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  async function load() {
    try {
      setError('')
      setKbs(await listKbs())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return kbs
    return kbs.filter((kb) => kb.name.toLowerCase().includes(q) || kb.description.toLowerCase().includes(q))
  }, [kbs, query])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!form.name.trim()) {
      setFormError('请输入知识库名称')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await createKb({ name: form.name.trim(), category: form.category.trim(), description: form.description.trim() })
      setCreating(false)
      setForm({ name: '', category: '', description: '' })
      await load()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[21px] font-semibold leading-snug tracking-[-0.01em]">知识库</h1>
          <p className="mt-0.5 text-[12px] text-ink-3">共 {kbs.length} 个 · 文档与成员分组管理</p>
        </div>
        {!creating ? (
          <button
            type="button"
            onClick={() => {
              setFormError('')
              setCreating(true)
            }}
            className="ai-gradient inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium text-white shadow-[0_8px_24px_-12px_rgba(99,102,241,0.9)] active:opacity-95"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            新建
          </button>
        ) : null}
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
          placeholder="搜索知识库"
          className="h-11 w-full rounded-[12px] border border-rule bg-card pl-9 pr-3 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-seal/70"
        />
      </div>

      {error ? (
        <p className="mt-3 rounded-[10px] border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-[12.5px] text-bad">{error}</p>
      ) : null}

      {creating ? (
        <form onSubmit={submit} className="mt-4 rounded-[14px] border border-rule bg-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[13.5px] font-semibold text-ink">新建知识库</p>
            <button type="button" onClick={() => setCreating(false)} className="text-[12px] text-ink-3">
              收起
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="名称" className={fieldCls} />
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="分类（可选）" className={fieldCls} />
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="描述（可选）"
              rows={2}
              className="w-full resize-none rounded-[10px] border border-rule bg-raised/60 px-3 py-2.5 text-[13.5px] text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-seal/70"
            />
          </div>
          {formError ? <p className="mt-2 text-[12px] text-bad">{formError}</p> : null}
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="h-10 rounded-[10px] border border-rule bg-raised/50 text-[13px] text-ink-2 active:bg-raised"
            >
              取消
            </button>
            <button type="submit" disabled={saving} className="ai-gradient h-10 rounded-[10px] text-[13px] font-medium text-white disabled:opacity-50">
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <p className="mt-5 text-[13px] text-ink-3">正在加载…</p>
      ) : filtered.length === 0 ? (
        <div className="mt-4 rounded-[14px] border border-dashed border-rule-strong bg-card/60 px-4 py-8 text-center">
          <p className="text-[13px] text-ink-3">{query ? '没有匹配的知识库' : '还没有知识库，点击右上角「新建」创建一个'}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {filtered.map((kb) => (
            <article key={kb.id} className="rounded-[14px] border border-rule bg-card p-4">
              <div className="flex items-center justify-between gap-2 text-[11.5px] text-ink-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="grid h-5 w-5 place-items-center rounded-[6px] bg-seal/15 text-seal">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3l9 5-9 5-9-5z" />
                      <path d="M3 12.5l9 5 9-5" />
                    </svg>
                  </span>
                  {kb.category || '未分类'}
                </span>
                <span className="font-mono text-[10.5px] tabular-nums">
                  {kb.status === 'archived' ? '已归档' : String(kb.id).padStart(2, '0')}
                </span>
              </div>
              <h2 className="mt-2.5 text-[15px] font-semibold text-ink">{kb.name}</h2>
              <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-2">{kb.description || '暂无描述'}</p>
              <div className="mt-3 flex items-center justify-between border-t border-rule pt-2.5 text-[11.5px] tabular-nums text-ink-3">
                <span className="font-mono">{kb.document_count} 篇文档</span>
                <span className="font-mono">{kb.member_count} 位成员</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}