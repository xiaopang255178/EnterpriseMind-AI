import type { ReactNode } from 'react'

export type NavKey =
  | 'dashboard'
  | 'knowledge'
  | 'documents'
  | 'chat'
  | 'models'
  | 'users'
  | 'audit'
  | 'analytics'
  | 'settings'

type NavItem = { key: NavKey; label: string }

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: '工作区',
    items: [
      { key: 'dashboard', label: '工作台' },
      { key: 'knowledge', label: '知识库' },
      { key: 'documents', label: '文档' },
      { key: 'chat', label: 'AI 问答' },
    ],
  },
  {
    label: '管理',
    items: [
      { key: 'models', label: '模型管理' },
      { key: 'users', label: '用户与权限' },
      { key: 'audit', label: '审计日志' },
      { key: 'analytics', label: '数据分析' },
      { key: 'settings', label: '系统设置' },
    ],
  },
]

function NavIcon({ name }: { name: NavKey }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (name) {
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
    case 'documents':
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      )
    case 'chat':
      return (
        <svg {...common}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    case 'models':
      return (
        <svg {...common}>
          <rect x="5" y="5" width="14" height="14" rx="2" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
          <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
        </svg>
      )
    case 'users':
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case 'audit':
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      )
    case 'analytics':
      return (
        <svg {...common}>
          <path d="M3 3v18h18" />
          <path d="M7 16v-5M12 16V7M17 16v-8" />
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

function BrandMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <rect x="2" y="1.5" width="12" height="13" rx="2" />
      <path d="M5 5.5h6M5 8.5h6M5 11.5h3.5" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

export function AppShell({
  current,
  onNavigate,
  title,
  description,
  version,
  onLogout,
  children,
}: {
  current: NavKey
  onNavigate: (key: NavKey) => void
  title: string
  description?: string
  version: string
  onLogout: () => void
  children: ReactNode
}) {
  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <aside className="sticky top-0 flex h-screen w-[240px] shrink-0 flex-col border-r border-rule bg-paper-soft px-3 py-4">
        <div className="flex items-center gap-2 px-2 text-ink">
          <BrandMark />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">EnterpriseMind AI</span>
        </div>

        <nav className="mt-6 flex-1 overflow-y-auto">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label} className={gi === 0 ? '' : 'mt-6'}>
              <p className="px-2 text-[12px] text-ink-3">{group.label}</p>
              <div className="mt-1 space-y-0.5">
                {group.items.map((item) => {
                  const active = current === item.key
                  return (
                    <button
                      key={item.key}
                      onClick={() => onNavigate(item.key)}
                      className={`flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-[13.5px] transition-colors ${
                        active ? 'bg-raised font-medium text-ink' : 'text-ink-2 hover:bg-raised/60'
                      }`}
                    >
                      <span className={active ? 'text-ink' : 'text-ink-3'}>
                        <NavIcon name={item.key} />
                      </span>
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-4 border-t border-rule pt-3">
          <div className="flex items-center gap-2.5 px-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-medium text-paper">
              管
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">管理员</p>
              <p className="truncate text-[11px] text-ink-3">admin@enterprisemind.ai</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-2 h-8 w-full rounded-control px-2 text-left text-[13px] text-ink-3 transition-colors hover:bg-raised hover:text-ink"
          >
            退出登录
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-6 border-b border-rule bg-paper px-8">
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-semibold">{title}</h1>
            {description ? <p className="truncate text-[12px] text-ink-3">{description}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <div className="hidden h-9 w-64 items-center gap-2 rounded-control border border-rule bg-card px-3 text-[13px] text-ink-3 lg:flex">
              <SearchIcon />
              搜索知识库与文档
            </div>
            <span className="font-mono text-[12px] tabular-nums text-ink-3">v{version}</span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-raised text-[12px] font-medium text-ink-2">
              管
            </span>
          </div>
        </header>

        <main className="flex-1 px-8 py-6">{children}</main>
      </div>
    </div>
  )
}
