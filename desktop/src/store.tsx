import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppState,
  Conversation,
  InviteCode,
  KnowledgeBase,
  ModelEntry,
  ModelKind,
  Org,
  PlanTier,
  RouteInfo,
  Settings,
  SourceRef,
  Turn,
} from './types'
import { createSeed } from './seed'
import * as api from './api'

const DB_NAME = 'enterprisemind-m3'
const STORE_NAME = 'kv'
const STATE_KEY = 'app-state'
const LS_KEY = 'enterprisemind-m3-state'
const SCHEMA = 2

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB 不可用'))
      return
    }
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB 打开失败'))
  })
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const req = tx.objectStore(STORE_NAME).get(key)
    req.onsuccess = () => resolve((req.result as T) ?? null)
    req.onerror = () => reject(req.error ?? new Error('读取失败'))
    tx.oncomplete = () => db.close()
  })
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(value, key)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => reject(tx.error ?? new Error('写入失败'))
    tx.onabort = () => reject(tx.error ?? new Error('写入被中止'))
  })
}

async function loadAppState(): Promise<AppState | null> {
  let raw: unknown = null
  try {
    raw = await idbGet<AppState>(STATE_KEY)
  } catch {
    try {
      const text = localStorage.getItem(LS_KEY)
      raw = text ? JSON.parse(text) : null
    } catch {
      raw = null
    }
  }
  if (!raw || typeof raw !== 'object') return null
  const candidate = raw as AppState
  if (candidate.schema !== SCHEMA) return null
  return candidate
}

async function saveAppState(state: AppState): Promise<void> {
  try {
    await idbSet(STATE_KEY, state)
  } catch {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state))
    } catch {
      /* 存储空间不可用时静默跳过，界面仍可在当前会话中使用 */
    }
  }
}

export interface SnackOptions {
  actionLabel?: string
  onAction?: () => void
  tone?: 'default' | 'error'
}

export interface Snack extends SnackOptions {
  id: number
  message: string
}

/* ─────────────── 后端数据 → 本地视图模型 ─────────────── */

function roleLabel(role?: string): string {
  switch (role) {
    case 'owner':
      return '所有者'
    case 'admin':
      return '管理员'
    case 'member':
      return '成员'
    case 'viewer':
      return '只读成员'
    default:
      return role || '成员'
  }
}

function toTs(iso: string | null | undefined, fallback = Date.now()): number {
  if (!iso) return fallback
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? fallback : t
}

function toDateStr(iso: string | null | undefined): string | null {
  if (!iso) return null
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return null
  const p = (n: number) => String(n).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

function mapKb(k: api.Kb): KnowledgeBase {
  const docs = k.document_count ?? 0
  const members = k.member_count ?? 0
  const hasDesc = !!(k.description && k.description.trim())
  const coverage = Math.min(100, (hasDesc ? 40 : 10) + (k.category ? 10 : 0) + (docs > 0 ? 40 : 0) + (members > 0 ? 10 : 0))
  const score = Math.min(100, Math.round(coverage * 0.8 + (docs > 0 ? 20 : 0)))
  return {
    id: String(k.id),
    name: k.name,
    category: k.category || '',
    docs,
    sources: 0,
    coverage,
    members,
    score,
    qaCount: 0,
    dims: { coverage, timeliness: docs > 0 ? 78 : 30, citation: 0, satisfaction: 0, sourceHealth: '0/0' },
  }
}

function mapConv(c: api.Conversation): Conversation {
  return {
    id: String(c.id),
    title: c.title || '未命名会话',
    kbId: c.kb_id != null ? String(c.kb_id) : '',
    messageCount: 0,
    updatedAt: toTs(c.updated_at),
    createdAt: toTs(c.created_at),
    turns: [],
  }
}

function turnsFromMessages(msgs: api.ChatMessage[]): Turn[] {
  const turns: Turn[] = []
  let pending: api.ChatMessage | null = null
  for (const m of msgs) {
    if (m.role === 'user') {
      pending = m
      continue
    }
    if (m.role !== 'assistant') continue
    const sources: SourceRef[] = (m.citations || []).map((c, i) => {
      const relevance = Math.max(52, 96 - i * 7)
      return {
        docId: String(c.document_id),
        name: c.source || `文档 #${c.document_id}`,
        docNumber: c.document_id,
        supporting: `文档 #${c.document_id} · 相关度 ${relevance}%`,
        snippet: c.snippet,
        relevance,
        sourceId: '',
        sourceName: '平台知识库',
      }
    })
    const conf = sources.length ? Math.min(96, Math.round((0.62 + 0.07 * Math.min(sources.length, 5)) * 100)) : 0
    turns.push({
      id: String(m.id),
      question: pending?.content ?? '',
      answer: m.content,
      confidence: conf,
      latencyMs: 0,
      sources,
      readFailed: false,
      feedback: null,
      bookmarked: false,
      createdAt: toTs(m.created_at),
    })
    pending = null
  }
  return turns
}

function mapSettings(cfg: api.ApiConfig): Settings {
  return {
    baseUrl: cfg.base_url || '',
    apiKey: cfg.has_api_key ? '••••••' : '',
    chatModel: cfg.model_name || '',
    embeddingBaseUrl: cfg.embedding_base_url || '',
    embeddingModel: cfg.embedding_model || '',
  }
}

function mapChatModel(m: api.PlatformModel): ModelEntry {
  return {
    id: String(m.id),
    kind: 'chat',
    name: m.name,
    provider: m.provider_type === 'ollama' ? 'Ollama' : 'OpenAI 兼容',
    baseUrl: m.base_url || '',
    model: m.model_name,
    keyLast4: (m.api_key_masked || '').replace(/\*/g, ''),
    hasKey: m.has_api_key,
    enabled: m.enabled,
    isDefault: m.is_default,
    createdAt: toTs(m.created_at),
  }
}

function mapEmbedding(e: api.PlatformEmbedding): ModelEntry {
  return {
    id: String(e.id),
    kind: 'embedding',
    name: e.name,
    provider: e.provider_type === 'ollama' ? 'Ollama' : 'OpenAI 兼容',
    baseUrl: e.base_url || '',
    model: e.model_name,
    keyLast4: (e.api_key_masked || '').replace(/\*/g, ''),
    hasKey: e.has_api_key,
    enabled: e.is_active,
    isDefault: false,
    dimension: e.dimension,
    createdAt: toTs(e.created_at),
  }
}

function mapInvite(i: api.InviteCodeItem): InviteCode {
  return {
    id: String(i.id),
    code: i.code,
    maxUses: i.max_uses,
    usedCount: i.used_count,
    bonusQa: i.bonus_qa,
    expiresAt: i.expires_at ? (i.expires_at.slice(0, 10) ?? null) : null,
    enabled: i.enabled,
    createdAt: toTs(i.created_at),
  }
}

function mapOrg(o: api.PlatformOrg, tiers: PlanTier[]): Org {
  const matched = tiers.find((t) => t.qaQuota != null && t.qaQuota === o.quota_qa_total)
  const tierId = matched ? matched.id : o.quota_qa_total >= 999999 ? 'enterprise' : 'free'
  return {
    id: String(o.id),
    name: o.name,
    slug: o.slug,
    tierId,
    status: o.status === 'suspended' ? 'disabled' : 'active',
    members: o.users,
    qaUsed: o.conversations,
    qaQuota: o.quota_qa_total,
    docQuota: o.quota_docs_total,
    expiresAt: null,
    syncFailures: 0,
    createdAt: toDateStr(o.created_at) ?? '',
    allowMemberAdd: o.allow_member_add !== false,
  }
}

/* ─────────────── 动作层（后端 API） ─────────────── */

export interface Actions {
  login: (email: string, password: string) => Promise<api.AuthUser>
  register: (payload: { name: string; email: string; password: string; invite_code?: string }) => Promise<api.AuthUser>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  createKb: (name: string, category: string) => Promise<void>
  updateKb: (id: string, body: { name?: string; category?: string }) => Promise<void>
  deleteKb: (id: string) => Promise<void>
  ask: (question: string, kbId: number | null, conversationId: number | null) => Promise<api.AskResult>
  loadConversation: (id: string) => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  rate: (turnId: string, rating: 'up' | 'down') => Promise<void>
  saveSettings: (input: { baseUrl: string; apiKey: string; chatModel: string; embeddingBaseUrl: string; embeddingModel: string }) => Promise<void>
  testSettings: () => Promise<api.ApiTestResult>
  updateDisplayName: (name: string) => Promise<void>
  changePassword: (password: string) => Promise<void>
  platformUpdateOrg: (id: string, body: { status?: string; quota_qa_total?: number; quota_docs_total?: number; allow_member_add?: boolean }) => Promise<void>
  platformSaveSettings: (body: Partial<api.PlatformSettings>) => Promise<void>
  platformCreateInvite: (body: { code?: string; note?: string; max_uses?: number; bonus_qa?: number; expires_at?: string | null }) => Promise<void>
  platformUpdateInvite: (id: string, body: { enabled?: boolean; note?: string }) => Promise<void>
  platformDeleteInvite: (id: string) => Promise<void>
  savePlatformModel: (kind: ModelKind, id: string | undefined, input: { name: string; provider: 'OpenAI 兼容' | 'Ollama'; baseUrl: string; apiKey: string; model: string; dimension?: number; isDefault?: boolean; enabled?: boolean }) => Promise<void>
  deletePlatformModel: (kind: ModelKind, id: string) => Promise<void>
  testPlatformModel: (kind: ModelKind, id: string) => Promise<api.TestResult>
}

interface StoreValue {
  state: AppState
  mutate: (fn: (draft: AppState) => void) => void
  notify: (message: string, options?: SnackOptions) => void
  snack: Snack | null
  dismissSnack: () => void
  route: RouteInfo
  navigate: (path: string, mode?: 'slide' | 'fade') => void
  replace: (path: string) => void
  goBack: () => void
  user: api.AuthUser | null
  isAdmin: boolean
  refreshing: boolean
  actions: Actions
}

const StoreContext = createContext<StoreValue | null>(null)

function normalizePath(raw: string): string {
  let p = (raw || '/').split('?')[0]
  if (!p.startsWith('/')) p = `/${p}`
  if (p.length > 1) p = p.replace(/\/+$/, '')
  return p
}

function initialRoute(): RouteInfo {
  return { path: normalizePath(location.hash.replace(/^#/, '') || '/'), mode: 'fade', dir: 'forward', key: 0 }
}

function mergeConversations(prev: Conversation[], next: Conversation[]): Conversation[] {
  return next.map((c) => {
    const old = prev.find((p) => p.id === c.id)
    if (!old) return c
    return { ...c, turns: old.turns, messageCount: old.turns.length ? old.turns.length * 2 : old.messageCount }
  })
}

export function StoreProvider({ children, scope = 'workspace' }: { children: ReactNode; scope?: 'workspace' | 'admin' }) {
  const [state, setState] = useState<AppState | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [user, setUser] = useState<api.AuthUser | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [snack, setSnack] = useState<Snack | null>(null)
  const snackTimer = useRef<number | null>(null)
  const [route, setRoute] = useState<RouteInfo>(() => initialRoute())
  const routeKey = useRef(1)
  const historyIdx = useRef(0)
  const stateRef = useRef<AppState | null>(null)
  stateRef.current = state
  const userRef = useRef<api.AuthUser | null>(null)
  userRef.current = user

  const refresh = useCallback(async (u?: api.AuthUser | null) => {
    const me = u ?? userRef.current
    if (!me) return
    setRefreshing(true)
    try {
      const [kbs, convs, ov, trend, cfg, org] = await Promise.all([
        api.listKbs().catch(() => [] as api.Kb[]),
        api.listConversations().catch(() => [] as api.Conversation[]),
        api.analyticsOverview().catch(() => null),
        api.analyticsTrend(7).catch(() => null),
        api.getApiConfig().catch(() => null),
        api.getOrg(me.org_id).catch(() => null),
      ])
      let adminData: {
        models: ModelEntry[]
        inviteCodes: InviteCode[]
        platformSettings: AppState['platformSettings'] | null
        orgs: Org[] | null
      } | null = null
      // 平台级数据（组织分页、模型 Key 池、邀请码、平台策略）只由独立管理后台（scope="admin"）加载，工作区应用不再拉取
      if (me.is_platform_admin && scope === 'admin') {
        const [pm, pe, pinv, pset, orgsPage] = await Promise.all([
          api.platformModels().catch(() => [] as api.PlatformModel[]),
          api.platformEmbeddings().catch(() => [] as api.PlatformEmbedding[]),
          api.platformInvites().catch(() => [] as api.InviteCodeItem[]),
          api.platformSettings().catch(() => null),
          api.platformOrganizations({ page: 1, page_size: 100 }).catch(() => null),
        ])
        adminData = {
          models: [...pm.map(mapChatModel), ...pe.map(mapEmbedding)],
          inviteCodes: pinv.map(mapInvite),
          platformSettings: pset
            ? { registerMode: pset.register_mode, defaultQaQuota: pset.default_quota_qa, defaultDocQuota: pset.default_quota_docs }
            : null,
          orgs: orgsPage ? orgsPage.items.map((o) => mapOrg(o, stateRef.current?.tiers ?? [])) : null,
        }
      }
      setState((prev) => {
        if (!prev) return prev
        const next: AppState = { ...prev }
        next.kbs = kbs.map(mapKb)
        next.conversations = mergeConversations(prev.conversations, convs.map(mapConv))
        if (ov) {
          next.stats = {
            ...prev.stats,
            kbCount: next.kbs.length,
            docsIndexed: ov.documents_ready,
            qaMonth: ov.qa_count,
            trend: trend && trend.qa.length ? trend.qa : prev.stats.trend,
          }
        }
        if (cfg) next.settings = mapSettings(cfg)
        next.profile = {
          ...prev.profile,
          name: me.display_name || me.email,
          nickname: me.display_name || me.email,
          email: me.email,
          emailVerified: true,
          role: roleLabel(me.roles?.[0]),
          orgName: org?.name ?? prev.profile.orgName,
        }
        next.orgs = prev.orgs.map((o) => (o.slug === 'demo' ? { ...o, members: o.members } : o))
        if (adminData) {
          next.models = adminData.models
          next.inviteCodes = adminData.inviteCodes
          if (adminData.platformSettings) next.platformSettings = adminData.platformSettings
          if (adminData.orgs) next.orgs = adminData.orgs
        }
        return next
      })
    } catch {
      /* 网络失败时保留当前显示的数据 */
    } finally {
      setRefreshing(false)
    }
  }, [scope])

  useEffect(() => {
    let alive = true
    api.onUnauthorized(() => {
      setUser(null)
    })
    ;(async () => {
      let local: AppState | null = null
      try {
        local = await loadAppState()
      } catch {
        local = null
      }
      const base = local ?? createSeed()
      let authed: api.AuthUser | null = null
      try {
        if (api.getTokens()) authed = await api.me()
      } catch {
        api.setTokens(null)
      }
      if (!alive) return
      setState(base)
      setUser(authed)
      setHydrated(true)
      if (authed) void refresh(authed)
    })()
    return () => {
      alive = false
    }
  }, [refresh])

  // 持久化：每次状态变化后稍作合并写入 IndexedDB
  useEffect(() => {
    if (!hydrated || !state) return
    const t = window.setTimeout(() => {
      void saveAppState(state)
    }, 140)
    return () => window.clearTimeout(t)
  }, [state, hydrated])

  // 路由：使用 History API + hash，使浏览器返回键 / 返回手势按进入方向反向过渡
  useEffect(() => {
    const start = initialRoute()
    history.replaceState({ idx: 0, mode: 'fade' }, '', `#${start.path}`)
    historyIdx.current = 0
    const onPop = () => {
      const hs = (history.state ?? {}) as { idx?: number; mode?: 'slide' | 'fade' }
      const nextPath = normalizePath(location.hash.replace(/^#/, '') || '/')
      const nextIdx = typeof hs.idx === 'number' ? hs.idx : historyIdx.current - 1
      const dir: RouteInfo['dir'] = nextIdx < historyIdx.current ? 'back' : 'forward'
      historyIdx.current = nextIdx
      routeKey.current += 1
      setRoute({ path: nextPath, mode: hs.mode ?? 'fade', dir, key: routeKey.current })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((path: string, mode: 'slide' | 'fade' = 'fade') => {
    const nextPath = normalizePath(path)
    const cur = normalizePath(location.hash.replace(/^#/, '') || '/')
    if (cur === nextPath) {
      window.dispatchEvent(new CustomEvent('em:same-route'))
      return
    }
    const idx = historyIdx.current + 1
    historyIdx.current = idx
    history.pushState({ idx, mode }, '', `#${nextPath}`)
    routeKey.current += 1
    setRoute({ path: nextPath, mode, dir: 'forward', key: routeKey.current })
  }, [])

  const replace = useCallback((path: string) => {
    const nextPath = normalizePath(path)
    history.replaceState({ idx: historyIdx.current, mode: 'fade' }, '', `#${nextPath}`)
    routeKey.current += 1
    setRoute({ path: nextPath, mode: 'fade', dir: 'forward', key: routeKey.current })
  }, [])

  const goBack = useCallback(() => {
    history.back()
  }, [])

  const dismissSnack = useCallback(() => {
    if (snackTimer.current) window.clearTimeout(snackTimer.current)
    snackTimer.current = null
    setSnack(null)
  }, [])

  const notify = useCallback((message: string, options: SnackOptions = {}) => {
    if (snackTimer.current) window.clearTimeout(snackTimer.current)
    const next: Snack = { id: Date.now() + Math.random(), message, ...options }
    setSnack(next)
    snackTimer.current = window.setTimeout(() => {
      setSnack((cur) => (cur && cur.id === next.id ? null : cur))
    }, options.actionLabel ? 6500 : 4500)
  }, [])

  useEffect(() => {
    return () => {
      if (snackTimer.current) window.clearTimeout(snackTimer.current)
    }
  }, [])

  const mutate = useCallback((fn: (draft: AppState) => void) => {
    setState((prev) => {
      if (!prev) return prev
      const draft = structuredClone(prev) as AppState
      fn(draft)
      draft.updatedAt = Date.now()
      return draft
    })
  }, [])

  const actions = useMemo<Actions>(() => {
    return {
      async login(email, password) {
        const u = await api.login(email, password)
        setUser(u)
        await refresh(u)
        return u
      },
      async register(payload) {
        const u = await api.register(payload)
        setUser(u)
        await refresh(u)
        return u
      },
      async logout() {
        try {
          await api.logout()
        } catch {
          /* 忽略登出错误 */
        }
        setUser(null)
        setState((prev) => (prev ? { ...prev, activeConversationId: null } : prev))
      },
      refresh: () => refresh(),
      async createKb(name, category) {
        await api.createKb({ name, category })
        await refresh()
      },
      async updateKb(id, body) {
        await api.updateKb(Number(id), body)
        await refresh()
      },
      async deleteKb(id) {
        await api.deleteKb(Number(id))
        await refresh()
      },
      async ask(question, kbId, conversationId) {
        const res = await api.ask({ question, kb_id: kbId, conversation_id: conversationId })
        const convId = res.conversation_id
        const [convs, msgs] = await Promise.all([api.listConversations(), api.listMessages(convId)])
        const turns = turnsFromMessages(msgs)
        if (turns.length) {
          const last = turns[turns.length - 1]
          if (res.confidence != null) last.confidence = Math.round(res.confidence * 100)
          last.latencyMs = res.latency_ms ?? 0
          if (res.notice && res.notice.includes('读取失败')) last.readFailed = true
        }
        const targetId = String(convId)
        setState((prev) => {
          if (!prev) return prev
          const next: AppState = { ...prev }
          const mapped = convs.map(mapConv).map((c) => {
            if (c.id === targetId) return { ...c, turns, messageCount: msgs.length }
            const old = prev.conversations.find((p) => p.id === c.id)
            return old && old.turns.length ? { ...c, turns: old.turns, messageCount: old.messageCount || old.turns.length * 2 } : c
          })
          next.conversations = mapped
          next.activeConversationId = targetId
          next.due = { ...prev.due, dailyUsed: Math.min(prev.due.dailyLimit, prev.due.dailyUsed + 1) }
          next.stats = {
            ...prev.stats,
            qaMonth: prev.stats.qaMonth + 1,
            trend: prev.stats.trend.length
              ? prev.stats.trend.map((v, i, arr) => (i === arr.length - 1 ? v + 1 : v))
              : prev.stats.trend,
          }
          next.orgs = prev.orgs.map((o) => (o.slug === 'demo' ? { ...o, qaUsed: o.qaUsed + 1 } : o))
          return next
        })
        return res
      },
      async loadConversation(id) {
        const msgs = await api.listMessages(Number(id))
        const turns = turnsFromMessages(msgs)
        setState((prev) =>
          prev
            ? {
                ...prev,
                conversations: prev.conversations.map((c) => (c.id === id ? { ...c, turns, messageCount: msgs.length } : c)),
              }
            : prev,
        )
      },
      async deleteConversation(id) {
        await api.deleteConversation(Number(id))
        setState((prev) =>
          prev
            ? {
                ...prev,
                conversations: prev.conversations.filter((c) => c.id !== id),
                activeConversationId: prev.activeConversationId === id ? null : prev.activeConversationId,
              }
            : prev,
        )
      },
      async rate(turnId, rating) {
        await api.sendFeedback(Number(turnId), rating)
      },
      async saveSettings(input) {
        const saved = await api.saveApiConfig({
          base_url: input.baseUrl,
          api_key: input.apiKey || undefined,
          model_name: input.chatModel,
          embedding_base_url: input.embeddingBaseUrl || undefined,
          embedding_model: input.embeddingModel || undefined,
        })
        setState((prev) => (prev ? { ...prev, settings: mapSettings(saved) } : prev))
      },
      testSettings: () => api.testApiConfig(),
      async updateDisplayName(name) {
        const me = userRef.current
        if (!me) return
        await api.updateUser(me.id, { display_name: name })
        setUser({ ...me, display_name: name })
        setState((prev) => (prev ? { ...prev, profile: { ...prev.profile, name, nickname: name } } : prev))
      },
      async changePassword(password) {
        const me = userRef.current
        if (!me) return
        await api.updateUser(me.id, { password })
        setState((prev) => (prev ? { ...prev, profile: { ...prev.profile, passwordChangedAt: Date.now() } } : prev))
      },
      async platformUpdateOrg(id, body) {
        await api.platformUpdateOrg(Number(id), body)
        await refresh()
      },
      async platformSaveSettings(body) {
        await api.platformSaveSettings(body)
        await refresh()
      },
      async platformCreateInvite(body) {
        await api.platformCreateInvite(body)
        await refresh()
      },
      async platformUpdateInvite(id, body) {
        await api.platformUpdateInvite(Number(id), body)
        await refresh()
      },
      async platformDeleteInvite(id) {
        await api.platformDeleteInvite(Number(id))
        await refresh()
      },
      async savePlatformModel(kind, id, input) {
        const providerType = input.provider === 'Ollama' ? 'ollama' : 'openai_compatible'
        if (kind === 'chat') {
          const body: api.PlatformModelInput = {
            name: input.name,
            provider_type: providerType,
            base_url: input.baseUrl,
            model_name: input.model,
            is_default: !!input.isDefault,
            enabled: input.enabled !== false,
          }
          if (input.apiKey) body.api_key = input.apiKey
          if (id) await api.platformUpdateModel(Number(id), body)
          else await api.platformCreateModel(body)
        } else {
          const body: api.PlatformEmbeddingInput = {
            name: input.name,
            provider_type: providerType,
            base_url: input.baseUrl,
            model_name: input.model,
            dimension: input.dimension ?? 1536,
            is_active: input.isDefault ? true : input.enabled !== false,
          }
          if (input.apiKey) body.api_key = input.apiKey
          if (id) await api.platformUpdateEmbedding(Number(id), body)
          else await api.platformCreateEmbedding(body)
        }
        await refresh()
      },
      async deletePlatformModel(kind, id) {
        if (kind === 'chat') await api.platformDeleteModel(Number(id))
        else await api.platformDeleteEmbedding(Number(id))
        await refresh()
      },
      testPlatformModel(kind, id) {
        return kind === 'chat' ? api.platformTestModel(Number(id)) : api.platformTestEmbedding(Number(id))
      },
    }
  }, [refresh])

  const value = useMemo<StoreValue | null>(() => {
    if (!state) return null
    return {
      state,
      mutate,
      notify,
      snack,
      dismissSnack,
      route,
      navigate,
      replace,
      goBack,
      user,
      isAdmin: !!user?.is_platform_admin,
      refreshing,
      actions,
    }
  }, [state, mutate, notify, snack, dismissSnack, route, navigate, replace, goBack, user, refreshing, actions])

  if (!value) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <div className="boot-mark material-symbols-rounded">auto_awesome</div>
        <div className="boot-text">正在打开你的知识工作区…</div>
      </div>
    )
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore 必须在 StoreProvider 内使用')
  return ctx
}

export const ShellContext = createContext<{ scrolled: boolean }>({ scrolled: false })
export function useShell() {
  return useContext(ShellContext)
}
