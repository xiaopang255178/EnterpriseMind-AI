import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { isoDate } from '../../seed'
import {
  copyText,
  fmtInt,
  formatDate,
  inviteStatus,
  inviteSupporting,
  randomCode,
} from '../../lib'
import type { InviteCode, RegisterMode } from '../../types'
import { AdminAccountButton } from '../../components/Notifications'
import {
  Button,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  FilterChip,
  IconButton,
  ListRow,
  Modal,
  Page,
  StackList,
  TextField,
} from '../../components/ui'

const POLICY_OPTIONS: Array<{ value: RegisterMode; label: string; desc: string }> = [
  { value: 'open', label: '开放注册', desc: '任何人都可以直接注册并创建试用组织，默认额度自动发放。' },
  { value: 'invite', label: '邀请码注册', desc: '新用户注册时必须填写有效邀请码；邀请码可附带额外问答额度。' },
  { value: 'closed', label: '关闭注册', desc: '关闭新用户注册，仅已有组织成员可以登录使用。' },
]

export function AdminInvitesPage() {
  const { state, notify, actions } = useStore()
  const [policy, setPolicy] = useState<RegisterMode>(state.platformSettings.registerMode)
  const [defaultQa, setDefaultQa] = useState(String(state.platformSettings.defaultQaQuota))
  const [defaultDoc, setDefaultDoc] = useState(String(state.platformSettings.defaultDocQuota))
  const [quotaEdit, setQuotaEdit] = useState<'qa' | 'doc' | null>(null)
  const [quotaValue, setQuotaValue] = useState('')
  const [quotaError, setQuotaError] = useState('')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<InviteCode | null>(null)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [maxUses, setMaxUses] = useState('5')
  const [bonusQa, setBonusQa] = useState('20')
  const [expires, setExpires] = useState('')
  const [genErrors, setGenErrors] = useState<{ uses?: string; bonus?: string; expires?: string }>({})

  const detail = state.inviteCodes.find((c) => c.id === detailId) ?? null
  const policyDesc = POLICY_OPTIONS.find((p) => p.value === policy)?.desc ?? ''

  const dirty = useMemo(() => {
    const p = state.platformSettings
    return (
      policy !== p.registerMode ||
      defaultQa.trim() !== String(p.defaultQaQuota) ||
      defaultDoc.trim() !== String(p.defaultDocQuota)
    )
  }, [policy, defaultQa, defaultDoc, state.platformSettings])

  const openQuotaEdit = (kind: 'qa' | 'doc') => {
    setQuotaEdit(kind)
    setQuotaValue(kind === 'qa' ? defaultQa : defaultDoc)
    setQuotaError('')
  }

  const saveQuotaEdit = () => {
    const n = Number(quotaValue)
    if (!quotaValue.trim() || !Number.isInteger(n) || n < 1 || n > 1_000_000) {
      setQuotaError('请输入 1–1,000,000 之间的整数')
      return
    }
    if (quotaEdit === 'qa') setDefaultQa(String(n))
    else setDefaultDoc(String(n))
    setQuotaEdit(null)
  }

  const savePolicy = async () => {
    const qa = Number(defaultQa)
    const doc = Number(defaultDoc)
    if (!Number.isInteger(qa) || qa < 1) {
      notify('新组织默认问答额度需为大于 0 的整数', { tone: 'error' })
      return
    }
    if (!Number.isInteger(doc) || doc < 1) {
      notify('新组织默认文档额度需为大于 0 的整数', { tone: 'error' })
      return
    }
    try {
      await actions.platformSaveSettings({ register_mode: policy, default_quota_qa: qa, default_quota_docs: doc })
      notify(`已保存注册策略「${POLICY_OPTIONS.find((p) => p.value === policy)?.label}」与新组织默认额度`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '保存失败，请稍后重试', { tone: 'error' })
    }
  }

  const openGenerate = () => {
    setMaxUses('5')
    setBonusQa('20')
    setExpires('')
    setGenErrors({})
    setGenerateOpen(true)
  }

  const generate = async () => {
    const uses = Number(maxUses)
    const bonus = Number(bonusQa)
    const errs: { uses?: string; bonus?: string; expires?: string } = {}
    if (!maxUses.trim() || !Number.isInteger(uses) || uses < 1 || uses > 1000) errs.uses = '可用次数需为 1–1000 的整数'
    if (!bonusQa.trim() || !Number.isInteger(bonus) || bonus < 0 || bonus > 100000) errs.bonus = '附带额度需为 0–100000 的整数'
    if (expires) {
      const todayStr = isoDate(new Date())
      if (expires < todayStr) errs.expires = '有效期不能早于今天'
    }
    setGenErrors(errs)
    if (Object.keys(errs).length > 0) return

    let code = ''
    for (let i = 0; i < 5; i++) {
      const candidate = randomCode(8)
      if (!state.inviteCodes.some((c) => c.code === candidate)) {
        code = candidate
        break
      }
    }
    if (!code) code = randomCode(10).slice(0, 8)
    try {
      await actions.platformCreateInvite({
        code,
        note: '',
        max_uses: uses,
        bonus_qa: bonus,
        expires_at: expires ? `${expires}T23:59:59+00:00` : null,
      })
      setGenerateOpen(false)
      void copyText(code)
      notify(`已生成邀请码 ${code}（已复制），可用 ${uses} 次${bonus > 0 ? `，附带 +${bonus} 次问答` : ''}`)
    } catch (e) {
      setGenErrors({ expires: e instanceof Error ? e.message : '生成失败，请稍后重试' })
    }
  }

  const copyCode = async (c: InviteCode) => {
    const ok = await copyText(c.code)
    notify(ok ? `邀请码 ${c.code} 已复制` : '复制失败，请手动选择邀请码复制', ok ? undefined : { tone: 'error' })
  }

  const toggleInvite = async (c: InviteCode) => {
    const next = !c.enabled
    try {
      await actions.platformUpdateInvite(c.id, { enabled: next })
      notify(next ? `已启用邀请码 ${c.code}` : `已停用邀请码 ${c.code}，新用户注册时将无法使用`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '操作失败，请稍后重试', { tone: 'error' })
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    try {
      await actions.platformDeleteInvite(target.id)
      setDeleteTarget(null)
      setDetailId(null)
      notify(`已删除邀请码 ${target.code}`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败，请稍后重试', { tone: 'error' })
    }
  }

  return (
    <Page title="邀请码与注册策略" actions={<AdminAccountButton />}>
      <div className="invites-layout">
        <h2 className="section-heading sh-md">注册策略</h2>
        <div className="h-row gap-12">
          <h2 className="section-heading sh-md flex-none">邀请码</h2>
          <Button variant="filled" icon="add" grow onClick={openGenerate}>
            生成邀请码
          </Button>
        </div>

        {/* 左列：注册策略 + 默认额度 */}
        <div className="v-col">
          <ChipGroup>
            {POLICY_OPTIONS.map((opt) => (
              <FilterChip key={opt.value} label={opt.label} selected={policy === opt.value} onClick={() => setPolicy(opt.value)} />
            ))}
          </ChipGroup>
          <p className="hint-text">{policyDesc}</p>

          <h3 className="section-heading sh-sm" style={{ marginTop: 6 }}>
            新组织默认额度
          </h3>
          <StackList>
            <ListRow
              icon="tune"
              title="新组织默认问答额度"
              subtitle={`${defaultQa || '—'} 次 · 可在「组织与套餐」按组织调整`}
              onClick={() => openQuotaEdit('qa')}
            />
            <ListRow
              icon="description"
              title="新组织默认文档额度"
              subtitle={`${defaultDoc || '—'} 篇`}
              onClick={() => openQuotaEdit('doc')}
            />
          </StackList>

          <div className="h-row">
            <Button variant="filled" icon="save" disabled={!dirty} onClick={savePolicy}>
              保存策略
            </Button>
            <span className="hint-text">{dirty ? '策略或默认额度有未保存修改。' : '策略与默认额度均已保存。'}</span>
          </div>
          <p className="hint-text">新注册组织会按此策略创建，并自动获得默认问答与文档额度；邀请码附带的问答额度会叠加在默认额度之上。</p>
        </div>

        {/* 右列：邀请码列表 */}
        <div>
          {state.inviteCodes.length > 0 ? (
            <StackList>
              {state.inviteCodes.map((c) => (
                <ListRow
                  key={c.id}
                  icon="confirmation_number"
                  iconTone={inviteStatus(c) === 'valid' ? 'primary' : 'plain'}
                  title={c.code}
                  subtitle={inviteSupporting(c)}
                  onClick={() => setDetailId(c.id)}
                  trailingAction={
                    <IconButton
                      icon="content_copy"
                      label={`复制邀请码 ${c.code}`}
                      size="s"
                      onClick={(e) => {
                        e.stopPropagation()
                        void copyCode(c)
                      }}
                    />
                  }
                />
              ))}
            </StackList>
          ) : (
            <EmptyState
              icon="confirmation_number"
              title="还没有邀请码"
              description="生成邀请码后发给新用户；在「邀请码注册」策略下，注册时必须填写有效邀请码。"
              action={
                <Button variant="filled" icon="add" onClick={openGenerate}>
                  生成邀请码
                </Button>
              }
            />
          )}
        </div>
      </div>

      {/* 编辑默认额度 */}
      <Modal
        open={!!quotaEdit}
        title={quotaEdit === 'qa' ? '编辑新组织默认问答额度' : '编辑新组织默认文档额度'}
        icon={quotaEdit === 'qa' ? 'tune' : 'description'}
        onClose={() => setQuotaEdit(null)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setQuotaEdit(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveQuotaEdit}>
              保存额度
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label={quotaEdit === 'qa' ? '默认问答额度（次）' : '默认文档额度（篇）'}
          type="number"
          value={quotaValue}
          onValueChange={(v) => {
            setQuotaValue(v)
            setQuotaError('')
          }}
          error={!!quotaError}
          errorText={quotaError || undefined}
          supportingText={quotaError ? undefined : '只影响之后新注册的组织，不会修改已有组织'}
          autoFocus
          required
        />
        <div className="modal-note">保存策略后，新组织将获得该默认额度；已有组织可在「组织与套餐」中单独调整。</div>
      </Modal>

      {/* 生成邀请码 */}
      <Modal
        open={generateOpen}
        title="生成邀请码"
        icon="confirmation_number"
        onClose={() => setGenerateOpen(false)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setGenerateOpen(false)}>
              取消
            </Button>
            <Button variant="filled" icon="add" onClick={generate}>
              生成邀请码
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <TextField
            variant="outlined"
            label="可用次数"
            type="number"
            value={maxUses}
            onValueChange={(v) => {
              setMaxUses(v)
              setGenErrors((e) => ({ ...e, uses: undefined }))
            }}
            error={!!genErrors.uses}
            errorText={genErrors.uses || undefined}
            supportingText={genErrors.uses ? undefined : '同一个邀请码最多可被注册使用几次'}
            autoFocus
            required
          />
          <TextField
            variant="outlined"
            label="附带问答额度（次）"
            type="number"
            value={bonusQa}
            onValueChange={(v) => {
              setBonusQa(v)
              setGenErrors((e) => ({ ...e, bonus: undefined }))
            }}
            error={!!genErrors.bonus}
            errorText={genErrors.bonus || undefined}
            supportingText={genErrors.bonus ? undefined : '注册成功后叠加在默认额度之上，0 表示不附带'}
          />
          <div className="span-2">
            <TextField
              variant="outlined"
              label="有效期（可选）"
              leadingIcon="event"
              type="date"
              value={expires}
              onValueChange={(v) => {
                setExpires(v)
                setGenErrors((e) => ({ ...e, expires: undefined }))
              }}
              error={!!genErrors.expires}
              errorText={genErrors.expires || undefined}
              supportingText={genErrors.expires ? undefined : '留空表示长期有效'}
            />
          </div>
        </div>
        <div className="modal-note">
          系统会自动生成 8 位大写字母与数字组合的邀请码（不含易混淆的 0/O、1/I），生成后自动复制到剪贴板。
        </div>
      </Modal>

      {/* 邀请码详情 */}
      <Modal
        open={!!detail}
        title={detail?.code ?? '邀请码'}
        icon="confirmation_number"
        onClose={() => setDetailId(null)}
        size="md"
        actions={
          detail ? (
            <>
              <Button variant="text" className="btn-danger-text" onClick={() => setDeleteTarget(detail)}>
                删除
              </Button>
              <span className="grow" />
              <Button variant="outlined" icon="content_copy" onClick={() => void copyCode(detail)}>
                复制邀请码
              </Button>
              <Button
                variant="outlined"
                disabled={detail.usedCount >= detail.maxUses}
                onClick={() => toggleInvite(detail)}
              >
                {detail.enabled ? '停用' : '启用'}
              </Button>
              <Button variant="filled" onClick={() => setDetailId(null)}>
                关闭
              </Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <>
            <div className="h-row wrap">
              <Chip
                icon={inviteStatus(detail) === 'valid' ? 'check_circle' : inviteStatus(detail) === 'disabled' ? 'block' : 'schedule'}
                error={inviteStatus(detail) === 'disabled'}
              >
                {inviteStatus(detail) === 'valid' ? '有效' : inviteStatus(detail) === 'used' ? '已用尽' : inviteStatus(detail) === 'disabled' ? '已停用' : '已过期'}
              </Chip>
              <Chip icon="bolt">附带 +{fmtInt(detail.bonusQa)} 次</Chip>
            </div>
            <div className="detail-grid">
              <span className="detail-key">已用 / 上限</span>
              <span className="detail-val">
                {detail.usedCount} / {detail.maxUses} 次
              </span>
              <span className="detail-key">附带问答额度</span>
              <span className="detail-val">+{fmtInt(detail.bonusQa)} 次（注册成功后叠加）</span>
              <span className="detail-key">有效期</span>
              <span className="detail-val">{detail.expiresAt ? `${detail.expiresAt} 到期` : '长期有效'}</span>
              <span className="detail-key">创建时间</span>
              <span className="detail-val">{formatDate(detail.createdAt)}</span>
            </div>
            <div className="modal-note">
              在「邀请码注册」策略下，新用户注册时必须填写有效邀请码；邀请码用尽、停用或过期后会被拒绝，并给出对应提示。
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `删除邀请码 ${deleteTarget.code}？` : '删除邀请码'}
        message={
          deleteTarget
            ? `删除后该邀请码立即失效${deleteTarget.usedCount > 0 ? `；已有 ${deleteTarget.usedCount} 次使用记录不受影响` : ''}。此操作无法撤销。`
            : ''
        }
        confirmLabel="删除邀请码"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
