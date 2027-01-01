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
import { SettingsPage } from './pages/SettingsPage'
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage'
import { AdminOrgsPage } from './pages/admin/AdminOrgsPage'
import { AdminTiersPage } from './pages/admin/AdminTiersPage'
import { AdminModelsPage } from './pages/admin/AdminModelsPage'
import { AdminInvitesPage } from './pages/admin/AdminInvitesPage'
import { AdminCodesPage } from './pages/admin/AdminCodesPage'
import { AuthPage } from './pages/AuthPage'

interface Resolved {
  rail: 'workspace' | 'admin' | null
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
    case '/app/settings':
      return { rail: 'workspace', current: 'settings', title: '系统设置', node: <SettingsPage /> }
    case '/admin':
    case '/admin/overview':
      return { rail: 'admin', current: 'overview', title: '运营总览 · 管理后台', node: <AdminOverviewPage /> }
    case '/admin/orgs':
      return { rail: 'admin', current: 'orgs', title: '组织与套餐 · 管理后台', node: <AdminOrgsPage /> }
    case '/admin/tiers':
      return { rail: 'admin', current: 'tiers', title: '套餐档位 · 管理后台', node: <AdminTiersPage /> }
    case '/admin/models':
      return { rail: 'admin', current: 'models', title: '模型 Key 池 · 管理后台', node: <AdminModelsPage /> }
    case '/admin/invites':
      return { rail: 'admin', current: 'invites', title: '邀请码与注册策略 · 管理后台', node: <AdminInvitesPage /> }
    case '/admin/codes':
      return { rail: 'admin', current: 'codes', title: '兑换码管理 · 管理后台', node: <AdminCodesPage /> }
    case '/login':
      return { rail: null, current: '', title: '登录 · EnterpriseMind AI', node: <AuthPage /> }
    case '/':
    default:
      return { rail: null, current: '', title: 'EnterpriseMind AI', node: <LandingPage /> }
  }
}

function AppContent() {
  const { route, snack, user, isAdmin } = useStore()
  const [scrolled, setScrolled] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const resolvedRaw = resolveRoute(route.path)
  const needAuth = !user && resolvedRaw.rail !== null
  const blockedAdmin = !!user && !isAdmin && resolvedRaw.rail === 'admin'
  const resolved = needAuth
    ? { ...resolvedRaw, rail: null, node: <AuthPage /> }
    : blockedAdmin
      ? { rail: 'workspace' as const, current: 'home', title: '首页', node: <DashboardPage /> }
      : resolvedRaw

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
        {resolved.rail ? <NavRail variant={resolved.rail} current={resolved.current} /> : null}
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
