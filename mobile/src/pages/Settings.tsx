import { useEffect, useState, type FormEvent } from 'react'
import {
  fetchLatestUpdate,
  getApiConfig,
  health,
  saveApiConfig,
  testApiConfig,
  type ApiConfig,
  type ApiTestResult,
  type AuthUser,
  type HealthInfo,
  type UpdateInfo,
} from '../api'
import { roleLabel } from '../lib/format'

const inputCls = 'mt-1 h-10 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2'

function cmpVersion(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n) || 0)
  const pb = b.split('.').map((n) => Number(n) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export function Settings({
  user,
  version,
  onLogout,
}: {
  user: AuthUser
  version: string
  onLogout: () => void
}) {
  const [info, setInfo] = useState<HealthInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  const [cfg, setCfg] = useState<ApiConfig | null>(null)
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [modelName, setModelName] = useState('')
  const [embedUrl, setEmbedUrl] = useState('')
  const [embedKey, setEmbedKey] = useState('')
  const [embedModel, setEmbedModel] = useState('')
  const [saving, setSaving] = useState(false)
  const [apiMsg, setApiMsg] = useState('')
  const [apiErr, setApiErr] = useState('')
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ApiTestResult | null>(null)

  function fillForm(c: ApiConfig) {
    setCfg(c)
    setBaseUrl(c.base_url)
    setModelName(c.model_name)
    setEmbedUrl(c.embedding_base_url)
    setEmbedModel(c.embedding_model)
    setApiKey('')
    setEmbedKey('')
  }

  useEffect(() => {
    health()
      .then(setInfo)
      .catch(() => setInfo(null))
    getApiConfig()
      .then(fillForm)
      .catch(() => setCfg(null))
  }, [])

  async function submitApi(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!baseUrl.trim() || !modelName.trim()) {
      setApiErr('请填写 API 地址与对话模型名')
      setApiMsg('')
      return
    }
    setSaving(true)
    setApiErr('')
    setApiMsg('')
    try {
      const saved = await saveApiConfig({
        base_url: baseUrl.trim(),
        api_key: apiKey,
        model_name: modelName.trim(),
        timeout_seconds: cfg?.timeout_seconds ?? 60,
        embedding_base_url: embedUrl.trim(),
        embedding_api_key: embedKey,
        embedding_model: embedModel.trim(),
        embedding_dimension: 1536,
      })
      fillForm(saved)
      setApiMsg('API 配置已保存')
    } catch (err) {
      setApiErr((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function runTest() {
    setTesting(true)
    setTestResult(null)
    setApiErr('')
    try {
      setTestResult(await testApiConfig())
    } catch (err) {
      setApiErr((err as Error).message)
    } finally {
      setTesting(false)
    }
  }

  async function handleCheck() {
    setLoading(true)
    setMessage('')
    try {
      const latest = await fetchLatestUpdate('android')
      if (latest && cmpVersion(latest.version, version) > 0) {
        setUpdate(latest)
        setMessage(`发现新版本 v${latest.version}`)
      } else {
        setUpdate(null)
        setMessage(latest ? `当前已是最新版本 v${version}` : '未获取到版本信息')
      }
    } catch {
      setUpdate(null)
      setMessage('无法连接更新服务，请检查服务器地址')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-[20px] font-semibold">设置</h1>

      <section className="mt-4 rounded-card border border-rule bg-card p-4">
        <p className="text-[13px] font-semibold">API 配置</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-3">OpenAI 兼容接口地址与密钥，保存后问答与文档向量化都会使用</p>
        <form onSubmit={submitApi} className="mt-3 space-y-2.5">
          <label className="block">
            <span className="text-[12px] text-ink-3">API 地址（Base URL）</span>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" className={inputCls} />
          </label>
          <label className="block">
            <span className="text-[12px] text-ink-3">API Key{cfg?.has_api_key ? '（已配置，留空不改）' : ''}</span>
            <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-..." className={inputCls} />
          </label>
          <label className="block">
            <span className="text-[12px] text-ink-3">对话模型名</span>
            <input value={modelName} onChange={(e) => setModelName(e.target.value)} placeholder="deepseek-chat" className={inputCls} />
          </label>
          <div className="border-t border-rule pt-2.5">
            <p className="text-[12px] text-ink-3">Embedding（可选）</p>
            <label className="mt-1.5 block">
              <span className="text-[12px] text-ink-3">Embedding 地址</span>
              <input value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} placeholder="https://api.example.com/v1" className={inputCls} />
            </label>
            <label className="mt-1.5 block">
              <span className="text-[12px] text-ink-3">Embedding 模型名</span>
              <input value={embedModel} onChange={(e) => setEmbedModel(e.target.value)} placeholder="text-embedding-3-small" className={inputCls} />
            </label>
            <label className="mt-1.5 block">
              <span className="text-[12px] text-ink-3">Embedding Key{cfg?.embedding_has_api_key ? '（已配置，留空不改）' : ''}</span>
              <input type="password" value={embedKey} onChange={(e) => setEmbedKey(e.target.value)} placeholder="留空保持不变" className={inputCls} />
            </label>
            <p className="mt-1 text-[11px] text-ink-3">向量维度固定 1536</p>
          </div>

          {apiErr ? <p className="text-[12px] text-bad">{apiErr}</p> : null}
          {apiMsg ? <p className="text-[12px] text-good">{apiMsg}</p> : null}

          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={saving} className="h-9 flex-1 rounded-control bg-ink text-[13px] font-medium text-paper disabled:opacity-50">
              {saving ? '保存中…' : '保存配置'}
            </button>
            <button type="button" onClick={runTest} disabled={testing} className="h-9 flex-1 rounded-control border border-rule text-[13px] text-ink-2 disabled:opacity-50">
              {testing ? '测试中…' : '测试连接'}
            </button>
          </div>
          {testResult ? (
            <div className="space-y-1 text-[12px]">
              <p className={testResult.chat.ok ? 'text-good' : 'text-bad'}>
                对话：{testResult.chat.ok ? `成功 ${testResult.chat.latency_ms}ms` : testResult.chat.message}
              </p>
              <p className={testResult.embedding.ok ? 'text-good' : 'text-bad'}>
                Embedding：{testResult.embedding.ok ? `成功 ${testResult.embedding.latency_ms}ms` : testResult.embedding.message}
              </p>
            </div>
          ) : null}
        </form>
      </section>

      <div className="mt-4 rounded-card border border-rule bg-card p-4">
        <p className="text-[12px] text-ink-3">当前账号</p>
        <p className="mt-1.5 text-[15px] font-medium">{user.display_name}</p>
        <p className="mt-0.5 text-[12px] text-ink-3">{user.email}</p>
        <p className="mt-1 text-[12px] text-ink-2">{user.roles.length > 0 ? user.roles.map(roleLabel).join('、') : '—'}</p>
      </div>

      <div className="mt-4 rounded-card border border-rule bg-card">
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px] text-ink-2">客户端版本</span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">v{version}</span>
        </div>
        <div className="flex items-center justify-between border-t border-rule px-4 py-3.5">
          <span className="text-[13px] text-ink-2">服务版本</span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">{info ? `v${info.version}` : '—'}</span>
        </div>
        <div className="border-t border-rule px-4 py-4">
          <button
            onClick={handleCheck}
            disabled={loading}
            className="h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message ? <p className="mt-3 text-[12px] text-ink-2">{message}</p> : null}
          {update ? (
            <div className="mt-2">
              <a href={update.download_url} target="_blank" rel="noreferrer" className="text-[13px] text-seal underline underline-offset-4">
                下载新版本 v{update.version}
              </a>
              {update.notes ? <p className="mt-1 text-[11px] text-ink-3">{update.notes}</p> : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 rounded-card border border-rule bg-card">
        <button onClick={onLogout} className="h-12 w-full px-4 text-left text-[13px] text-bad transition-colors hover:bg-raised/60">
          退出登录
        </button>
      </div>
    </div>
  )
}
