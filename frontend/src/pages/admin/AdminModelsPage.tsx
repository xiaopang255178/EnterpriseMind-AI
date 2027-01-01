import { useState } from 'react'
import { useStore } from '../../store'
import { isValidHttpUrl, modelSupporting } from '../../lib'
import type { ModelEntry, ModelKind } from '../../types'
import { AdminAccountButton } from '../../components/Notifications'
import {
  Button,
  Chevron,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  FilterChip,
  ListRow,
  Modal,
  Page,
  StackList,
  Switch,
  TextField,
} from '../../components/ui'

interface ModelFormState {
  mode: 'add' | 'edit'
  kind: ModelKind
  id?: string
}

export function AdminModelsPage() {
  const { state, notify, actions } = useStore()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [form, setForm] = useState<ModelFormState | null>(null)
  const [name, setName] = useState('')
  const [provider, setProvider] = useState<'OpenAI 兼容' | 'Ollama'>('OpenAI 兼容')
  const [baseUrl, setBaseUrl] = useState('')
  const [modelName, setModelName] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [dimension, setDimension] = useState('1536')
  const [isDefault, setIsDefault] = useState(false)
  const [enabled, setEnabled] = useState(true)
  const [nameError, setNameError] = useState('')
  const [urlError, setUrlError] = useState('')
  const [modelError, setModelError] = useState('')
  const [keyError, setKeyError] = useState('')
  const [dimError, setDimError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ModelEntry | null>(null)

  const chatModels = state.models.filter((m) => m.kind === 'chat')
  const embedModels = state.models.filter((m) => m.kind === 'embedding')
  const detail = state.models.find((m) => m.id === detailId) ?? null
  const defaultChat = chatModels.find((m) => m.isDefault && m.enabled)
  const editingModel = form?.mode === 'edit' && form.id ? state.models.find((m) => m.id === form.id) : null

  const clearErrors = () => {
    setNameError('')
    setUrlError('')
    setModelError('')
    setKeyError('')
    setDimError('')
  }

  const openAdd = (kind: ModelKind) => {
    clearErrors()
    const existing = state.models.filter((m) => m.kind === kind)
    const hasDefault = existing.some((m) => m.isDefault && m.enabled)
    setForm({ mode: 'add', kind })
    setName('')
    setProvider('OpenAI 兼容')
    setBaseUrl('')
    setModelName('')
    setApiKey('')
    setDimension(kind === 'embedding' ? '1536' : '')
    setIsDefault(!hasDefault)
    setEnabled(true)
  }

  const openEdit = (m: ModelEntry) => {
    clearErrors()
    setForm({ mode: 'edit', kind: m.kind, id: m.id })
    setName(m.name)
    setProvider(m.provider)
    setBaseUrl(m.baseUrl)
    setModelName(m.model)
    setApiKey('')
    setDimension(m.dimension ? String(m.dimension) : '1536')
    setIsDefault(m.isDefault)
    setEnabled(m.enabled)
    setDetailId(null)
  }

  const saveModel = async () => {
    if (!form) return
    clearErrors()
    let ok = true
    const cleanName = name.trim()
    const cleanUrl = baseUrl.trim()
    const cleanModel = modelName.trim()
    const cleanKey = apiKey.trim()
    if (!cleanName) {
      setNameError('请输入配置名称')
      ok = false
    }
    if (!cleanUrl || !isValidHttpUrl(cleanUrl)) {
      setUrlError('请输入以 http:// 或 https:// 开头的有效地址')
      ok = false
    }
    if (!cleanModel) {
      setModelError('请输入模型名')
      ok = false
    }
    const needKey = provider === 'OpenAI 兼容' && form.mode === 'add'
    if (needKey && !cleanKey) {
      setKeyError('OpenAI 兼容接口需要填写 API Key')
      ok = false
    }
    let dim: number | undefined
    if (form.kind === 'embedding') {
      const d = Number(dimension)
      if (!dimension.trim() || !Number.isInteger(d) || d < 64 || d > 8192) {
        setDimError('向量维度需为 64–8192 之间的整数（常用 1536）')
        ok = false
      } else {
        dim = d
      }
    }
    if (!ok) return

    const kind = form.kind

    try {
      await actions.savePlatformModel(kind, form.mode === 'edit' ? form.id : undefined, {
        name: cleanName,
        provider,
        baseUrl: cleanUrl,
        apiKey: cleanKey,
        model: cleanModel,
        dimension: dim,
        isDefault,
        enabled,
      })
      notify(form.mode === 'add' ? `已新增${kind === 'chat' ? '对话模型' : ' Embedding'}「${cleanName}」` : `已保存「${cleanName}」的配置`)
      setForm(null)
    } catch (e) {
      notify(e instanceof Error ? e.message : '保存失败，请稍后重试', { tone: 'error' })
    }
  }

  const setAsDefault = async (m: ModelEntry) => {
    try {
      await actions.savePlatformModel(m.kind, m.id, {
        name: m.name,
        provider: m.provider,
        baseUrl: m.baseUrl,
        apiKey: '',
        model: m.model,
        dimension: m.dimension,
        isDefault: true,
        enabled: true,
      })
      notify(`已将「${m.name}」设为默认${m.kind === 'chat' ? '对话模型' : ' Embedding 模型'}`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '设置失败，请稍后重试', { tone: 'error' })
    }
  }

  const toggleEnabled = async (m: ModelEntry) => {
    const next = !m.enabled
    try {
      await actions.savePlatformModel(m.kind, m.id, {
        name: m.name,
        provider: m.provider,
        baseUrl: m.baseUrl,
        apiKey: '',
        model: m.model,
        dimension: m.dimension,
        isDefault: next ? m.isDefault : false,
        enabled: next,
      })
      notify(next ? `已启用「${m.name}」` : `已停用「${m.name}」，后续请求不会再路由到该配置`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '操作失败，请稍后重试', { tone: 'error' })
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    try {
      await actions.deletePlatformModel(target.kind, target.id)
      setDeleteTarget(null)
      setDetailId(null)
      notify(`已删除「${target.name}」`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败，请稍后重试', { tone: 'error' })
    }
  }

  const renderList = (list: ModelEntry[], kind: ModelKind) => {
    if (list.length === 0) {
      return (
        <EmptyState
          icon={kind === 'chat' ? 'smart_toy' : 'scatter_plot'}
          title={kind === 'chat' ? '还没有平台对话模型' : '还没有平台 Embedding 模型'}
          description={
            kind === 'chat'
              ? '新增一个 OpenAI 兼容模型（也支持 Ollama）并设为默认，未自配模型的组织会自动使用它。'
              : '新增 Embedding 模型用于文档切片向量化；未配置时组织可使用本地哈希向量。'
          }
          action={
            <Button variant={kind === 'chat' ? 'filled' : 'outlined'} icon="add" onClick={() => openAdd(kind)}>
              {kind === 'chat' ? '新增模型' : '新增 Embedding'}
            </Button>
          }
        />
      )
    }
    return (
      <StackList>
        {list.map((m) => (
          <ListRow
            key={m.id}
            icon={kind === 'chat' ? 'smart_toy' : 'scatter_plot'}
            iconTone={m.enabled ? 'primary' : 'plain'}
            title={m.name}
            subtitle={modelSupporting(m)}
            onClick={() => setDetailId(m.id)}
            trailing={<Chevron />}
          />
        ))}
      </StackList>
    )
  }

  return (
    <Page title="模型 Key 池" actions={<AdminAccountButton />}>
      <div className="h-row gap-12">
        <h2 className="section-heading sh-md flex-none">平台对话模型</h2>
        <Button variant="filled" icon="add" onClick={() => openAdd('chat')}>
          新增模型
        </Button>
      </div>
      {renderList(chatModels, 'chat')}

      <div className="h-row gap-12">
        <h2 className="section-heading sh-md flex-none">平台 Embedding</h2>
        <Button variant="outlined" icon="add" grow onClick={() => openAdd('embedding')}>
          新增 Embedding
        </Button>
      </div>
      {renderList(embedModels, 'embedding')}

      <ChipGroup>
        <Chip icon="smart_toy">对话模型 {chatModels.length} 个</Chip>
        <Chip icon="scatter_plot">Embedding {embedModels.length} 个</Chip>
        <Chip icon="star" selected>
          默认：{defaultChat ? defaultChat.name : '未配置'}
        </Chip>
      </ChipGroup>

      <p className="hint-text">
        平台 Key 池仅保存掩码与路由配置，完整密钥不会回显；组织未自配模型时使用默认对话模型，自配失败不会自动回退平台 Key。
      </p>

      {/* 模型详情 */}
      <Modal
        open={!!detail}
        title={detail?.name ?? '模型配置'}
        icon={detail?.kind === 'chat' ? 'smart_toy' : 'scatter_plot'}
        onClose={() => setDetailId(null)}
        size="md"
        actions={
          detail ? (
            <>
              <Button
                variant="text"
                className="btn-danger-text"
                onClick={() => setDeleteTarget(detail)}
              >
                删除
              </Button>
              <span className="grow" />
              <Button variant="outlined" icon="edit" onClick={() => openEdit(detail)}>
                编辑
              </Button>
              <Button variant="outlined" onClick={() => toggleEnabled(detail)}>
                {detail.enabled ? '停用' : '启用'}
              </Button>
              <Button variant="filled" icon="star" disabled={detail.isDefault && detail.enabled} onClick={() => setAsDefault(detail)}>
                {detail.isDefault && detail.enabled ? '当前默认' : '设为默认'}
              </Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <>
            <div className="h-row wrap">
              <Chip icon={detail.kind === 'chat' ? 'forum' : 'scatter_plot'}>{detail.kind === 'chat' ? '对话模型' : 'Embedding 模型'}</Chip>
              {detail.enabled ? <Chip icon="check_circle">已启用</Chip> : <Chip icon="block" error>已停用</Chip>}
              {detail.isDefault && detail.enabled ? <Chip icon="star" selected>默认</Chip> : null}
            </div>
            <div className="detail-grid">
              <span className="detail-key">配置名称</span>
              <span className="detail-val">{detail.name}</span>
              <span className="detail-key">接口类型</span>
              <span className="detail-val">{detail.provider}</span>
              <span className="detail-key">API 地址</span>
              <span className="detail-val mono">{detail.baseUrl}</span>
              <span className="detail-key">模型名</span>
              <span className="detail-val mono">{detail.model}</span>
              <span className="detail-key">API Key</span>
              <span className="detail-val">{detail.hasKey ? `****${detail.keyLast4}` : '无需 Key（本地 Ollama）'}</span>
              {detail.kind === 'embedding' ? (
                <>
                  <span className="detail-key">向量维度</span>
                  <span className="detail-val">{detail.dimension ?? 1536} 维</span>
                </>
              ) : null}
            </div>
            <div className="modal-note">
              完整 Key 不会在任何页面回显；编辑时留空 API Key 表示保持原值。停用默认模型后，系统会自动把下一个已启用的同类模型设为默认。
            </div>
          </>
        ) : null}
      </Modal>

      {/* 新增 / 编辑模型 */}
      <Modal
        open={!!form}
        title={form?.mode === 'edit' ? `编辑 ${form.kind === 'chat' ? '对话模型' : 'Embedding 模型'}` : form?.kind === 'chat' ? '新增平台对话模型' : '新增平台 Embedding'}
        icon={form?.kind === 'chat' ? 'smart_toy' : 'scatter_plot'}
        onClose={() => setForm(null)}
        size="lg"
        actions={
          <>
            <Button variant="text" onClick={() => setForm(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveModel}>
              {form?.mode === 'edit' ? '保存修改' : '保存模型'}
            </Button>
          </>
        }
      >
        {form ? (
          <>
            <div className="form-grid">
              <TextField
                variant="outlined"
                label="配置名称"
                value={name}
                onValueChange={(v) => {
                  setName(v)
                  setNameError('')
                }}
                error={!!nameError}
                errorText={nameError || undefined}
                supportingText={nameError ? undefined : form.kind === 'chat' ? '例如 deepseek-chat、qwen-plus（备用）' : '例如 text-embedding-3-small'}
                autoFocus
                required
              />
              <TextField
                variant="outlined"
                label="模型名（Model）"
                value={modelName}
                onValueChange={(v) => {
                  setModelName(v)
                  setModelError('')
                }}
                error={!!modelError}
                errorText={modelError || undefined}
                supportingText={modelError ? undefined : '请求体中传给模型接口的 model 字段'}
                placeholder={form.kind === 'chat' ? 'deepseek-chat' : 'text-embedding-3-small'}
                required
              />
            </div>
            <div className="form-stack">
              <span className="field-label">接口类型</span>
              <ChipGroup>
                <FilterChip label="OpenAI 兼容" selected={provider === 'OpenAI 兼容'} onClick={() => setProvider('OpenAI 兼容')} />
                <FilterChip label="Ollama（本地）" selected={provider === 'Ollama'} onClick={() => setProvider('Ollama')} />
              </ChipGroup>
            </div>
            <TextField
              variant="outlined"
              label="API 地址（Base URL）"
              leadingIcon="link"
              value={baseUrl}
              onValueChange={(v) => {
                setBaseUrl(v)
                setUrlError('')
              }}
              error={!!urlError}
              errorText={urlError || undefined}
              supportingText={
                urlError
                  ? undefined
                  : provider === 'Ollama'
                    ? '例如 http://127.0.0.1:11434'
                    : form.kind === 'chat'
                      ? '例如 https://api.deepseek.com/v1'
                      : '例如 https://api.openai.com/v1'
              }
              placeholder={provider === 'Ollama' ? 'http://127.0.0.1:11434' : 'https://api.example.com/v1'}
              required
            />
            <div className="form-grid">
              <TextField
                variant="outlined"
                label="API Key"
                leadingIcon="key"
                type="password"
                value={apiKey}
                onValueChange={(v) => {
                  setApiKey(v)
                  setKeyError('')
                }}
                error={!!keyError}
                errorText={keyError || undefined}
                supportingText={
                  keyError
                    ? undefined
                    : form.mode === 'edit'
                      ? editingModel?.hasKey
                        ? `已配置 Key ****${editingModel.keyLast4}；留空表示不修改`
                        : '留空表示不配置 Key'
                      : provider === 'Ollama'
                        ? 'Ollama 本地服务无需 Key，可留空'
                        : '完整 Key 只会在保存时写入，之后仅显示末 4 位'
                }
                placeholder={form.mode === 'edit' ? '••••••••••••' : provider === 'Ollama' ? '可留空' : 'sk-...'}
              />
              {form.kind === 'embedding' ? (
                <TextField
                  variant="outlined"
                  label="向量维度"
                  leadingIcon="straighten"
                  type="number"
                  value={dimension}
                  onValueChange={(v) => {
                    setDimension(v)
                    setDimError('')
                  }}
                  error={!!dimError}
                  errorText={dimError || undefined}
                  supportingText={dimError ? undefined : '需与模型实际输出维度一致，常用 1536'}
                  required
                />
              ) : (
                <div className="modal-note" style={{ alignSelf: 'center' }}>
                  对话模型用于 RAG 回答生成；Embedding 模型用于文档切片的向量化。
                </div>
              )}
            </div>
            <div className="tier-editor-foot">
              <div className="switch-field">
                <Switch
                  checked={isDefault}
                  onCheckedChange={(v) => {
                    setIsDefault(v)
                    if (v) setEnabled(true)
                  }}
                  label="设为默认模型"
                />
                <span>设为同类默认</span>
              </div>
              <div className="switch-field">
                <Switch checked={enabled || isDefault} onCheckedChange={setEnabled} label="启用该模型" />
                <span>{isDefault ? '默认模型自动启用' : '启用'}</span>
              </div>
            </div>
            <div className="modal-note">
              {form.kind === 'chat'
                ? '设为默认后，未自配模型的组织问答会自动使用该配置；停用默认模型会自动切换到下一个已启用模型。'
                : 'Embedding 配置用于平台级文档切片向量化；修改默认配置不会自动重算已有向量。'}
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `删除「${deleteTarget.name}」？` : '删除模型配置'}
        message={
          deleteTarget
            ? `删除后平台将不再使用该${deleteTarget.kind === 'chat' ? '对话模型' : ' Embedding 模型'}；如果它是默认模型，系统会自动把下一个已启用的同类模型设为默认。`
            : ''
        }
        confirmLabel="删除配置"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
