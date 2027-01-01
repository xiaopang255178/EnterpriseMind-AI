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
  { key: 'settings', label: '系统设置', icon: 'settings', path: '/app/settings' },
]

const ADMIN_ITEMS: RailItem[] = [
  { key: 'overview', label: '运营总览', icon: 'insights', path: '/admin/overview' },
  { key: 'orgs', label: '组织与套餐', icon: 'business', path: '/admin/orgs' },
  { key: 'tiers', label: '套餐档位', icon: 'tiers', path: '/admin/tiers' },
  { key: 'models', label: '模型 Key 池', icon: 'key', path: '/admin/models' },
  { key: 'invites', label: '邀请码与策略', icon: 'confirmation_number', path: '/admin/invites' },
  { key: 'codes', label: '兑换码管理', icon: 'redeem', path: '/admin/codes' },
]

export function NavRail({ variant, current }: { variant: 'workspace' | 'admin'; current: string }) {
  const { state, mutate, navigate, isAdmin } = useStore()
  const collapsed = state.ui.railCollapsed
  const items = variant === 'workspace' ? WORKSPACE_ITEMS : ADMIN_ITEMS

  const toggle = () => {
    mutate((d) => {
      d.ui.railCollapsed = !d.ui.railCollapsed
    })
  }

  return (
    <aside className={cn('nav-rail', collapsed && 'is-collapsed')} aria-label={variant === 'workspace' ? '工作区导航' : '管理后台导航'}>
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
            <span className="rail-brand-sub">{variant === 'workspace' ? 'AI 工作区' : '平台管理后台'}</span>
          </span>
        </div>
      </div>

      <nav className="rail-nav" aria-label={variant === 'workspace' ? '工作区' : '管理后台'}>
        {items.map((item) => {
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
                <Icon name={item.icon} size={24} filled={active && variant === 'workspace' && !collapsed} />
              </span>
              <span className="rail-label">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="rail-footer">
        {variant === 'workspace' ? (
          isAdmin ? (
            <button
              type="button"
              className="rail-item rail-utility"
              title="管理后台"
              onClick={() => navigate('/admin/overview', 'fade')}
            >
              <span className="rail-icon">
                <Icon name="admin_panel_settings" size={24} />
              </span>
              <span className="rail-label">管理后台</span>
            </button>
          ) : null
        ) : (
          <>
            <button type="button" className="rail-item rail-utility" title="返回工作区" onClick={() => navigate('/app/home', 'fade')}>
              <span className="rail-icon">
                <Icon name="arrow_back" size={24} />
              </span>
              <span className="rail-label">返回工作区</span>
            </button>
            <button type="button" className="rail-item" title={`工作区 · ${state.profile.orgName}`} onClick={() => navigate('/app/home', 'fade')}>
              <span className="rail-icon">
                <Icon name="apartment" size={24} />
              </span>
              <span className="rail-label">{state.profile.orgName}</span>
            </button>
          </>
        )}
      </div>
    </aside>
  )
}
