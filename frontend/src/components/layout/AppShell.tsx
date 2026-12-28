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

type NavItem = { key: NavKey; label: string; group: string }

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: '工作台', group: '工作区' },
  { key: 'knowledge', label: '知识库', group: '工作区' },
  { key: 'documents', label: '文档', group: '工作区' },
  { key: 'chat', label: 'AI 问答', group: '工作区' },
  { key: 'models', label: '模型管理', group: '管理' },
  { key: 'users', label: '用户与权限', group: '管理' },
  { key: 'audit', label: '审计日志', group: '管理' },
  { key: 'analytics', label: '数据分析', group: '管理' },
  { key: 'settings', label: '系统设置', group: '管理' },
]

const GROUPS = ['工作区', '管理']

function NavIcon({ name }: { name: NavKey }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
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
    <div className="flex min-h-screen bg-canvas-soft text-ink">
      <aside className="sticky top-0 flex h-screen w-[232px] shrink-0 flex-col border-r border-hairline bg-white px-4 py-5">
        <div className="flex items-center gap-2 px-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-coral" />
          <span className="text-[15px] font-medium tracking-tight">EnterpriseMind AI</span>
        </div>

        <nav className="mt-7 flex-1 space-y-5 overflow-y-auto">
          {GROUPS.map((group) => (
            <div key={group}>
              <p className="px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{group}</p>
              <div className="mt-2 space-y-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                  <button
                    key={item.key}
                    onClick={() => onNavigate(item.key)}
                    className={`flex w-full items-center gap-2.5 rounded-chip px-3 py-2 text-left text-[13px] transition-colors ${
                      current === item.key
                        ? 'bg-primary font-medium text-white'
                        : 'text-ink/70 hover:bg-soft-stone'
                    }`}
                  >
                    <NavIcon name={item.key} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-4 border-t border-hairline pt-4">
          <div className="flex items-center gap-2.5 px-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-[12px] font-medium text-white">
              管
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">管理员</p>
              <p className="truncate text-[11px] text-muted">admin@enterprisemind.ai</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 w-full rounded-chip px-3 py-2 text-left text-[13px] text-ink/60 transition-colors hover:bg-soft-stone"
          >
            退出登录
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-6 border-b border-hairline bg-white/90 px-8 backdrop-blur">
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-medium tracking-tight">{title}</h1>
            {description ? <p className="truncate text-[12px] text-muted">{description}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden h-9 items-center gap-2 rounded-pill border border-hairline bg-white px-4 text-[13px] text-muted lg:flex">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
              </svg>
              搜索知识库、文档…
            </div>
            <span className="rounded-pill bg-soft-stone px-3 py-1.5 font-mono text-[11px] text-muted">v{version}</span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-soft-stone text-[12px] font-medium">管</span>
          </div>
        </header>

        <main className="flex-1 px-8 py-7">{children}</main>
      </div>
    </div>
  )
}