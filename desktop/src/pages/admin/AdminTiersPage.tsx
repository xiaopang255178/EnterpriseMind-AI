import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { uid } from '../../seed'
import { cn, tierSupporting } from '../../lib'
import type { PlanTier } from '../../types'
import { AdminAccountButton } from '../../components/Notifications'
import {
  Button,
  ButtonGroup,
  FilledCard,
  IconButton,
  Modal,
  Page,
  StackList,
  Switch,
  TextField,
} from '../../components/ui'

interface TierDraft {
  name: string
  price: string
  qaQuota: string
  sourceQuota: string
  memberQuota: string
  keyQuota: string
  referral: boolean
  privateDeploy: boolean
}

function tierToDraft(t: PlanTier): TierDraft {
  const s = (v: number | null) => (v === null ? '' : String(v))
  return {
    name: t.name,
    price: s(t.price),
    qaQuota: s(t.qaQuota),
    sourceQuota: s(t.sourceQuota),
    memberQuota: s(t.memberQuota),
    keyQuota: s(t.keyQuota),
    referral: t.referral,
    privateDeploy: t.privateDeploy,
  }
}

function parseNum(raw: string): number | null {
  const t = raw.trim()
  if (t === '') return null
  const n = Number(t)
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return NaN
  return n
}

function draftToTier(base: PlanTier, draft: TierDraft): PlanTier | null {
  const name = draft.name.trim()
  if (!name) return null
  const price = parseNum(draft.price)
  const qaQuota = parseNum(draft.qaQuota)
  const sourceQuota = parseNum(draft.sourceQuota)
  const memberQuota = parseNum(draft.memberQuota)
  const keyQuota = parseNum(draft.keyQuota)
  const nums = [price, qaQuota, sourceQuota, memberQuota, keyQuota]
  if (nums.some((n) => n !== null && Number.isNaN(n))) return null
  return {
    ...base,
    name,
    price,
    qaQuota,
    sourceQuota,
    memberQuota,
    keyQuota,
    referral: draft.referral,
    privateDeploy: draft.privateDeploy,
  }
}

function sameTier(a: PlanTier, b: PlanTier): boolean {
  return (
    a.name === b.name &&
    a.price === b.price &&
    a.qaQuota === b.qaQuota &&
    a.sourceQuota === b.sourceQuota &&
    a.memberQuota === b.memberQuota &&
    a.keyQuota === b.keyQuota &&
    a.referral === b.referral &&
    a.privateDeploy === b.privateDeploy
  )
}

const EMPTY_NEW: TierDraft & { icon: string } = {
  name: '',
  price: '',
  qaQuota: '',
  sourceQuota: '',
  memberQuota: '',
  keyQuota: '',
  referral: true,
  privateDeploy: false,
  icon: 'tiers',
}

export function AdminTiersPage() {
  const { state, mutate, notify } = useStore()
  const [drafts, setDrafts] = useState<Record<string, TierDraft>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [newDraft, setNewDraft] = useState<TierDraft & { icon: string }>({ ...EMPTY_NEW })
  const [addError, setAddError] = useState('')

  const dirtyIds = useMemo(
    () =>
      Object.keys(drafts).filter((id) => {
        const base = state.tiers.find((t) => t.id === id)
        if (!base) return false
        const converted = draftToTier(base, drafts[id])
        return !converted || !sameTier(converted, base)
      }),
    [drafts, state.tiers],
  )

  const startEdit = (tier: PlanTier) => {
    if (!drafts[tier.id]) {
      setDrafts((prev) => ({ ...prev, [tier.id]: tierToDraft(tier) }))
    }
    setEditingId(tier.id)
  }

  const updateDraft = (id: string, patch: Partial<TierDraft>) => {
    setDrafts((prev) => {
      const base = state.tiers.find((t) => t.id === id)
      const current = prev[id] ?? (base ? tierToDraft(base) : null)
      if (!current) return prev
      return { ...prev, [id]: { ...current, ...patch } }
    })
  }

  const cancelEdit = (id: string) => {
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setEditingId(null)
  }

  const saveAll = () => {
    if (dirtyIds.length === 0) return
    const names = new Set<string>()
    for (const tier of state.tiers) {
      const draft = drafts[tier.id]
      const name = (draft ? draft.name : tier.name).trim().toLowerCase()
      if (!name) {
        notify('档位名称不能为空，请检查后再保存', { tone: 'error' })
        setEditingId(tier.id)
        return
      }
      if (names.has(name)) {
        notify(`档位名称「${draft ? draft.name : tier.name}」重复，请换一个名称`, { tone: 'error' })
        setEditingId(tier.id)
        return
      }
      names.add(name)
    }
    const converted: Record<string, PlanTier> = {}
    for (const id of Object.keys(drafts)) {
      const base = state.tiers.find((t) => t.id === id)
      if (!base) continue
      const next = draftToTier(base, drafts[id])
      if (!next) {
        notify('价格与额度需填写为非负整数，或留空表示不限 / 定制', { tone: 'error' })
        setEditingId(id)
        return
      }
      converted[id] = next
    }
    mutate((d) => {
      d.tiers = d.tiers.map((t) => converted[t.id] ?? t)
    })
    setDrafts({})
    setEditingId(null)
    notify(`已保存 ${dirtyIds.length} 个档位的修改，新购立即生效，已订阅组织按原价到期后生效`)
  }

  const openAdd = () => {
    setNewDraft({ ...EMPTY_NEW })
    setAddError('')
    setAddOpen(true)
  }

  const saveNew = () => {
    const name = newDraft.name.trim()
    if (!name) {
      setAddError('请输入档位名称')
      return
    }
    if (state.tiers.some((t) => t.name.trim().toLowerCase() === name.toLowerCase())) {
      setAddError('已存在同名档位，请换一个名称')
      return
    }
    const base: PlanTier = {
      id: uid('tier'),
      name,
      price: null,
      qaQuota: null,
      sourceQuota: null,
      memberQuota: null,
      keyQuota: null,
      referral: true,
      privateDeploy: false,
      icon: 'tiers',
    }
    const converted = draftToTier(base, newDraft)
    if (!converted) {
      setAddError('价格与额度需填写为非负整数，或留空表示不限 / 定制')
      return
    }
    mutate((d) => {
      d.tiers.push(converted)
    })
    setAddOpen(false)
    notify(`已新增档位「${name}」，可在套餐与账单中查看`)
  }

  return (
    <Page title="套餐档位" actions={<AdminAccountButton />}>
      <FilledCard
        className="info-card"
        title="套餐档位集中管理"
        body="在这里随时修改各档价格与额度；保存后新购立即生效，已订阅组织按原价到期后生效。"
      />

      <StackList>
        {state.tiers.map((tier) => {
          const draft = drafts[tier.id] ?? tierToDraft(tier)
          const preview = draftToTier(tier, draft) ?? tier
          const editing = editingId === tier.id
          const dirty = dirtyIds.includes(tier.id)
          return (
            <div key={tier.id} className={cn('tier-edit-row', editing && 'is-editing')}>
              <div className="tier-row-head">
                <span className="row-icon">
                  <span className="material-symbols-rounded" aria-hidden="true">{tier.icon}</span>
                </span>
                <div className="row-text">
                  <span className="row-title">
                    {preview.name || '未命名档位'}
                    {dirty ? <span className="dirty-dot" title="有未保存修改" /> : null}
                  </span>
                  <span className="row-sub">{tierSupporting(preview)}</span>
                </div>
                <div className="row-action" style={{ position: 'static', paddingRight: 8 }}>
                  <IconButton
                    icon={editing ? 'expand_less' : 'edit'}
                    label={editing ? `收起 ${tier.name} 的行内编辑` : `行内编辑 ${tier.name}`}
                    size="s"
                    selected={editing}
                    onClick={() => (editing ? setEditingId(null) : startEdit(tier))}
                  />
                </div>
              </div>

              {editing ? (
                <div className="tier-inline-editor">
                  <div className="tier-editor-grid">
                    <TextField
                      variant="outlined"
                      label="档位名称"
                      value={draft.name}
                      onValueChange={(v) => updateDraft(tier.id, { name: v })}
                      required
                    />
                    <TextField
                      variant="outlined"
                      label="月价（元）"
                      type="number"
                      value={draft.price}
                      onValueChange={(v) => updateDraft(tier.id, { price: v })}
                      supportingText="留空表示定制报价"
                    />
                    <TextField
                      variant="outlined"
                      label="问答额度（次 / 月）"
                      type="number"
                      value={draft.qaQuota}
                      onValueChange={(v) => updateDraft(tier.id, { qaQuota: v })}
                      supportingText="留空表示不限"
                    />
                    <TextField
                      variant="outlined"
                      label="数据源（个）"
                      type="number"
                      value={draft.sourceQuota}
                      onValueChange={(v) => updateDraft(tier.id, { sourceQuota: v })}
                      supportingText="留空表示不限"
                    />
                    <TextField
                      variant="outlined"
                      label="成员（人）"
                      type="number"
                      value={draft.memberQuota}
                      onValueChange={(v) => updateDraft(tier.id, { memberQuota: v })}
                      supportingText="留空表示不限"
                    />
                    <TextField
                      variant="outlined"
                      label="API 密钥（个）"
                      type="number"
                      value={draft.keyQuota}
                      onValueChange={(v) => updateDraft(tier.id, { keyQuota: v })}
                      supportingText="留空表示不限"
                    />
                  </div>
                  <div className="tier-editor-foot">
                    <div className="switch-field">
                      <Switch
                        checked={draft.referral}
                        onCheckedChange={(v) => updateDraft(tier.id, { referral: v })}
                        label="是否含邀请返利"
                      />
                      <span>含邀请返利</span>
                    </div>
                    <div className="switch-field">
                      <Switch
                        checked={draft.privateDeploy}
                        onCheckedChange={(v) => updateDraft(tier.id, { privateDeploy: v })}
                        label="是否支持私有化部署"
                      />
                      <span>支持私有化部署</span>
                    </div>
                    <span className="grow" />
                    <Button variant="text" onClick={() => cancelEdit(tier.id)}>
                      取消
                    </Button>
                    <Button variant="tonal" icon="check" onClick={() => setEditingId(null)}>
                      完成
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </StackList>

      <div className="h-row wrap">
        <ButtonGroup>
          <Button variant="filled" icon="save" disabled={dirtyIds.length === 0} onClick={saveAll}>
            保存修改
          </Button>
          <Button variant="outlined" icon="add" onClick={openAdd}>
            新增档位
          </Button>
        </ButtonGroup>
        <span className={cn('hint-text', dirtyIds.length > 0 && 'primary-text')}>
          {dirtyIds.length > 0 ? `有 ${dirtyIds.length} 个档位有未保存修改，点击「保存修改」后生效。` : '所有档位均已保存；点击任意行的编辑图标可在行内调整。'}
        </span>
      </div>

      <p className="hint-text">价格、问答额度、数据源、成员、密钥与是否含邀请返利都可随时修改；留空的价格表示「定制报价」，留空的额度表示「不限」。</p>

      {/* 新增档位 */}
      <Modal
        open={addOpen}
        title="新增套餐档位"
        icon="add_card"
        onClose={() => setAddOpen(false)}
        size="lg"
        actions={
          <>
            <Button variant="text" onClick={() => setAddOpen(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveNew}>
              新增档位
            </Button>
          </>
        }
      >
        <div className="tier-editor-grid">
          <TextField
            variant="outlined"
            label="档位名称"
            value={newDraft.name}
            onValueChange={(v) => {
              setNewDraft((p) => ({ ...p, name: v }))
              setAddError('')
            }}
            error={!!addError}
            errorText={addError || undefined}
            autoFocus
            required
          />
          <TextField
            variant="outlined"
            label="月价（元）"
            type="number"
            value={newDraft.price}
            onValueChange={(v) => {
              setNewDraft((p) => ({ ...p, price: v }))
              setAddError('')
            }}
            supportingText="留空表示定制报价"
          />
          <TextField
            variant="outlined"
            label="问答额度（次 / 月）"
            type="number"
            value={newDraft.qaQuota}
            onValueChange={(v) => {
              setNewDraft((p) => ({ ...p, qaQuota: v }))
              setAddError('')
            }}
            supportingText="留空表示不限"
          />
          <TextField
            variant="outlined"
            label="数据源（个）"
            type="number"
            value={newDraft.sourceQuota}
            onValueChange={(v) => setNewDraft((p) => ({ ...p, sourceQuota: v }))}
            supportingText="留空表示不限"
          />
          <TextField
            variant="outlined"
            label="成员（人）"
            type="number"
            value={newDraft.memberQuota}
            onValueChange={(v) => setNewDraft((p) => ({ ...p, memberQuota: v }))}
            supportingText="留空表示不限"
          />
          <TextField
            variant="outlined"
            label="API 密钥（个）"
            type="number"
            value={newDraft.keyQuota}
            onValueChange={(v) => setNewDraft((p) => ({ ...p, keyQuota: v }))}
            supportingText="留空表示不限"
          />
        </div>
        <div className="tier-editor-foot">
          <div className="switch-field">
            <Switch
              checked={newDraft.referral}
              onCheckedChange={(v) => setNewDraft((p) => ({ ...p, referral: v }))}
              label="是否含邀请返利"
            />
            <span>含邀请返利</span>
          </div>
          <div className="switch-field">
            <Switch
              checked={newDraft.privateDeploy}
              onCheckedChange={(v) => setNewDraft((p) => ({ ...p, privateDeploy: v }))}
              label="是否支持私有化部署"
            />
            <span>支持私有化部署</span>
          </div>
        </div>
        <div className="modal-note">
          新档位会立即出现在「套餐与账单」和落地页的套餐入口中；保存后新购立即生效，已订阅组织按原价到期后生效。
        </div>
      </Modal>
    </Page>
  )
}
