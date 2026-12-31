import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  platformCreateEmbedding,
  platformCreateInvite,
  platformCreateModel,
  platformDeleteEmbedding,
  platformDeleteInvite,
  platformDeleteModel,
  platformEmbeddings,
  platformInvites,
  platformModels,
  platformOrganizations,
  platformOverview,
  platformSaveSettings,
  platformSettings,
  platformTestEmbedding,
  platformTestModel,
  platformUpdateEmbedding,
  platformUpdateInvite,
  platformUpdateModel,
  platformUpdateOrg,
  type InviteCodeItem,
  type PlatformEmbedding,
  type PlatformEmbeddingInput,
  type PlatformModel,
  type PlatformModelInput,
  type PlatformOrg,
  type PlatformOrgPage,
  type PlatformOverview,
  type PlatformSettings,
  type RegisterMode,
  type TestResult,
} from '../api'
import { fmtDateTime } from '../lib/format'

type Tab = 'overview' | 'orgs' | 'keys' | 'invites'

const inputCls = 'mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2'
const btnSub = 'h-9 rounded-control border border-rule px-3 text-[12.5px] text-ink-2 transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-50'
const btnPri = 'h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50'
const btnTiny = 'h-8 rounded-control border border-rule px-2.5 text-[12px] text-ink-2 transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-50'

const MODE_LABEL: Record<RegisterMode, string> = { open: '开放注册', invite: '邀请码注册', closed: '关闭注册' }

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: '总览' },
  { key: 'orgs', label: '组织' },
  { key: 'keys', label: '模型 Key' },
  { key: 'invites', label: '邀请码与策略' },
]

export function PlatformPage() {
  const [tab, setTab] = useState<Tab>('overview')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [overview, setOverview] = useState<PlatformOverview | null>(null)
  const [orgPage, setOrgPage] = useState<PlatformOrgPage | null>(null)
  const [orgQuery, setOrgQuery] = useState('')
  const [orgModal, setOrgModal] = useState<PlatformOrg | null>(null)
  const [orgForm, setOrgForm] = useState({ status: 'active', quota_qa_total: 100, quota_docs_total: 20 })
  const [models, setModels] = useState<PlatformModel[]>([])
  const [embeddings, setEmbeddings] = useState<PlatformEmbedding[]>([])
  const [invites, setInvites] = useState<InviteCodeItem[]>([])
  const [settings, setSettings] = useState<PlatformSettings | null>(null)
  const [settingsForm, setSettingsForm] = useState({ register_mode: 'open' as RegisterMode, default_quota_qa: 100, default_quota_docs: 20 })
  const [inviteForm, setInviteForm] = useState({ code: '', note: '', max_uses: 1, bonus_qa: 0, expires_at: '' })
  const [modelModal, setModelModal] = useState<{ id: number | null } | null>(null)
  const [modelForm, setModelForm] = useState({
    name: '',
    provider_type: 'openai_compatible',
    base_url: '',
    api_key: '',
    model_name: '',
    timeout_seconds: 60,
    is_default: false,
    enabled: true,
  })
  const [embedModal, setEmbedModal] = useState<{ id: number | null } | null>(null)
  const [embedForm, setEmbedForm] = useState({
    name: '',
    provider_type: 'openai_compatible',
    base_url: '',
    api_key: '',
    model_name: '',
    dimension: 1536,
    is_active: false,
  })
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [testResults, setTestResults] = useState<Record<string, TestResult | 'loading'>>({})

  const loadOverview = useCallback(async () => {
    setOverview(await platformOverview())
  }, [])

  const loadOrgs = useCallback(async (query = '') => {
    setOrgPage(await platformOrganizations({ query, page: 1, page_size: 50 }))
  }, [])

  const loadKeys = useCallback(async () => {
    const [m, e] = await Promise.all([platformModels(), platformEmbeddings()])
    setModels(m)
    setEmbeddings(e)
  }, [])

  const loadInvites = useCallback(async () => {
    const [inv, s] = await Promise.all([platformInvites(), platformSettings()])
    setInvites(inv)
    setSettings(s)
    setSettingsForm({ register_mode: s.register_mode, default_quota_qa: s.default_quota_qa, default_quota_docs: s.default_quota_docs })
  }, [])

  useEffect(() => {
    const load = async () => {
      try {
        setError('')
        if (tab === 'overview') await loadOverview()
        else if (tab === 'orgs') {
          await loadOrgs(orgQuery)
        } else if (tab === 'keys') await loadKeys()
        else await loadInvites()
      } catch (e) {
        setError((e as Error).message)
      }
    }
    load()
  }, [tab, loadOverview, loadOrgs, loadKeys, loadInvites, orgQuery])

  function flash(msg: string) {
    setNotice(msg)
    setError('')
    window.setTimeout(() => setNotice((n) => (n === msg ? '' : n)), 3000)
  }

  async function runTest(kind: 'model' | 'embedding', id: number) {
    const key = `${kind}-${id}`
    setTestResults((prev) => ({ ...prev, [key]: 'loading' }))
    try {
      const res = kind === 'model' ? await platformTestModel(id) : await platformTestEmbedding(id)
      setTestResults((prev) => ({ ...prev, [key]: res }))
    } catch (e) {
      setTestResults((prev) => ({ ...prev, [key]: { ok: false, latency_ms: 0, message: (e as Error).message } }))
    }
  }

  // ── 组织 ──
  function openOrgModal(o: PlatformOrg) {
    setOrgModal(o)
    setOrgForm({ status: o.status, quota_qa_total: o.quota_qa_total, quota_docs_total: o.quota_docs_total })
  }

  async function submitOrg(e: FormEvent) {
    e.preventDefault()
    if (!orgModal || saving) return
    setSaving(true)
    setFormError('')
    try {
      await platformUpdateOrg(orgModal.id, {
        status: orgForm.status,
        quota_qa_total: Number(orgForm.quota_qa_total) || 0,
        quota_docs_total: Number(orgForm.quota_docs_total) || 0,
      })
      setOrgModal(null)
      flash(`已保存组织「${orgModal.name}」`)
      await loadOrgs(orgQuery)
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleOrg(o: PlatformOrg) {
    const next = o.status === 'active' ? 'suspended' : 'active'
    if (next === 'suspended' && !window.confirm(`停用组织「${o.name}」？停用后该组织成员的提问与上传会被拒绝。`)) return
    try {
      await platformUpdateOrg(o.id, { status: next })
      flash(`组织「${o.name}」已${next === 'active' ? '启用' : '停用'}`)
      await loadOrgs(orgQuery)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // ── 模型 Key ──
  function openModelModal(m?: PlatformModel) {
    setFormError('')
    if (m) {
      setModelModal({ id: m.id })
      setModelForm({
        name: m.name,
        provider_type: m.provider_type,
        base_url: m.base_url,
        api_key: '',
        model_name: m.model_name,
        timeout_seconds: m.timeout_seconds,
        is_default: m.is_default,
        enabled: m.enabled,
      })
    } else {
      setModelModal({ id: null })
      setModelForm({ name: '', provider_type: 'openai_compatible', base_url: '', api_key: '', model_name: '', timeout_seconds: 60, is_default: models.length === 0, enabled: true })
    }
  }

  async function submitModel(e: FormEvent) {
    e.preventDefault()
    if (!modelModal || saving) return
    if (!modelForm.name.trim() || !modelForm.model_name.trim()) {
      setFormError('请填写配置名称与模型名')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const payload: PlatformModelInput = {
        name: modelForm.name.trim(),
        provider_type: modelForm.provider_type,
        base_url: modelForm.base_url.trim(),
        model_name: modelForm.model_name.trim(),
        timeout_seconds: Number(modelForm.timeout_seconds) || 60,
        is_default: modelForm.is_default,
        enabled: modelForm.enabled,
      }
      if (modelForm.api_key.trim()) payload.api_key = modelForm.api_key.trim()
      if (modelModal.id == null) await platformCreateModel(payload)
      else await platformUpdateModel(modelModal.id, payload)
      setModelModal(null)
      flash('平台模型配置已保存')
      await loadKeys()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function removeModel(m: PlatformModel) {
    if (!window.confirm(`删除平台模型「${m.name}」？`)) return
    try {
      await platformDeleteModel(m.id)
      flash('已删除平台模型')
      await loadKeys()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function setDefaultModel(m: PlatformModel) {
    try {
      await platformUpdateModel(m.id, { is_default: true })
      flash(`已将「${m.name}」设为平台默认模型`)
      await loadKeys()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // ── Embedding Key ──
  function openEmbedModal(e?: PlatformEmbedding) {
    setFormError('')
    if (e) {
      setEmbedModal({ id: e.id })
      setEmbedForm({ name: e.name, provider_type: e.provider_type, base_url: e.base_url, api_key: '', model_name: e.model_name, dimension: e.dimension, is_active: e.is_active })
    } else {
      setEmbedModal({ id: null })
      setEmbedForm({ name: '', provider_type: 'openai_compatible', base_url: '', api_key: '', model_name: '', dimension: 1536, is_active: embeddings.length === 0 })
    }
  }

  async function submitEmbed(e: FormEvent) {
    e.preventDefault()
    if (!embedModal || saving) return
    if (!embedForm.name.trim() || !embedForm.model_name.trim()) {
      setFormError('请填写配置名称与 Embedding 模型名')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const payload: PlatformEmbeddingInput = {
        name: embedForm.name.trim(),
        provider_type: embedForm.provider_type,
        base_url: embedForm.base_url.trim(),
        model_name: embedForm.model_name.trim(),
        dimension: Number(embedForm.dimension) || 1536,
        is_active: embedForm.is_active,
      }
      if (embedForm.api_key.trim()) payload.api_key = embedForm.api_key.trim()
      if (embedModal.id == null) await platformCreateEmbedding(payload)
      else await platformUpdateEmbedding(embedModal.id, payload)
      setEmbedModal(null)
      flash('平台 Embedding 配置已保存')
      await loadKeys()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function removeEmbedding(e: PlatformEmbedding) {
    if (!window.confirm(`删除平台 Embedding「${e.name}」？`)) return
    try {
      await platformDeleteEmbedding(e.id)
      flash('已删除平台 Embedding')
      await loadKeys()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  // ── 邀请码与策略 ──
  async function submitInvite(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setFormError('')
    try {
      const created = await platformCreateInvite({
        code: inviteForm.code.trim(),
        note: inviteForm.note.trim(),
        max_uses: Number(inviteForm.max_uses) || 1,
        bonus_qa: Number(inviteForm.bonus_qa) || 0,
        expires_at: inviteForm.expires_at ? new Date(inviteForm.expires_at).toISOString() : null,
      })
      setInviteForm({ code: '', note: '', max_uses: 1, bonus_qa: 0, expires_at: '' })
      flash(`已生成邀请码 ${created.code}`)
      await loadInvites()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleInvite(i: InviteCodeItem) {
    try {
      await platformUpdateInvite(i.id, { enabled: !i.enabled })
      await loadInvites()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function removeInvite(i: InviteCodeItem) {
    if (!window.confirm(`删除邀请码 ${i.code}？`)) return
    try {
      await platformDeleteInvite(i.id)
      await loadInvites()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function submitSettings(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setFormError('')
    try {
      const s = await platformSaveSettings({
        register_mode: settingsForm.register_mode,
        default_quota_qa: Number(settingsForm.default_quota_qa) || 0,
        default_quota_docs: Number(settingsForm.default_quota_docs) || 0,
      })
      setSettings(s)
      flash('平台设置已保存')
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  function copyText(text: string) {
    navigator.clipboard?.writeText(text).then(
      () => flash(`已复制 ${text}`),
      () => setError('复制失败，请手动选择'),
    )
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">平台控制台</h2>
          <p className="mt-1 text-[12px] text-ink-3">平台侧配置：组织与额度、平台模型 Key 池、邀请码与注册策略（仅平台管理员可见）</p>
        </div>
        <div className="inline-flex rounded-control border border-rule bg-card p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`h-8 rounded-[6px] px-3.5 text-[12.5px] transition-colors ${tab === t.key ? 'bg-seal/15 font-medium text-ink' : 'text-ink-2 hover:bg-raised hover:text-ink'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {error ? <p className="rounded-control border border-bad/30 bg-bad/10 px-4 py-2.5 text-[13px] text-bad">{error}</p> : null}
      {notice ? <p className="rounded-control border border-rule bg-card px-4 py-2.5 text-[13px] text-good">{notice}</p> : null}

      {/* ── 总览 ── */}
      {tab === 'overview' ? (
        overview ? (
          <div className="space-y-4">
            {!overview.platform_model_ready ? (
              <p className="rounded-card border border-warn/40 bg-warn/10 px-4 py-3 text-[13px] text-warn">
                平台尚未配置默认对话模型：新组织没有自配模型时，问答只能返回检索摘要。请到「模型 Key」页新增并设为默认，或让试用组织在「系统设置 → API 配置」填自己的 Key。
              </p>
            ) : null}
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: '组织', value: overview.organizations },
                { label: '用户', value: overview.users },
                { label: '文档', value: overview.documents },
                { label: '问答会话', value: overview.conversations },
              ].map((k) => (
                <article key={k.label} className="rounded-card border border-rule bg-card p-5">
                  <p className="text-[12px] text-ink-3">{k.label}</p>
                  <p className="mt-3 text-[30px] font-medium leading-none tabular-nums">{k.value}</p>
                </article>
              ))}
            </section>
            <section className="rounded-card border border-rule bg-card p-5">
              <h3 className="text-[14px] font-semibold">平台状态</h3>
              <dl className="mt-3 grid gap-x-8 gap-y-2.5 text-[13px] sm:grid-cols-2">
                <div className="flex justify-between gap-4 border-b border-rule pb-2">
                  <dt className="text-ink-3">注册策略</dt>
                  <dd className="text-ink">{MODE_LABEL[overview.register_mode]}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-rule pb-2">
                  <dt className="text-ink-3">新组织默认额度</dt>
                  <dd className="tabular-nums text-ink">
                    问答 {overview.default_quota_qa} 次 · 文档 {overview.default_quota_docs} 篇
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-rule pb-2">
                  <dt className="text-ink-3">平台对话模型</dt>
                  <dd className={overview.platform_model_ready ? 'text-good' : 'text-warn'}>
                    {overview.platform_model_ready ? '已就绪（可兜底）' : '未配置'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-rule pb-2">
                  <dt className="text-ink-3">平台 Embedding</dt>
                  <dd className={overview.platform_embedding_ready ? 'text-good' : 'text-warn'}>
                    {overview.platform_embedding_ready ? '已启用（可兜底）' : '未配置'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-3">Key 池数量</dt>
                  <dd className="tabular-nums text-ink">
                    模型 {overview.platform_models} 个 · Embedding {overview.platform_embeddings} 个
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        ) : (
          <p className="text-[13px] text-ink-3">正在加载…</p>
        )
      ) : null}

      {/* ── 组织 ── */}
      {tab === 'orgs' ? (
        <section className="rounded-card border border-rule bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
            <div className="flex items-center gap-2">
              <input
                value={orgQuery}
                onChange={(e) => setOrgQuery(e.target.value)}
                placeholder="搜索组织名称或 slug"
                className="h-9 w-[240px] rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2"
              />
              <span className="text-[12px] tabular-nums text-ink-3">共 {orgPage?.total ?? '—'} 个</span>
            </div>
          </div>
          {!orgPage ? (
            <p className="px-4 py-6 text-[13px] text-ink-3">正在加载…</p>
          ) : orgPage.items.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-ink-3">没有匹配的组织</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-[13px]">
                <thead className="text-[12px] text-ink-3">
                  <tr className="border-b border-rule">
                    <th className="px-4 py-2.5 font-normal">组织</th>
                    <th className="px-3 py-2.5 font-normal">状态</th>
                    <th className="px-3 py-2.5 font-normal">成员</th>
                    <th className="px-3 py-2.5 font-normal">文档</th>
                    <th className="px-3 py-2.5 font-normal">问答额度</th>
                    <th className="px-3 py-2.5 font-normal">文档额度</th>
                    <th className="px-3 py-2.5 font-normal">模型来源</th>
                    <th className="px-4 py-2.5 text-right font-normal">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {orgPage.items.map((o) => (
                    <tr key={o.id} className="border-b border-rule/60 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{o.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink-3">{o.slug}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center gap-1.5 ${o.status === 'active' ? 'text-good' : 'text-bad'}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${o.status === 'active' ? 'bg-good' : 'bg-bad'}`} />
                          {o.status === 'active' ? '启用' : '已停用'}
                        </span>
                      </td>
                      <td className="px-3 py-3 tabular-nums text-ink-2">{o.users}</td>
                      <td className="px-3 py-3 tabular-nums text-ink-2">{o.documents}</td>
                      <td className="px-3 py-3 tabular-nums text-ink-2">{o.quota_qa_total}</td>
                      <td className="px-3 py-3 tabular-nums text-ink-2">{o.quota_docs_total}</td>
                      <td className="px-3 py-3">
                        <span className="rounded-chip border border-rule bg-raised/60 px-2 py-0.5 text-[11.5px] text-ink-2">
                          {o.has_own_model ? '组织自配' : '平台默认'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button type="button" className={btnTiny} onClick={() => openOrgModal(o)}>
                            编辑额度
                          </button>
                          <button type="button" className={`${btnTiny} ${o.status === 'active' ? 'hover:border-bad hover:text-bad' : ''}`} onClick={() => toggleOrg(o)}>
                            {o.status === 'active' ? '停用' : '启用'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* ── 模型 Key 池 ── */}
      {tab === 'keys' ? (
        <div className="space-y-4">
          <section className="rounded-card border border-rule bg-card">
            <div className="flex items-center justify-between border-b border-rule px-4 py-3">
              <div>
                <h3 className="text-[14px] font-semibold">平台对话模型（Key 池）</h3>
                <p className="mt-0.5 text-[12px] text-ink-3">组织未自配模型时自动使用这里的默认模型；Key 只显示尾号</p>
              </div>
              <button type="button" className={btnPri} onClick={() => openModelModal()}>
                新增模型
              </button>
            </div>
            {models.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-ink-3">还没有平台模型配置。新增一个并设为默认后，新组织无需自配即可问答。</p>
            ) : (
              <div className="divide-y divide-rule">
                {models.map((m) => {
                  const tr = testResults[`model-${m.id}`]
                  return (
                    <article key={m.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink">{m.name}</span>
                          {m.is_default ? <span className="rounded-chip border border-seal/40 bg-seal/15 px-1.5 py-0.5 text-[11px] text-seal">默认</span> : null}
                          {!m.enabled ? <span className="rounded-chip border border-rule px-1.5 py-0.5 text-[11px] text-ink-3">已停用</span> : null}
                        </div>
                        <p className="mt-1 text-[12px] text-ink-2">
                          {m.model_name} · {m.provider_type} · 超时 {m.timeout_seconds}s · Key {m.api_key_masked || '未配置'}
                        </p>
                        <p className="mt-0.5 break-all text-[11.5px] text-ink-3">{m.base_url || '（未填地址）'}</p>
                        {tr ? (
                          <p className={`mt-1.5 text-[12px] ${tr === 'loading' ? 'text-ink-3' : tr.ok ? 'text-good' : 'text-bad'}`}>
                            {tr === 'loading' ? '测试中…' : tr.ok ? `连接成功 ${tr.latency_ms}ms` : tr.message}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <button type="button" className={btnTiny} onClick={() => runTest('model', m.id)} disabled={tr === 'loading'}>
                          测试
                        </button>
                        {!m.is_default ? (
                          <button type="button" className={btnTiny} onClick={() => setDefaultModel(m)}>
                            设为默认
                          </button>
                        ) : null}
                        <button type="button" className={btnTiny} onClick={() => openModelModal(m)}>
                          编辑
                        </button>
                        <button type="button" className={`${btnTiny} hover:border-bad hover:text-bad`} onClick={() => removeModel(m)}>
                          删除
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <section className="rounded-card border border-rule bg-card">
            <div className="flex items-center justify-between border-b border-rule px-4 py-3">
              <div>
                <h3 className="text-[14px] font-semibold">平台 Embedding（Key 池）</h3>
                <p className="mt-0.5 text-[12px] text-ink-3">组织未启用 Embedding 时的回退项，向量维度固定 1536</p>
              </div>
              <button type="button" className={btnPri} onClick={() => openEmbedModal()}>
                新增 Embedding
              </button>
            </div>
            {embeddings.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-ink-3">还没有平台 Embedding 配置（未配置时新组织上传文档将使用本地哈希向量）。</p>
            ) : (
              <div className="divide-y divide-rule">
                {embeddings.map((e) => {
                  const tr = testResults[`embedding-${e.id}`]
                  return (
                    <article key={e.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink">{e.name}</span>
                          {e.is_active ? <span className="rounded-chip border border-seal/40 bg-seal/15 px-1.5 py-0.5 text-[11px] text-seal">启用中</span> : <span className="rounded-chip border border-rule px-1.5 py-0.5 text-[11px] text-ink-3">未启用</span>}
                        </div>
                        <p className="mt-1 text-[12px] text-ink-2">
                          {e.model_name} · {e.provider_type} · {e.dimension} 维 · Key {e.api_key_masked || '未配置'}
                        </p>
                        <p className="mt-0.5 break-all text-[11.5px] text-ink-3">{e.base_url || '（未填地址）'}</p>
                        {tr ? (
                          <p className={`mt-1.5 text-[12px] ${tr === 'loading' ? 'text-ink-3' : tr.ok ? 'text-good' : 'text-bad'}`}>
                            {tr === 'loading' ? '测试中…' : tr.ok ? `连接成功 ${tr.latency_ms}ms` : tr.message}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <button type="button" className={btnTiny} onClick={() => runTest('embedding', e.id)} disabled={tr === 'loading'}>
                          测试
                        </button>
                        <button type="button" className={btnTiny} onClick={() => openEmbedModal(e)}>
                          编辑
                        </button>
                        <button type="button" className={`${btnTiny} hover:border-bad hover:text-bad`} onClick={() => removeEmbedding(e)}>
                          删除
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* ── 邀请码与策略 ── */}
      {tab === 'invites' ? (
        <div className="space-y-4">
          <section className="rounded-card border border-rule bg-card p-5">
            <h3 className="text-[14px] font-semibold">注册策略与默认额度</h3>
            <form onSubmit={submitSettings} className="mt-3 grid gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="text-[12px] text-ink-3">注册策略</span>
                <select
                  value={settingsForm.register_mode}
                  onChange={(e) => setSettingsForm({ ...settingsForm, register_mode: e.target.value as RegisterMode })}
                  className={inputCls}
                >
                  <option value="open">开放注册（任何人可注册）</option>
                  <option value="invite">邀请码注册</option>
                  <option value="closed">关闭注册</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">新组织默认问答额度</span>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.default_quota_qa}
                  onChange={(e) => setSettingsForm({ ...settingsForm, default_quota_qa: Number(e.target.value) })}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">新组织默认文档额度</span>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.default_quota_docs}
                  onChange={(e) => setSettingsForm({ ...settingsForm, default_quota_docs: Number(e.target.value) })}
                  className={inputCls}
                />
              </label>
              <div className="flex items-end">
                <button type="submit" disabled={saving || !settings} className={btnPri}>
                  {saving ? '保存中…' : '保存设置'}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-card border border-rule bg-card">
            <div className="border-b border-rule px-4 py-3">
              <h3 className="text-[14px] font-semibold">邀请码</h3>
              <p className="mt-0.5 text-[12px] text-ink-3">注册策略为「邀请码注册」时使用；每张邀请码可设使用次数、附带问答额度与过期时间</p>
            </div>
            <form onSubmit={submitInvite} className="grid gap-3 border-b border-rule px-4 py-4 sm:grid-cols-6">
              <label className="block sm:col-span-1">
                <span className="text-[12px] text-ink-3">邀请码（可留空）</span>
                <input value={inviteForm.code} onChange={(e) => setInviteForm({ ...inviteForm, code: e.target.value })} placeholder="自动生成" className={inputCls} />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[12px] text-ink-3">备注</span>
                <input value={inviteForm.note} onChange={(e) => setInviteForm({ ...inviteForm, note: e.target.value })} placeholder="例如：面试官试用" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">可用次数</span>
                <input type="number" min={1} value={inviteForm.max_uses} onChange={(e) => setInviteForm({ ...inviteForm, max_uses: Number(e.target.value) })} className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">附带问答额度</span>
                <input type="number" min={0} value={inviteForm.bonus_qa} onChange={(e) => setInviteForm({ ...inviteForm, bonus_qa: Number(e.target.value) })} className={inputCls} />
              </label>
              <div className="flex items-end gap-2 sm:col-span-6">
                <label className="block w-[220px]">
                  <span className="text-[12px] text-ink-3">过期时间（可选）</span>
                  <input type="datetime-local" value={inviteForm.expires_at} onChange={(e) => setInviteForm({ ...inviteForm, expires_at: e.target.value })} className={inputCls} />
                </label>
                <button type="submit" disabled={saving} className={btnPri}>
                  {saving ? '生成中…' : '生成邀请码'}
                </button>
              </div>
            </form>
            {invites.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-ink-3">还没有邀请码。</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[13px]">
                  <thead className="text-[12px] text-ink-3">
                    <tr className="border-b border-rule">
                      <th className="px-4 py-2.5 font-normal">邀请码</th>
                      <th className="px-3 py-2.5 font-normal">备注</th>
                      <th className="px-3 py-2.5 font-normal">已用 / 上限</th>
                      <th className="px-3 py-2.5 font-normal">附带额度</th>
                      <th className="px-3 py-2.5 font-normal">有效期</th>
                      <th className="px-3 py-2.5 font-normal">状态</th>
                      <th className="px-4 py-2.5 text-right font-normal">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invites.map((i) => (
                      <tr key={i.id} className="border-b border-rule/60 last:border-0">
                        <td className="px-4 py-3">
                          <button type="button" onClick={() => copyText(i.code)} title="点击复制" className="font-mono text-[13px] text-ink underline decoration-rule-strong underline-offset-4 hover:text-seal">
                            {i.code}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-ink-2">{i.note || '—'}</td>
                        <td className="px-3 py-3 tabular-nums text-ink-2">
                          {i.used_count} / {i.max_uses}
                        </td>
                        <td className="px-3 py-3 tabular-nums text-ink-2">+{i.bonus_qa}</td>
                        <td className="px-3 py-3 text-[12px] text-ink-2">{i.expires_at ? fmtDateTime(i.expires_at) : '长期'}</td>
                        <td className="px-3 py-3">
                          {!i.enabled ? (
                            <span className="text-ink-3">已停用</span>
                          ) : i.expired ? (
                            <span className="text-bad">已过期</span>
                          ) : i.exhausted ? (
                            <span className="text-warn">已用尽</span>
                          ) : (
                            <span className="text-good">可用</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button type="button" className={btnTiny} onClick={() => toggleInvite(i)}>
                              {i.enabled ? '停用' : '启用'}
                            </button>
                            <button type="button" className={`${btnTiny} hover:border-bad hover:text-bad`} onClick={() => removeInvite(i)}>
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
          </section>
        </div>
      ) : null}

      {/* ── 组织编辑弹窗 ── */}
      {orgModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => setOrgModal(null)}>
          <form onSubmit={submitOrg} onClick={(e) => e.stopPropagation()} className="w-full max-w-[440px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">编辑组织额度 · {orgModal.name}</h3>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-[12px] text-ink-3">状态</span>
                <select value={orgForm.status} onChange={(e) => setOrgForm({ ...orgForm, status: e.target.value })} className={inputCls}>
                  <option value="active">启用</option>
                  <option value="suspended">停用（成员提问与上传会被拒绝）</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">问答额度（次）</span>
                  <input type="number" min={0} value={orgForm.quota_qa_total} onChange={(e) => setOrgForm({ ...orgForm, quota_qa_total: Number(e.target.value) })} className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">文档额度（篇）</span>
                  <input type="number" min={0} value={orgForm.quota_docs_total} onChange={(e) => setOrgForm({ ...orgForm, quota_docs_total: Number(e.target.value) })} className={inputCls} />
                </label>
              </div>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOrgModal(null)} className={btnSub}>
                取消
              </button>
              <button type="submit" disabled={saving} className={btnPri}>
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ── 平台模型弹窗 ── */}
      {modelModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => setModelModal(null)}>
          <form onSubmit={submitModel} onClick={(e) => e.stopPropagation()} className="w-full max-w-[500px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">{modelModal.id == null ? '新增平台模型' : '编辑平台模型'}</h3>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">配置名称</span>
                  <input value={modelForm.name} onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })} placeholder="平台主模型" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">接口类型</span>
                  <select value={modelForm.provider_type} onChange={(e) => setModelForm({ ...modelForm, provider_type: e.target.value })} className={inputCls}>
                    <option value="openai_compatible">OpenAI 兼容</option>
                    <option value="ollama">Ollama</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-[12px] text-ink-3">API 地址（Base URL）</span>
                <input value={modelForm.base_url} onChange={(e) => setModelForm({ ...modelForm, base_url: e.target.value })} placeholder="https://api.example.com/v1" className={inputCls} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">模型名</span>
                  <input value={modelForm.model_name} onChange={(e) => setModelForm({ ...modelForm, model_name: e.target.value })} placeholder="deepseek-chat" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">超时（秒）</span>
                  <input type="number" min={1} max={600} value={modelForm.timeout_seconds} onChange={(e) => setModelForm({ ...modelForm, timeout_seconds: Number(e.target.value) })} className={inputCls} />
                </label>
              </div>
              <label className="block">
                <span className="text-[12px] text-ink-3">API Key{modelModal.id != null ? '（留空表示不修改）' : ''}</span>
                <input type="password" value={modelForm.api_key} onChange={(e) => setModelForm({ ...modelForm, api_key: e.target.value })} placeholder="sk-..." className={inputCls} />
              </label>
              <div className="flex flex-wrap gap-5 pt-1 text-[12.5px] text-ink-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={modelForm.is_default} onChange={(e) => setModelForm({ ...modelForm, is_default: e.target.checked })} className="h-3.5 w-3.5 accent-ink" />
                  设为平台默认（组织未自配时使用）
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={modelForm.enabled} onChange={(e) => setModelForm({ ...modelForm, enabled: e.target.checked })} className="h-3.5 w-3.5 accent-ink" />
                  启用
                </label>
              </div>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModelModal(null)} className={btnSub}>
                取消
              </button>
              <button type="submit" disabled={saving} className={btnPri}>
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ── 平台 Embedding 弹窗 ── */}
      {embedModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => setEmbedModal(null)}>
          <form onSubmit={submitEmbed} onClick={(e) => e.stopPropagation()} className="w-full max-w-[500px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">{embedModal.id == null ? '新增平台 Embedding' : '编辑平台 Embedding'}</h3>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">配置名称</span>
                  <input value={embedForm.name} onChange={(e) => setEmbedForm({ ...embedForm, name: e.target.value })} placeholder="平台 Embedding" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">接口类型</span>
                  <select value={embedForm.provider_type} onChange={(e) => setEmbedForm({ ...embedForm, provider_type: e.target.value })} className={inputCls}>
                    <option value="openai_compatible">OpenAI 兼容</option>
                    <option value="ollama">Ollama</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-[12px] text-ink-3">Embedding 地址</span>
                <input value={embedForm.base_url} onChange={(e) => setEmbedForm({ ...embedForm, base_url: e.target.value })} placeholder="https://api.example.com/v1" className={inputCls} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">Embedding 模型名</span>
                  <input value={embedForm.model_name} onChange={(e) => setEmbedForm({ ...embedForm, model_name: e.target.value })} placeholder="text-embedding-3-small" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">向量维度</span>
                  <input value="1536（固定）" disabled className={`${inputCls} text-ink-3`} />
                </label>
              </div>
              <label className="block">
                <span className="text-[12px] text-ink-3">API Key{embedModal.id != null ? '（留空表示不修改）' : ''}</span>
                <input type="password" value={embedForm.api_key} onChange={(e) => setEmbedForm({ ...embedForm, api_key: e.target.value })} placeholder="sk-..." className={inputCls} />
              </label>
              <label className="flex items-center gap-2 pt-1 text-[12.5px] text-ink-2">
                <input type="checkbox" checked={embedForm.is_active} onChange={(e) => setEmbedForm({ ...embedForm, is_active: e.target.checked })} className="h-3.5 w-3.5 accent-ink" />
                启用（组织未自配 Embedding 时使用）
              </label>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEmbedModal(null)} className={btnSub}>
                取消
              </button>
              <button type="submit" disabled={saving} className={btnPri}>
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}