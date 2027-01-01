import { useEffect, useRef, useState } from 'react'
import { AuthPage } from './pages/AuthPage'
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage'
import { AdminOrgsPage } from './pages/admin/AdminOrgsPage'
import { AdminTiersPage } from './pages/admin/AdminTiersPage'
import { AdminModelsPage } from './pages/admin/AdminModelsPage'
import { AdminInvitesPage } from './pages/admin/AdminInvitesPage'
import { AdminCodesPage } from './pages/admin/AdminCodesPage'
import { Button, Icon, SnackbarHost } from './components/ui'
import { ShellContext, useStore } from './store'
import { cn } from './lib'

const ADMIN_ITEMS = [
  { key: 'overview', label: '运营总览', icon: 'insights', path: '/admin/overview' },
  { key: 'orgs', label: '组织与套餐', icon: 'business', path: '/admin/orgs' },
  { key: 'tiers', label: '套餐档位', icon: 'tiers', path: '/admin/tiers' },
  { key: 'models', label: '模型 Key 池', icon: 'key', path: '/admin/models' },
  { key: 'invites', label: '邀请码与策略', icon: 'confirmation_number', path: '/admin/invites' },
  { key: 'codes', label: '兑换码管理', icon: 'redeem', path: '/admin/codes' },
]

function AdminRail({ current }: { current: string }) {
  const { state, mutate, navigate, user, actions, notify } = useStore()
  const collapsed = state.ui.railCollapsed

  const toggle = () => {
    mutate((d) => {
      d.ui.railCollapsed = !d.ui.railCollapsed
    })
  }

  const logout = async () => {
    await actions.logout()
    notify('已退出登录')
  }

  return (
    <aside className={cn('nav-rail', collapsed && 'is-collapsed')} aria-label="管理后台导航">
      <div className="rail-head">
        <button
          type="button"
          className="rail-menu-btn"
          aria-label={collapsed ? '展开导航栏' : '折叠导航栏'}
          title={collapsed ? '展开导航栏' : '折叠导航栏'}
          onClick={toggle}
        >
          <Icon name="menu" size={24} />
        </button>
        <div className="rail-brand" aria-label="EnterpriseMind AI 管理后台">
          <span className="rail-brand-mark">
            <Icon name="admin_panel_settings" size={18} filled />
          </span>
          <span className="rail-brand-text">
            <span className="rail-brand-name">EnterpriseMind</span>
            <span className="rail-brand-sub">平台管理后台</span>
          </span>
        </div>
      </div>

      <nav className="rail-nav" aria-label="管理后台">
        {ADMIN_ITEMS.map((item) => {
          const active = item.key === current
          return (
            <button
              key={item.key}
              type="button"
              className={cn('rail-item', active && 'is-active')}
              aria-current={active ? 'page' : undefined}
              title={item.label}
              onClick={() => navigate(item.path, 'fade')}
            >
              <span className="rail-icon">
                <Icon name={item.icon} size={24} filled={active && !collapsed} />
              </span>
              <span className="rail-label">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="rail-footer">
        <button type="button" className="rail-item rail-utility" title="退出登录" onClick={() => void logout()}>
          <span className="rail-icon">
            <Icon name="logout" size={24} />
          </span>
          <span className="rail-label">退出登录</span>
        </button>
        <button
          type="button"
          className="rail-item"
          title={user?.email || '管理员'}
          onClick={() => notify(`当前账号：${user?.email || '管理员'}`)}
        >
          <span className="rail-icon">
            <Icon name="account_circle" size={24} />
          </span>
          <span className="rail-label">{user?.display_name || user?.email || '管理员'}</span>
        </button>
      </div>
    </aside>
  )
}

export function AdminApp() {
  const { route, replace, user, isAdmin, actions, notify, snack } = useStore()
  const [scrolled, setScrolled] = useState(false)
  const mainRef = useRef<HTMLElement>(null)

  // 独立管理后台只接受 /admin/* 路由，其余一律回到运营总览
  useEffect(() => {
    if (user && isAdmin && !route.path.startsWith('/admin')) replace('/admin/overview')
  }, [user, isAdmin, route.path, replace])

  useEffect(() => {
    document.title = '管理后台 · EnterpriseMind AI'
  }, [])

  useEffect(() => {
    setScrolled(false)
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [route.key])

  useEffect(() => {
    const onSame = () => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    window.addEventListener('em:same-route', onSame)
    return () => window.removeEventListener('em:same-route', onSame)
  }, [])

  if (!user) return <AuthPage afterLoginPath="/admin/overview" />

  if (!isAdmin) {
    return (
      <div className="auth-wrap">
        <div className="auth-card">
          <span className="auth-mark material-symbols-rounded" aria-hidden="true">
            lock
          </span>
          <h1 className="auth-title">需要平台管理员权限</h1>
          <p className="auth-sub">
            当前账号 {user.email} 不是平台管理员，无法进入管理后台。请退出后使用平台管理员账号登录。
          </p>
          <div className="auth-actions">
            <Button
              variant="filled"
              icon="logout"
              grow
              onClick={async () => {
                await actions.logout()
                notify('已退出登录')
              }}
            >
              退出并切换账号
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const key = ADMIN_ITEMS.find((i) => route.path === i.path)?.key ?? 'overview'
  const node =
    key === 'orgs' ? (
      <AdminOrgsPage />
    ) : key === 'tiers' ? (
      <AdminTiersPage />
    ) : key === 'models' ? (
      <AdminModelsPage />
    ) : key === 'invites' ? (
      <AdminInvitesPage />
    ) : key === 'codes' ? (
      <AdminCodesPage />
    ) : (
      <AdminOverviewPage />
    )

  return (
    <ShellContext.Provider value={{ scrolled }}>
      <div className="shell">
        <AdminRail current={key} />
        <main
          className="main-scroll"
          ref={mainRef}
          onScroll={(e) => {
            const next = e.currentTarget.scrollTop > 6
            if (next !== scrolled) setScrolled(next)
          }}
        >
          <div className="route-root" key={route.key}>
            {node}
          </div>
        </main>
        {snack ? <SnackbarHost /> : null}
      </div>
    </ShellContext.Provider>
  )
}
