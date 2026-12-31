import { useEffect, useState } from 'react'
import { getTokens, logout, me, onUnauthorized, setTokens, type AuthUser } from './api'
import { AuthFlow } from './auth'
import { Chat } from './pages/Chat'
import { Dashboard } from './pages/Dashboard'
import { History } from './pages/History'
import { Knowledge } from './pages/Knowledge'
import { Settings } from './pages/Settings'

type TabId = 'dashboard' | 'knowledge' | 'chat' | 'history' | 'settings'

const APP_VERSION = '1.6.8'
const APP_VERSION_CODE = 24

const TABS: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: '工作台' },
  { id: 'knowledge', label: '知识库' },
  { id: 'chat', label: 'AI 问答' },
  { id: 'history', label: '会话' },
  { id: 'settings', label: '设置' },
]

const TAB_TITLE: Record<TabId, string> = {
  dashboard: '工作台',
  knowledge: '知识库',
  chat: 'AI 问答',
  history: '会话记录',
  settings: '系统设置',
}

function BrandMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11 2.8l1.9 5.2 5.2 1.9-5.2 1.9L11 17l-1.9-5.2L3.9 9.9l5.2-1.9z" />
      <path d="M19 14.5l.8 2.3 2.3.8-2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8z" />
    </svg>
  )
}

function TabIcon({ id }: { id: TabId }) {
  const common = {
    width: 21,
    height: 21,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (id) {
    case 'dashboard':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
        </svg>
      )
    case 'knowledge':
      return (
        <svg {...common}>
          <path d="M12 3l9 5-9 5-9-5z" />
          <path d="M3 12.5l9 5 9-5" />
          <path d="M3 17l9 5 9-5" />
        </svg>
      )
    case 'chat':
      return (
        <svg {...common}>
          <path d="M11 3.5l1.6 4.3 4.3 1.6-4.3 1.6L11 15.3 9.4 11 5.1 9.4l4.3-1.6z" />
          <path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
        </svg>
      )
    case 'history':
      return (
        <svg {...common}>
          <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
          <path d="M3.5 4.5v4h4" />
          <path d="M12 8v4.2l2.8 1.8" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <path d="M4 6h8M16 6h4M4 12h3M11 12h9M4 18h10M18 18h2" />
          <circle cx="14" cy="6" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="16" cy="18" r="2" />
        </svg>
      )
  }
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [booting, setBooting] = useState(true)
  const [tab, setTab] = useState<TabId>('dashboard')
  const [chatConvId, setChatConvId] = useState<number | null>(null)
  const [chatKey, setChatKey] = useState(0)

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

  function openChat(conversationId: number | null = null) {
    setChatConvId(conversationId)
    setChatKey((k) => k + 1)
    setTab('chat')
  }

  if (booting) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper text-[13px] text-ink-3">正在恢复登录…</div>
    )
  }

  if (!user) {
    return <AuthFlow onAuthenticated={handleAuthed} />
  }

  const displayName = (user.display_name || user.email || '我').trim()
  const avatarChar = displayName.charAt(0).toUpperCase()

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-paper text-ink">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-rule bg-paper/95 px-4 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="ai-gradient grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-white">
            <BrandMark />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold leading-tight tracking-[-0.01em]">EnterpriseMind AI</p>
            <p className="mt-0.5 truncate text-[11px] text-ink-3">
              {TAB_TITLE[tab]} · v{APP_VERSION}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className="flex shrink-0 items-center gap-2 rounded-full border border-rule bg-card py-1 pl-1 pr-2.5 transition-colors active:bg-raised"
          aria-label="账号与设置"
        >
          <span className="ai-gradient grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold text-white">
            {avatarChar}
          </span>
          <span className="max-w-[72px] truncate text-[12px] text-ink-2">{displayName}</span>
        </button>
      </header>

      <main className="flex-1 px-4 pb-28 pt-3">
        {tab === 'dashboard' ? (
          <Dashboard onOpenChat={() => openChat(null)} onOpenKnowledge={() => setTab('knowledge')} onOpenHistory={() => setTab('history')} />
        ) : null}
        {tab === 'knowledge' ? <Knowledge /> : null}
        {tab === 'chat' ? (
          <Chat
            key={chatKey}
            initialConversationId={chatConvId}
            avatarChar={avatarChar}
            onOpenHistory={() => setTab('history')}
            onOpenKnowledge={() => setTab('knowledge')}
          />
        ) : null}
        {tab === 'history' ? <History onOpenConversation={(id) => openChat(id)} onNewChat={() => openChat(null)} /> : null}
        {tab === 'settings' ? <Settings user={user} version={APP_VERSION} versionCode={APP_VERSION_CODE} onLogout={handleLogout} /> : null}
      </main>

      <nav className="fixed bottom-0 left-1/2 z-20 flex w-full max-w-md -translate-x-1/2 border-t border-rule bg-paper-soft/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === 'chat') {
                  openChat(null)
                } else {
                  setTab(t.id)
                }
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 pb-2 pt-2.5 text-[11px] transition-colors ${
                active ? 'font-medium text-ink' : 'text-ink-3 active:text-ink-2'
              }`}
            >
              {active ? <span className="ai-gradient absolute left-1/2 top-0 h-[2px] w-7 -translate-x-1/2 rounded-full" /> : null}
              <span className={active ? 'text-seal' : ''}>
                <TabIcon id={t.id} />
              </span>
              {t.label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}