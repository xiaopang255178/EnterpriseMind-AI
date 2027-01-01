export type RegisterMode = 'open' | 'invite' | 'closed'
export type OrgStatus = 'active' | 'trial' | 'disabled'
export type Feedback = 'up' | 'down' | null
export type RedeemType = 'team7' | 'qa200' | 'source2' | 'pro7'
export type ModelKind = 'chat' | 'embedding'

export interface PlanTier {
  id: string
  name: string
  price: number | null // null = 定制报价
  qaQuota: number | null // null = 不限
  sourceQuota: number | null
  memberQuota: number | null
  keyQuota: number | null
  referral: boolean
  privateDeploy: boolean
  icon: string
}

export interface Org {
  id: string
  name: string
  slug: string
  tierId: string
  status: OrgStatus
  members: number
  qaUsed: number
  qaQuota: number | null // null = 跟随套餐档位；-1 = 不限
  docQuota: number
  expiresAt: string | null // ISO date (YYYY-MM-DD) or null
  syncFailures: number
  createdAt: string
  note?: string
  privateDeploy?: boolean
  allowMemberAdd: boolean // 平台管理员控制：该组织是否允许组织管理员添加成员
}

export interface KnowledgeBase {
  id: string
  name: string
  category: string
  docs: number
  sources: number
  coverage: number
  members: number
  score: number
  qaCount: number
  dims: {
    coverage: number
    timeliness: number
    citation: number
    satisfaction: number
    sourceHealth: string
  }
  selected?: boolean
}

export interface RemoteDoc {
  id: string
  kbId: string
  sourceId: string
  name: string
  docNumber: number
  snippet: string
  shortCite: string
  keywords: string[]
  indexedAt: number // epoch ms
}

export interface DataSource {
  id: string
  name: string
  kind: string
  icon: string
  endpoint: string
  credentialHint: string
  kbIds: string[]
  docs: number
  status: 'connected' | 'failed'
  lastSyncLabel: string
  lastSyncAt: number
  error?: string
  syncSeconds: number
}

export interface SourceRef {
  docId: string
  name: string
  docNumber: number
  supporting: string
  snippet: string
  relevance: number
  sourceId: string
  sourceName: string
}

export interface Turn {
  id: string
  question: string
  answer: string
  confidence: number
  latencyMs: number
  sources: SourceRef[]
  readFailed: boolean
  feedback: Feedback
  bookmarked: boolean
  createdAt: number
}

export interface Conversation {
  id: string
  title: string
  kbId: string
  messageCount: number
  updatedAt: number
  createdAt: number
  turns: Turn[]
}

export interface ApiKeyRecord {
  id: string
  name: string
  prefix: 'em_live' | 'em_test'
  last4: string
  kbIds: string[] | null // null = 全部知识库
  enabled: boolean
  createdAt: number
  lastUsedAt: number | null
}

export interface RedeemCode {
  id: string
  code: string
  type: RedeemType
  maxUses: number
  usedCount: number
  enabled: boolean
  expiresAt: string // YYYY-MM-DD
  createdAt: number
}

export interface RedemptionRecord {
  id: string
  code: string
  type: RedeemType
  label: string
  effectText: string
  createdAt: number
}

export interface ReferralRecord {
  id: string
  name: string
  email: string
  status: 'paid' | 'pending'
  detail: string
  bonus: number
  joinedAt: number
}

export interface ModelEntry {
  id: string
  kind: ModelKind
  name: string
  provider: 'OpenAI 兼容' | 'Ollama'
  baseUrl: string
  model: string
  keyLast4: string
  hasKey: boolean
  enabled: boolean
  isDefault: boolean
  dimension?: number
  createdAt: number
}

export interface InviteCode {
  id: string
  code: string
  maxUses: number
  usedCount: number
  bonusQa: number
  expiresAt: string | null
  enabled: boolean
  createdAt: number
}

export interface Settings {
  baseUrl: string
  apiKey: string
  chatModel: string
  embeddingBaseUrl: string
  embeddingModel: string
}

export interface AppState {
  schema: number
  updatedAt: number
  loggedIn: boolean
  ui: {
    railCollapsed: boolean
    notificationsReadAt: number
  }
  profile: {
    name: string
    nickname: string
    email: string
    emailVerified: boolean
    role: string
    orgName: string
    passwordChangedAt: number
  }
  stats: {
    kbCount: number
    docsIndexed: number
    sources: number
    qaMonth: number
    trend: number[]
  }
  due: {
    dailyUsed: number
    dailyLimit: number
    apiCalls: number
    rateLimit: number
    storageUsed: number
    storageQuota: number
    sourceBonus: number
  }
  tiers: PlanTier[]
  currentTierId: string
  periodEnd: string
  kbs: KnowledgeBase[]
  docs: RemoteDoc[]
  sources: DataSource[]
  conversations: Conversation[]
  activeConversationId: string | null
  apiKeys: ApiKeyRecord[]
  redeemCodes: RedeemCode[]
  redemptions: RedemptionRecord[]
  referrals: {
    link: string
    invited: number
    totalBonus: number
    pending: number
    records: ReferralRecord[]
  }
  settings: Settings
  orgs: Org[]
  models: ModelEntry[]
  platformSettings: {
    registerMode: RegisterMode
    defaultQaQuota: number
    defaultDocQuota: number
  }
  inviteCodes: InviteCode[]
  platformReferral: {
    paidOut: number
    inviters: number
    pending: number
    pendingPeople: number
  }
}

export interface RouteInfo {
  path: string
  mode: 'slide' | 'fade'
  dir: 'forward' | 'back'
  key: number
}
