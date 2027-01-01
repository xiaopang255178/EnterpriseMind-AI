import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { daysUntil, fmtInt } from '../lib'
import { Button, Icon, IconButton, ListRow, Modal, StackList, Chevron } from './ui'

interface Notice {
  id: string
  icon: string
  tone: 'primary' | 'error' | 'plain' | 'tertiary'
  title: string
  subtitle: string
  path?: string
}

function useNotices(): Notice[] {
  const { state } = useStore()
  return useMemo(() => {
    const list: Notice[] = []
    const failed = state.sources.filter((s) => s.status === 'failed')
    if (failed.length > 0) {
      list.push({
        id: 'sync',
        icon: 'sync_problem',
        tone: 'error',
        title: `${failed.length} 个数据源同步失败`,
        subtitle: `${failed[0].name}：${failed[0].error ?? '连接异常'} · 点击前往处理`,
        path: '/app/sources',
      })
    }
    if (state.due.storageUsed >= state.due.storageQuota) {
      list.push({
        id: 'storage',
        icon: 'inventory_2',
        tone: 'error',
        title: '文档索引空间已用尽',
        subtitle: `已用 ${state.due.storageUsed} / ${state.due.storageQuota} GB，升级套餐或兑换可释放上限`,
        path: '/app/billing',
      })
    }
    const remaining = state.due.dailyLimit - state.due.dailyUsed
    if (remaining <= 30) {
      list.push({
        id: 'quota',
        icon: 'bolt',
        tone: 'tertiary',
        title: remaining > 0 ? `今日平台额度剩余 ${remaining} 次` : '今日平台额度已用完',
        subtitle: remaining > 0 ? '可提前兑换额度，避免问答中断' : '可兑换 / 升级套餐，或在系统设置填自己的 API Key',
        path: '/app/redeem',
      })
    }
    if (state.periodEnd && daysUntil(state.periodEnd) <= 45) {
      list.push({
        id: 'expiry',
        icon: 'event',
        tone: 'primary',
        title: `团队版将于 ${state.periodEnd} 到期`,
        subtitle: '到期前续费可保留当前档位价格与全部额度',
        path: '/app/billing',
      })
    }
    const pending = state.referrals.records.filter((r) => r.status === 'pending')
    if (pending.length > 0) {
      list.push({
        id: 'referral',
        icon: 'card_giftcard',
        tone: 'primary',
        title: `${pending.length} 位被邀请人待升级`,
        subtitle: `${fmtInt(state.referrals.pending)} 次问答返利待结算 · 查看邀请记录`,
        path: '/app/referral',
      })
    }
    return list
  }, [state])
}

export function WorkspaceBell() {
  const { state, mutate, navigate } = useStore()
  const notices = useNotices()
  const [open, setOpen] = useState(false)
  const unread = notices.length > 0 && state.ui.notificationsReadAt === 0

  const openPanel = () => {
    setOpen(true)
    if (state.ui.notificationsReadAt === 0) {
      mutate((d) => {
        d.ui.notificationsReadAt = Date.now()
      })
    }
  }

  return (
    <>
      <span className="bell-wrap">
        <IconButton icon="notifications" label={`通知${unread ? '（有未读）' : ''}`} size="appbar" onClick={openPanel} />
        {unread ? <span className="bell-dot" aria-hidden="true" /> : null}
      </span>
      <Modal open={open} title="通知" icon="notifications" onClose={() => setOpen(false)} size="md">
        {notices.length === 0 ? (
          <div className="modal-note">暂无新通知。数据源同步、额度与套餐到期提醒会出现在这里。</div>
        ) : (
          <StackList>
            {notices.map((n) => (
              <ListRow
                key={n.id}
                icon={n.icon}
                iconTone={n.tone}
                title={n.title}
                subtitle={n.subtitle}
                onClick={() => {
                  setOpen(false)
                  if (n.path) navigate(n.path, 'fade')
                }}
                trailing={<Chevron />}
              />
            ))}
          </StackList>
        )}
        <div className="modal-note">通知会根据工作区里的同步状态、额度和到期时间实时生成。</div>
      </Modal>
    </>
  )
}

export function AdminAccountButton() {
  const { state, notify, navigate } = useStore()
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton icon="account_circle" label="平台管理员账户" size="appbar" onClick={() => setOpen(true)} />
      <Modal
        open={open}
        title="平台管理员"
        icon="admin_panel_settings"
        onClose={() => setOpen(false)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setOpen(false)}>
              关闭
            </Button>
            <Button
              variant="outlined"
              onClick={() => {
                setOpen(false)
                notify('已退出平台管理后台，返回工作区')
                navigate('/app/home', 'fade')
              }}
            >
              返回工作区
            </Button>
            <Button
              variant="filled"
              onClick={() => {
                setOpen(false)
                notify('已退出登录')
                navigate('/')
              }}
            >
              退出登录
            </Button>
          </>
        }
      >
        <div className="account-card">
          <span className="account-avatar">
            <Icon name="account_circle" size={28} />
          </span>
          <div className="grow">
            <div className="account-name">{state.profile.name}</div>
            <div className="account-mail">{state.profile.email}</div>
          </div>
        </div>
        <div className="modal-note is-primary">平台管理员 · 可管理全部组织、套餐档位、模型 Key 池与注册策略。</div>
        <div className="modal-note">最近登录：当前设备 · 示例科技平台管理后台</div>
      </Modal>
    </>
  )
}
