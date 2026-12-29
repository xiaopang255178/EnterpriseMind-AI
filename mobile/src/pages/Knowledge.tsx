import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createKb, listKbs, type Kb } from '../api'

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
      <div className="flex items-baseline justify-between">
        <h1 className="text-[20px] font-semibold">知识库</h1>
        <span className="text-[12px] tabular-nums text-ink-3">共 {kbs.length} 个</span>
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="搜索知识库"
        className="mt-4 h-10 w-full rounded-control border border-rule bg-card px-3 text-[14px] text-ink outline-none placeholder:text-ink-3 focus:border-ink-2"
      />

      {error ? <p className="mt-3 rounded-control border border-rule bg-card px-3 py-2 text-[12px] text-bad">{error}</p> : null}

      {creating ? (
        <form onSubmit={submit} className="mt-4 rounded-card border border-rule bg-card p-4">
          <p className="text-[13px] font-semibold">新建知识库</p>
          <div className="mt-3 space-y-2.5">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="名称"
              className="h-10 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2"
            />
            <input
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="分类"
              className="h-10 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2"
            />
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="描述"
              rows={2}
              className="w-full resize-none rounded-control border border-rule bg-paper px-3 py-2 text-[13px] outline-none focus:border-ink-2"
            />
          </div>
          {formError ? <p className="mt-2 text-[12px] text-bad">{formError}</p> : null}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setCreating(false)} className="h-9 flex-1 rounded-control border border-rule text-[13px] text-ink-2">
              取消
            </button>
            <button type="submit" disabled={saving} className="h-9 flex-1 rounded-control bg-ink text-[13px] font-medium text-paper disabled:opacity-50">
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <p className="mt-4 text-[13px] text-ink-3">正在加载…</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-[13px] text-ink-3">还没有知识库</p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {filtered.map((kb) => (
            <article key={kb.id} className="rounded-card border border-rule bg-card p-4">
              <div className="flex items-center justify-between text-[12px] text-ink-3">
                <span>{kb.category || '未分类'}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {kb.status === 'archived' ? '已归档' : String(kb.id).padStart(2, '0')}
                </span>
              </div>
              <h2 className="mt-2 text-[15px] font-semibold">{kb.name}</h2>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{kb.description || '暂无描述'}</p>
              <p className="mt-3 border-t border-rule pt-2.5 font-mono text-[11px] tabular-nums text-ink-3">
                {kb.document_count} 篇文档 · {kb.member_count} 位成员
              </p>
            </article>
          ))}
        </div>
      )}

      {!creating ? (
        <button
          onClick={() => {
            setFormError('')
            setCreating(true)
          }}
          className="mt-4 h-10 w-full rounded-control bg-ink text-[13px] font-medium text-paper transition-colors hover:bg-ink/90"
        >
          新建知识库
        </button>
      ) : null}
    </div>
  )
}
