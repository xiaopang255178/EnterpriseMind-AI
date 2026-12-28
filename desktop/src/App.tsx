import { useState } from 'react'
import { AuthFlow } from './auth'
import { fetchLatestUpdate, type UpdateInfo } from './api'

type PageId = 'workbench' | 'settings'

const APP_VERSION = '0.2.0'
const APP_VERSION_CODE = 2

function WorkbenchPage() {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.28px] text-coral">
        Desktop · Initialization
      </p>
      <h1 className="mt-3 max-w-2xl text-4xl leading-none tracking-[-0.02em]">
        企业级知识库与智能问答平台
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/70">
        PC 个人版桌面端：React + TypeScript + Vite + Electron，界面按桌面宽屏适配。
      </p>
      <div className="mt-10 grid max-w-3xl gap-4 md:grid-cols-3">
        <article className="rounded-card bg-soft-stone p-7">
          <p className="font-mono text-xs uppercase tracking-[0.28px] text-muted">Stage 1</p>
          <p className="mt-3 text-xl leading-snug">桌面端初始化完成</p>
          <p className="mt-2 text-sm text-ink/60">Electron · React · TypeScript</p>
        </article>
        <article className="rounded-card bg-pale-green p-7">
          <p className="font-mono text-xs uppercase tracking-[0.28px] text-muted">Next</p>
          <p className="mt-3 text-xl leading-snug">P1 · 认证与组织</p>
          <p className="mt-2 text-sm text-ink/60">登录 / 注册 · 组织 · RBAC</p>
        </article>
        <article className="rounded-card bg-pale-blue p-7">
          <p className="font-mono text-xs uppercase tracking-[0.28px] text-muted">Settings</p>
          <p className="mt-3 text-xl leading-snug">检查更新</p>
          <p className="mt-2 text-sm text-ink/60">设置页检查新版本并下载</p>
        </article>
      </div>
    </div>
  )
}

function SettingsPage() {
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  async function handleCheck() {
    setLoading(true)
    setMessage('')
    try {
      const info = await fetchLatestUpdate('windows')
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
      <p className="font-mono text-xs uppercase tracking-[0.28px] text-coral">Settings</p>
      <h1 className="mt-3 text-4xl leading-tight tracking-[-0.02em]">设置</h1>

      <div className="mt-8 max-w-xl rounded-card bg-soft-stone p-8">
        <div className="flex items-center justify-between">
          <span className="text-sm text-ink/70">当前版本</span>
          <span className="font-mono text-xs text-muted">v{APP_VERSION}</span>
        </div>
        <hr className="my-6 border-hairline" />
        <button
          onClick={handleCheck}
          disabled={loading}
          className="rounded-[32px] bg-primary px-6 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? '检查中…' : '检查更新'}
        </button>
        {message && <p className="mt-4 text-sm text-ink/70">{message}</p>}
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
  )
}

export default function App() {
  const [authed, setAuthed] = useState(false)
  const [page, setPage] = useState<PageId>('workbench')

  if (!authed) {
    return <AuthFlow onAuthenticated={() => setAuthed(true)} />
  }

  return (
    <div className="flex min-h-screen bg-white text-ink">
      <aside className="flex w-[236px] flex-col border-r border-hairline px-5 py-6">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-coral" />
          <span className="text-sm font-medium">EnterpriseMind AI</span>
        </div>

        <nav className="mt-10 flex flex-col gap-1">
          <button
            onClick={() => setPage('workbench')}
            className={`rounded-lg px-3 py-2 text-left text-sm ${
              page === 'workbench' ? 'bg-soft-stone font-medium' : 'text-ink/70 hover:bg-soft-stone/60'
            }`}
          >
            工作台
          </button>
          <button
            onClick={() => setPage('settings')}
            className={`rounded-lg px-3 py-2 text-left text-sm ${
              page === 'settings' ? 'bg-soft-stone font-medium' : 'text-ink/70 hover:bg-soft-stone/60'
            }`}
          >
            设置
          </button>
        </nav>

        <div className="mt-auto flex flex-col gap-2">
          <button
            onClick={() => setAuthed(false)}
            className="rounded-lg px-3 py-2 text-left text-sm text-ink/70 hover:bg-soft-stone/60"
          >
            退出登录
          </button>
          <p className="px-3 font-mono text-[10px] uppercase tracking-[0.28px] text-muted">
            Desktop v{APP_VERSION}
          </p>
        </div>
      </aside>

      <main className="flex-1 px-10 py-10">
        {page === 'workbench' ? <WorkbenchPage /> : <SettingsPage />}
      </main>
    </div>
  )
}