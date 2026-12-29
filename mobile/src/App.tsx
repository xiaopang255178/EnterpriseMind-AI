import { useState } from 'react'
import { AuthFlow } from './auth'
import { Chat } from './pages/Chat'
import { Dashboard } from './pages/Dashboard'
import { Knowledge } from './pages/Knowledge'
import { Settings } from './pages/Settings'

type TabId = 'dashboard' | 'knowledge' | 'chat' | 'settings'

const APP_VERSION = '1.0.0'
const APP_VERSION_CODE = 10

const TABS: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: '工作台' },
  { id: 'knowledge', label: '知识库' },
  { id: 'chat', label: '对话' },
  { id: 'settings', label: '设置' },
]

export default function App() {
  const [authed, setAuthed] = useState(false)
  const [tab, setTab] = useState<TabId>('dashboard')

  if (!authed) {
    return <AuthFlow onAuthenticated={() => setAuthed(true)} />
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white text-ink">
      <header className="flex items-center justify-between px-5 pb-1 pt-6">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-coral" />
          <span className="text-sm font-medium">EnterpriseMind AI</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.28px] text-muted">v{APP_VERSION}</span>
      </header>

      <main className="flex-1 px-5 pb-24 pt-5">
        {tab === 'dashboard' ? <Dashboard onOpenChat={() => setTab('chat')} /> : null}
        {tab === 'knowledge' ? <Knowledge /> : null}
        {tab === 'chat' ? <Chat /> : null}
        {tab === 'settings' ? (
          <Settings version={APP_VERSION} versionCode={APP_VERSION_CODE} onLogout={() => setAuthed(false)} />
        ) : null}
      </main>

      <nav className="fixed bottom-0 left-1/2 flex w-full max-w-md -translate-x-1/2 border-t border-hairline bg-white">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-3 text-[13px] ${tab === t.id ? 'font-medium text-ink' : 'text-ink/50'}`}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}