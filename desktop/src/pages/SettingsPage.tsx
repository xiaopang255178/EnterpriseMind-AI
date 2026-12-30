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

const inputCls = 'mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2'

function cmpVersion(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n) || 0)
  const pb = b.split('.').map((n) => Number(n) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export function SettingsPage({
  user,
  version,
  onLogout,
  platform,
}: {
  user: AuthUser
  version: string
  onLogout: () => void
  platform?: 'windows' | 'android'
}) {
  const [info, setInfo] = useState<HealthInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  const [cfg, setCfg] = useState<ApiConfig | null>(null)
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [modelName, setModelName] = useState('')
  const [timeoutSeconds, setTimeoutSeconds] = useState('60')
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
    setTimeoutSeconds(String(c.timeout_seconds || 60))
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
        timeout_seconds: Number(timeoutSeconds) || 60,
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

  async function checkUpdate() {
    if (!platform) return
    setLoading(true)
    setMessage('')
    try {
      const latest = await fetchLatestUpdate(platform)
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
    <div className="max-w-2xl space-y-4">
      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">01</span>
          <h3 className="text-[15px] font-semibold">API 配置</h3>
        </div>
        <p className="mt-1 text-[12px] text-ink-3">
          填入 OpenAI 兼容的 API 地址（之后可换成你自己的 API 域名）与密钥；保存后问答与文档向量化都会使用这里配置的接口
        </p>

        <form onSubmit={submitApi} className="mt-4 space-y-3">
          <label className="block">
            <span className="text-[12px] text-ink-3">API 地址（Base URL）</span>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" className={inputCls} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[12px] text-ink-3">
                API Key{cfg?.has_api_key ? '（已配置，留空表示不修改）' : ''}
              </span>
              <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-..." className={inputCls} />
            </label>
            <label className="block">
              <span className="text-[12px] text-ink-3">对话模型名</span>
              <input value={modelName} onChange={(e) => setModelName(e.target.value)} placeholder="deepseek-chat / qwen-plus" className={inputCls} />
            </label>
          </div>
          <label className="block sm:w-1/2">
            <span className="text-[12px] text-ink-3">超时（秒）</span>
            <input type="number" min={1} max={600} value={timeoutSeconds} onChange={(e) => setTimeoutSeconds(e.target.value)} className={inputCls} />
          </label>

          <div className="border-t border-rule pt-3">
            <p className="text-[12px] text-ink-3">Embedding（可选，用于文档向量化与检索）</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[12px] text-ink-3">Embedding 地址</span>
                <input value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} placeholder="https://api.example.com/v1" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">Embedding 模型名</span>
                <input value={embedModel} onChange={(e) => setEmbedModel(e.target.value)} placeholder="text-embedding-3-small" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">
                  Embedding Key{cfg?.embedding_has_api_key ? '（已配置，留空表示不修改）' : ''}
                </span>
                <input type="password" value={embedKey} onChange={(e) => setEmbedKey(e.target.value)} placeholder="留空则与上方共用或保持原值" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">向量维度</span>
                <input value="1536" disabled className={`${inputCls} opacity-60`} />
              </label>
            </div>
            <p className="mt-1.5 text-[11px] text-ink-3">当前向量列固定为 1536 维，请使用 1536 维的 Embedding 模型</p>
          </div>

          {apiErr ? <p className="text-[12px] text-bad">{apiErr}</p> : null}
          {apiMsg ? <p className="text-[12px] text-good">{apiMsg}</p> : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? '保存中…' : '保存配置'}
            </button>
            <button
              type="button"
              onClick={runTest}
              disabled={testing}
              className="h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink disabled:opacity-50"
            >
              {testing ? '测试中…' : '测试连接'}
            </button>
          </div>

          {testResult ? (
            <div className="space-y-1 text-[12px]">
              <p className={testResult.chat.ok ? 'text-good' : 'text-bad'}>
                对话模型：{testResult.chat.ok ? `连接成功 · ${testResult.chat.latency_ms}ms` : testResult.chat.message}
              </p>
              <p className={testResult.embedding.ok ? 'text-good' : 'text-bad'}>
                Embedding：{testResult.embedding.ok ? `连接成功 · ${testResult.embedding.latency_ms}ms` : testResult.embedding.message}
              </p>
            </div>
          ) : null}
        </form>
      </section>

      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">02</span>
          <h3 className="text-[15px] font-semibold">当前账号</h3>
        </div>
        <dl className="mt-4 space-y-2.5 text-[13px]">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">姓名</dt>
            <dd className="text-ink">{user.display_name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">邮箱</dt>
            <dd className="text-ink-2">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">角色</dt>
            <dd className="text-ink-2">{user.roles.length > 0 ? user.roles.map(roleLabel).join('、') : '—'}</dd>
          </div>
        </dl>
        <button onClick={onLogout} className="mt-4 h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink">
          退出登录
        </button>
      </section>

      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">03</span>
          <h3 className="text-[15px] font-semibold">系统信息</h3>
        </div>
        {info ? (
          <dl className="mt-4 space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">服务</dt>
              <dd className="text-ink-2">{info.service}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">服务版本</dt>
              <dd className="font-mono tabular-nums text-ink-2">v{info.version}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">运行环境</dt>
              <dd className="text-ink-2">{info.environment}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">客户端版本</dt>
              <dd className="font-mono tabular-nums text-ink-2">v{version}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-[13px] text-ink-3">无法获取服务信息</p>
        )}
      </section>

      {platform ? (
        <section className="rounded-card border border-rule bg-card p-6">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[11px] tabular-nums text-ink-3">04</span>
            <h3 className="text-[15px] font-semibold">版本与更新</h3>
          </div>
          <p className="mt-1 text-[12px] text-ink-3">{platform === 'windows' ? 'PC 桌面端' : '移动端'} · 检查并下载最新版本</p>
          <button
            onClick={checkUpdate}
            disabled={loading}
            className="mt-4 h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message ? <p className="mt-4 text-[13px] text-ink-2">{message}</p> : null}
          {update ? (
            <div className="mt-2">
              <a href={update.download_url} target="_blank" rel="noreferrer" className="text-[13px] text-seal underline underline-offset-4">
                下载新版本 v{update.version}
              </a>
              {update.notes ? <p className="mt-1 text-[11px] text-ink-3">{update.notes}</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
