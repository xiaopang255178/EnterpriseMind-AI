import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { addDays, isoDate, REDEEM_LABELS, REDEEM_SHORT } from '../../seed'
import {
  copyText,
  downloadCsv,
  formatDate,
  redeemCodeString,
  redeemStatus,
  redeemSupporting,
  uid,
} from '../../lib'
import type { RedeemCode, RedeemType } from '../../types'
import { AdminAccountButton } from '../../components/Notifications'
import {
  Button,
  Chip,
  ConfirmDialog,
  EmptyState,
  ListRow,
  Modal,
  Page,
  StackList,
  TextField,
} from '../../components/ui'

const BENEFIT_OPTIONS: Array<{ type: RedeemType; title: string; desc: string }> = [
  { type: 'team7', title: '团队版 7 天体验', desc: '到期日顺延 7 天，额度按日折算' },
  { type: 'qa200', title: '问答额度 +200 次', desc: '本月额度立即增加 200 次' },
  { type: 'source2', title: '数据源 +2 个', desc: '团队版上限内增加 2 个数据源连接' },
  { type: 'pro7', title: '专业版 7 天体验', desc: '到期日顺延 7 天，额度按日折算' },
]

export function AdminCodesPage() {
  const { state, mutate, notify } = useStore()
  const today = isoDate(new Date())
  const [type, setType] = useState<RedeemType>('team7')
  const [quantity, setQuantity] = useState('10')
  const [expires, setExpires] = useState(addDays(today, 30))
  const [editField, setEditField] = useState<'type' | 'quantity' | 'expires' | null>(null)
  const [qtyDraft, setQtyDraft] = useState('')
  const [expiresDraft, setExpiresDraft] = useState('')
  const [typeDraft, setTypeDraft] = useState<RedeemType>('team7')
  const [fieldError, setFieldError] = useState('')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RedeemCode | null>(null)
  const [generating, setGenerating] = useState(false)

  const sorted = useMemo(() => [...state.redeemCodes].sort((a, b) => b.createdAt - a.createdAt), [state.redeemCodes])
  const detail = sorted.find((c) => c.id === detailId) ?? null

  const openType = () => {
    setTypeDraft(type)
    setFieldError('')
    setEditField('type')
  }
  const openQuantity = () => {
    setQtyDraft(quantity)
    setFieldError('')
    setEditField('quantity')
  }
  const openExpires = () => {
    setExpiresDraft(expires)
    setFieldError('')
    setEditField('expires')
  }

  const saveField = () => {
    if (editField === 'type') {
      setType(typeDraft)
      setEditField(null)
      return
    }
    if (editField === 'quantity') {
      const n = Number(qtyDraft)
      if (!qtyDraft.trim() || !Number.isInteger(n) || n < 1 || n > 100) {
        setFieldError('数量需为 1–100 之间的整数')
        return
      }
      setQuantity(String(n))
      setEditField(null)
      return
    }
    if (editField === 'expires') {
      if (!expiresDraft) {
        setFieldError('请选择有效期')
        return
      }
      if (expiresDraft < today) {
        setFieldError(`有效期不能早于今天（${today}）`)
        return
      }
      setExpires(expiresDraft)
      setEditField(null)
    }
  }

  const generateAndExport = () => {
    if (generating) return
    const n = Number(quantity)
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      setFieldError('数量需为 1–100 之间的整数')
      setEditField('quantity')
      setQtyDraft(quantity)
      return
    }
    if (!expires || expires < today) {
      setFieldError(`有效期不能早于今天（${today}）`)
      setEditField('expires')
      setExpiresDraft(expires)
      return
    }
    setGenerating(true)
    const now = Date.now()
    const newCodes: RedeemCode[] = []
    const used = new Set(state.redeemCodes.map((c) => c.code.toUpperCase()))
    for (let i = 0; i < n; i++) {
      let code = redeemCodeString()
      let guard = 0
      while (used.has(code) && guard < 20) {
        code = redeemCodeString()
        guard++
      }
      used.add(code)
      newCodes.push({
        id: uid('rc'),
        code,
        type,
        maxUses: 1,
        usedCount: 0,
        enabled: true,
        expiresAt: expires,
        createdAt: now + (n - i),
      })
    }
    mutate((d) => {
      d.redeemCodes.unshift(...newCodes)
    })
    downloadCsv(`enterprisemind-redeem-codes-${today}.csv`, [
      ['兑换码', '面额', '有效期', '生成时间'],
      ...newCodes.map((c) => [c.code, REDEEM_LABELS[c.type], c.expiresAt, new Date(c.createdAt).toLocaleString('zh-CN', { hour12: false })]),
    ])
    window.setTimeout(() => setGenerating(false), 500)
    notify(`已生成 ${n} 张「${REDEEM_LABELS[type]}」兑换码并导出 CSV；用户可在「兑换」页使用`)
  }

  const copyCode = async (c: RedeemCode) => {
    const ok = await copyText(c.code)
    notify(ok ? `兑换码 ${c.code} 已复制` : '复制失败，请手动选择兑换码复制', ok ? undefined : { tone: 'error' })
  }

  const toggleCode = (c: RedeemCode) => {
    const next = !c.enabled
    mutate((d) => {
      const target = d.redeemCodes.find((x) => x.id === c.id)
      if (target) target.enabled = next
    })
    notify(next ? `已启用兑换码 ${c.code}` : `已停用兑换码 ${c.code}，用户兑换时会被拒绝`)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    mutate((d) => {
      d.redeemCodes = d.redeemCodes.filter((c) => c.id !== target.id)
    })
    setDeleteTarget(null)
    setDetailId(null)
    notify(`已删除兑换码 ${target.code}，该码将无法再被兑换`)
  }

  return (
    <Page title="兑换码管理" actions={<AdminAccountButton />}>
      <div className="codes-layout">
        <h2 className="section-heading sh-md">生成兑换码</h2>
        <h2 className="section-heading sh-md">最近生成的兑换码</h2>

        {/* 左列：生成表单 */}
        <div className="v-col">
          <StackList>
            <ListRow
              icon="card_giftcard"
              title="面额"
              subtitle={REDEEM_LABELS[type]}
              onClick={openType}
            />
            <ListRow
              icon="tag"
              title="数量"
              subtitle={`${quantity || '—'} 张`}
              onClick={openQuantity}
            />
            <ListRow
              icon="event"
              title="有效期"
              subtitle={expires || '—'}
              onClick={openExpires}
            />
          </StackList>

          <div className="h-row">
            <Button variant="filled" icon="download" disabled={generating} onClick={generateAndExport}>
              {generating ? '生成中…' : '生成并导出 CSV'}
            </Button>
            <span className="hint-text">导出列：兑换码、面额、有效期、生成时间</span>
          </div>

          <p className="hint-text">
            生成的兑换码会立即进入「兑换」页的可核销列表。每张兑换码限用 1 次，用户兑换成功后自动核销；已停用或过期的兑换码无法被兑换。
          </p>
        </div>

        {/* 右列：最近生成的兑换码 */}
        <div>
          {sorted.length > 0 ? (
            <StackList>
              {sorted.map((c) => (
                <ListRow
                  key={c.id}
                  icon="redeem"
                  iconTone={redeemStatus(c) === 'valid' ? 'primary' : 'plain'}
                  title={c.code}
                  subtitle={redeemSupporting(c)}
                  onClick={() => setDetailId(c.id)}
                />
              ))}
            </StackList>
          ) : (
            <EmptyState
              icon="redeem"
              title="还没有兑换码"
              description="在左侧选择面额、数量与有效期，点击「生成并导出 CSV」即可批量生成并下载。"
              action={
                <Button variant="outlined" icon="card_giftcard" onClick={openType}>
                  选择面额
                </Button>
              }
            />
          )}
        </div>
      </div>

      {/* 面额 */}
      <Modal
        open={editField === 'type'}
        title="选择兑换码面额"
        icon="card_giftcard"
        onClose={() => setEditField(null)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setEditField(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveField}>
              确定面额
            </Button>
          </>
        }
      >
        <StackList>
          {BENEFIT_OPTIONS.map((opt) => (
            <ListRow
              key={opt.type}
              icon={opt.type === 'team7' || opt.type === 'pro7' ? 'card_giftcard' : opt.type === 'qa200' ? 'bolt' : 'database'}
              title={opt.title}
              subtitle={opt.desc}
              selected={typeDraft === opt.type}
              onClick={() => setTypeDraft(opt.type)}
              trailing={typeDraft === opt.type ? <span className="material-symbols-rounded primary-text" aria-hidden="true">check_circle</span> : undefined}
            />
          ))}
        </StackList>
        <div className="modal-note">面额决定用户兑换成功后获得的具体权益；兑换码被核销后权益立即生效。</div>
      </Modal>

      {/* 数量 */}
      <Modal
        open={editField === 'quantity'}
        title="设置生成数量"
        icon="tag"
        onClose={() => setEditField(null)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setEditField(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveField}>
              确定数量
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="数量（张）"
          leadingIcon="tag"
          type="number"
          value={qtyDraft}
          onValueChange={(v) => {
            setQtyDraft(v)
            setFieldError('')
          }}
          error={!!fieldError}
          errorText={fieldError || undefined}
          supportingText={fieldError ? undefined : '单次最多生成 100 张；每张兑换码限用 1 次'}
          autoFocus
          required
        />
        <div className="modal-note">生成后会立即下载 CSV 文件，兑换码同时出现在右侧「最近生成的兑换码」列表。</div>
      </Modal>

      {/* 有效期 */}
      <Modal
        open={editField === 'expires'}
        title="设置有效期"
        icon="event"
        onClose={() => setEditField(null)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setEditField(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveField}>
              确定有效期
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="有效期至"
          leadingIcon="event"
          type="date"
          value={expiresDraft}
          onValueChange={(v) => {
            setExpiresDraft(v)
            setFieldError('')
          }}
          error={!!fieldError}
          errorText={fieldError || undefined}
          supportingText={fieldError ? undefined : '到期后用户将无法兑换，已兑换的权益不受影响'}
          autoFocus
          required
        />
        <div className="modal-note">今天为 {today}；可选择今天及之后的日期。</div>
      </Modal>

      {/* 兑换码详情 */}
      <Modal
        open={!!detail}
        title={detail?.code ?? '兑换码'}
        icon="redeem"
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
                复制
              </Button>
              <Button
                variant="outlined"
                disabled={detail.usedCount >= detail.maxUses}
                onClick={() => toggleCode(detail)}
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
                icon={redeemStatus(detail) === 'valid' ? 'check_circle' : redeemStatus(detail) === 'disabled' ? 'block' : 'schedule'}
                error={redeemStatus(detail) === 'disabled'}
              >
                {redeemStatus(detail) === 'valid' ? '有效' : redeemStatus(detail) === 'used' ? '已核销' : redeemStatus(detail) === 'disabled' ? '已停用' : '已过期'}
              </Chip>
              <Chip icon="card_giftcard">{REDEEM_LABELS[detail.type]}</Chip>
            </div>
            <div className="detail-grid">
              <span className="detail-key">面额</span>
              <span className="detail-val">
                {REDEEM_LABELS[detail.type]}（{REDEEM_SHORT[detail.type]}）
              </span>
              <span className="detail-key">已用 / 上限</span>
              <span className="detail-val">
                {detail.usedCount} / {detail.maxUses} 次
              </span>
              <span className="detail-key">有效期</span>
              <span className="detail-val">{detail.expiresAt} 到期</span>
              <span className="detail-key">生成时间</span>
              <span className="detail-val">{formatDate(detail.createdAt)}</span>
            </div>
            <div className="modal-note">
              每张兑换码限用 1 次；用户兑换成功后会自动核销并立即生效。已核销的兑换码不能停用或重新启用。
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `删除兑换码 ${deleteTarget.code}？` : '删除兑换码'}
        message={
          deleteTarget
            ? deleteTarget.usedCount > 0
              ? '该兑换码已经被核销，删除后仅移除记录，不影响用户已获得的权益。'
              : '删除后该兑换码立即失效且无法恢复，用户输入时将提示兑换码不存在。'
            : ''
        }
        confirmLabel="删除兑换码"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
