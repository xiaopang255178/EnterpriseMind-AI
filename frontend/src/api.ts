export type ApiEnvelope<T> = { code: number; message: string; data: T }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const ENV_API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim().replace(/\/+$/, '')
const TOKEN_KEY = 'em.token'
const API_BASE_KEY = 'em.api_base'

/** 把用户填写的域名 / IP / 地址规范化为 origin 形式（缺协议时补 http://，去掉末尾斜杠）。 */
export function normalizeServerUrl(raw: string): string {
  let s = (raw || '').trim()
  if (!s) return ''
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`
  try {
    const u = new URL(s)
    if (!u.hostname) return ''
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`
  } catch {
    return ''
  }
}

/** 是否为可自定义服务器地址的客户端（桌面端 / 管理后台客户端以 file:// 加载，API 地址不跟随页面源）。Web 端同源访问，无需设置。 */
export function isServerConfigurable(): boolean {
  return !!ENV_API_BASE
}

export function getDefaultApiBase(): string {
  return ENV_API_BASE
}

/** 运行时生效的 API 根地址：优先本机保存的服务器地址，否则用构建时注入的默认地址；Web 端为空串（同源相对路径）。 */
export function getApiBase(): string {
  if (!ENV_API_BASE) return ''
  try {
    const saved = localStorage.getItem(API_BASE_KEY)
    if (saved) {
      const norm = normalizeServerUrl(saved)
      if (norm) return norm
    }
  } catch {
    /* localStorage 不可用时回退默认地址 */
  }
  return ENV_API_BASE
}

/** 保存服务器地址；与默认地址相同时清除覆盖。地址变化会作废旧登录态。 */
export function setApiBase(raw: string): string {
  const norm = normalizeServerUrl(raw)
  if (!norm) return getApiBase()
  const prev = getApiBase()
  try {
    if (norm === ENV_API_BASE) localStorage.removeItem(API_BASE_KEY)
    else localStorage.setItem(API_BASE_KEY, norm)
  } catch {
    /* 忽略存储失败 */
  }
  if (prev && prev !== norm) setTokens(null)
  return norm
}

export type TokenPair = { access_token: string; refresh_token: string; token_type: string; expires_in: number }

export type AuthUser = {
  id: number
  org_id: number
  email: string
  display_name: string
  username?: string
  status?: string
  is_platform_admin?: boolean
  roles: string[]
  permissions?: string[]
}

type Tokens = { access_token: string; refresh_token: string }

export function getTokens(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
  } catch {
    return null
  }
}

export function setTokens(t: Tokens | null) {
  if (t) localStorage.setItem(TOKEN_KEY, JSON.stringify(t))
  else localStorage.removeItem(TOKEN_KEY)
}

let unauthorizedHandler: (() => void) | null = null
export function onUnauthorized(fn: () => void) {
  unauthorizedHandler = fn
}

async function refreshTokens(refresh: string): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBase()}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    })
    if (!res.ok) return false
    const body = await res.json()
    if (body.code !== 0 || !body.data) return false
    setTokens(body.data)
    return true
  } catch {
    return false
  }
}

async function request<T>(path: string, init: RequestInit = {}, opts: { auth?: boolean; retry?: boolean } = {}): Promise<T> {
  const auth = opts.auth !== false
  const headers = new Headers(init.headers)
  if (auth) {
    const t = getTokens()
    if (t?.access_token) headers.set('Authorization', `Bearer ${t.access_token}`)
  }
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')

  let res: Response
  try {
    res = await fetch(`${getApiBase()}/api/v1${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, '无法连接服务器，请检查网络或服务器地址')
  }

  if (res.status === 401 && auth && opts.retry !== false) {
    const t = getTokens()
    if (t?.refresh_token && (await refreshTokens(t.refresh_token))) {
      return request<T>(path, init, { ...opts, retry: false })
    }
    setTokens(null)
    unauthorizedHandler?.()
    throw new ApiError(401, '登录已过期，请重新登录')
  }

  let body: ApiEnvelope<T> | null = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok || !body || body.code !== 0) {
    throw new ApiError(res.status, body?.message || `请求失败（${res.status}）`)
  }
  return body.data
}

const json = (data: unknown) => JSON.stringify(data)

/* ── 认证 ── */
export async function login(email: string, password: string): Promise<AuthUser> {
  const data = await request<{ token: TokenPair; user: AuthUser }>(
    '/auth/login',
    { method: 'POST', body: json({ email, password }) },
    { auth: false },
  )
  setTokens(data.token)
  return data.user
}

export async function register(payload: { name: string; email: string; password: string; org_name?: string; invite_code?: string }): Promise<AuthUser> {
  const data = await request<{ token: TokenPair; user: AuthUser }>(
    '/auth/register',
    { method: 'POST', body: json(payload) },
    { auth: false },
  )
  setTokens(data.token)
  return data.user
}

export function me(): Promise<AuthUser> {
  return request<AuthUser>('/auth/me')
}

export async function logout(): Promise<void> {
  try {
    await request('/auth/logout', { method: 'POST' })
  } catch {
    /* 忽略登出错误 */
  }
  setTokens(null)
}

/* ── 组织 ── */
export type Org = { id: number; name: string; slug: string; status: string; allow_member_add: boolean }
export const getOrg = (id: number) => request<Org>(`/organizations/${id}`)

/* ── 知识库 ── */
export type Kb = {
  id: number
  org_id: number
  name: string
  description: string
  category: string
  tags: string[]
  status: string
  created_by: number | null
  created_at: string
  updated_at: string
  document_count: number
  member_count: number
}

export type KbInput = { name: string; description?: string; category?: string; tags?: string[]; status?: string }

export const listKbs = () => request<Kb[]>('/knowledge-bases')
export const createKb = (body: KbInput) => request<Kb>('/knowledge-bases', { method: 'POST', body: json(body) })
export const updateKb = (id: number, body: Partial<KbInput>) =>
  request<Kb>(`/knowledge-bases/${id}`, { method: 'PATCH', body: json(body) })
export const deleteKb = (id: number) => request<null>(`/knowledge-bases/${id}`, { method: 'DELETE' })
export const archiveKb = (id: number) => request<Kb>(`/knowledge-bases/${id}/archive`, { method: 'POST' })

/* ── 文档 ── */
export type DocumentItem = {
  id: number
  org_id: number
  kb_id: number
  filename: string
  file_type: string
  file_size: number
  file_hash: string
  version: number
  status: string
  error_message: string
  uploaded_by: number | null
  created_at: string
  updated_at: string
}

export type DocumentPage = { items: DocumentItem[]; total: number; page: number; page_size: number }
export type Chunk = { id: number; document_id: number; chunk_index: number; content: string; token_count: number }
export type ProcessingTask = {
  id: number
  document_id: number
  task_type: string
  status: string
  progress: number
  error_message: string
  attempts: number
  started_at: string | null
  finished_at: string | null
  created_at: string
}

export function listDocuments(params: { kb_id?: number; page?: number; page_size?: number } = {}): Promise<DocumentPage> {
  const q = new URLSearchParams()
  if (params.kb_id) q.set('kb_id', String(params.kb_id))
  q.set('page', String(params.page ?? 1))
  q.set('page_size', String(params.page_size ?? 20))
  return request<DocumentPage>(`/documents?${q.toString()}`)
}

export function uploadDocument(kbId: number, file: File): Promise<DocumentItem> {
  const fd = new FormData()
  fd.append('file', file)
  return request<DocumentItem>(`/documents/upload/${kbId}`, { method: 'POST', body: fd })
}

export const retryDocument = (id: number) => request<DocumentItem>(`/documents/${id}/retry`, { method: 'POST' })
export const deleteDocument = (id: number) => request<null>(`/documents/${id}`, { method: 'DELETE' })
export const listChunks = (id: number) => request<Chunk[]>(`/documents/${id}/chunks`)
export const listTasks = (id: number) => request<ProcessingTask[]>(`/documents/${id}/tasks`)

/* ── 问答 ── */
export type Citation = { index: number; document_id: number; source: string; snippet: string }
export type AskResult = {
  answer: string
  refused: boolean
  citations: Citation[]
  conversation_id: number
  message_id: number
  latency_ms?: number
  confidence?: number
  model_source?: 'org' | 'platform' | null
  notice?: string
}
export type Conversation = { id: number; kb_id: number | null; title: string; created_at: string; updated_at: string }
export type ChatMessage = { id: number; role: string; content: string; citations: Citation[]; created_at: string }

export const ask = (body: {
  question: string
  kb_id?: number | null
  conversation_id?: number | null
  days?: number | null
  document_id?: number | null
}) => request<AskResult>('/qa/ask', { method: 'POST', body: json(body) })
export const listConversations = () => request<Conversation[]>('/qa/conversations')
export const listMessages = (conversationId: number) => request<ChatMessage[]>(`/qa/conversations/${conversationId}/messages`)
export const sendFeedback = (messageId: number, rating: 'up' | 'down', comment = '') =>
  request<{ rating: string }>(`/qa/messages/${messageId}/feedback`, { method: 'POST', body: json({ rating, comment }) })
export const deleteConversation = (id: number) => request<null>(`/qa/conversations/${id}`, { method: 'DELETE' })

/* ── 模型配置 ── */
export type ModelConfig = {
  id: number
  org_id: number
  name: string
  provider_type: string
  base_url: string
  has_api_key: boolean
  model_name: string
  timeout_seconds: number
  is_default: boolean
  enabled: boolean
  created_at: string
}

export type ModelConfigInput = {
  name: string
  provider_type: string
  base_url?: string
  api_key?: string
  model_name: string
  timeout_seconds?: number
  is_default?: boolean
  enabled?: boolean
}

export type EmbeddingConfig = {
  id: number
  org_id: number
  name: string
  provider_type: string
  base_url: string
  has_api_key: boolean
  model_name: string
  dimension: number
  is_active: boolean
  created_at: string
}

export type EmbeddingConfigInput = {
  name: string
  provider_type: string
  base_url?: string
  api_key?: string
  model_name: string
  dimension?: number
  is_active?: boolean
}

export type TestResult = { ok: boolean; latency_ms: number; message: string }

export const listModels = () => request<ModelConfig[]>('/models/configs')
export const createModel = (body: ModelConfigInput) => request<ModelConfig>('/models/configs', { method: 'POST', body: json(body) })
export const updateModel = (id: number, body: Partial<ModelConfigInput>) =>
  request<ModelConfig>(`/models/configs/${id}`, { method: 'PATCH', body: json(body) })
export const deleteModel = (id: number) => request<null>(`/models/configs/${id}`, { method: 'DELETE' })
export const testModel = (id: number) => request<TestResult>(`/models/configs/${id}/test`, { method: 'POST' })

export const listEmbeddings = () => request<EmbeddingConfig[]>('/models/embedding-configs')
export const createEmbedding = (body: EmbeddingConfigInput) =>
  request<EmbeddingConfig>('/models/embedding-configs', { method: 'POST', body: json(body) })
export const updateEmbedding = (id: number, body: Partial<EmbeddingConfigInput>) =>
  request<EmbeddingConfig>(`/models/embedding-configs/${id}`, { method: 'PATCH', body: json(body) })
export const deleteEmbedding = (id: number) => request<null>(`/models/embedding-configs/${id}`, { method: 'DELETE' })

/* ── 用户 / 角色 / 权限 ── */
export type OrgUser = {
  id: number
  org_id: number
  username: string
  email: string
  display_name: string
  status: string
  last_login_at: string | null
  created_at: string
  roles: string[]
}

export type Permission = { id: number; code: string; name: string; module: string; description: string }
export type Role = {
  id: number
  org_id: number
  code: string
  name: string
  description: string
  is_system: boolean
  created_at: string
  permissions: string[]
}

export const listUsers = () => request<OrgUser[]>('/users')
export const createUser = (body: { email: string; password: string; display_name?: string; role_code?: string }) =>
  request<OrgUser>('/users', { method: 'POST', body: json(body) })
export const updateUser = (id: number, body: { display_name?: string; password?: string; status?: string; role_code?: string }) =>
  request<OrgUser>(`/users/${id}`, { method: 'PATCH', body: json(body) })
export const deleteUser = (id: number) => request<null>(`/users/${id}`, { method: 'DELETE' })

export const listRoles = () => request<Role[]>('/roles')
export const createRole = (body: { code: string; name: string; description?: string; permission_codes?: string[] }) =>
  request<Role>('/roles', { method: 'POST', body: json(body) })
export const updateRole = (id: number, body: { name?: string; description?: string; permission_codes?: string[] }) =>
  request<Role>(`/roles/${id}`, { method: 'PATCH', body: json(body) })
export const deleteRole = (id: number) => request<null>(`/roles/${id}`, { method: 'DELETE' })
export const listPermissions = () => request<Permission[]>('/permissions')

/* ── 设置：API 配置 ── */
export type ApiConfig = {
  base_url: string
  model_name: string
  timeout_seconds: number
  has_api_key: boolean
  embedding_base_url: string
  embedding_model: string
  embedding_dimension: number
  embedding_has_api_key: boolean
  platform_fallback?: boolean
  platform_model?: string
  platform_embedding_fallback?: boolean
}

export type ApiConfigInput = {
  base_url: string
  api_key?: string
  model_name: string
  timeout_seconds?: number
  embedding_base_url?: string
  embedding_api_key?: string
  embedding_model?: string
  embedding_dimension?: number
}

export type ApiTestResult = {
  chat: { ok: boolean; latency_ms: number; message: string }
  embedding: { ok: boolean; latency_ms: number; message: string }
}

export const getApiConfig = () => request<ApiConfig>('/settings/api')
export const saveApiConfig = (body: ApiConfigInput) =>
  request<ApiConfig>('/settings/api', { method: 'PUT', body: json(body) })
export const testApiConfig = () => request<ApiTestResult>('/settings/api/test', { method: 'POST' })

/* ── 审计 / 统计 ── */
export type AuditLog = {
  id: number
  module: string
  action: string
  target_type: string
  target_id: string
  detail: Record<string, unknown>
  ip_address: string
  created_at: string
}
export type AuditLogPage = { items: AuditLog[]; total: number; page: number; page_size: number }
export type AnalyticsOverview = {
  knowledge_bases: number
  documents_total: number
  documents_ready: number
  documents_failed: number
  document_success_rate: number
  qa_count: number
  feedback_up: number
  feedback_down: number
  model_configs: number
  active_users: number
}
export type AnalyticsTrend = { labels: string[]; qa: number[]; documents: number[] }

export function listAuditLogs(params: { module?: string; page?: number; page_size?: number } = {}): Promise<AuditLogPage> {
  const q = new URLSearchParams()
  if (params.module) q.set('module', params.module)
  q.set('page', String(params.page ?? 1))
  q.set('page_size', String(params.page_size ?? 20))
  return request<AuditLogPage>(`/audit/logs?${q.toString()}`)
}

export const analyticsOverview = () => request<AnalyticsOverview>('/analytics/overview')
export const analyticsTrend = (days = 7) => request<AnalyticsTrend>(`/analytics/trend?days=${days}`)

/* ── 系统 ── */
export type HealthInfo = { status: string; service: string; version: string; environment: string; timestamp: string }
export type UpdateInfo = {
  platform: string
  version: string
  version_code: number
  download_url: string
  notes: string
  published_at: string | null
}

export const health = () => request<HealthInfo>('/health', {}, { auth: false })

export type ServerProbe = { ok: boolean; message: string }

/** 探测某个服务器地址是否可用（不改变当前生效地址），用于登录页「测试连接」。 */
export async function probeServer(raw: string): Promise<ServerProbe> {
  const base = normalizeServerUrl(raw)
  if (!base) return { ok: false, message: '请输入有效的服务器地址' }
  try {
    const res = await fetch(`${base}/api/v1/health`)
    const body = await res.json().catch(() => null)
    if (res.ok && body && body.code === 0) {
      const info = (body.data ?? {}) as Partial<HealthInfo>
      return { ok: true, message: `连接成功：${info.service || 'EnterpriseMind AI'}${info.version ? ` v${info.version}` : ''}` }
    }
    return { ok: false, message: `连接失败：服务器返回 HTTP ${res.status}` }
  } catch {
    return { ok: false, message: '无法连接该地址，请检查域名、端口或网络' }
  }
}

export type RegisterMode = 'open' | 'invite' | 'closed'
export const getRegistrationPolicy = () => request<{ mode: RegisterMode }>('/auth/registration-policy', {}, { auth: false })

export async function fetchLatestUpdate(platform: 'android' | 'windows'): Promise<UpdateInfo | null> {
  try {
    return await request<UpdateInfo>(`/updates/latest?platform=${platform}`, {}, { auth: false })
  } catch {
    return null
  }
}

/* ── 平台控制台（仅平台管理员） ── */
export type PlatformOverview = {
  organizations: number
  users: number
  documents: number
  conversations: number
  platform_models: number
  platform_embeddings: number
  platform_model_ready: boolean
  platform_embedding_ready: boolean
  register_mode: RegisterMode
  default_quota_qa: number
  default_quota_docs: number
}

export type PlatformOrg = {
  id: number
  name: string
  slug: string
  status: string
  created_at: string | null
  users: number
  documents: number
  conversations: number
  quota_qa_total: number
  quota_docs_total: number
  has_own_model: boolean
  has_own_embedding: boolean
  allow_member_add: boolean
}

export type PlatformOrgPage = { items: PlatformOrg[]; total: number; page: number; page_size: number }

export type PlatformModel = {
  id: number
  scope: string
  name: string
  provider_type: string
  base_url: string
  has_api_key: boolean
  api_key_masked: string
  model_name: string
  timeout_seconds: number
  is_default: boolean
  enabled: boolean
  created_at: string | null
}

export type PlatformEmbedding = {
  id: number
  scope: string
  name: string
  provider_type: string
  base_url: string
  has_api_key: boolean
  api_key_masked: string
  model_name: string
  dimension: number
  is_active: boolean
  created_at: string | null
}

export type InviteCodeItem = {
  id: number
  code: string
  note: string
  max_uses: number
  used_count: number
  bonus_qa: number
  expires_at: string | null
  enabled: boolean
  expired: boolean
  exhausted: boolean
  created_at: string | null
}

export type PlatformSettings = { register_mode: RegisterMode; default_quota_qa: number; default_quota_docs: number }

export type PlatformModelInput = {
  name: string
  provider_type?: string
  base_url?: string
  api_key?: string
  model_name: string
  timeout_seconds?: number
  is_default?: boolean
  enabled?: boolean
}

export type PlatformEmbeddingInput = {
  name: string
  provider_type?: string
  base_url?: string
  api_key?: string
  model_name: string
  dimension?: number
  is_active?: boolean
}

export const platformOverview = () => request<PlatformOverview>('/platform/overview')

export function platformOrganizations(params: { query?: string; page?: number; page_size?: number } = {}): Promise<PlatformOrgPage> {
  const q = new URLSearchParams()
  if (params.query) q.set('query', params.query)
  q.set('page', String(params.page ?? 1))
  q.set('page_size', String(params.page_size ?? 20))
  return request<PlatformOrgPage>(`/platform/organizations?${q.toString()}`)
}

export const platformUpdateOrg = (id: number, body: { status?: string; quota_qa_total?: number; quota_docs_total?: number; allow_member_add?: boolean }) =>
  request<{ id: number; name: string; status: string; quota_qa_total: number; quota_docs_total: number; allow_member_add: boolean }>(`/platform/organizations/${id}`, {
    method: 'PATCH',
    body: json(body),
  })

export const platformModels = () => request<PlatformModel[]>('/platform/models')
export const platformCreateModel = (body: PlatformModelInput) =>
  request<PlatformModel>('/platform/models', { method: 'POST', body: json(body) })
export const platformUpdateModel = (id: number, body: Partial<PlatformModelInput>) =>
  request<PlatformModel>(`/platform/models/${id}`, { method: 'PATCH', body: json(body) })
export const platformDeleteModel = (id: number) => request<null>(`/platform/models/${id}`, { method: 'DELETE' })
export const platformTestModel = (id: number) => request<TestResult>(`/platform/models/${id}/test`, { method: 'POST' })

export const platformEmbeddings = () => request<PlatformEmbedding[]>('/platform/embeddings')
export const platformCreateEmbedding = (body: PlatformEmbeddingInput) =>
  request<PlatformEmbedding>('/platform/embeddings', { method: 'POST', body: json(body) })
export const platformUpdateEmbedding = (id: number, body: Partial<PlatformEmbeddingInput>) =>
  request<PlatformEmbedding>(`/platform/embeddings/${id}`, { method: 'PATCH', body: json(body) })
export const platformDeleteEmbedding = (id: number) => request<null>(`/platform/embeddings/${id}`, { method: 'DELETE' })
export const platformTestEmbedding = (id: number) => request<TestResult>(`/platform/embeddings/${id}/test`, { method: 'POST' })

export const platformInvites = () => request<InviteCodeItem[]>('/platform/invite-codes')
export const platformCreateInvite = (body: { code?: string; note?: string; max_uses?: number; bonus_qa?: number; expires_at?: string | null }) =>
  request<InviteCodeItem>('/platform/invite-codes', { method: 'POST', body: json(body) })
export const platformUpdateInvite = (id: number, body: { enabled?: boolean; note?: string }) =>
  request<InviteCodeItem>(`/platform/invite-codes/${id}`, { method: 'PATCH', body: json(body) })
export const platformDeleteInvite = (id: number) => request<null>(`/platform/invite-codes/${id}`, { method: 'DELETE' })

export const platformSettings = () => request<PlatformSettings>('/platform/settings')
export const platformSaveSettings = (body: Partial<PlatformSettings>) =>
  request<PlatformSettings>('/platform/settings', { method: 'PUT', body: json(body) })
