import { useEffect, useState, type ReactNode } from 'react'
import { analyticsOverview, getOrg, type AuthUser } from '../../api'
import { roleLabel } from '../../lib/format'

export type NavKey =
  | 'chat'
  | 'documents'
  | 'knowledge'
  | 'history'
  | 'dashboard'
  | 'users'
  | 'models'
  | 'audit'
  | 'analytics'
  | 'settings'
  | 'platform'

type NavItem = { key: NavKey; label: string }

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: '工作区',
    items: [
      { key: 'chat', label: 'AI 问答' },
      { key: 'documents', label: '文档' },
      { key: 'knowledge', label: '知识库' },
      { key: 'history', label: '会话记录' },
      { key: 'dashboard', label: '工作台' },
    ],
  },
  {
    label: '管理',
    items: [
      { key: 'users', label: '用户与权限' },
      { key: 'models', label: '模型管理' },
      { key: 'analytics', label: '数据分析' },
      { key: 'audit', label: '审计日志' },
      { key: 'settings', label: '系统设置' },
    ],
  },
]

const stroke = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

function NavIcon({ name }: { name: NavKey }) {
  const s = { ...stroke, width: 18, height: 18 }
  switch (name) {
    case 'chat':
      return (
        <svg {...s}>
          <path d="M11 3.5l1.6 4.3 4.3 1.6-4.3 1.6L11 15.3 9.4 11 5.1 9.4l4.3-1.6z" />
          <path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
        </svg>
      )
    case 'documents':
      return (
        <svg {...s}>
          <path d="M12 6.5C10.5 5.2 8.5 4.7 5 5v13c3.5-.3 5.5.2 7 1.5 1.5-1.3 3.5-1.8 7-1.5V5c-3.5-.3-5.5.2-7 1.5z" />
          <path d="M12 6.5v13" />
        </svg>
      )
    case 'knowledge':
      return (
        <svg {...s}>
          <path d="M12 3l9 5-9 5-9-5z" />
          <path d="M3 12.5l9 5 9-5" />
          <path d="M3 17l9 5 9-5" />
        </svg>
      )
    case 'history':
      return (
        <svg {...s}>
          <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
          <path d="M3.5 4.5v4h4" />
          <path d="M12 8v4.2l2.8 1.8" />
        </svg>
      )
    case 'dashboard':
      return (
        <svg {...s}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
        </svg>
      )
    case 'users':
      return (
        <svg {...s}>
          <path d="M12 3l8 3v6c0 4.8-3.4 7.8-8 9-4.6-1.2-8-4.2-8-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      )
    case 'models':
      return (
        <svg {...s}>
          <rect x="5" y="5" width="14" height="14" rx="2.5" />
          <rect x="9.2" y="9.2" width="5.6" height="5.6" rx="1.2" />
          <path d="M9 2.5v2.5M15 2.5v2.5M9 19v2.5M15 19v2.5M2.5 9H5M2.5 15H5M19 9h2.5M19 15h2.5" />
        </svg>
      )
    case 'audit':
      return (
        <svg {...s}>
          <path d="M8 3h8l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
          <path d="M15.5 3v4.5H20" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      )
    case 'analytics':
      return (
        <svg {...s}>
          <path d="M3.5 3.5v17h17" />
          <path d="M8 16.5v-5M12.5 16.5V7.5M17 16.5v-7.5" />
        </svg>
      )
    case 'platform':
      return (
        <svg {...s}>
          <path d="M12 3l8 3v6c0 4.6-3.4 7.6-8 9-4.6-1.4-8-4.4-8-9V6z" />
          <path d="M9 11.5l2 2 4-4.2" />
        </svg>
      )
    default:
      return (
        <svg {...s}>
          <path d="M4 6h8M16 6h4M4 12h3M11 12h9M4 18h10M18 18h2" />
          <circle cx="14" cy="6" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="16" cy="18" r="2" />
        </svg>
      )
  }
}

function BrandMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11 2.8l1.9 5.2 5.2 1.9-5.2 1.9L11 17l-1.9-5.2L3.9 9.9l5.2-1.9z" />
      <path d="M19 14.5l.8 2.3 2.3.8-2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8z" />
    </svg>
  )
}

function ChevronDown() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

function Diamond() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l9 6-9 12L3 9z" />
      <path d="M3 9h18" />
    </svg>
  )
}

function HelpIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.2a2.6 2.6 0 1 1 3.9 2.3c-.9.5-1.4 1-1.4 2" />
      <path d="M12 17h.01" />
    </svg>
  )
}

function BellIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.5 2.5h15z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </svg>
  )
}

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 20H5a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5 4h5" />
      <path d="M15 16l4-4-4-4" />
      <path d="M19 12H9" />
    </svg>
  )
}

function MoreIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5.5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="18.5" cy="12" r="1.6" />
    </svg>
  )
}

export function AppShell({
  current,
  onNavigate,
  title,
  description,
  version,
  user,
  onLogout,
  children,
}: {
  current: NavKey
  onNavigate: (key: NavKey) => void
  title: string
  description?: string
  version: string
  user: AuthUser
  onLogout: () => void
  children: ReactNode
}) {
  const [orgName, setOrgName] = useState('')
  const [usageCount, setUsageCount] = useState<number | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    getOrg(user.org_id)
      .then((o) => setOrgName(o.name))
      .catch(() => setOrgName(''))
    analyticsOverview()
      .then((o) => setUsageCount(o.qa_count))
      .catch(() => setUsageCount(null))
  }, [user.org_id])

  const displayName = (user.display_name || user.email || '我').trim()
  const avatarChar = displayName.charAt(0)
  const orgLabel = orgName || `组织 #${user.org_id}`
  const orgInitials = orgLabel.replace(/\s+/g, '').slice(0, 2).toUpperCase()
  const usagePct = usageCount == null ? 0 : Math.min(100, Math.round((usageCount / 1000) * 100))
  const roleText = user.roles.length > 0 ? roleLabel(user.roles[0]) : '成员'

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col border-r border-rule bg-paper-soft">
        {/* 品牌 */}
        <div className="flex items-center gap-2.5 px-4 pb-3.5 pt-4">
          <span className="ai-gradient grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-white">
            <BrandMark />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-tight tracking-[-0.01em] text-ink">EnterpriseMind AI</p>
            <p className="mt-0.5 truncate text-[11px] text-ink-3">企业知识库 · 智能问答</p>
          </div>
        </div>

        {/* 组织切换 */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="mx-3 flex items-center gap-2.5 rounded-[10px] border border-rule bg-card px-2.5 py-2 text-left transition-colors hover:border-rule-strong"
          title="当前组织"
        >
          <span className="ai-gradient grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-[10px] font-semibold text-white">
            {orgInitials}
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{orgLabel}</span>
          <span className="text-ink-3">
            <ChevronDown />
          </span>
        </button>

        {/* 导航 */}
        <nav className="mt-2 flex-1 overflow-y-auto px-3 pb-2">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mt-4 px-2 text-[11px] tracking-wide text-ink-3">{group.label}</p>
              <div className="mt-1 space-y-0.5">
                {group.items.map((item) => {
                  const active = current === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onNavigate(item.key)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
                        active ? 'bg-seal/15 font-medium text-ink' : 'text-ink-2 hover:bg-raised hover:text-ink'
                      }`}
                    >
                      <span className={active ? 'text-seal' : 'text-ink-3'}>
                        <NavIcon name={item.key} />
                      </span>
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {user.is_platform_admin ? (
            <div>
              <p className="mt-4 px-2 text-[11px] tracking-wide text-ink-3">平台管理</p>
              <div className="mt-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => onNavigate('platform')}
                  aria-current={current === 'platform' ? 'page' : undefined}
                  className={`flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
                    current === 'platform' ? 'bg-seal/15 font-medium text-ink' : 'text-ink-2 hover:bg-raised hover:text-ink'
                  }`}
                >
                  <span className={current === 'platform' ? 'text-seal' : 'text-ink-3'}>
                    <NavIcon name="platform" />
                  </span>
                  平台控制台
                </button>
              </div>
            </div>
          ) : null}
        </nav>

        {/* 用量卡片 */}
        <div className="mx-3 mb-3 rounded-[12px] border border-rule bg-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[12px] text-ink-2">
              <span className="text-seal">
                <Diamond />
              </span>
              团队版
            </span>
            <span className="font-mono text-[11px] tabular-nums text-ink-3">v{version}</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-[11px] text-ink-3">累计问答用量</span>
            <span className="font-mono text-[12px] tabular-nums text-ink">{usagePct}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="ai-gradient h-full rounded-full transition-all" style={{ width: `${usagePct}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-ink-3">{usageCount == null ? '暂无用量数据' : `已回答 ${usageCount} 次 · 额度 1000`}</p>
        </div>

        {/* 用户 */}
        <div className="relative flex items-center gap-2.5 border-t border-rule px-4 py-3">
          <span className="ai-gradient grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white">
            {avatarChar}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">{displayName}</p>
            <p className="truncate text-[11px] text-ink-3">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-ink-3 transition-colors hover:bg-raised hover:text-ink"
            aria-label="账号菜单"
          >
            <MoreIcon />
          </button>
          {menuOpen ? (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
              <div className="absolute bottom-full left-3 right-3 z-40 mb-2 rounded-[10px] border border-rule bg-card p-1 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)]">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onNavigate('settings')
                  }}
                  className="flex h-9 w-full items-center rounded-[8px] px-2.5 text-left text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink"
                >
                  系统设置
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onLogout()
                  }}
                  className="flex h-9 w-full items-center gap-2 rounded-[8px] px-2.5 text-left text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-bad"
                >
                  <LogoutIcon />
                  退出登录
                </button>
              </div>
            </>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[68px] shrink-0 items-center justify-between gap-6 border-b border-rule bg-paper/95 px-8 backdrop-blur">
          <div className="min-w-0">
            <h1 className="truncate text-[21px] font-semibold leading-tight tracking-[-0.01em]">{title}</h1>
            {description ? <p className="mt-0.5 truncate text-[12px] text-ink-3">{description}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="grid h-9 w-9 place-items-center rounded-full border border-rule bg-card text-ink-2 transition-colors hover:border-rule-strong hover:text-ink"
              title="帮助与设置"
              aria-label="帮助"
            >
              <HelpIcon />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="grid h-9 w-9 place-items-center rounded-full border border-rule bg-card text-ink-2 transition-colors hover:border-rule-strong hover:text-ink"
              title="查看审计日志"
              aria-label="审计通知"
            >
              <BellIcon />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="ml-1 flex items-center gap-2.5 rounded-full border border-rule bg-card py-1 pl-1 pr-3 text-left transition-colors hover:border-rule-strong"
            >
              <span className="ai-gradient grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white">
                {avatarChar}
              </span>
              <span className="hidden leading-tight sm:block">
                <span className="block text-[12.5px] font-medium text-ink">{displayName}</span>
                <span className="block text-[11px] text-ink-3">{roleText}</span>
              </span>
              <span className="text-ink-3">
                <ChevronDown />
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-8 py-5">{children}</main>
      </div>
    </div>
  )
}
