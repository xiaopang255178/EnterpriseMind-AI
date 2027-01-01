import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { orgFocusIntent } from '../../intents'
import { addDays, addMonths, isoDate } from '../../seed'
import {
  daysUntil,
  fmtInt,
  formatDate,
  orgCategory,
  orgSupporting,
  qaLimitOf,
  tierById,
} from '../../lib'
import type { Org } from '../../types'
import { AdminAccountButton } from '../../components/Notifications'
import {
  Button,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  FilterChip,
  Icon,
  IconButton,
  ListRow,
  Modal,
  Page,
  SearchBar,
  StackList,
  TextField,
  anchorFromEvent,
  Menu,
} from '../../components/ui'

type OrgFilter = 'all' | 'trial' | 'paid' | 'disabled'

const FILTER_LABEL: Record<OrgFilter, string> = {
  all: '全部',
  trial: '试用',
  paid: '已付费',
  disabled: '已停用',
}

export function AdminOrgsPage() {
  const { state, mutate, notify, actions } = useStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<OrgFilter>('all')
  const [expiringOnly, setExpiringOnly] = useState(false)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ org: Org; anchor: ReturnType<typeof anchorFromEvent> } | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [editOrgId, setEditOrgId] = useState<string | null>(null)
  const [qaInput, setQaInput] = useState('')
  const [docInput, setDocInput] = useState('')
  const [quotaError, setQuotaError] = useState('')
  const [renewOrgId, setRenewOrgId] = useState<string | null>(null)
  const [renewDays, setRenewDays] = useState(30)
  const [toggleOrg, setToggleOrg] = useState<Org | null>(null)
  const consumedIntent = useRef(false)

  useEffect(() => {
    if (consumedIntent.current) return
    consumedIntent.current = true
    if (orgFocusIntent.orgId) {
      setHighlightId(orgFocusIntent.orgId)
      setFilter('all')
      setExpiringOnly(false)
    } else if (orgFocusIntent.filter === 'expiring') {
      setFilter('all')
      setExpiringOnly(true)
    }
    orgFocusIntent.orgId = null
    orgFocusIntent.filter = null
  }, [])

  useEffect(() => {
    if (!highlightId) return
    const t = window.setTimeout(() => {
      document.getElementById(`org-row-${highlightId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 180)
    return () => window.clearTimeout(t)
  }, [highlightId])

  const counts = useMemo(() => {
    const base = { all: state.orgs.length, trial: 0, paid: 0, disabled: 0 }
    state.orgs.forEach((o) => {
      base[orgCategory(o)] += 1
    })
    return base
  }, [state.orgs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.orgs.filter((o) => {
      const qOk = !q || o.name.toLowerCase().includes(q) || o.slug.toLowerCase().includes(q)
      if (!qOk) return false
      if (expiringOnly) {
        if (o.status === 'disabled' || !o.expiresAt) return false
        const d = daysUntil(o.expiresAt)
        return d <= 7 && d >= -60
      }
      return filter === 'all' || orgCategory(o) === filter
    })
  }, [state.orgs, query, filter, expiringOnly])

  const detail = state.orgs.find((o) => o.id === detailId) ?? null
  const editOrg = state.orgs.find((o) => o.id === editOrgId) ?? null
  const renewOrg = state.orgs.find((o) => o.id === renewOrgId) ?? null

  const pickFilter = (f: OrgFilter) => {
    setFilter(f)
    setExpiringOnly(false)
  }

  const clearFilters = () => {
    setQuery('')
    setFilter('all')
    setExpiringOnly(false)
  }

  const openQuota = (org: Org) => {
    setEditOrgId(org.id)
    setQuotaError('')
    const tier = tierById(state, org.tierId)
    const qa = qaLimitOf(org, tier)
    setQaInput(qa === null ? '' : String(qa))
    setDocInput(org.docQuota === -1 ? '' : String(org.docQuota))
  }

  const parseQuota = (raw: string): number | null => {
    const t = raw.trim()
    if (t === '') return -1
    const n = Number(t)
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return null
    return n === 0 ? -1 : n
  }

  const saveQuota = async () => {
    if (!editOrg) return
    const qa = parseQuota(qaInput)
    const doc = parseQuota(docInput)
    if (qa === null || doc === null) {
      setQuotaError('额度需为 0 或正整数（留空或 0 表示不限）')
      return
    }
    try {
      await actions.platformUpdateOrg(editOrg.id, {
        quota_qa_total: qa === -1 ? 1000000 : qa,
        quota_docs_total: doc === -1 ? 1000000 : doc,
      })
      setEditOrgId(null)
      notify(`已更新「${editOrg.name}」的额度${qa === -1 ? '（问答不限）' : `（问答 ${fmtInt(qa)} 次）`}`)
    } catch (e) {
      setQuotaError(e instanceof Error ? e.message : '保存失败，请稍后重试')
    }
  }

  const openRenew = (org: Org) => {
    setRenewOrgId(org.id)
    setRenewDays(30)
  }

  const renewBase = (org: Org): string => {
    if (org.expiresAt && new Date(`${org.expiresAt}T23:59:59`).getTime() > Date.now()) return org.expiresAt
    return isoDate(new Date())
  }

  const confirmRenew = () => {
    if (!renewOrg) return
    const base = renewBase(renewOrg)
    const next = renewDays === 30 ? addDays(base, 30) : renewDays === 90 ? addDays(base, 90) : addMonths(base, 6)
    const targetId = renewOrg.id
    mutate((d) => {
      const o = d.orgs.find((x) => x.id === targetId)
      if (!o) return
      o.expiresAt = next
      if (o.status === 'disabled') {
        o.status = 'active'
        o.note = undefined
      }
      if (o.slug === 'demo') d.periodEnd = next
    })
    setRenewOrgId(null)
    notify(`已为「${renewOrg.name}」续期，新的到期日为 ${next}${renewOrg.status === 'disabled' ? '，组织已恢复启用' : ''}`)
  }

  const confirmToggle = async () => {
    if (!toggleOrg) return
    const target = toggleOrg
    const enabling = target.status === 'disabled'
    try {
      await actions.platformUpdateOrg(target.id, { status: enabling ? 'active' : 'suspended' })
      setToggleOrg(null)
      setDetailId(null)
      notify(enabling ? `已启用「${target.name}」，组织成员可以继续问答` : `已停用「${target.name}」，该组织的问答将被拒绝`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '操作失败，请稍后重试', { tone: 'error' })
    }
  }

  const toggleMemberAdd = async (org: Org) => {
    const next = !org.allowMemberAdd
    try {
      await actions.platformUpdateOrg(org.id, { allow_member_add: next })
      notify(
        next
          ? `已允许「${org.name}」的组织管理员添加成员`
          : `已关闭「${org.name}」的添加成员权限，该组织内不能再新增成员`,
      )
    } catch (e) {
      notify(e instanceof Error ? e.message : '操作失败，请稍后重试', { tone: 'error' })
    }
  }

  const selectFromMenu = (org: Org, action: 'edit' | 'toggle' | 'renew' | 'detail') => {
    if (action === 'edit') openQuota(org)
    else if (action === 'toggle') setToggleOrg(org)
    else if (action === 'renew') openRenew(org)
    else setDetailId(org.id)
  }

  return (
    <Page title="组织与套餐" actions={<AdminAccountButton />}>
      <SearchBar value={query} onValueChange={setQuery} placeholder="搜索组织名称或 slug" />

      <div className="h-row wrap">
        <ChipGroup>
          {(Object.keys(FILTER_LABEL) as OrgFilter[]).map((f) => (
            <FilterChip
              key={f}
              label={f === 'all' ? `全部 ${counts.all}` : FILTER_LABEL[f]}
              selected={!expiringOnly && filter === f}
              onClick={() => pickFilter(f)}
            />
          ))}
        </ChipGroup>
        {expiringOnly ? (
          <button type="button" className="expiring-filter-chip" onClick={() => setExpiringOnly(false)}>
            <Icon name="schedule" size={18} />
            仅看 7 天内到期
            <Icon name="close" size={18} />
          </button>
        ) : null}
        <span className="hint-text list-count-hint">当前显示 {filtered.length} 个组织</span>
      </div>

      {filtered.length > 0 ? (
        <StackList>
          {filtered.map((org) => (
            <div key={org.id} id={`org-row-${org.id}`} className={highlightId === org.id ? 'org-row-wrap row-highlight' : 'org-row-wrap'}>
              <ListRow
                icon="business"
                iconTone={org.status === 'disabled' ? 'plain' : 'primary'}
                title={`${org.name}（${org.slug}）`}
                subtitle={orgSupporting(state, org)}
                onClick={() => setDetailId(org.id)}
                trailingAction={
                  <IconButton
                    icon="more_vert"
                    label={`${org.name} 的行操作`}
                    size="s"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenu({ org, anchor: anchorFromEvent(e) })
                    }}
                  />
                }
              />
            </div>
          ))}
        </StackList>
      ) : (
        <EmptyState
          icon="business"
          title="没有找到组织"
          description={
            expiringOnly
              ? '当前没有 7 天内到期的组织，可关闭到期筛选查看全部。'
              : '换一个组织名称或 slug 再试试，或切换筛选条件。'
          }
          action={
            <Button variant="outlined" onClick={clearFilters}>
              清除筛选
            </Button>
          }
        />
      )}

      <p className="hint-text">行操作：编辑额度 · 续期 · 允许 / 关闭组织添加成员 · 停用 / 启用（套餐与价格统一在「套餐档位」页修改）</p>

      <Menu
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        items={[
          { label: '查看详情', icon: 'visibility', onSelect: () => menu && selectFromMenu(menu.org, 'detail') },
          { label: '编辑额度', icon: 'tune', onSelect: () => menu && selectFromMenu(menu.org, 'edit') },
          { label: '续期', icon: 'event_repeat', onSelect: () => menu && selectFromMenu(menu.org, 'renew') },
          {
            label: menu?.org.allowMemberAdd ? '关闭添加成员' : '允许添加成员',
            icon: menu?.org.allowMemberAdd ? 'group_off' : 'group_add',
            onSelect: () => {
              if (menu) void toggleMemberAdd(menu.org)
            },
          },
          {
            label: menu?.org.status === 'disabled' ? '启用组织' : '停用组织',
            icon: menu?.org.status === 'disabled' ? 'check_circle' : 'block',
            danger: menu?.org.status !== 'disabled',
            onSelect: () => menu && selectFromMenu(menu.org, 'toggle'),
          },
        ]}
      />

      {/* 组织详情 */}
      <Modal
        open={!!detail}
        title={detail ? `${detail.name}（${detail.slug}）` : '组织详情'}
        icon="business"
        onClose={() => setDetailId(null)}
        size="md"
        actions={
          detail ? (
            <>
              <Button variant="text" onClick={() => setDetailId(null)}>
                关闭
              </Button>
              <Button
                variant="outlined"
                icon={detail.allowMemberAdd ? 'group_off' : 'group_add'}
                onClick={() => void toggleMemberAdd(detail)}
              >
                {detail.allowMemberAdd ? '关闭添加成员' : '允许添加成员'}
              </Button>
              <Button variant="outlined" icon="event_repeat" onClick={() => openRenew(detail)}>
                续期
              </Button>
              <Button variant="outlined" icon="tune" onClick={() => openQuota(detail)}>
                编辑额度
              </Button>
              <Button
                variant="filled"
                className={detail.status === 'disabled' ? undefined : 'btn-danger'}
                icon={detail.status === 'disabled' ? 'check_circle' : 'block'}
                onClick={() => {
                  setDetailId(null)
                  setToggleOrg(detail)
                }}
              >
                {detail.status === 'disabled' ? '启用组织' : '停用组织'}
              </Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <>
            <div className="h-row wrap">
              <Chip icon={detail.status === 'disabled' ? 'block' : detail.status === 'trial' ? 'schedule' : 'check_circle'} error={detail.status === 'disabled'}>
                {detail.status === 'disabled' ? '已停用' : detail.status === 'trial' ? '试用中' : '正常使用'}
              </Chip>
              <Chip icon={tierById(state, detail.tierId).icon}>{tierById(state, detail.tierId).name}</Chip>
              {detail.privateDeploy ? <Chip icon="dns">私有化部署</Chip> : null}
              <Chip icon={detail.allowMemberAdd ? 'group_add' : 'group_off'} error={!detail.allowMemberAdd}>
                {detail.allowMemberAdd ? '允许添加成员' : '已关闭添加成员'}
              </Chip>
            </div>
            <div className="detail-grid">
              <span className="detail-key">成员</span>
              <span className="detail-val">
                {fmtInt(detail.members)} /{' '}
                {tierById(state, detail.tierId).memberQuota === null ? '不限' : fmtInt(tierById(state, detail.tierId).memberQuota ?? 0)} 人
              </span>
              <span className="detail-key">本月问答</span>
              <span className="detail-val">
                {fmtInt(detail.qaUsed)} /{' '}
                {qaLimitOf(detail, tierById(state, detail.tierId)) === null
                  ? '不限'
                  : fmtInt(qaLimitOf(detail, tierById(state, detail.tierId)) ?? 0)}{' '}
                次
              </span>
              <span className="detail-key">文档额度</span>
              <span className="detail-val">{detail.docQuota === -1 ? '不限' : `${fmtInt(detail.docQuota)} 篇`}</span>
              <span className="detail-key">到期日</span>
              <span className="detail-val">{detail.expiresAt ?? '长期有效 / 不设到期日'}</span>
              <span className="detail-key">创建时间</span>
              <span className="detail-val">{formatDate(detail.createdAt)}</span>
              <span className="detail-key">成员添加</span>
              <span className="detail-val">
                {detail.allowMemberAdd ? '允许（组织所有者 / 管理员可添加成员）' : '已关闭（组织内不可新增成员）'}
              </span>
              <span className="detail-key">备注</span>
              <span className="detail-val">{detail.note ?? '—'}</span>
            </div>
            {detail.status === 'disabled' ? (
              <div className="modal-note is-error">该组织已停用：成员登录后无法提问、上传或同步数据源，已有索引会保留。启用或续期后可恢复。</div>
            ) : (
              <div className="modal-note">套餐档位的内容与价格在「套餐档位」页统一维护；此处只按组织调整额度、状态与到期日。</div>
            )}
          </>
        ) : null}
      </Modal>

      {/* 编辑额度 */}
      <Modal
        open={!!editOrg}
        title={editOrg ? `编辑额度 · ${editOrg.name}` : '编辑额度'}
        icon="tune"
        onClose={() => setEditOrgId(null)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setEditOrgId(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveQuota}>
              保存额度
            </Button>
          </>
        }
      >
        {editOrg ? (
          <>
            <div className="modal-note">
              当前本月已用问答 {fmtInt(editOrg.qaUsed)} 次；额度低于已用量时，组织本月将无法继续提问，但已有数据不会丢失。
            </div>
            <div className="form-grid">
              <TextField
                variant="outlined"
                label="本月问答额度（次）"
                type="number"
                value={qaInput}
                onValueChange={(v) => {
                  setQaInput(v)
                  setQuotaError('')
                }}
                supportingText="留空或 0 表示不限；覆盖套餐档位默认值"
                placeholder="不限"
                autoFocus
              />
              <TextField
                variant="outlined"
                label="文档额度（篇）"
                type="number"
                value={docInput}
                onValueChange={(v) => {
                  setDocInput(v)
                  setQuotaError('')
                }}
                supportingText="留空或 0 表示不限"
                placeholder="不限"
              />
            </div>
            {quotaError ? <span className="field-error-text">{quotaError}</span> : null}
            <div className="modal-note is-primary">
              当前档位：{tierById(state, editOrg.tierId).name}（档位默认问答额度{' '}
              {tierById(state, editOrg.tierId).qaQuota === null ? '不限' : `${fmtInt(tierById(state, editOrg.tierId).qaQuota ?? 0)} 次`}）。
              {editOrg.slug === 'demo' ? '这是当前工作区所属组织，保存后会立即反映到「套餐与账单」。' : ''}
            </div>
          </>
        ) : null}
      </Modal>

      {/* 续期 */}
      <Modal
        open={!!renewOrg}
        title={renewOrg ? `续期 · ${renewOrg.name}` : '续期'}
        icon="event_repeat"
        onClose={() => setRenewOrgId(null)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setRenewOrgId(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={confirmRenew}>
              确认续期
            </Button>
          </>
        }
      >
        {renewOrg ? (
          <>
            <div className="stack-list" style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <span className="field-label" style={{ margin: 0 }}>续期时长</span>
              <ChipGroup>
                {[30, 90, 180].map((d) => (
                  <FilterChip key={d} label={d === 180 ? '半年' : `${d} 天`} selected={renewDays === d} onClick={() => setRenewDays(d)} />
                ))}
              </ChipGroup>
            </div>
            <div className="detail-grid">
              <span className="detail-key">当前到期日</span>
              <span className="detail-val">
                {renewOrg.expiresAt ?? '长期有效'}
                {renewOrg.expiresAt ? `（${daysUntil(renewOrg.expiresAt) >= 0 ? `剩余 ${daysUntil(renewOrg.expiresAt)} 天` : `已过期 ${Math.abs(daysUntil(renewOrg.expiresAt))} 天`}）` : ''}
              </span>
              <span className="detail-key">续期后到期日</span>
              <span className="detail-val">
                {renewDays === 30 ? addDays(renewBase(renewOrg), 30) : renewDays === 90 ? addDays(renewBase(renewOrg), 90) : addMonths(renewBase(renewOrg), 6)}
              </span>
              <span className="detail-key">当前状态</span>
              <span className="detail-val">
                {renewOrg.status === 'disabled' ? '已停用（续期后将自动恢复启用）' : renewOrg.status === 'trial' ? '试用中' : '正常使用'}
              </span>
            </div>
            <div className="modal-note">
              续期从当前到期日（若已过期则从今天）起顺延；续期不会改变套餐档位与价格，已用问答额度保持不变。
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!toggleOrg}
        title={toggleOrg ? (toggleOrg.status === 'disabled' ? `启用「${toggleOrg.name}」？` : `停用「${toggleOrg.name}」？`) : ''}
        message={
          toggleOrg
            ? toggleOrg.status === 'disabled'
              ? '启用后，组织成员可以继续登录、提问并同步数据源；已有索引与额度保持不变。'
              : `停用后，${toggleOrg.name} 的成员将无法提问、上传或同步数据源，现有索引会保留。可随时重新启用。`
            : ''
        }
        confirmLabel={toggleOrg?.status === 'disabled' ? '启用组织' : '停用组织'}
        danger={toggleOrg?.status !== 'disabled'}
        onConfirm={confirmToggle}
        onClose={() => setToggleOrg(null)}
      />
    </Page>
  )
}
