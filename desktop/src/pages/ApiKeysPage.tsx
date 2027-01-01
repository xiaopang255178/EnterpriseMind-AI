import { useState } from 'react'
import { useStore } from '../store'
import { apiKeyScopeLabel, apiKeySupporting, copyText, fmtInt, monthlyLimits, randomCode, relativeTime, uid } from '../lib'
import type { ApiKeyRecord } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chevron,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  FilledCard,
  FilterChip,
  ListRow,
  Modal,
  Page,
  StackList,
  TextField,
} from '../components/ui'

export function ApiKeysPage() {
  const { state, mutate, notify } = useStore()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [prefix, setPrefix] = useState<'em_live' | 'em_test'>('em_live')
  const [scopeAllKbs, setScopeAllKbs] = useState(true)
  const [kbIds, setKbIds] = useState<string[]>([])
  const [nameError, setNameError] = useState('')
  const [scopeError, setScopeError] = useState('')
  const [revealed, setRevealed] = useState<{ secret: string; masked: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ApiKeyRecord | null>(null)

  const detail = state.apiKeys.find((k) => k.id === detailId) ?? null
  const limits = monthlyLimits(state)

  const openCreate = () => {
    setCreateOpen(true)
    setName('')
    setPrefix('em_live')
    setScopeAllKbs(true)
    setKbIds([])
    setNameError('')
    setScopeError('')
  }

  const createKey = () => {
    const clean = name.trim()
    let ok = true
    if (!clean) {
      setNameError('请为密钥起一个用途名称')
      ok = false
    }
    if (!scopeAllKbs && kbIds.length === 0) {
      setScopeError('请选择至少一个可读知识库，或选择「全部知识库」')
      ok = false
    }
    if (limits.keysLimit !== null && limits.keysUsed >= limits.keysLimit) {
      notify('API 密钥数量已达当前套餐上限，请升级套餐或删除不再使用的密钥', { tone: 'error' })
      return
    }
    if (!ok) return

    const secret = `${prefix}_${randomCode(28)}`
    const last4 = secret.slice(-4)
    const record: ApiKeyRecord = {
      id: uid('key'),
      name: clean,
      prefix,
      last4,
      kbIds: scopeAllKbs ? null : [...kbIds],
      enabled: true,
      createdAt: Date.now(),
      lastUsedAt: null,
    }
    mutate((d) => {
      d.apiKeys.unshift(record)
    })
    setCreateOpen(false)
    setRevealed({ secret, masked: `${prefix}_••••${last4}` })
    notify('已创建新的 API 密钥')
  }

  const copySecret = async () => {
    if (!revealed) return
    const ok = await copyText(revealed.secret)
    notify(ok ? '完整密钥已复制到剪贴板' : '复制失败，请手动选择密钥文本复制', ok ? undefined : { tone: 'error' })
  }

  const toggleEnabled = (key: ApiKeyRecord) => {
    const next = !key.enabled
    mutate((d) => {
      const k = d.apiKeys.find((x) => x.id === key.id)
      if (k) k.enabled = next
    })
    notify(next ? `已启用密钥 ${key.prefix}_••••${key.last4}` : `已停用密钥 ${key.prefix}_••••${key.last4}，后续调用将立即被拒绝`)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    mutate((d) => {
      d.apiKeys = d.apiKeys.filter((k) => k.id !== target.id)
    })
    setDeleteTarget(null)
    setDetailId(null)
    notify(`已删除密钥 ${target.prefix}_••••${target.last4}；使用该密钥的系统将无法继续调用`)
  }

  return (
    <Page title="API 密钥" actions={<WorkspaceBell />}>
      <FilledCard
        className="info-card"
        title="用 API 密钥接入企业自有系统"
        body="调用 /api/v1/qa/ask 等接口；密钥只在创建时完整显示一次，列表只显示前缀与掩码。"
      />

      <div className="h-row gap-12">
        <h2 className="section-heading sh-md flex-none">我的密钥</h2>
        <Button variant="filled" icon="add" grow onClick={openCreate}>
          新建密钥
        </Button>
      </div>

      {state.apiKeys.length > 0 ? (
        <StackList>
          {state.apiKeys.map((key) => (
            <ListRow
              key={key.id}
              icon="key"
              iconTone={key.enabled ? 'primary' : 'plain'}
              title={`${key.prefix}_••••${key.last4}`}
              subtitle={apiKeySupporting(state, key)}
              onClick={() => setDetailId(key.id)}
              trailing={<Chevron />}
            />
          ))}
        </StackList>
      ) : (
        <EmptyState
          icon="vpn_key"
          title="还没有 API 密钥"
          description="创建密钥后，企业自有系统就可以调用问答、检索与会话接口；完整密钥只在创建时显示一次。"
          action={
            <Button variant="filled" icon="add" onClick={openCreate}>
              新建密钥
            </Button>
          }
        />
      )}

      <ChipGroup>
        <Chip icon="api">本月 API 调用 {fmtInt(state.due.apiCalls)} 次</Chip>
        <Chip icon="speed">限流 {fmtInt(state.due.rateLimit)} 次 / 分</Chip>
      </ChipGroup>

      <p className="hint-text">密钥仅显示前缀与后 4 位；可读知识库决定该密钥能检索的范围，遵循组织与知识库两级权限隔离。</p>

      {/* 新建密钥 */}
      <Modal
        open={createOpen}
        title="新建 API 密钥"
        icon="vpn_key"
        onClose={() => setCreateOpen(false)}
        size="lg"
        actions={
          <>
            <Button variant="text" onClick={() => setCreateOpen(false)}>
              取消
            </Button>
            <Button variant="filled" icon="key" onClick={createKey}>
              生成密钥
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="用途名称"
          leadingIcon="label"
          value={name}
          onValueChange={(v) => {
            setName(v)
            setNameError('')
          }}
          error={!!nameError}
          errorText={nameError || undefined}
          supportingText={nameError ? undefined : '例如：生产环境集成、数据同步服务、测试沙箱'}
          maxLength={30}
          autoFocus
          required
        />
        <div className="form-stack">
          <span className="field-label">密钥环境</span>
          <ChipGroup>
            <FilterChip label="生产环境（em_live）" selected={prefix === 'em_live'} onClick={() => setPrefix('em_live')} />
            <FilterChip label="测试环境（em_test）" selected={prefix === 'em_test'} onClick={() => setPrefix('em_test')} />
          </ChipGroup>
        </div>
        <div className="form-stack">
          <span className="field-label">可读知识库</span>
          <ChipGroup>
            <FilterChip
              label="全部知识库"
              selected={scopeAllKbs}
              onClick={() => {
                setScopeAllKbs(true)
                setScopeError('')
              }}
            />
            {state.kbs.map((kb) => (
              <FilterChip
                key={kb.id}
                label={kb.name}
                selected={!scopeAllKbs && kbIds.includes(kb.id)}
                onClick={() => {
                  setScopeAllKbs(false)
                  setKbIds((prev) => (prev.includes(kb.id) ? prev.filter((id) => id !== kb.id) : [...prev, kb.id]))
                  setScopeError('')
                }}
              />
            ))}
          </ChipGroup>
          {scopeError ? <span className="field-error-text">{scopeError}</span> : null}
          <span className="hint-text">
            {scopeAllKbs ? '该密钥可检索当前及后续新建的全部知识库。' : '仅可检索所选知识库，未选中的知识库不会返回任何片段。'}
          </span>
        </div>
        <div className="modal-note">
          当前套餐的密钥额度：{fmtInt(limits.keysUsed)} / {limits.keysLimit === null ? '不限' : fmtInt(limits.keysLimit)} 个。生成后完整密钥只显示一次。
        </div>
      </Modal>

      {/* 一次性展示完整密钥 */}
      <Modal
        open={!!revealed}
        title="密钥已创建"
        icon="key"
        onClose={() => setRevealed(null)}
        size="md"
        actions={
          <>
            <Button variant="outlined" icon="content_copy" onClick={copySecret}>
              复制密钥
            </Button>
            <Button variant="filled" onClick={() => setRevealed(null)}>
              我已保存，关闭
            </Button>
          </>
        }
      >
        {revealed ? (
          <>
            <div className="modal-note is-primary">
              完整密钥只显示这一次。关闭后列表只显示前缀与掩码（{revealed.masked}），无法再次查看或找回。
            </div>
            <div className="secret-box">
              <code>{revealed.secret}</code>
              <Button variant="tonal" icon="content_copy" onClick={copySecret}>
                复制
              </Button>
            </div>
            <div className="modal-note">
              请将它保存在团队的密钥管理系统中，不要写入公开仓库或前端代码；如怀疑泄露，请立即停用并重新创建。
            </div>
          </>
        ) : null}
      </Modal>

      {/* 密钥详情 */}
      <Modal
        open={!!detail}
        title={detail ? `${detail.prefix}_••••${detail.last4}` : 'API 密钥'}
        icon="key"
        onClose={() => setDetailId(null)}
        size="md"
        actions={
          detail ? (
            <>
              <Button
                variant="text"
                className="btn-danger-text"
                onClick={() => {
                  setDeleteTarget(detail)
                }}
              >
                删除密钥
              </Button>
              <span className="grow" />
              <Button variant="outlined" onClick={() => toggleEnabled(detail)}>
                {detail.enabled ? '停用密钥' : '启用密钥'}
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
              {detail.enabled ? (
                <Chip icon="check_circle">已启用</Chip>
              ) : (
                <Chip icon="block" error>
                  已停用
                </Chip>
              )}
              <Chip icon="label">{detail.name}</Chip>
              <Chip icon="api">{detail.prefix === 'em_live' ? '生产环境' : '测试环境'}</Chip>
            </div>
            <div className="detail-grid">
              <span className="detail-key">密钥掩码</span>
              <span className="detail-val mono">{`${detail.prefix}_••••${detail.last4}`}</span>
              <span className="detail-key">可读知识库</span>
              <span className="detail-val">{apiKeyScopeLabel(state, detail.kbIds)}</span>
              <span className="detail-key">创建时间</span>
              <span className="detail-val">{new Date(detail.createdAt).toLocaleString('zh-CN', { hour12: false })}</span>
              <span className="detail-key">最近使用</span>
              <span className="detail-val">{detail.lastUsedAt ? relativeTime(detail.lastUsedAt) : '从未使用'}</span>
            </div>
            <div className="modal-note">完整密钥只在创建时完整显示一次，目前无法再次查看。若密钥泄露，请删除并重新创建。</div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除这个 API 密钥？"
        message={
          deleteTarget
            ? `删除后，使用 ${deleteTarget.prefix}_••••${deleteTarget.last4} 的外部系统将立即无法调用接口，且无法恢复。`
            : ''
        }
        confirmLabel="删除密钥"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
