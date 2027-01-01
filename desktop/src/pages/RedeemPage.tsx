import { useState } from 'react'
import { useStore } from '../store'
import { addDays, isoDate, REDEEM_LABELS } from '../seed'
import { formatShort, redeemStatus, tierById, uid } from '../lib'
import type { RedeemType } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  ListRow,
  Page,
  StackList,
  TextField,
} from '../components/ui'

const REDEEMABLE = [
  { icon: 'card_giftcard', title: '团队版 7 天体验', subtitle: '到期日顺延 7 天，额度按日折算' },
  { icon: 'bolt', title: '问答额度 +200 次', subtitle: '本月额度立即增加 200 次' },
  { icon: 'database', title: '数据源 +2 个', subtitle: '团队版上限内增加 2 个数据源连接' },
]

export function RedeemPage() {
  const { state, mutate, notify } = useStore()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const redeem = () => {
    setSuccess('')
    const normalized = code.trim().toUpperCase()
    if (!normalized) {
      setError('请输入兑换码')
      return
    }
    const target = state.redeemCodes.find((c) => c.code.toUpperCase() === normalized)
    if (!target) {
      setError('兑换码不存在，请检查是否有输错字符')
      notify('兑换失败：兑换码不存在', { tone: 'error' })
      return
    }
    const status = redeemStatus(target)
    if (status === 'used') {
      setError('该兑换码已被使用，无法重复兑换')
      notify('兑换失败：该兑换码已被使用', { tone: 'error' })
      return
    }
    if (status === 'disabled') {
      setError('该兑换码已停用，请联系平台管理员')
      notify('兑换失败：该兑换码已停用', { tone: 'error' })
      return
    }
    if (status === 'expired') {
      setError(`该兑换码已于 ${target.expiresAt} 过期`)
      notify('兑换失败：该兑换码已过期', { tone: 'error' })
      return
    }

    const type: RedeemType = target.type
    const label = REDEEM_LABELS[type]
    let effectText = ''
    const now = Date.now()
    mutate((d) => {
      const c = d.redeemCodes.find((x) => x.id === target.id)
      if (c) c.usedCount = Math.min(c.maxUses, c.usedCount + 1)
      const org = d.orgs.find((o) => o.slug === 'demo')
      if (type === 'team7' || type === 'pro7') {
        const base = d.periodEnd || org?.expiresAt || isoDate(new Date(now))
        const nextEnd = addDays(base, 7)
        d.periodEnd = nextEnd
        if (org) {
          const wantTier = type === 'team7' ? 'team' : 'pro'
          const order = ['free', 'pro', 'team', 'enterprise']
          if (order.indexOf(org.tierId) < order.indexOf(wantTier)) {
            org.tierId = wantTier
            org.qaQuota = null
            d.currentTierId = wantTier
          }
          if (org.status !== 'active') org.status = 'active'
          org.expiresAt = nextEnd
        }
        effectText = `到期日 → ${nextEnd}`
      } else if (type === 'qa200') {
        if (org) {
          const tier = tierById(d, org.tierId)
          const current = org.qaQuota === -1 ? -1 : org.qaQuota ?? tier.qaQuota ?? 0
          if (current !== -1) org.qaQuota = current + 200
        }
        effectText = '本月额度 +200'
      } else {
        d.due.sourceBonus += 2
        effectText = '数据源上限 +2'
      }
      d.redemptions.unshift({ id: uid('rd'), code: target.code, type, label, effectText, createdAt: now })
    })
    setCode('')
    setError('')
    setSuccess(`兑换成功：${label} · ${effectText}`)
    notify(`兑换成功：${label} · ${effectText}`)
  }

  return (
    <Page title="兑换" actions={<WorkspaceBell />}>
      <div className="redeem-form">
        <TextField
          variant="outlined"
          label="输入兑换码"
          leadingIcon="redeem"
          value={code}
          onValueChange={(v) => {
            setCode(v)
            setError('')
            setSuccess('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.isComposing) {
              e.preventDefault()
              redeem()
            }
          }}
          supportingText="兑换码不区分大小写；兑换成功后套餐或额度立即生效"
          error={!!error}
          errorText={error || undefined}
          placeholder="例如 EM7K-2QX9-A1B2"
          maxLength={24}
          autoFocus
        />
        <div className="h-row">
          <Button variant="filled" icon="redeem" onClick={redeem}>
            立即兑换
          </Button>
          {success ? (
            <span className="redeem-success" role="status">
              <span className="material-symbols-rounded" aria-hidden="true">check_circle</span>
              {success}
            </span>
          ) : null}
        </div>
      </div>

      <h2 className="section-heading sh-md">可兑换内容</h2>
      <StackList>
        {REDEEMABLE.map((item) => (
          <ListRow key={item.title} icon={item.icon} title={item.title} subtitle={item.subtitle} />
        ))}
      </StackList>

      <h2 className="section-heading sh-sm">最近兑换记录</h2>
      {state.redemptions.length > 0 ? (
        <StackList>
          {state.redemptions.map((r) => (
            <ListRow
              key={r.id}
              icon="check_circle"
              iconTone="secondary"
              title={r.label}
              subtitle={`${formatShort(r.createdAt)} 兑换成功 · ${r.effectText}`}
            />
          ))}
        </StackList>
      ) : (
        <div className="inline-empty">
          <span className="material-symbols-rounded" aria-hidden="true">redeem</span>
          <span>还没有兑换记录。输入兑换码并点击「立即兑换」，成功后记录会显示在这里。</span>
        </div>
      )}

      <p className="hint-text">兑换码由平台或活动发放；每个兑换码有使用次数与有效期限制，兑换成功后不可撤销。</p>
    </Page>
  )
}
