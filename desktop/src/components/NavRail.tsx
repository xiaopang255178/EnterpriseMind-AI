import { useStore } from '../store'
import { cn } from '../lib'
import { Icon } from './ui'

interface RailItem {
  key: string
  label: string
  icon: string
  path: string
}

const WORKSPACE_ITEMS: RailItem[] = [
  { key: 'home', label: '首页', icon: 'space_dashboard', path: '/app/home' },
  { key: 'ask', label: 'AI 问答', icon: 'forum', path: '/app/ask' },
  { key: 'knowledge', label: '知识库', icon: 'library_books', path: '/app/knowledge' },
  { key: 'sources', label: '文档管理', icon: 'database', path: '/app/sources' },
  { key: 'history', label: '会话记录', icon: 'history', path: '/app/history' },
  { key: 'billing', label: '套餐与账单', icon: 'receipt_long', path: '/app/billing' },
  { key: 'keys', label: 'API 密钥', icon: 'vpn_key', path: '/app/keys' },
  { key: 'redeem', label: '兑换', icon: 'redeem', path: '/app/redeem' },
  { key: 'referral', label: '邀请返利', icon: 'card_giftcard', path: '/app/referral' },
  { key: 'profile', label: '用户信息', icon: 'account_circle', path: '/app/profile' },
  { key: 'members', label: '成员管理', icon: 'group', path: '/app/members' },
  { key: 'settings', label: '系统设置', icon: 'settings', path: '/app/settings' },
]

export function NavRail({ current }: { current: string }) {
  const { state, mutate, navigate } = useStore()
  const collapsed = state.ui.railCollapsed

  const toggle = () => {
    mutate((d) => {
      d.ui.railCollapsed = !d.ui.railCollapsed
    })
  }

  return (
    <aside className={cn('nav-rail', collapsed && 'is-collapsed')} aria-label="工作区导航">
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
        <div className="rail-brand" aria-label="EnterpriseMind AI">
          <span className="rail-brand-mark">
            <Icon name="auto_awesome" size={18} filled />
          </span>
          <span className="rail-brand-text">
            <span className="rail-brand-name">EnterpriseMind</span>
            <span className="rail-brand-sub">AI 工作区</span>
          </span>
        </div>
      </div>

      <nav className="rail-nav" aria-label="工作区">
        {WORKSPACE_ITEMS.map((item) => {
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
    </aside>
  )
}
