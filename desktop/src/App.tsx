import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ShellContext, StoreProvider, useStore } from './store'
import { NavRail } from './components/NavRail'
import { SnackbarHost } from './components/ui'
import { LandingPage } from './pages/LandingPage'
import { DashboardPage } from './pages/DashboardPage'
import { AskPage } from './pages/AskPage'
import { KnowledgePage } from './pages/KnowledgePage'
import { SourcesPage } from './pages/SourcesPage'
import { HistoryPage } from './pages/HistoryPage'
import { BillingPage } from './pages/BillingPage'
import { ApiKeysPage } from './pages/ApiKeysPage'
import { RedeemPage } from './pages/RedeemPage'
import { ReferralPage } from './pages/ReferralPage'
import { ProfilePage } from './pages/ProfilePage'
import { MembersPage } from './pages/MembersPage'
import { SettingsPage } from './pages/SettingsPage'
import { AuthPage } from './pages/AuthPage'

interface Resolved {
  rail: 'workspace' | null
  current: string
  title: string
  node: ReactNode
}

function resolveRoute(path: string): Resolved {
  switch (path) {
    case '/app':
    case '/app/home':
      return { rail: 'workspace', current: 'home', title: '首页', node: <DashboardPage /> }
    case '/app/ask':
      return { rail: 'workspace', current: 'ask', title: 'AI 问答', node: <AskPage /> }
    case '/app/knowledge':
      return { rail: 'workspace', current: 'knowledge', title: '知识库', node: <KnowledgePage /> }
    case '/app/sources':
      return { rail: 'workspace', current: 'sources', title: '文档管理', node: <SourcesPage /> }
    case '/app/history':
      return { rail: 'workspace', current: 'history', title: '会话记录', node: <HistoryPage /> }
    case '/app/billing':
      return { rail: 'workspace', current: 'billing', title: '套餐与账单', node: <BillingPage /> }
    case '/app/keys':
      return { rail: 'workspace', current: 'keys', title: 'API 密钥', node: <ApiKeysPage /> }
    case '/app/redeem':
      return { rail: 'workspace', current: 'redeem', title: '兑换', node: <RedeemPage /> }
    case '/app/referral':
      return { rail: 'workspace', current: 'referral', title: '邀请返利', node: <ReferralPage /> }
    case '/app/profile':
      return { rail: 'workspace', current: 'profile', title: '用户信息', node: <ProfilePage /> }
    case '/app/members':
      return { rail: 'workspace', current: 'members', title: '成员管理', node: <MembersPage /> }
    case '/app/settings':
      return { rail: 'workspace', current: 'settings', title: '系统设置', node: <SettingsPage /> }
    case '/login':
      return { rail: null, current: '', title: '登录 · EnterpriseMind AI', node: <AuthPage /> }
    case '/':
    default:
      return { rail: null, current: '', title: 'EnterpriseMind AI', node: <LandingPage /> }
  }
}

function AppContent() {
  const { route, snack, user, replace } = useStore()
  const [scrolled, setScrolled] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const adminPath = route.path === '/admin' || route.path.startsWith('/admin/')
  const resolvedRaw = resolveRoute(route.path)
  const needAuth = !user && resolvedRaw.rail !== null
  const resolved = adminPath
    ? { rail: null, current: '', title: 'EnterpriseMind AI', node: null }
    : needAuth
      ? { ...resolvedRaw, rail: null, node: <AuthPage /> }
      : resolvedRaw

  // 管理后台使用独立入口（Web 端 /admin/ 或管理后台客户端），工作区应用不再承载 /admin 页面
  useEffect(() => {
    if (adminPath) replace(user ? '/app/home' : '/')
  }, [adminPath, user, replace])

  useEffect(() => {
    document.title = resolved.title
    setScrolled(false)
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.key])

  useEffect(() => {
    const onSame = () => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    window.addEventListener('em:same-route', onSame)
    return () => window.removeEventListener('em:same-route', onSame)
  }, [])

  return (
    <ShellContext.Provider value={{ scrolled }}>
      <div className="shell">
        {resolved.rail ? <NavRail current={resolved.current} /> : null}
        <main
          className="main-scroll"
          ref={mainRef}
          onScroll={(e) => {
            const next = e.currentTarget.scrollTop > 6
            if (next !== scrolled) setScrolled(next)
          }}
        >
          <div className="route-root" key={route.key}>
            {resolved.node}
          </div>
        </main>
        {snack ? <SnackbarHost /> : null}
      </div>
    </ShellContext.Provider>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  )
}
