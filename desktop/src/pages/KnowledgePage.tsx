import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  archiveKb,
  createKb,
  deleteKb,
  listKbs,
  updateKb,
  type Kb,
} from '../api'
import { fmtTime } from '../lib/format'

type FormState = { name: string; category: string; description: string; tags: string }

const EMPTY: FormState = { name: '', category: '', description: '', tags: '' }

function toForm(kb: Kb): FormState {
  return { name: kb.name, category: kb.category, description: kb.description, tags: kb.tags.join('，') }
}

function parseTags(raw: string): string[] {
  return raw
    .split(/[,，、]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

export function KnowledgePage() {
  const [kbs, setKbs] = useState<Kb[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('全部')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Kb | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY)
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

  const categories = useMemo(() => {
    const set = new Set<string>()
    kbs.forEach((k) => k.category && set.add(k.category))
    return ['全部', ...Array.from(set)]
  }, [kbs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return kbs.filter((kb) => {
      if (category !== '全部' && kb.category !== category) return false
      if (!q) return true
      return (
        kb.name.toLowerCase().includes(q) ||
        kb.description.toLowerCase().includes(q) ||
        kb.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [kbs, category, query])

  const docTotal = useMemo(() => kbs.reduce((sum, k) => sum + k.document_count, 0), [kbs])

  function openCreate() {
    setForm(EMPTY)
    setFormError('')
    setEditing(null)
    setCreating(true)
  }

  function openEdit(kb: Kb) {
    setForm(toForm(kb))
    setFormError('')
    setCreating(false)
    setEditing(kb)
  }

  function closeModal() {
    setCreating(false)
    setEditing(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!form.name.trim()) {
      setFormError('请输入知识库名称')
      return
    }
    setSaving(true)
    setFormError('')
    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      tags: parseTags(form.tags),
    }
    try {
      if (editing) await updateKb(editing.id, payload)
      else await createKb(payload)
      closeModal()
      await load()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleArchive(kb: Kb) {
    try {
      if (kb.status === 'archived') await updateKb(kb.id, { status: 'active' })
      else await archiveKb(kb.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function remove(kb: Kb) {
    if (!window.confirm(`删除知识库「${kb.name}」及其文档？该操作不可恢复。`)) return
    try {
      await deleteKb(kb.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const modalOpen = creating || editing !== null

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-5">
          {categories.map((chip) => (
            <button
              key={chip}
              onClick={() => setCategory(chip)}
              className={`border-b-2 pb-1.5 text-[13px] transition-colors ${
                category === chip ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-3 hover:text-ink'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索知识库"
            className="h-9 w-56 rounded-control border border-rule bg-card px-3 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-ink-2"
          />
          <button
            onClick={openCreate}
            className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
          >
            新建知识库
          </button>
        </div>
      </section>

      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <p className="text-[12px] tabular-nums text-ink-3">
        共 {kbs.length} 个知识库 · {docTotal} 篇文档
      </p>

      {loading ? (
        <p className="text-[13px] text-ink-3">正在加载…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-card border border-dashed border-rule-strong bg-card/70 px-6 py-12 text-center text-[13px] text-ink-3">
          没有匹配的知识库
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((kb) => (
            <article
              key={kb.id}
              className="flex flex-col rounded-card border border-rule bg-card p-5 transition-colors hover:border-rule-strong"
            >
              <div className="flex items-center justify-between text-[12px] text-ink-3">
                <span>{kb.category || '未分类'}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {kb.status === 'archived' ? '已归档' : String(kb.id).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-3 text-[17px] font-semibold">{kb.name}</h3>
              <p className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[13px] leading-relaxed text-ink-2">
                {kb.description || '暂无描述'}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-3 text-[12px] text-ink-3">
                {kb.tags.map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-rule pt-3 text-[12px] tabular-nums text-ink-3">
                <span>
                  {kb.document_count} 篇文档 · {kb.member_count} 位成员
                </span>
                <span>{fmtTime(kb.updated_at)}</span>
              </div>
              <div className="mt-3 flex items-center gap-4 text-[12px]">
                <button onClick={() => openEdit(kb)} className="text-ink-2 transition-colors hover:text-ink">
                  编辑
                </button>
                <button onClick={() => toggleArchive(kb)} className="text-ink-2 transition-colors hover:text-ink">
                  {kb.status === 'archived' ? '恢复' : '归档'}
                </button>
                <button onClick={() => remove(kb)} className="text-ink-3 transition-colors hover:text-bad">
                  删除
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/60 px-4" onClick={closeModal}>
          <form
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-card border border-rule bg-card p-6"
          >
            <h3 className="text-[17px] font-semibold">{editing ? '编辑知识库' : '新建知识库'}</h3>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-[12px] text-ink-3">名称</span>
                <input
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="例如：产品手册库"
                  className="mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2"
                />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">分类</span>
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="例如：产品"
                  className="mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2"
                />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">描述</span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  placeholder="这个知识库放什么内容"
                  className="mt-1 w-full resize-none rounded-control border border-rule bg-paper px-3 py-2 text-[13px] outline-none focus:border-ink-2"
                />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">标签（逗号分隔）</span>
                <input
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="FAQ，使用指南"
                  className="mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2"
                />
              </label>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}
