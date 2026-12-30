import { useEffect, useState } from 'react'
import { getTokens, logout, me, onUnauthorized, setTokens, type AuthUser } from './api'
import { AuthFlow } from './auth'
import { Chat } from './pages/Chat'
import { Dashboard } from './pages/Dashboard'
import { Knowledge } from './pages/Knowledge'
import { Settings } from './pages/Settings'

type TabId = 'dashboard' | 'knowledge' | 'chat' | 'settings'

const APP_VERSION = '1.4.0'

const TABS: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: '工作台' },
  { id: 'knowledge', label: '知识库' },
  { id: 'chat', label: '对话' },
  { id: 'settings', label: '设置' },
]

function TabIcon({ id }: { id: TabId }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (id) {
    case 'dashboard':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </svg>
      )
    case 'knowledge':
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      )
    case 'chat':
      return (
        <svg {...common}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <path d="M4 6h10M18 6h2" />
          <circle cx="16" cy="6" r="2" />
          <path d="M4 12h2M10 12h10" />
          <circle cx="8" cy="12" r="2" />
          <path d="M4 18h10M18 18h2" />
          <circle cx="16" cy="18" r="2" />
        </svg>
      )
  }
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [booting, setBooting] = useState(true)
  const [tab, setTab] = useState<TabId>('dashboard')

  useEffect(() => {
    onUnauthorized(() => {
      setUser(null)
      setTab('dashboard')
    })
    if (!getTokens()) {
      setBooting(false)
      return
    }
    me()
      .then((u) => setUser(u))
      .catch(() => setTokens(null))
      .finally(() => setBooting(false))
  }, [])

  async function handleAuthed(u: AuthUser) {
    setUser(u)
    setTab('dashboard')
    try {
      setUser(await me())
    } catch {
      /* 保留登录返回的基本信息 */
    }
  }

  async function handleLogout() {
    await logout()
    setUser(null)
    setTab('dashboard')
  }

  if (booting) {
    return <div className="grid min-h-screen place-items-center bg-paper text-[13px] text-ink-3">正在恢复登录…</div>
  }

  if (!user) {
    return <AuthFlow onAuthenticated={handleAuthed} />
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-paper text-ink">
      <header className="flex items-center justify-between px-5 pb-2 pt-5">
        <div className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <rect x="2" y="1.5" width="12" height="13" rx="2" />
            <path d="M5 5.5h6M5 8.5h6M5 11.5h3.5" />
          </svg>
          <span className="text-[15px] font-semibold">EnterpriseMind AI</span>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-ink-3">v{APP_VERSION}</span>
      </header>

      <main className="flex-1 px-5 pb-24 pt-2">
        {tab === 'dashboard' ? (
          <Dashboard onOpenChat={() => setTab('chat')} onOpenKnowledge={() => setTab('knowledge')} />
        ) : null}
        {tab === 'knowledge' ? <Knowledge /> : null}
        {tab === 'chat' ? <Chat /> : null}
        {tab === 'settings' ? <Settings user={user} version={APP_VERSION} onLogout={handleLogout} /> : null}
      </main>

      <nav className="fixed bottom-0 left-1/2 flex w-full max-w-md -translate-x-1/2 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] transition-colors ${
              tab === t.id ? 'text-ink' : 'text-ink-3'
            }`}
          >
            <TabIcon id={t.id} />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
