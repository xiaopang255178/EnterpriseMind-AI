import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { CONNECTOR_TYPES } from '../seed'
import { isValidHttpUrl, kbOptionLabel, sourceSupporting, uid } from '../lib'
import type { DataSource } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chevron,
  Chip,
  ChipGroup,
  ConfirmDialog,
  FilledCard,
  FilterChip,
  Icon,
  IconButton,
  ListRow,
  Modal,
  Page,
  StackList,
  TextField,
} from '../components/ui'

type FormMode = 'add' | 'edit' | 'retry'

interface SourceForm {
  mode: FormMode
  sourceId?: string
  kind: string
  icon: string
  name: string
  endpoint: string
  credentialHint: string
  kbIds: string[]
  docs: number
}

export function SourcesPage() {
  const { state, mutate, notify } = useStore()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [form, setForm] = useState<SourceForm | null>(null)
  const [name, setName] = useState('')
  const [endpoint, setEndpoint] = useState('')
  const [credential, setCredential] = useState('')
  const [kbIds, setKbIds] = useState<string[]>([])
  const [nameError, setNameError] = useState('')
  const [endpointError, setEndpointError] = useState('')
  const [credError, setCredError] = useState('')
  const [kbError, setKbError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<DataSource | null>(null)
  const [syncingId, setSyncingId] = useState<string | null>(null)

  const detail = state.sources.find((s) => s.id === detailId) ?? null
  const connected = state.sources.filter((s) => s.status === 'connected').length
  const failed = state.sources.filter((s) => s.status === 'failed').length
  const avgSeconds = useMemo(() => {
    if (state.sources.length === 0) return 0
    return Math.round((state.sources.reduce((n, s) => n + s.syncSeconds, 0) / state.sources.length) * 10) / 10
  }, [state.sources])

  const openAdd = () => {
    setForm({ mode: 'add', kind: CONNECTOR_TYPES[0].kind, icon: CONNECTOR_TYPES[0].icon, name: '', endpoint: '', credentialHint: '', kbIds: [], docs: 0 })
    setName('')
    setEndpoint('')
    setCredential('')
    setKbIds(state.kbs[0] ? [state.kbs[0].id] : [])
    clearErrors()
  }

  const openEdit = (src: DataSource, mode: FormMode = 'edit') => {
    setForm({ mode, sourceId: src.id, kind: src.kind, icon: src.icon, name: src.name, endpoint: src.endpoint, credentialHint: src.credentialHint, kbIds: [...src.kbIds], docs: src.docs })
    setName(src.name)
    setEndpoint(src.endpoint)
    setCredential('')
    setKbIds([...src.kbIds])
    clearErrors()
  }

  const clearErrors = () => {
    setNameError('')
    setEndpointError('')
    setCredError('')
    setKbError('')
  }

  const selectKind = (kind: string) => {
    const def = CONNECTOR_TYPES.find((c) => c.kind === kind)
    if (!def || !form) return
    setForm({ ...form, kind: def.kind, icon: def.icon })
  }

  const saveForm = () => {
    if (!form) return
    clearErrors()
    let ok = true
    const cleanName = name.trim()
    const cleanEndpoint = endpoint.trim()
    const cleanCred = credential.trim()
    if (!cleanName) {
      setNameError('请输入数据源名称')
      ok = false
    }
    if (!cleanEndpoint || !isValidHttpUrl(cleanEndpoint)) {
      setEndpointError('请输入以 http:// 或 https:// 开头的有效服务地址')
      ok = false
    }
    if ((form.mode === 'add' || form.mode === 'retry') && !cleanCred) {
      setCredError(form.mode === 'retry' ? '请输入更新后的访问凭据' : '请输入访问凭据（令牌或密钥）')
      ok = false
    }
    if (kbIds.length === 0) {
      setKbError('请至少关联一个知识库')
      ok = false
    }
    if (!ok) return

    const last4 = (cleanCred || 'xxxx').slice(-4).toUpperCase()
    if (form.mode === 'add') {
      const newId = uid('src')
      mutate((d) => {
        const src: DataSource = {
          id: newId,
          name: cleanName,
          kind: form.kind,
          icon: form.icon,
          endpoint: cleanEndpoint,
          credentialHint: `访问凭据 ••••${last4}`,
          kbIds: [...kbIds],
          docs: 0,
          status: 'connected',
          lastSyncLabel: '刚刚',
          lastSyncAt: Date.now(),
          syncSeconds: 1.0,
        }
        d.sources.push(src)
        d.stats.sources += 1
        d.kbs.forEach((k) => {
          if (kbIds.includes(k.id)) k.sources += 1
        })
      })
      notify(`已添加数据源「${cleanName}」；仅保存连接信息与向量索引，不保存原文`)
      setForm(null)
      return
    }

    const targetId = form.sourceId
    if (!targetId) return
    const retry = form.mode === 'retry'
    mutate((d) => {
      const src = d.sources.find((s) => s.id === targetId)
      if (!src) return
      const prevKbIds = [...src.kbIds]
      src.name = cleanName
      src.endpoint = cleanEndpoint
      if (cleanCred) src.credentialHint = `访问凭据 ••••${last4}`
      src.kbIds = [...kbIds]
      if (retry) {
        src.status = 'connected'
        src.error = undefined
        src.icon = CONNECTOR_TYPES.find((c) => c.kind === src.kind)?.icon ?? 'description'
        src.lastSyncLabel = '刚刚'
        src.lastSyncAt = Date.now()
      }
      if (prevKbIds.join(',') !== kbIds.join(',')) {
        d.kbs.forEach((k) => {
          if (prevKbIds.includes(k.id) && !kbIds.includes(k.id)) k.sources = Math.max(0, k.sources - 1)
          if (!prevKbIds.includes(k.id) && kbIds.includes(k.id)) k.sources += 1
        })
      }
    })
    notify(retry ? `凭据已更新，「${cleanName}」同步成功，索引已恢复` : `已保存数据源「${cleanName}」`)
    setForm(null)
  }

  const syncNow = (src: DataSource) => {
    if (syncingId) return
    setSyncingId(src.id)
    window.setTimeout(() => {
      mutate((d) => {
        const s = d.sources.find((x) => x.id === src.id)
        if (s) {
          s.lastSyncLabel = '刚刚'
          s.lastSyncAt = Date.now()
        }
      })
      setSyncingId(null)
      notify(`「${src.name}」同步完成，索引已是最新`)
    }, 850)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    mutate((d) => {
      d.sources = d.sources.filter((s) => s.id !== target.id)
      d.docs = d.docs.filter((doc) => doc.sourceId !== target.id)
      d.kbs.forEach((k) => {
        if (target.kbIds.includes(k.id)) k.sources = Math.max(0, k.sources - 1)
      })
      d.stats.sources = Math.max(0, d.stats.sources - 1)
    })
    setDeleteTarget(null)
    setDetailId(null)
    notify(`已删除数据源「${target.name}」；远程服务器中的原文不受影响`)
  }

  const modalTitle = form?.mode === 'add' ? '添加数据源' : form?.mode === 'retry' ? '更新凭据并重试' : '编辑数据源连接'
  const modalIcon = form?.mode === 'add' ? 'add_link' : form?.mode === 'retry' ? 'sync_problem' : 'edit'

  return (
    <Page title="文档管理" actions={<WorkspaceBell />}>
      <FilledCard
        title="文档不落本平台"
        body="只保存数据源连接信息与向量索引；问答时从你的服务器按需读取原文，不复制、不留存原始文件。"
        className="info-card"
      />

      <div className="h-row gap-12">
        <h2 className="section-heading sh-md flex-none">数据源连接器</h2>
        <Button variant="filled" icon="add" grow onClick={openAdd}>
          添加数据源
        </Button>
      </div>

      {state.sources.length > 0 ? (
        <StackList>
          {state.sources.map((src) =>
            src.status === 'failed' ? (
              <ListRow
                key={src.id}
                icon={src.icon || 'sync_problem'}
                iconTone="error"
                title={src.name}
                subtitle={sourceSupporting(src)}
                subtitleTone="error"
                onClick={() => setDetailId(src.id)}
                trailingAction={
                  <IconButton
                    icon="refresh"
                    label={`重试同步 ${src.name}`}
                    size="s"
                    onClick={(e) => {
                      e.stopPropagation()
                      openEdit(src, 'retry')
                    }}
                  />
                }
              />
            ) : (
              <ListRow
                key={src.id}
                icon={src.icon}
                title={src.name}
                subtitle={sourceSupporting(src)}
                onClick={() => setDetailId(src.id)}
                trailing={<Chevron />}
              />
            ),
          )}
        </StackList>
      ) : (
        <div className="empty-state">
          <span className="empty-icon"><Icon name="database" size={32} /></span>
          <div className="empty-title">还没有数据源连接</div>
          <div className="empty-desc">添加阿里云 OSS、飞书云文档、Notion、WebDAV 或 HTTP 接口。平台不会上传或保存原文，只建立连接与向量索引。</div>
          <div className="empty-action">
            <Button variant="filled" icon="add" onClick={openAdd}>
              添加数据源
            </Button>
          </div>
        </div>
      )}

      <p className="hint-text">
        已连接 {connected} · 同步失败 {failed} · 平均同步耗时 {avgSeconds.toFixed(1)}s
      </p>

      {/* 数据源详情 */}
      <Modal
        open={!!detail}
        title={detail?.name ?? '数据源连接'}
        icon={detail?.icon ?? 'database'}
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
                删除连接
              </Button>
              <span className="grow" />
              <Button
                variant="outlined"
                icon="edit"
                onClick={() => {
                  openEdit(detail, 'edit')
                  setDetailId(null)
                }}
              >
                编辑连接
              </Button>
              {detail.status === 'failed' ? (
                <Button
                  variant="filled"
                  icon="vpn_key"
                  onClick={() => {
                    openEdit(detail, 'retry')
                    setDetailId(null)
                  }}
                >
                  更新凭据并重试
                </Button>
              ) : (
                <Button variant="filled" icon="sync" disabled={syncingId === detail.id} onClick={() => syncNow(detail)}>
                  {syncingId === detail.id ? '同步中…' : '立即同步'}
                </Button>
              )}
            </>
          ) : null
        }
      >
        {detail ? (
          <>
            <div className="h-row wrap">
              {detail.status === 'failed' ? (
                <Chip icon="error" error>
                  同步失败
                </Chip>
              ) : (
                <Chip icon="check_circle">已连接</Chip>
              )}
              <Chip icon="category">{detail.kind}</Chip>
              <Chip icon="description">文档 {detail.docs}</Chip>
            </div>
            {detail.status === 'failed' ? (
              <div className="modal-note is-error">
                同步失败：{detail.error ?? '连接异常'}。请更新访问凭据后重试；已建立的索引仍可用于问答，但会标注「源端读取失败」。
              </div>
            ) : null}
            <div className="detail-grid">
              <span className="detail-key">服务地址</span>
              <span className="detail-val mono">{detail.endpoint}</span>
              <span className="detail-key">访问凭据</span>
              <span className="detail-val">{detail.credentialHint}</span>
              <span className="detail-key">关联知识库</span>
              <span className="detail-val">
                {detail.kbIds.length > 0 ? detail.kbIds.map((id) => kbOptionLabel(id, state)).join('、') : '未关联'}
              </span>
              <span className="detail-key">最近同步</span>
              <span className="detail-val">
                {detail.status === 'failed' ? '同步失败，等待重试' : detail.lastSyncLabel}
              </span>
              <span className="detail-key">存储范围</span>
              <span className="detail-val">仅连接信息与向量索引（不保存原文）</span>
            </div>
            <div className="modal-note">
              问答命中该数据源的文档时，平台会通过此连接按需读取原文片段；读取失败时只展示索引摘要。
            </div>
          </>
        ) : null}
      </Modal>

      {/* 添加 / 编辑 / 重试表单 */}
      <Modal
        open={!!form}
        title={modalTitle}
        icon={modalIcon}
        onClose={() => setForm(null)}
        size="lg"
        actions={
          <>
            <Button variant="text" onClick={() => setForm(null)}>
              取消
            </Button>
            <Button variant="filled" icon={form?.mode === 'retry' ? 'sync' : 'check'} onClick={saveForm}>
              {form?.mode === 'add' ? '连接并保存' : form?.mode === 'retry' ? '更新凭据并重试' : '保存连接'}
            </Button>
          </>
        }
      >
        {form ? (
          <>
            <div className="form-stack">
              <span className="field-label">连接器类型</span>
              <ChipGroup>
                {CONNECTOR_TYPES.map((c) => (
                  <FilterChip
                    key={c.kind}
                    label={c.kind}
                    selected={form.kind === c.kind}
                    disabled={form.mode !== 'add'}
                    onClick={() => selectKind(c.kind)}
                  />
                ))}
              </ChipGroup>
              <span className="hint-text">{CONNECTOR_TYPES.find((c) => c.kind === form.kind)?.hint ?? '通过只读接口读取远程文档'}</span>
            </div>
            <div className="form-grid">
              <TextField
                variant="outlined"
                label="数据源名称"
                value={name}
                onValueChange={(v) => {
                  setName(v)
                  setNameError('')
                }}
                error={!!nameError}
                errorText={nameError || undefined}
                autoFocus
                required
              />
              <TextField
                variant="outlined"
                label="服务地址（Endpoint）"
                value={endpoint}
                onValueChange={(v) => {
                  setEndpoint(v)
                  setEndpointError('')
                }}
                error={!!endpointError}
                errorText={endpointError || undefined}
                placeholder="https://"
                required
              />
              <div className="span-2">
                <TextField
                  variant="outlined"
                  label={form.mode === 'edit' ? '访问凭据（留空表示不修改）' : '访问凭据'}
                  leadingIcon="vpn_key"
                  type="password"
                  value={credential}
                  onValueChange={(v) => {
                    setCredential(v)
                    setCredError('')
                  }}
                  error={!!credError}
                  errorText={credError || undefined}
                  supportingText={
                    form.mode === 'edit'
                      ? `当前：${form.credentialHint}；留空保持不变`
                      : form.mode === 'retry'
                        ? '当前凭据已过期，请输入新的访问令牌'
                        : '凭据仅用于从你的服务器读取文档，不会在列表中明文显示'
                  }
                  required={form.mode !== 'edit'}
                />
              </div>
            </div>
            <div className="form-stack">
              <span className="field-label">关联知识库（可多选）</span>
              {state.kbs.length > 0 ? (
                <ChipGroup>
                  {state.kbs.map((kb) => (
                    <FilterChip
                      key={kb.id}
                      label={kb.name}
                      selected={kbIds.includes(kb.id)}
                      onClick={() => {
                        setKbIds((prev) => (prev.includes(kb.id) ? prev.filter((id) => id !== kb.id) : [...prev, kb.id]))
                        setKbError('')
                      }}
                    />
                  ))}
                </ChipGroup>
              ) : (
                <div className="modal-note is-error">还没有知识库，请先到「知识库」新建一个。</div>
              )}
              {kbError ? <span className="field-error-text">{kbError}</span> : null}
            </div>
            <div className="modal-note">
              文档不落本平台：保存连接后会建立连接并读取远程文档的元数据与切片段落用于向量索引，原文仍保留在你的服务器。
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `删除数据源「${deleteTarget.name}」？` : '删除数据源'}
        message={
          deleteTarget
            ? `将删除该数据源的连接信息与 ${deleteTarget.docs} 篇文档的向量索引；远程服务器上的原文不会被删除。此操作无法撤销。`
            : ''
        }
        confirmLabel="删除连接"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
