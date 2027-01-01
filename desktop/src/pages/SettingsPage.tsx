import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { fmtInt, isValidHttpUrl, monthlyLimits } from '../lib'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  ButtonGroup,
  FilledCard,
  Page,
  TextField,
} from '../components/ui'

export function SettingsPage() {
  const { state, actions, notify } = useStore()
  const limits = useMemo(() => monthlyLimits(state), [state])
  const [baseUrl, setBaseUrl] = useState(state.settings.baseUrl)
  const [apiKey, setApiKey] = useState('')
  const [chatModel, setChatModel] = useState(state.settings.chatModel)
  const [embeddingBaseUrl, setEmbeddingBaseUrl] = useState(state.settings.embeddingBaseUrl)
  const [embeddingModel, setEmbeddingModel] = useState(state.settings.embeddingModel)
  const [baseUrlError, setBaseUrlError] = useState('')
  const [apiKeyError, setApiKeyError] = useState('')
  const [chatModelError, setChatModelError] = useState('')
  const [embeddingUrlError, setEmbeddingUrlError] = useState('')
  const [embeddingModelError, setEmbeddingModelError] = useState('')
  const [testing, setTesting] = useState(false)

  const keyConfigured = !!state.settings.apiKey
  const qaUsedText = fmtInt(limits.qaUsed)
  const qaLimitText = limits.qaLimit === null ? '不限' : fmtInt(limits.qaLimit)
  const businessKbs = state.kbs.filter((k) => k.id !== 'kb-rag').length

  // 后端配置加载完成后回填表单（仅当用户尚未编辑时）
  const syncedRef = useRef(false)
  useEffect(() => {
    if (syncedRef.current) return
    if (state.settings.baseUrl || state.settings.chatModel || state.settings.apiKey) {
      syncedRef.current = true
      setBaseUrl(state.settings.baseUrl)
      setChatModel(state.settings.chatModel)
      setEmbeddingBaseUrl(state.settings.embeddingBaseUrl)
      setEmbeddingModel(state.settings.embeddingModel)
    }
  }, [state.settings])

  const validate = (): boolean => {
    let ok = true
    setBaseUrlError('')
    setApiKeyError('')
    setChatModelError('')
    setEmbeddingUrlError('')
    setEmbeddingModelError('')

    if (!baseUrl.trim() || !isValidHttpUrl(baseUrl.trim())) {
      setBaseUrlError('请输入有效的 API 地址（以 http:// 或 https:// 开头）')
      ok = false
    }
    if (!chatModel.trim()) {
      setChatModelError('请输入对话模型名')
      ok = false
    }
    if (!keyConfigured && !apiKey.trim()) {
      setApiKeyError('尚未配置 API Key，请填写后再保存')
      ok = false
    }
    const emb = embeddingBaseUrl.trim()
    if (emb && !isValidHttpUrl(emb)) {
      setEmbeddingUrlError('请输入有效的 Embedding 地址（以 http:// 或 https:// 开头）')
      ok = false
    }
    if (emb && !embeddingModel.trim()) {
      setEmbeddingModelError('填写 Embedding 地址后，请同时填写 Embedding 模型名')
      ok = false
    }
    if (!emb && embeddingModel.trim()) {
      setEmbeddingModelError('填写 Embedding 模型名时，请同时填写 Embedding 地址；不填地址将使用本地哈希向量')
      ok = false
    }
    return ok
  }

  const save = async () => {
    if (!validate()) {
      notify('请先修正标红的配置项', { tone: 'error' })
      return
    }
    try {
      await actions.saveSettings({
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        chatModel: chatModel.trim(),
        embeddingBaseUrl: embeddingBaseUrl.trim(),
        embeddingModel: embeddingModel.trim(),
      })
      setApiKey('')
      notify('API 配置已保存，下次问答将使用新的模型配置')
    } catch (e) {
      notify(e instanceof Error ? e.message : '保存失败，请稍后重试', { tone: 'error' })
    }
  }

  const testConnection = async () => {
    if (testing) return
    if (!validate()) {
      notify('请先修正标红的配置项，再测试连接', { tone: 'error' })
      return
    }
    setTesting(true)
    try {
      // 先保存再测试，保证后端用当前填写的配置发起连通性测试
      await actions.saveSettings({
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        chatModel: chatModel.trim(),
        embeddingBaseUrl: embeddingBaseUrl.trim(),
        embeddingModel: embeddingModel.trim(),
      })
      setApiKey('')
      const res = await actions.testSettings()
      const ok = res.chat.ok
      notify(
        ok
          ? `连接成功：对话模型 ${res.chat.latency_ms}ms${res.embedding.ok ? ` · Embedding ${res.embedding.latency_ms}ms` : ''}`
          : `连接失败：${res.chat.message || '请检查地址与 API Key'}`,
        ok ? undefined : { tone: 'error' },
      )
    } catch (e) {
      notify(e instanceof Error ? e.message : '测试失败，请稍后重试', { tone: 'error' })
    } finally {
      setTesting(false)
    }
  }

  return (
    <Page title="系统设置" actions={<WorkspaceBell />}>
      <div className="v-col" style={{ gap: 4 }}>
        <h2 className="section-heading sh-lg">API 配置</h2>
        <p className="hint-text">配置组织自己的 OpenAI 兼容模型与 Embedding 接口；留空 API Key 不会覆盖已保存的密钥。</p>
      </div>

      {/* Base URL + 平台 Key 兜底 */}
      <div className="settings-row">
        <TextField
          variant="outlined"
          label="API 地址（Base URL）"
          leadingIcon="link"
          value={baseUrl}
          onValueChange={(v) => {
            setBaseUrl(v)
            setBaseUrlError('')
          }}
          supportingText="OpenAI 兼容接口，例如 https://api.example.com/v1"
          error={!!baseUrlError}
          errorText={baseUrlError || undefined}
          placeholder="https://api.example.com/v1"
          required
        />
        <FilledCard
          className="settings-side-card"
          height={200}
          title="平台 Key 兜底"
          body="组织未自配模型时，问答自动使用平台默认 Key（由平台管理员在管理后台「模型 Key 池」配置）；自配失败不会自动回退平台 Key。"
          trailing={<span className="card-glyph"><span className="material-symbols-rounded" aria-hidden="true">shield</span></span>}
        />
      </div>

      <TextField
        variant="outlined"
        label="API Key"
        leadingIcon="key"
        type="password"
        value={apiKey}
        onValueChange={(v) => {
          setApiKey(v)
          setApiKeyError('')
        }}
        supportingText={keyConfigured ? '已配置，留空表示不修改' : '尚未配置平台 Key 兜底时可使用平台默认 Key；填写后优先使用你的 Key'}
        error={!!apiKeyError}
        errorText={apiKeyError || undefined}
        placeholder={keyConfigured ? '••••••••••••••••••••' : 'sk-...'}
      />

      <TextField
        variant="outlined"
        label="对话模型名"
        leadingIcon="smart_toy"
        value={chatModel}
        onValueChange={(v) => {
          setChatModel(v)
          setChatModelError('')
        }}
        supportingText="例如 deepseek-chat"
        error={!!chatModelError}
        errorText={chatModelError || undefined}
        placeholder="例如 deepseek-chat"
        required
      />

      {/* Embedding 地址 + 团队用量 */}
      <div className="settings-row">
        <TextField
          variant="outlined"
          label="Embedding 地址（可选）"
          leadingIcon="hub"
          value={embeddingBaseUrl}
          onValueChange={(v) => {
            setEmbeddingBaseUrl(v)
            setEmbeddingUrlError('')
          }}
          supportingText="未填写时使用本地哈希向量"
          error={!!embeddingUrlError}
          errorText={embeddingUrlError || undefined}
          placeholder="https://api.example.com/v1"
        />
        <FilledCard
          className="settings-side-card"
          height={160}
          title="团队用量"
          body={`累计问答 ${qaUsedText} / ${qaLimitText} 次 · 知识库 ${businessKbs} 个 · 数据源 ${fmtInt(state.stats.sources)} 个`}
          trailing={<span className="card-glyph"><span className="material-symbols-rounded" aria-hidden="true">groups</span></span>}
        />
      </div>

      <TextField
        variant="outlined"
        label="Embedding 模型名"
        leadingIcon="scatter_plot"
        value={embeddingModel}
        onValueChange={(v) => {
          setEmbeddingModel(v)
          setEmbeddingModelError('')
        }}
        supportingText="例如 text-embedding-3-small · 向量维度固定 1536"
        error={!!embeddingModelError}
        errorText={embeddingModelError || undefined}
        placeholder="例如 text-embedding-3-small"
      />

      <div className="h-row">
        <ButtonGroup>
          <Button variant="filled" icon="save" onClick={save}>
            保存配置
          </Button>
          <Button variant="outlined" icon="wifi_tethering" disabled={testing} onClick={testConnection}>
            {testing ? '测试中…' : '测试连接'}
          </Button>
        </ButtonGroup>
        <span className="hint-text">
          {keyConfigured ? '当前已配置组织自有 API Key；留空保存不会覆盖已有密钥。' : '当前未配置自有 API Key，问答将使用平台默认 Key。'}
        </span>
      </div>

      <p className="hint-text">
        模型与 Embedding 均要求 OpenAI 兼容协议（也支持 Ollama 本地地址）；保存后仅影响当前组织，不会修改平台 Key 池。
      </p>
    </Page>
  )
}
