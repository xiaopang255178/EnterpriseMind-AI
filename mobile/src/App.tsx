import { useState } from 'react'
import { AuthFlow } from './auth'
import { fetchLatestUpdate, type UpdateInfo } from './api'

type TabId = 'home' | 'settings'

const APP_VERSION = '0.2.0'
const APP_VERSION_CODE = 2

function HomeScreen() {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.28px] text-coral">
        Enterprise RAG Platform
      </p>
      <h1 className="mt-4 text-4xl leading-tight tracking-[-0.02em]">
        企业级知识库与智能问答平台
      </h1>
      <p className="mt-4 text-base leading-relaxed text-ink/70">
        知识库、文档、RAG 问答、模型管理与审计治理，随时随地访问。
      </p>

      <div className="mt-8 space-y-3">
        <div className="rounded-card bg-soft-stone p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.28px] text-muted">Step 1</p>
          <p className="mt-2 text-lg">移动端初始化完成</p>
          <p className="mt-1 text-sm text-ink/60">React · TypeScript · Vite · Capacitor</p>
        </div>
        <div className="rounded-card bg-pale-green p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.28px] text-muted">Next</p>
          <p className="mt-2 text-lg">登录 / 注册 · 组织管理</p>
          <p className="mt-1 text-sm text-ink/60">P1 阶段接入认证与 RBAC</p>
        </div>
      </div>
    </div>
  )
}

function SettingsScreen({ onLogout }: { onLogout: () => void }) {
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  async function handleCheck() {
    setLoading(true)
    setMessage('')
    try {
      const info = await fetchLatestUpdate('android')
      if (info && info.version_code > APP_VERSION_CODE) {
        setUpdate(info)
        setMessage(`发现新版本 v${info.version}`)
      } else if (info) {
        setUpdate(null)
        setMessage(`当前已是最新版本 v${APP_VERSION}`)
      } else {
        setUpdate(null)
        setMessage('当前已是最新版本，或服务端尚未发布版本')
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
      <h2 className="text-2xl tracking-[-0.02em]">设置</h2>
      <div className="mt-6 rounded-card bg-soft-stone">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="text-sm text-ink/70">当前版本</span>
          <span className="font-mono text-xs text-muted">v{APP_VERSION}</span>
        </div>
        <div className="border-t border-hairline px-5 py-4">
          <button
            onClick={handleCheck}
            disabled={loading}
            className="rounded-[32px] bg-primary px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message && <p className="mt-3 text-sm text-ink/70">{message}</p>}
          {update && (
            <div className="mt-2">
              <a
                href={update.download_url}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-action-blue underline underline-offset-4"
              >
                下载新版本 v{update.version}
              </a>
              {update.notes && <p className="mt-1 text-xs text-muted">{update.notes}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-card bg-soft-stone">
        <button onClick={onLogout} className="w-full px-5 py-4 text-left text-sm text-[#d70015]">
          退出登录
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const [authed, setAuthed] = useState(false)
  const [tab, setTab] = useState<TabId>('home')

  if (!authed) {
    return <AuthFlow onAuthenticated={() => setAuthed(true)} />
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white text-ink">
      <header className="flex items-center justify-between px-5 pb-2 pt-6">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-coral" />
          <span className="text-sm font-medium">EnterpriseMind AI</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.28px] text-muted">
          Mobile v{APP_VERSION}
        </span>
      </header>

      <main className="flex-1 px-5 pb-28 pt-6">
        {tab === 'home' ? <HomeScreen /> : <SettingsScreen onLogout={() => setAuthed(false)} />}
      </main>

      <nav className="fixed bottom-0 left-1/2 flex w-full max-w-md -translate-x-1/2 border-t border-hairline bg-white">
        <button
          onClick={() => setTab('home')}
          className={`flex-1 py-3 text-sm ${tab === 'home' ? 'font-medium text-ink' : 'text-ink/50'}`}
        >
          首页
        </button>
        <button
          onClick={() => setTab('settings')}
          className={`flex-1 py-3 text-sm ${tab === 'settings' ? 'font-medium text-ink' : 'text-ink/50'}`}
        >
          设置
        </button>
      </nav>
    </div>
  )
}