import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { addMonths, isoDate } from '../seed'
import {
  fmtInt,
  monthlyLimits,
  pct,
  tierPriceLabel,
  tierSupporting,
} from '../lib'
import type { PlanTier } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  ButtonGroup,
  Chip,
  FilledCard,
  Icon,
  LinearProgress,
  ListRow,
  Modal,
  Page,
  StackList,
  Chevron,
} from '../components/ui'

type UsageKey = 'qa' | 'sources' | 'members' | 'keys' | 'storage'

export function BillingPage() {
  const { state, mutate, notify, navigate } = useStore()
  const limits = useMemo(() => monthlyLimits(state), [state])
  const { org, tier } = limits
  const [planOpen, setPlanOpen] = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradeTarget, setUpgradeTarget] = useState<string | null>(null)
  const [renewOpen, setRenewOpen] = useState(false)
  const [tierDetail, setTierDetail] = useState<PlanTier | null>(null)
  const [usageKey, setUsageKey] = useState<UsageKey | null>(null)

  const qaUsed = limits.qaUsed
  const qaLimitText = limits.qaLimit === null ? '不限' : fmtInt(limits.qaLimit)
  const sourceLimitText = limits.sourcesLimit === null ? '不限' : fmtInt(limits.sourcesLimit)
  const memberLimitText = limits.membersLimit === null ? '不限' : fmtInt(limits.membersLimit)
  const keyLimitText = limits.keysLimit === null ? '不限' : fmtInt(limits.keysLimit)
  const storageExhausted = limits.storageUsed >= limits.storageQuota
  const periodEnd = state.periodEnd || org.expiresAt || ''

  const planLine = `到期 ${periodEnd || '长期有效'} · 本月已用 ${fmtInt(qaUsed)} / ${qaLimitText} 次问答`

  const usageRows: Array<{
    key: UsageKey
    icon: string
    title: string
    subtitle: string
    tone: 'primary' | 'error'
    subTone: 'default' | 'error'
  }> = [
    { key: 'qa', icon: 'forum', title: '问答次数', subtitle: `${fmtInt(qaUsed)} / ${qaLimitText} · 本月`, tone: 'primary', subTone: 'default' },
    { key: 'sources', icon: 'database', title: '数据源', subtitle: `${fmtInt(limits.sourcesUsed)} / ${sourceLimitText}`, tone: 'primary', subTone: 'default' },
    { key: 'members', icon: 'group', title: '成员', subtitle: `${fmtInt(limits.membersUsed)} / ${memberLimitText}`, tone: 'primary', subTone: 'default' },
    { key: 'keys', icon: 'vpn_key', title: 'API 密钥', subtitle: `${fmtInt(limits.keysUsed)} / ${keyLimitText}`, tone: 'primary', subTone: 'default' },
    {
      key: 'storage',
      icon: 'inventory_2',
      title: '文档索引空间',
      subtitle: storageExhausted
        ? `已用尽 ${limits.storageUsed} / ${limits.storageQuota} GB（升级或兑换释放上限）`
        : `${limits.storageUsed} / ${limits.storageQuota} GB`,
      tone: storageExhausted ? 'error' : 'primary',
      subTone: storageExhausted ? 'error' : 'default',
    },
  ]

  const nextPeriodEnd = periodEnd ? addMonths(periodEnd, 1) : addMonths(isoDate(new Date()), 1)

  const applyUpgrade = (target: PlanTier) => {
    mutate((d) => {
      const o = d.orgs.find((x) => x.slug === 'demo')
      if (!o) return
      o.tierId = target.id
      o.qaQuota = null
      o.privateDeploy = target.privateDeploy
      if (o.status !== 'active') o.status = 'active'
      if (!o.expiresAt) o.expiresAt = state.periodEnd || addMonths(isoDate(new Date()), 1)
      d.currentTierId = target.id
      if (!d.periodEnd) d.periodEnd = o.expiresAt ?? ''
    })
    setUpgradeOpen(false)
    setUpgradeTarget(null)
    setTierDetail(null)
    notify(`已切换到${target.name}，新的额度与功能立即生效`)
  }

  const confirmRenew = () => {
    const newEnd = nextPeriodEnd
    mutate((d) => {
      d.periodEnd = newEnd
      const o = d.orgs.find((x) => x.slug === 'demo')
      if (o) {
        o.expiresAt = newEnd
        if (o.status !== 'active') o.status = 'active'
      }
    })
    setRenewOpen(false)
    notify(`续费成功，${tier.name}到期日顺延至 ${newEnd}`)
  }

  const openUpgrade = (presetId?: string) => {
    setUpgradeTarget(presetId ?? null)
    setUpgradeOpen(true)
  }

  const usageDetail = (() => {
    if (!usageKey) return null
    switch (usageKey) {
      case 'qa':
        return {
          title: '问答次数',
          icon: 'forum',
          current: `${fmtInt(qaUsed)} / ${qaLimitText} 次 · 本月`,
          percent: pct(qaUsed, limits.qaLimit),
          desc:
            limits.qaLimit === null
              ? '当前套餐的问答次数不限。平台 Key 兜底的每日额度仍会按天计算。'
              : `本月已用 ${fmtInt(qaUsed)} 次，剩余 ${fmtInt(Math.max(0, limits.qaLimit - qaUsed))} 次。超出后可在「兑换」页兑换额度，或在系统设置填写自己的 API Key。`,
        }
      case 'sources':
        return {
          title: '数据源',
          icon: 'database',
          current: `${fmtInt(limits.sourcesUsed)} / ${sourceLimitText} 个`,
          percent: pct(limits.sourcesUsed, limits.sourcesLimit),
          desc: `已连接 ${fmtInt(limits.sourcesUsed)} 个数据源${state.due.sourceBonus > 0 ? `，其中包含兑换赠送的 ${state.due.sourceBonus} 个额度` : ''}。删除不再使用的连接可释放数量。`,
        }
      case 'members':
        return {
          title: '成员',
          icon: 'group',
          current: `${fmtInt(limits.membersUsed)} / ${memberLimitText} 人`,
          percent: pct(limits.membersUsed, limits.membersLimit),
          desc: `当前组织共有 ${fmtInt(limits.membersUsed)} 位成员，${tier.name}最多支持 ${memberLimitText} 位成员。升级套餐可提升成员上限。`,
        }
      case 'keys':
        return {
          title: 'API 密钥',
          icon: 'vpn_key',
          current: `${fmtInt(limits.keysUsed)} / ${keyLimitText} 个`,
          percent: pct(limits.keysUsed, limits.keysLimit),
          desc: `已创建 ${fmtInt(limits.keysUsed)} 个密钥（含停用的测试密钥），${tier.name}最多支持 ${keyLimitText} 个。可在「API 密钥」页停用或删除不再使用的密钥。`,
        }
      default:
        return {
          title: '文档索引空间',
          icon: 'inventory_2',
          current: `${limits.storageUsed} / ${limits.storageQuota} GB${storageExhausted ? ' · 已用尽' : ''}`,
          percent: pct(limits.storageUsed, limits.storageQuota),
          desc: storageExhausted
            ? '文档索引空间已用尽，新的远程文档暂时无法建立向量索引。升级套餐或兑换扩容后上限立即释放，已有索引不受影响。'
            : '索引空间用于保存远程文档的切片段落与向量索引，不包含原文文件。',
        }
    }
  })()

  return (
    <Page title="套餐与账单" actions={<WorkspaceBell />}>
      <div className="billing-layout">
        {/* 第一行：当前套餐卡 + 套餐档位标题（同一行并垂直居中） */}
        <FilledCard
          className="billing-plan-card"
          height={130}
          title={tier.name}
          body={planLine}
          onClick={() => setPlanOpen(true)}
          trailing={<Chip icon="workspace_premium">当前套餐</Chip>}
          ariaLabel="查看当前套餐详情"
        />

        <div className="billing-tiers-heading">
          <h2 className="section-heading sh-md">套餐档位</h2>
        </div>

        {/* 左列：按钮 + 用量明细 */}
        <div className="billing-left">
          <ButtonGroup>
            <Button variant="filled" icon="upgrade" onClick={() => openUpgrade()}>
              升级套餐
            </Button>
            <Button variant="outlined" onClick={() => setRenewOpen(true)}>
              续费
            </Button>
          </ButtonGroup>

          <div className="h-row between billing-usage-head">
            <h2 className="section-heading sh-md">用量明细</h2>
            <Button variant="text" icon="redeem" onClick={() => navigate('/app/redeem', 'slide')}>
              去兑换
            </Button>
          </div>

          <div className="billing-usage-row">
            <StackList className="grow">
              {usageRows.map((row) => (
                <ListRow
                  key={row.key}
                  icon={row.icon}
                  iconTone={row.tone}
                  title={row.title}
                  subtitle={row.subtitle}
                  subtitleTone={row.subTone}
                  wrapSubtitle
                  onClick={() => setUsageKey(row.key)}
                  trailing={<Chevron />}
                />
              ))}
            </StackList>
            <Chip selected className="billing-current-chip">
              当前：{tier.name}
            </Chip>
          </div>
        </div>

        {/* 右列：套餐档位列表 */}
        <div className="billing-right">
          <StackList>
            {state.tiers.map((t) => {
              const isCurrent = t.id === state.currentTierId
              return (
                <ListRow
                  key={t.id}
                  icon={t.icon}
                  title={t.name}
                  subtitle={tierSupporting(t)}
                  wrapSubtitle
                  selected={isCurrent}
                  onClick={() => setTierDetail(t)}
                  trailing={isCurrent ? <Icon name="check_circle" size={22} /> : <Chevron />}
                />
              )
            })}
          </StackList>
        </div>
      </div>

      <p className="hint-text">套餐档位与价格由平台统一维护；升级或续费后额度立即生效，已产生的用量不会被清空。</p>

      {/* 当前套餐详情 */}
      <Modal
        open={planOpen}
        title={`当前套餐 · ${tier.name}`}
        icon="workspace_premium"
        onClose={() => setPlanOpen(false)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setPlanOpen(false)}>
              关闭
            </Button>
            <Button
              variant="outlined"
              onClick={() => {
                setPlanOpen(false)
                openUpgrade()
              }}
            >
              升级套餐
            </Button>
            <Button
              variant="filled"
              onClick={() => {
                setPlanOpen(false)
                setRenewOpen(true)
              }}
            >
              续费
            </Button>
          </>
        }
      >
        <div className="h-row wrap">
          <Chip icon="workspace_premium" selected>
            {tier.name}
          </Chip>
          <Chip icon="event">到期 {periodEnd || '长期有效'}</Chip>
          <Chip icon="payments">{tierPriceLabel(tier)}</Chip>
        </div>
        <div className="detail-grid">
          <span className="detail-key">本月问答</span>
          <span className="detail-val">
            {fmtInt(qaUsed)} / {qaLimitText} 次
          </span>
          <span className="detail-key">数据源</span>
          <span className="detail-val">
            {fmtInt(limits.sourcesUsed)} / {sourceLimitText} 个
          </span>
          <span className="detail-key">成员</span>
          <span className="detail-val">
            {fmtInt(limits.membersUsed)} / {memberLimitText} 人
          </span>
          <span className="detail-key">API 密钥</span>
          <span className="detail-val">
            {fmtInt(limits.keysUsed)} / {keyLimitText} 个
          </span>
          <span className="detail-key">邀请返利</span>
          <span className="detail-val">{tier.referral ? '包含（升级后获得问答返利）' : '不含'}</span>
          <span className="detail-key">私有化部署</span>
          <span className="detail-val">{tier.privateDeploy ? '支持' : '不支持'}</span>
        </div>
        <div className="modal-note">当前套餐在到期前保持原价与原额度；到期续费按续费时的最新档位价格执行。</div>
      </Modal>

      {/* 升级 / 切换套餐 */}
      <Modal
        open={upgradeOpen}
        title="升级套餐"
        icon="upgrade"
        onClose={() => {
          setUpgradeOpen(false)
          setUpgradeTarget(null)
        }}
        size="lg"
        actions={
          <>
            <Button
              variant="text"
              onClick={() => {
                setUpgradeOpen(false)
                setUpgradeTarget(null)
              }}
            >
              取消
            </Button>
            <Button
              variant="filled"
              disabled={!upgradeTarget || upgradeTarget === state.currentTierId}
              onClick={() => {
                const t = state.tiers.find((x) => x.id === upgradeTarget)
                if (t) applyUpgrade(t)
              }}
            >
              确认切换
            </Button>
          </>
        }
      >
        <div className="modal-note">
          选择新的套餐档位。确认后问答、数据源、成员与密钥上限立即生效；当前档位未使用的时长不折算退款。
        </div>
        <StackList>
          {state.tiers.map((t) => {
            const isCurrent = t.id === state.currentTierId
            return (
              <ListRow
                key={t.id}
                icon={t.icon}
                title={`${t.name} · ${tierPriceLabel(t)}`}
                subtitle={tierSupporting(t)}
                wrapSubtitle
                selected={upgradeTarget === t.id}
                onClick={() => {
                  if (!isCurrent) setUpgradeTarget(t.id)
                }}
                trailing={
                  isCurrent ? (
                    <Chip selected>当前</Chip>
                  ) : upgradeTarget === t.id ? (
                    <Icon name="check_circle" size={22} />
                  ) : (
                    <span className="select-dot" aria-hidden="true" />
                  )
                }
              />
            )
          })}
        </StackList>
        {upgradeTarget ? (
          <div className="modal-note is-primary">
            已选择「{state.tiers.find((x) => x.id === upgradeTarget)?.name}」。确认后立即生效，可在「套餐与账单」查看新的额度与到期日。
          </div>
        ) : null}
      </Modal>

      {/* 续费 */}
      <Modal
        open={renewOpen}
        title={`续费 ${tier.name}`}
        icon="autorenew"
        onClose={() => setRenewOpen(false)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setRenewOpen(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={confirmRenew}>
              确认续费
            </Button>
          </>
        }
      >
        <div className="detail-grid">
          <span className="detail-key">当前到期日</span>
          <span className="detail-val">{periodEnd || '长期有效'}</span>
          <span className="detail-key">续费后到期日</span>
          <span className="detail-val">{nextPeriodEnd}</span>
          <span className="detail-key">续费周期</span>
          <span className="detail-val">1 个月</span>
          <span className="detail-key">档位价格</span>
          <span className="detail-val">{tier.price === null ? '定制报价（按合同续约）' : `¥${fmtInt(tier.price)} / 月`}</span>
        </div>
        <div className="modal-note">
          {tier.price === null
            ? '企业版按定制合同续约，确认后到期日先顺延 1 个月，客户成功团队会跟进正式续约。'
            : '续费按当前档位价格执行，到期日立即顺延 1 个月，额度与已用用量保持不变。'}
        </div>
      </Modal>

      {/* 档位详情 */}
      <Modal
        open={!!tierDetail}
        title={tierDetail ? `${tierDetail.name} · ${tierPriceLabel(tierDetail)}` : '套餐档位'}
        icon={tierDetail?.icon ?? 'layers'}
        onClose={() => setTierDetail(null)}
        size="md"
        actions={
          tierDetail ? (
            <>
              <Button variant="text" onClick={() => setTierDetail(null)}>
                关闭
              </Button>
              <Button
                variant="filled"
                disabled={tierDetail.id === state.currentTierId}
                onClick={() => applyUpgrade(tierDetail)}
              >
                {tierDetail.id === state.currentTierId ? '当前套餐' : '切换到此套餐'}
              </Button>
            </>
          ) : null
        }
      >
        {tierDetail ? (
          <>
            <p className="tier-detail-sub">{tierSupporting(tierDetail)}</p>
            <div className="detail-grid">
              <span className="detail-key">问答额度</span>
              <span className="detail-val">{tierDetail.qaQuota === null ? '不限' : `${fmtInt(tierDetail.qaQuota)} 次 / 月`}</span>
              <span className="detail-key">数据源</span>
              <span className="detail-val">{tierDetail.sourceQuota === null ? '不限' : `${fmtInt(tierDetail.sourceQuota)} 个`}</span>
              <span className="detail-key">成员</span>
              <span className="detail-val">{tierDetail.memberQuota === null ? '不限' : `${fmtInt(tierDetail.memberQuota)} 人`}</span>
              <span className="detail-key">API 密钥</span>
              <span className="detail-val">{tierDetail.keyQuota === null ? '不限' : `${fmtInt(tierDetail.keyQuota)} 个`}</span>
              <span className="detail-key">邀请返利</span>
              <span className="detail-val">{tierDetail.referral ? '包含' : '不含'}</span>
              <span className="detail-key">私有化部署</span>
              <span className="detail-val">{tierDetail.privateDeploy ? '支持，含专属 Key 池' : '不支持'}</span>
            </div>
            {tierDetail.id === state.currentTierId ? (
              <div className="modal-note is-primary">这是你当前正在使用的套餐档位。</div>
            ) : (
              <div className="modal-note">切换后新档位的额度立即生效；超出新上限的现有用量会被保留，但无法继续新增。</div>
            )}
          </>
        ) : null}
      </Modal>

      {/* 用量明细详情 */}
      <Modal
        open={!!usageKey}
        title={usageDetail?.title ?? '用量明细'}
        icon={usageDetail?.icon ?? 'insights'}
        onClose={() => setUsageKey(null)}
        size="md"
        actions={
          usageKey ? (
            <>
              <Button variant="text" onClick={() => setUsageKey(null)}>
                关闭
              </Button>
              {usageKey === 'keys' ? (
                <Button
                  variant="outlined"
                  onClick={() => {
                    setUsageKey(null)
                    navigate('/app/keys', 'slide')
                  }}
                >
                  管理 API 密钥
                </Button>
              ) : null}
              <Button
                variant="filled"
                onClick={() => {
                  setUsageKey(null)
                  openUpgrade()
                }}
              >
                升级套餐
              </Button>
            </>
          ) : null
        }
      >
        {usageDetail ? (
          <>
            <div className="h-row between">
              <span className="body-md medium">{usageDetail.current}</span>
              <span className="body-sm muted num">{usageDetail.percent}%</span>
            </div>
            <LinearProgress value={usageDetail.percent} error={usageKey === 'storage' && storageExhausted} label={usageDetail.title} />
            <p className="usage-desc">{usageDetail.desc}</p>
            {usageKey === 'storage' && storageExhausted ? (
              <div className="modal-note is-error">该额度已用尽。升级套餐可提升索引空间上限，已有文档索引不会丢失。</div>
            ) : null}
          </>
        ) : null}
      </Modal>

    </Page>
  )
}
