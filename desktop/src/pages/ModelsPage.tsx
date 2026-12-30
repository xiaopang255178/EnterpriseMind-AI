import { useEffect, useState, type FormEvent } from 'react'
import {
  createEmbedding,
  createModel,
  deleteEmbedding,
  deleteModel,
  listEmbeddings,
  listModels,
  testModel,
  updateEmbedding,
  updateModel,
  type EmbeddingConfig,
  type ModelConfig,
  type TestResult,
} from '../api'
import { fmtTime } from '../lib/format'

type ModelForm = {
  name: string
  provider_type: string
  base_url: string
  api_key: string
  model_name: string
  timeout_seconds: string
  is_default: boolean
}

const EMPTY_MODEL: ModelForm = {
  name: '',
  provider_type: 'openai_compatible',
  base_url: '',
  api_key: '',
  model_name: '',
  timeout_seconds: '60',
  is_default: false,
}

type EmbeddingForm = {
  name: string
  provider_type: string
  base_url: string
  api_key: string
  model_name: string
  dimension: string
  is_active: boolean
}

const EMPTY_EMBEDDING: EmbeddingForm = {
  name: '',
  provider_type: 'openai_compatible',
  base_url: '',
  api_key: '',
  model_name: '',
  dimension: '1536',
  is_active: false,
}

const inputCls = 'mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2'

export function ModelsPage() {
  const [models, setModels] = useState<ModelConfig[]>([])
  const [embeddings, setEmbeddings] = useState<EmbeddingConfig[]>([])
  const [error, setError] = useState('')
  const [results, setResults] = useState<Record<number, TestResult>>({})
  const [testingId, setTestingId] = useState<number | null>(null)

  const [modelModal, setModelModal] = useState<{ mode: 'create' | 'edit'; id?: number } | null>(null)
  const [modelForm, setModelForm] = useState<ModelForm>(EMPTY_MODEL)
  const [embedModal, setEmbedModal] = useState<{ mode: 'create' | 'edit'; id?: number } | null>(null)
  const [embedForm, setEmbedForm] = useState<EmbeddingForm>(EMPTY_EMBEDDING)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      const [m, e] = await Promise.all([listModels(), listEmbeddings()])
      setModels(m)
      setEmbeddings(e)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function openCreateModel() {
    setModelForm(EMPTY_MODEL)
    setFormError('')
    setModelModal({ mode: 'create' })
  }

  function openEditModel(m: ModelConfig) {
    setModelForm({
      name: m.name,
      provider_type: m.provider_type,
      base_url: m.base_url,
      api_key: '',
      model_name: m.model_name,
      timeout_seconds: String(m.timeout_seconds),
      is_default: m.is_default,
    })
    setFormError('')
    setModelModal({ mode: 'edit', id: m.id })
  }

  async function submitModel(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!modelForm.name.trim() || !modelForm.model_name.trim()) {
      setFormError('请填写配置名称与模型名')
      return
    }
    setSaving(true)
    setFormError('')
    const payload = {
      name: modelForm.name.trim(),
      provider_type: modelForm.provider_type,
      base_url: modelForm.base_url.trim(),
      model_name: modelForm.model_name.trim(),
      timeout_seconds: Number(modelForm.timeout_seconds) || 60,
      is_default: modelForm.is_default,
    }
    try {
      if (modelModal?.mode === 'edit' && modelModal.id) {
        await updateModel(modelModal.id, { ...payload, ...(modelForm.api_key ? { api_key: modelForm.api_key } : {}) })
      } else {
        await createModel({ ...payload, api_key: modelForm.api_key })
      }
      setModelModal(null)
      await load()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  function openCreateEmbedding() {
    setEmbedForm(EMPTY_EMBEDDING)
    setFormError('')
    setEmbedModal({ mode: 'create' })
  }

  function openEditEmbedding(item: EmbeddingConfig) {
    setEmbedForm({
      name: item.name,
      provider_type: item.provider_type,
      base_url: item.base_url,
      api_key: '',
      model_name: item.model_name,
      dimension: String(item.dimension),
      is_active: item.is_active,
    })
    setFormError('')
    setEmbedModal({ mode: 'edit', id: item.id })
  }

  async function submitEmbedding(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!embedForm.name.trim() || !embedForm.model_name.trim()) {
      setFormError('请填写配置名称与模型名')
      return
    }
    setSaving(true)
    setFormError('')
    const payload = {
      name: embedForm.name.trim(),
      provider_type: embedForm.provider_type,
      base_url: embedForm.base_url.trim(),
      model_name: embedForm.model_name.trim(),
      dimension: Number(embedForm.dimension) || 1536,
      is_active: embedForm.is_active,
    }
    try {
      if (embedModal?.mode === 'edit' && embedModal.id) {
        await updateEmbedding(embedModal.id, { ...payload, ...(embedForm.api_key ? { api_key: embedForm.api_key } : {}) })
      } else {
        await createEmbedding({ ...payload, api_key: embedForm.api_key })
      }
      setEmbedModal(null)
      await load()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function runTest(m: ModelConfig) {
    setTestingId(m.id)
    try {
      const res = await testModel(m.id)
      setResults((prev) => ({ ...prev, [m.id]: res }))
    } catch (err) {
      setResults((prev) => ({ ...prev, [m.id]: { ok: false, latency_ms: 0, message: (err as Error).message } }))
    } finally {
      setTestingId(null)
    }
  }

  async function makeDefault(m: ModelConfig) {
    try {
      await updateModel(m.id, { is_default: true })
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function removeModel(m: ModelConfig) {
    if (!window.confirm(`删除模型配置「${m.name}」？`)) return
    try {
      await deleteModel(m.id)
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function activateEmbedding(e: EmbeddingConfig) {
    try {
      await updateEmbedding(e.id, { is_active: true })
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function removeEmbedding(e: EmbeddingConfig) {
    if (!window.confirm(`删除 Embedding 配置「${e.name}」？`)) return
    try {
      await deleteEmbedding(e.id)
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="space-y-4">
      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <section className="rounded-card border border-rule bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] tabular-nums text-ink-3">01</span>
              <h3 className="text-[15px] font-semibold">LLM 模型配置</h3>
            </div>
            <p className="mt-1 text-[12px] text-ink-3">OpenAI 兼容在线 API 或 Ollama 本地模型；默认模型用于问答生成</p>
          </div>
          <button onClick={openCreateModel} className="h-9 shrink-0 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90">
            新建模型
          </button>
        </div>

        {models.length === 0 ? (
          <p className="mt-4 text-[13px] text-ink-3">还没有模型配置，回答将使用知识库检索结果的默认模板</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule text-[12px] text-ink-3">
                  <th className="py-2 pr-4 font-normal">名称</th>
                  <th className="py-2 pr-4 font-normal">类型</th>
                  <th className="py-2 pr-4 font-normal">模型</th>
                  <th className="py-2 pr-4 font-normal">Base URL</th>
                  <th className="py-2 pr-4 font-normal">密钥</th>
                  <th className="py-2 pr-4 font-normal">状态</th>
                  <th className="py-2 font-normal">操作</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m) => (
                  <tr key={m.id} className="border-b border-rule/70 last:border-0">
                    <td className="py-3 pr-4 font-medium">{m.name}</td>
                    <td className="py-3 pr-4 text-ink-2">{m.provider_type === 'ollama' ? 'Ollama' : 'OpenAI 兼容'}</td>
                    <td className="py-3 pr-4 text-ink-2">{m.model_name}</td>
                    <td className="max-w-[180px] truncate py-3 pr-4 font-mono text-[11px] text-ink-3">{m.base_url || '—'}</td>
                    <td className="py-3 pr-4 text-[12px] text-ink-3">{m.has_api_key ? '已配置' : '未配置'}</td>
                    <td className="py-3 pr-4 text-[12px] text-ink-2">
                      {m.is_default ? <span className="text-seal">默认</span> : m.enabled ? '启用' : '停用'}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-3 text-[12px]">
                        <button onClick={() => runTest(m)} disabled={testingId === m.id} className="text-ink-2 transition-colors hover:text-ink disabled:opacity-50">
                          {testingId === m.id ? '测试中…' : '连通测试'}
                        </button>
                        {!m.is_default ? (
                          <button onClick={() => makeDefault(m)} className="text-ink-2 transition-colors hover:text-ink">
                            设为默认
                          </button>
                        ) : null}
                        <button onClick={() => openEditModel(m)} className="text-ink-2 transition-colors hover:text-ink">
                          编辑
                        </button>
                        <button onClick={() => removeModel(m)} className="text-ink-3 transition-colors hover:text-bad">
                          删除
                        </button>
                      </div>
                      {results[m.id] ? (
                        <p className={`mt-1 text-[11px] ${results[m.id].ok ? 'text-good' : 'text-bad'}`}>
                          {results[m.id].ok ? `连接成功 · ${results[m.id].latency_ms}ms` : results[m.id].message}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-card border border-rule bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] tabular-nums text-ink-3">02</span>
              <h3 className="text-[15px] font-semibold">Embedding 配置</h3>
            </div>
            <p className="mt-1 text-[12px] text-ink-3">用于文档切片向量化与检索</p>
          </div>
          <button onClick={openCreateEmbedding} className="h-9 shrink-0 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink">
            新建配置
          </button>
        </div>

        {embeddings.length === 0 ? (
          <p className="mt-4 text-[13px] text-ink-3">还没有 Embedding 配置，当前使用内置的本地哈希向量</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule text-[12px] text-ink-3">
                  <th className="py-2 pr-4 font-normal">名称</th>
                  <th className="py-2 pr-4 font-normal">模型</th>
                  <th className="py-2 pr-4 font-normal">维度</th>
                  <th className="py-2 pr-4 font-normal">Base URL</th>
                  <th className="py-2 pr-4 font-normal">状态</th>
                  <th className="py-2 font-normal">操作</th>
                </tr>
              </thead>
              <tbody>
                {embeddings.map((e) => (
                  <tr key={e.id} className="border-b border-rule/70 last:border-0">
                    <td className="py-3 pr-4 font-medium">{e.name}</td>
                    <td className="py-3 pr-4 text-ink-2">{e.model_name}</td>
                    <td className="py-3 pr-4 font-mono text-[11px] tabular-nums text-ink-3">{e.dimension}</td>
                    <td className="max-w-[180px] truncate py-3 pr-4 font-mono text-[11px] text-ink-3">{e.base_url || '—'}</td>
                    <td className="py-3 pr-4 text-[12px] text-ink-2">{e.is_active ? <span className="text-seal">使用中</span> : '未启用'}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-3 text-[12px]">
                        {!e.is_active ? (
                          <button onClick={() => activateEmbedding(e)} className="text-ink-2 transition-colors hover:text-ink">
                            设为启用
                          </button>
                        ) : null}
                        <button onClick={() => openEditEmbedding(e)} className="text-ink-2 transition-colors hover:text-ink">
                          编辑
                        </button>
                        <button onClick={() => removeEmbedding(e)} className="text-ink-3 transition-colors hover:text-bad">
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

      {modelModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => setModelModal(null)}>
          <form onSubmit={submitModel} onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">{modelModal.mode === 'edit' ? '编辑模型配置' : '新建模型配置'}</h3>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-[12px] text-ink-3">配置名称</span>
                <input value={modelForm.name} onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })} placeholder="例如：DeepSeek-V3" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">类型</span>
                <select value={modelForm.provider_type} onChange={(e) => setModelForm({ ...modelForm, provider_type: e.target.value })} className={inputCls}>
                  <option value="openai_compatible">OpenAI 兼容 API</option>
                  <option value="ollama">Ollama 本地模型</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">Base URL</span>
                <input value={modelForm.base_url} onChange={(e) => setModelForm({ ...modelForm, base_url: e.target.value })} placeholder="https://api.example.com/v1 或 http://127.0.0.1:11434" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">API Key（留空表示不修改）</span>
                <input type="password" value={modelForm.api_key} onChange={(e) => setModelForm({ ...modelForm, api_key: e.target.value })} placeholder="sk-..." className={inputCls} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">模型名</span>
                  <input value={modelForm.model_name} onChange={(e) => setModelForm({ ...modelForm, model_name: e.target.value })} placeholder="deepseek-chat" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">超时（秒）</span>
                  <input type="number" min={1} max={600} value={modelForm.timeout_seconds} onChange={(e) => setModelForm({ ...modelForm, timeout_seconds: e.target.value })} className={inputCls} />
                </label>
              </div>
              <label className="flex items-center gap-2 text-[13px] text-ink-2">
                <input type="checkbox" checked={modelForm.is_default} onChange={(e) => setModelForm({ ...modelForm, is_default: e.target.checked })} className="h-4 w-4 accent-ink" />
                设为默认问答模型
              </label>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModelModal(null)} className="h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised">
                取消
              </button>
              <button type="submit" disabled={saving} className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50">
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {embedModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => setEmbedModal(null)}>
          <form onSubmit={submitEmbedding} onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">{embedModal.mode === 'edit' ? '编辑 Embedding 配置' : '新建 Embedding 配置'}</h3>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-[12px] text-ink-3">配置名称</span>
                <input value={embedForm.name} onChange={(e) => setEmbedForm({ ...embedForm, name: e.target.value })} placeholder="例如：text-embedding-3" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">类型</span>
                <select value={embedForm.provider_type} onChange={(e) => setEmbedForm({ ...embedForm, provider_type: e.target.value })} className={inputCls}>
                  <option value="openai_compatible">OpenAI 兼容 API</option>
                  <option value="ollama">Ollama 本地模型</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">Base URL</span>
                <input value={embedForm.base_url} onChange={(e) => setEmbedForm({ ...embedForm, base_url: e.target.value })} placeholder="https://api.example.com/v1" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">API Key（留空表示不修改）</span>
                <input type="password" value={embedForm.api_key} onChange={(e) => setEmbedForm({ ...embedForm, api_key: e.target.value })} className={inputCls} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">模型名</span>
                  <input value={embedForm.model_name} onChange={(e) => setEmbedForm({ ...embedForm, model_name: e.target.value })} placeholder="text-embedding-3-small" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">维度</span>
                  <input type="number" min={1} value={embedForm.dimension} onChange={(e) => setEmbedForm({ ...embedForm, dimension: e.target.value })} className={inputCls} />
                </label>
              </div>
              <label className="flex items-center gap-2 text-[13px] text-ink-2">
                <input type="checkbox" checked={embedForm.is_active} onChange={(e) => setEmbedForm({ ...embedForm, is_active: e.target.checked })} className="h-4 w-4 accent-ink" />
                设为当前启用的 Embedding
              </label>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEmbedModal(null)} className="h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised">
                取消
              </button>
              <button type="submit" disabled={saving} className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50">
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <p className="text-[12px] text-ink-3">配置最近更新：{models[0] ? fmtTime(models[0].created_at) : '—'}</p>
    </div>
  )
}
