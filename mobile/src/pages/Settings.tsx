import { useEffect, useState, type FormEvent } from 'react'
import {
  analyticsOverview,
  fetchLatestUpdate,
  getApiConfig,
  health,
  saveApiConfig,
  testApiConfig,
  type AnalyticsOverview,
  type ApiConfig,
  type ApiTestResult,
  type AuthUser,
  type HealthInfo,
  type UpdateInfo,
} from '../api'
import { roleLabel } from '../lib/format'

const inputCls =
  'mt-1 h-11 w-full rounded-[10px] border border-rule bg-raised/60 px-3 text-[13.5px] text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-seal/70'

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
  versionCode,
  onLogout,
}: {
  user: AuthUser
  version: string
  versionCode?: number
  onLogout: () => void
}) {
  const [info, setInfo] = useState<HealthInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null)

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
    analyticsOverview()
      .then(setOverview)
      .catch(() => setOverview(null))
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
      const hasNewer =
        latest != null &&
        (typeof versionCode === 'number' && latest.version_code > 0
          ? latest.version_code > versionCode
          : cmpVersion(latest.version, version) > 0)
      if (latest && hasNewer) {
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

  const usageCount = overview?.qa_count ?? null
  const usagePct = usageCount == null ? 0 : Math.min(100, Math.round((usageCount / 1000) * 100))
  const displayName = user.display_name || user.email

  return (
    <div>
      <h1 className="text-[21px] font-semibold leading-snug tracking-[-0.01em]">系统设置</h1>
      <p className="mt-0.5 text-[12px] text-ink-3">API 配置 · 账号 · 版本与更新</p>

      {/* 团队用量 */}
      <section className="mt-4 rounded-[14px] border border-rule bg-card p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[12.5px] text-ink-2">
            <span className="text-seal">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l9 6-9 12L3 9z" />
                <path d="M3 9h18" />
              </svg>
            </span>
            团队版用量
          </span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">v{version}</span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className="text-[11.5px] text-ink-3">累计问答用量</span>
          <span className="font-mono text-[12.5px] tabular-nums text-ink">{usagePct}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
          <div className="ai-gradient h-full rounded-full transition-all" style={{ width: `${usagePct}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-ink-3">
          {usageCount == null ? '暂无用量数据' : `已回答 ${usageCount} 次 · 额度 1000`}
          {overview ? ` · 知识库 ${overview.knowledge_bases} 个 · 文档 ${overview.documents_total} 篇` : ''}
        </p>
      </section>

      {/* API 配置 */}
      <section className="mt-4 rounded-[14px] border border-rule bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-seal/15 text-seal">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="5" y="5" width="14" height="14" rx="2.5" />
              <rect x="9.2" y="9.2" width="5.6" height="5.6" rx="1.2" />
              <path d="M9 2.5v2.5M15 2.5v2.5M9 19v2.5M15 19v2.5M2.5 9H5M2.5 15H5M19 9h2.5M19 15h2.5" />
            </svg>
          </span>
          <div>
            <p className="text-[14px] font-semibold text-ink">API 配置</p>
            <p className="text-[11px] text-ink-3">OpenAI 兼容接口，保存后问答与文档向量化都会使用</p>
          </div>
        </div>
        <form onSubmit={submitApi} className="mt-3.5 space-y-3">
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
          <div className="border-t border-rule pt-3">
            <p className="text-[12px] font-medium text-ink-2">Embedding（可选）</p>
            <label className="mt-2 block">
              <span className="text-[12px] text-ink-3">Embedding 地址</span>
              <input value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} placeholder="https://api.example.com/v1" className={inputCls} />
            </label>
            <label className="mt-2 block">
              <span className="text-[12px] text-ink-3">Embedding 模型名</span>
              <input value={embedModel} onChange={(e) => setEmbedModel(e.target.value)} placeholder="text-embedding-3-small" className={inputCls} />
            </label>
            <label className="mt-2 block">
              <span className="text-[12px] text-ink-3">Embedding Key{cfg?.embedding_has_api_key ? '（已配置，留空不改）' : ''}</span>
              <input type="password" value={embedKey} onChange={(e) => setEmbedKey(e.target.value)} placeholder="留空保持不变" className={inputCls} />
            </label>
            <p className="mt-1.5 text-[11px] text-ink-3">向量维度固定 1536</p>
          </div>

          {apiErr ? <p className="rounded-[8px] border border-bad/30 bg-bad/10 px-3 py-2 text-[12px] text-bad">{apiErr}</p> : null}
          {apiMsg ? <p className="rounded-[8px] border border-good/30 bg-good/10 px-3 py-2 text-[12px] text-good">{apiMsg}</p> : null}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button type="submit" disabled={saving} className="ai-gradient h-10 rounded-[10px] text-[13px] font-medium text-white disabled:opacity-50">
              {saving ? '保存中…' : '保存配置'}
            </button>
            <button
              type="button"
              onClick={runTest}
              disabled={testing}
              className="h-10 rounded-[10px] border border-rule bg-raised/50 text-[13px] text-ink-2 transition-colors active:bg-raised disabled:opacity-50"
            >
              {testing ? '测试中…' : '测试连接'}
            </button>
          </div>
          {testResult ? (
            <div className="space-y-1 rounded-[10px] border border-rule bg-raised/40 px-3 py-2.5 text-[12px]">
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

      {/* 当前账号 */}
      <section className="mt-4 rounded-[14px] border border-rule bg-card p-4">
        <div className="flex items-center gap-3">
          <span className="ai-gradient grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-semibold text-white">
            {displayName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink">{user.display_name}</p>
            <p className="truncate text-[12px] text-ink-3">{user.email}</p>
          </div>
          <span className="ml-auto shrink-0 rounded-full border border-rule bg-raised/60 px-2.5 py-1 text-[11px] text-ink-2">
            {user.roles.length > 0 ? user.roles.map(roleLabel).join('、') : '成员'}
          </span>
        </div>
      </section>

      {/* 版本与更新 */}
      <section className="mt-4 overflow-hidden rounded-[14px] border border-rule bg-card">
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px] text-ink-2">客户端版本</span>
          <span className="font-mono text-[11.5px] tabular-nums text-ink-3">v{version}</span>
        </div>
        <div className="flex items-center justify-between border-t border-rule px-4 py-3.5">
          <span className="text-[13px] text-ink-2">服务版本</span>
          <span className="font-mono text-[11.5px] tabular-nums text-ink-3">{info ? `v${info.version}` : '—'}</span>
        </div>
        <div className="border-t border-rule px-4 py-4">
          <button
            type="button"
            onClick={handleCheck}
            disabled={loading}
            className="h-10 w-full rounded-[10px] border border-rule bg-raised/50 text-[13px] font-medium text-ink transition-colors active:bg-raised disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message ? <p className="mt-3 text-[12px] text-ink-2">{message}</p> : null}
          {update ? (
            <div className="mt-2 rounded-[10px] border border-seal/40 bg-seal/10 p-3">
              <a href={update.download_url} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-seal underline underline-offset-4">
                下载新版本 v{update.version}
              </a>
              {update.notes ? <p className="mt-1.5 text-[11px] leading-relaxed text-ink-2">{update.notes}</p> : null}
            </div>
          ) : null}
        </div>
      </section>

      <button
        type="button"
        onClick={onLogout}
        className="mt-4 flex h-11 w-full items-center justify-center rounded-[12px] border border-bad/30 bg-bad/10 text-[13.5px] font-medium text-bad transition-colors active:bg-bad/15"
      >
        退出登录
      </button>
    </div>
  )
}