import type {
  ApiKeyRecord,
  AppState,
  Conversation,
  DataSource,
  InviteCode,
  KnowledgeBase,
  ModelEntry,
  Org,
  PlanTier,
  RedeemCode,
  RedemptionRecord,
  ReferralRecord,
  RemoteDoc,
  SourceRef,
  Turn,
} from './types'

export function uid(prefix = 'id'): string {
  const rnd =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${rnd}`
}

export function isoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(date: Date | string, days: number): string {
  const d = typeof date === 'string' ? new Date(`${date}T00:00:00`) : new Date(date)
  d.setDate(d.getDate() + days)
  return isoDate(d)
}

export function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00`)
  d.setMonth(d.getMonth() + months)
  return isoDate(d)
}

const TIERS: PlanTier[] = [
  { id: 'free', name: '免费版', price: 0, qaQuota: 50, sourceQuota: 2, memberQuota: 3, keyQuota: 1, referral: false, privateDeploy: false, icon: 'layers' },
  { id: 'pro', name: '专业版', price: 99, qaQuota: 500, sourceQuota: 10, memberQuota: 10, keyQuota: 5, referral: false, privateDeploy: false, icon: 'workspace_premium' },
  { id: 'team', name: '团队版', price: 399, qaQuota: 2000, sourceQuota: 20, memberQuota: 50, keyQuota: 20, referral: true, privateDeploy: false, icon: 'groups' },
  { id: 'enterprise', name: '企业版', price: null, qaQuota: null, sourceQuota: null, memberQuota: null, keyQuota: null, referral: true, privateDeploy: true, icon: 'business' },
]

const KBS: KnowledgeBase[] = [
  {
    id: 'kb-product', name: '产品手册', category: '产品', docs: 24, sources: 2, coverage: 96, members: 3, score: 92, qaCount: 56, selected: true,
    dims: { coverage: 92, timeliness: 78, citation: 88, satisfaction: 4.8, sourceHealth: '12/12' },
  },
  {
    id: 'kb-rd', name: '研发规范', category: '研发', docs: 18, sources: 2, coverage: 91, members: 2, score: 84, qaCount: 34,
    dims: { coverage: 86, timeliness: 81, citation: 84, satisfaction: 4.6, sourceHealth: '12/12' },
  },
  {
    id: 'kb-hr', name: '人事制度', category: '人事', docs: 9, sources: 1, coverage: 84, members: 2, score: 79, qaCount: 21,
    dims: { coverage: 80, timeliness: 74, citation: 78, satisfaction: 4.4, sourceHealth: '12/12' },
  },
  {
    id: 'kb-sales', name: '客户案例', category: '产品', docs: 6, sources: 1, coverage: 72, members: 1, score: 74, qaCount: 12,
    dims: { coverage: 70, timeliness: 68, citation: 72, satisfaction: 4.3, sourceHealth: '11/12' },
  },
  {
    id: 'kb-fin', name: '财务流程', category: '财务', docs: 5, sources: 1, coverage: 68, members: 1, score: 70, qaCount: 9,
    dims: { coverage: 66, timeliness: 72, citation: 70, satisfaction: 4.2, sourceHealth: '11/12' },
  },
  {
    id: 'kb-rag', name: 'RAG 线上验证库', category: '研发', docs: 1, sources: 1, coverage: 60, members: 1, score: 62, qaCount: 0,
    dims: { coverage: 60, timeliness: 60, citation: 58, satisfaction: 4.0, sourceHealth: '10/12' },
  },
]

function seedSources(now: number): DataSource[] {
  return [
    { id: 'src-oss', name: '阿里云 OSS', kind: '对象存储', icon: 'cloud', endpoint: 'https://oss-cn-hangzhou.aliyuncs.com/em-docs', credentialHint: 'AccessKey ••••7K2P', kbIds: ['kb-product', 'kb-sales'], docs: 12, status: 'connected', lastSyncLabel: '2 分钟前', lastSyncAt: now - 2 * 60_000, syncSeconds: 1.1 },
    { id: 'src-feishu', name: '飞书云文档', kind: '在线文档', icon: 'description', endpoint: 'https://open.feishu.cn/open-apis/drive/v1', credentialHint: 'App Secret ••••F9QA', kbIds: ['kb-product', 'kb-hr'], docs: 8, status: 'connected', lastSyncLabel: '10 分钟前', lastSyncAt: now - 10 * 60_000, syncSeconds: 1.4 },
    { id: 'src-notion', name: 'Notion', kind: '在线文档', icon: 'article', endpoint: 'https://api.notion.com/v1/search', credentialHint: 'Integration Token ••••N3T0', kbIds: ['kb-rd', 'kb-hr'], docs: 9, status: 'connected', lastSyncLabel: '1 小时前', lastSyncAt: now - 60 * 60_000, syncSeconds: 1.6 },
    { id: 'src-webdav', name: 'WebDAV 文件服务器', kind: '文件服务器', icon: 'sync_problem', endpoint: 'https://dav.example.com/knowledge/', credentialHint: '凭据已过期，需要更新', kbIds: ['kb-hr'], docs: 23, status: 'failed', lastSyncLabel: '同步失败：凭据过期，点击重试', lastSyncAt: now - 3 * 60 * 60_000, error: '凭据过期，点击重试', syncSeconds: 0.9 },
    { id: 'src-http', name: 'HTTP 接口（自建文档服务）', kind: 'HTTP 接口', icon: 'api', endpoint: 'https://docs-api.example.com/v1/documents', credentialHint: 'Bearer ••••H7D1', kbIds: ['kb-rd', 'kb-fin'], docs: 14, status: 'connected', lastSyncLabel: '3 分钟前', lastSyncAt: now - 3 * 60_000, syncSeconds: 1.0 },
  ]
}

function seedDocs(now: number): RemoteDoc[] {
  const day = 86_400_000
  return [
    { id: 'd-format', kbId: 'kb-product', sourceId: 'src-oss', name: '产品手册.pdf', docNumber: 2, snippet: '企业级知识库平台支持多租户隔离与 RAG 问答；文档解析支持 PDF、DOCX、TXT 三种格式。', shortCite: '支持多租户隔离与 RAG 问答', keywords: ['文档格式', '文档', '格式', 'pdf', 'docx', 'txt', '解析', '多租户', 'rag', '知识库'], indexedAt: now - 1 * day },
    { id: 'd-employee-2026', kbId: 'kb-product', sourceId: 'src-feishu', name: '员工手册 2026.pdf', docNumber: 7, snippet: '仅支持 PDF / DOCX / TXT 格式，单文件不超过 50MB；扫描件需先完成 OCR 后再建立索引。', shortCite: '仅支持 PDF / DOCX / TXT', keywords: ['文档格式', '格式', 'pdf', 'docx', 'txt', '扫描', 'ocr', '文件'], indexedAt: now - 2 * day },
    { id: 'd-auth', kbId: 'kb-rd', sourceId: 'src-notion', name: '接口鉴权规范.md', docNumber: 12, snippet: '所有开放接口使用 Bearer Token 鉴权，密钥通过请求头 Authorization 传递；生产环境仅允许 HTTPS，令牌有效期 24 小时。', shortCite: '开放接口使用 Bearer Token 鉴权', keywords: ['接口', '鉴权', 'token', 'bearer', 'authorization', 'https', '密钥', '令牌'], indexedAt: now - 4 * day },
    { id: 'd-perm', kbId: 'kb-rd', sourceId: 'src-notion', name: '系统权限申请流程.md', docNumber: 14, snippet: '系统权限需在 IT 服务台提交申请，直属主管审批后由管理员开通，高危权限需安全负责人复核。', shortCite: 'IT 服务台申请，主管审批', keywords: ['系统权限', '权限', '申请', '审批', '服务台', '高危', '管理员'], indexedAt: now - 5 * day },
    { id: 'd-api-style', kbId: 'kb-rd', sourceId: 'src-http', name: 'API 设计规范.md', docNumber: 16, snippet: '接口路径统一使用小写短横线命名，版本号放在路径前缀 /api/v1；所有响应必须包含 request_id 字段。', shortCite: '路径用小写短横线，版本放前缀', keywords: ['接口', '规范', '命名', '路径', '版本', 'request_id'], indexedAt: now - 9 * day },
    { id: 'd-onboard', kbId: 'kb-hr', sourceId: 'src-feishu', name: '员工入职指南.pdf', docNumber: 21, snippet: '入职需准备身份证原件、学历证明、离职证明、体检报告与银行卡信息，并于入职当天签署保密协议。', shortCite: '身份证、学历证明、离职证明等 5 项材料', keywords: ['入职', '新人', '新员工', '材料', '准备', '报到', '体检', '离职证明', '银行卡'], indexedAt: now - 3 * day },
    { id: 'd-leave', kbId: 'kb-hr', sourceId: 'src-notion', name: '考勤与休假制度.pdf', docNumber: 22, snippet: '年假按工龄计算，入职满一年可享 5 天年假；请假需提前在 OA 系统提交申请，连续 3 天以上需部门负责人审批。', shortCite: '年假 5 天起，请假走 OA', keywords: ['请假', '年假', '休假', '考勤', 'oa', '审批', '工龄'], indexedAt: now - 8 * day },
    { id: 'd-remote-hr', kbId: 'kb-hr', sourceId: 'src-webdav', name: '远程制度汇编 2026.pdf', docNumber: 23, snippet: '远程制度汇编：员工差旅住宿标准与财务流程保持一致，一线城市每晚不超过 600 元；外派补贴按每天 120 元计算。', shortCite: '外派补贴每天 120 元，住宿标准同财务', keywords: ['外派', '补贴', '远程', '差旅', '住宿', '制度汇编'], indexedAt: now - 12 * day },
    { id: 'd-travel', kbId: 'kb-fin', sourceId: 'src-http', name: '差旅报销标准.pdf', docNumber: 31, snippet: '差旅报销标准：一线城市住宿每晚不超过 600 元，其他城市不超过 450 元；交通优先选择高铁二等座，报销需在出差结束后 15 个工作日内提交。', shortCite: '一线城市住宿 ≤600 元/晚，15 个工作日内报销', keywords: ['差旅', '报销', '住宿', '交通', '标准', '出差', '高铁', '差旅报销标准'], indexedAt: now - 6 * day },
    { id: 'd-invoice', kbId: 'kb-fin', sourceId: 'src-http', name: '发票开具与报销流程.pdf', docNumber: 32, snippet: '报销发票需为增值税普通发票或专用发票，抬头与税号须与公司主体一致；单笔超过 5,000 元需附合同与验收单。', shortCite: '抬头税号一致，超 5,000 元附合同', keywords: ['发票', '开具', '报销', '税号', '抬头', '合同', '验收'], indexedAt: now - 11 * day },
    { id: 'd-case', kbId: 'kb-sales', sourceId: 'src-oss', name: '企业知识库落地案例.pdf', docNumber: 41, snippet: '某制造企业接入 EnterpriseMind AI 后，客服平均响应时间缩短 42%，新员工培训周期从 2 周降至 5 天。', shortCite: '客服响应缩短 42%，培训周期降至 5 天', keywords: ['客户', '案例', '制造', '客服', '响应', '培训', '效果'], indexedAt: now - 7 * day },
    { id: 'd-rag', kbId: 'kb-rag', sourceId: 'src-oss', name: '验证文档.txt', docNumber: 51, snippet: '这是一篇用于线上验证的文档，用于确认检索、引用与权限隔离是否正常。', shortCite: '用于确认检索、引用与权限隔离', keywords: ['验证', '测试', '检索', '引用', '权限隔离'], indexedAt: now - 13 * day },
  ]
}

function refOf(docs: RemoteDoc[], sources: DataSource[], docId: string, relevance: number, top = false): SourceRef {
  const d = docs.find((x) => x.id === docId)!
  const s = sources.find((x) => x.id === d.sourceId)!
  return {
    docId: d.id,
    name: d.name,
    docNumber: d.docNumber,
    supporting: `文档 #${d.docNumber} · ${top ? '相关度最高：' : ''}${d.shortCite}`,
    snippet: d.snippet,
    relevance,
    sourceId: s.id,
    sourceName: s.name,
  }
}

function seedConversations(docs: RemoteDoc[], sources: DataSource[], now: number): Conversation[] {
  const day = new Date(now)
  const at = (daysAgo: number, h: number, m: number) => {
    const d = new Date(day)
    d.setDate(d.getDate() - daysAgo)
    d.setHours(h, m, 0, 0)
    return d.getTime()
  }
  const turn = (question: string, answer: string, confidence: number, latencyMs: number, refs: SourceRef[], createdAt: number, bookmarked = false): Turn => ({
    id: uid('turn'), question, answer, confidence, latencyMs, sources: refs, readFailed: false, feedback: null, bookmarked, createdAt,
  })

  const formatRefs = [refOf(docs, sources, 'd-format', 96, true), refOf(docs, sources, 'd-employee-2026', 81)]
  const c1: Conversation = {
    id: 'conv-format', title: '知识库支持哪些文档格式？', kbId: 'kb-product', messageCount: 2, createdAt: at(0, 21, 20), updatedAt: at(0, 21, 22),
    turns: [turn(
      '知识库支持哪些文档格式？',
      '企业级知识库平台支持多租户隔离与 RAG 问答；文档解析支持 PDF、DOCX、TXT 三种格式。相关来源：[1] 产品手册.pdf、[2] 员工手册 2026.pdf',
      76, 91, formatRefs, at(0, 21, 22), true,
    )],
  }
  const c2: Conversation = {
    id: 'conv-perm', title: '如何申请系统权限？', kbId: 'kb-rd', messageCount: 4, createdAt: at(0, 14, 1), updatedAt: at(0, 14, 5),
    turns: [
      turn(
        '如何申请系统权限？',
        '系统权限需在 IT 服务台提交申请，经直属主管审批后由管理员开通；高危权限还需要安全负责人复核。相关来源：[1] 系统权限申请流程.md、[2] 接口鉴权规范.md',
        82, 108, [refOf(docs, sources, 'd-perm', 94, true), refOf(docs, sources, 'd-auth', 73)], at(0, 14, 3),
      ),
      turn(
        '高危权限由谁复核？',
        '高危权限需在直属主管审批后，再由安全负责人复核，最后由管理员开通。相关来源：[1] 系统权限申请流程.md',
        86, 84, [refOf(docs, sources, 'd-perm', 97, true)], at(0, 14, 5),
      ),
    ],
  }
  const c3: Conversation = {
    id: 'conv-onboard', title: '新人入职需要了解什么？', kbId: 'kb-hr', messageCount: 6, createdAt: at(1, 18, 18), updatedAt: at(1, 18, 30),
    turns: [
      turn(
        '新人入职需要准备什么材料？',
        '入职需准备身份证原件、学历证明、离职证明、体检报告与银行卡信息，并于入职当天签署保密协议。相关来源：[1] 员工入职指南.pdf',
        88, 97, [refOf(docs, sources, 'd-onboard', 95, true)], at(1, 18, 20),
      ),
      turn(
        '年假有几天？',
        '年假按工龄计算，入职满一年可享 5 天年假。相关来源：[1] 考勤与休假制度.pdf',
        79, 88, [refOf(docs, sources, 'd-leave', 91, true)], at(1, 18, 25),
      ),
      turn(
        '请假需要提前申请吗？',
        '需要。请假需提前在 OA 系统提交申请，连续 3 天以上还需部门负责人审批。相关来源：[1] 考勤与休假制度.pdf',
        84, 93, [refOf(docs, sources, 'd-leave', 93, true)], at(1, 18, 30),
      ),
    ],
  }
  const c4: Conversation = {
    id: 'conv-travel', title: '差旅报销标准是多少？', kbId: 'kb-fin', messageCount: 2, createdAt: at(3, 10, 10), updatedAt: at(3, 10, 12),
    turns: [turn(
      '差旅报销标准是多少？',
      '一线城市住宿每晚不超过 600 元，其他城市不超过 450 元；交通优先选择高铁二等座，报销需在出差结束后 15 个工作日内提交。相关来源：[1] 差旅报销标准.pdf',
      84, 103, [refOf(docs, sources, 'd-travel', 96, true)], at(3, 10, 12),
    )],
  }
  const c5: Conversation = {
    id: 'conv-auth', title: '接口鉴权怎么规定？', kbId: 'kb-rd', messageCount: 3, createdAt: at(4, 16, 38), updatedAt: at(4, 16, 40),
    turns: [turn(
      '接口鉴权怎么规定？',
      '所有开放接口使用 Bearer Token 鉴权，密钥通过请求头 Authorization 传递；生产环境仅允许 HTTPS，令牌有效期 24 小时。相关来源：[1] 接口鉴权规范.md',
      87, 112, [refOf(docs, sources, 'd-auth', 95, true)], at(4, 16, 40),
    )],
  }
  return [c1, c2, c3, c4, c5]
}

function seedOrgs(today: string): Org[] {
  const mk = (id: string, name: string, slug: string, tierId: string, status: Org['status'], members: number, qaUsed: number, expiresAt: string | null, extra: Partial<Org> = {}): Org => ({
    id, name, slug, tierId, status, members, qaUsed, qaQuota: null, docQuota: tierId === 'enterprise' ? -1 : 200, expiresAt,
    syncFailures: 0, createdAt: addDays(today, -120), allowMemberAdd: true, ...extra,
  })
  return [
    mk('org-demo', '示例科技', 'demo', 'team', 'active', 4, 132, addDays(today, 30), { syncFailures: 1, createdAt: addDays(today, -142), note: '当前工作区' }),
    mk('org-xinghe', '星河数据', 'xinghe', 'pro', 'active', 6, 480, addDays(today, 6), { syncFailures: 1, createdAt: addDays(today, -96) }),
    mk('org-lanhai', '蓝海咨询', 'lanhai', 'free', 'trial', 2, 12, addDays(today, 3), { syncFailures: 1, createdAt: addDays(today, -27) }),
    mk('org-aurora', '极光实验室', 'aurora', 'team', 'disabled', 8, 0, addDays(today, -5), { createdAt: addDays(today, -210), note: '到期未续' }),
    mk('org-chenxing', '晨星教育', 'chenxing', 'enterprise', 'active', 30, 1820, null, { privateDeploy: true, docQuota: -1, createdAt: addDays(today, -320) }),
    mk('org-yunshan', '云杉科技', 'yunshan', 'team', 'active', 6, 360, addDays(today, 45)),
    mk('org-beichen', '北辰物流', 'beichen', 'pro', 'active', 5, 300, addDays(today, 20)),
    mk('org-qinghe', '青禾生物', 'qinghe', 'pro', 'active', 4, 240, addDays(today, 12)),
    mk('org-yuanshan', '远山制造', 'yuanshan', 'team', 'active', 4, 280, addDays(today, 60)),
    mk('org-mobai', '墨白设计', 'mobai', 'free', 'trial', 3, 40, addDays(today, 10)),
    mk('org-qimu', '栖木教育', 'qimu', 'free', 'trial', 3, 10, addDays(today, 8)),
    mk('org-haiyue', '海岳咨询', 'haiyue', 'pro', 'active', 4, 256, addDays(today, 25)),
    mk('org-qiming', '启明医疗', 'qiming', 'team', 'active', 4, 310, addDays(today, 50)),
    mk('org-kunpeng', '鲲鹏智造', 'kunpeng', 'pro', 'active', 3, 40, addDays(today, 18)),
  ]
}

export function createSeed(): AppState {
  const now = Date.now()
  const today = isoDate(new Date(now))
  const sources = seedSources(now)
  const docs = seedDocs(now)

  const apiKeys: ApiKeyRecord[] = [
    { id: 'key-7f3a', name: '生产环境集成', prefix: 'em_live', last4: '7F3A', kbIds: ['kb-product', 'kb-rd'], enabled: true, createdAt: now - 12 * 86_400_000, lastUsedAt: now - 2 * 60_000 },
    { id: 'key-a19c', name: '数据同步服务', prefix: 'em_live', last4: 'A19C', kbIds: null, enabled: true, createdAt: now - 60 * 86_400_000, lastUsedAt: now - 86_400_000 },
    { id: 'key-0b4e', name: '测试沙箱', prefix: 'em_test', last4: '0B4E', kbIds: ['kb-rag'], enabled: false, createdAt: now - 78 * 86_400_000, lastUsedAt: null },
  ]

  const redeemCodes: RedeemCode[] = [
    { id: 'rc-1', code: 'EM7K-2QX9-A1B2', type: 'team7', maxUses: 1, usedCount: 0, enabled: true, expiresAt: '2027-01-31', createdAt: now - 1 * 86_400_000 },
    { id: 'rc-2', code: 'EM7K-8H3M-C4D5', type: 'qa200', maxUses: 1, usedCount: 1, enabled: true, expiresAt: '2027-01-31', createdAt: now - 2 * 86_400_000 },
    { id: 'rc-3', code: 'EM7K-6T1R-E7F8', type: 'source2', maxUses: 1, usedCount: 0, enabled: false, expiresAt: '2027-01-31', createdAt: now - 3 * 86_400_000 },
    { id: 'rc-4', code: 'EM7K-4W5Y-G9H0', type: 'team7', maxUses: 1, usedCount: 0, enabled: true, expiresAt: '2027-03-31', createdAt: now - 4 * 86_400_000 },
    { id: 'rc-5', code: 'EM7K-1P6N-J2K3', type: 'qa200', maxUses: 1, usedCount: 0, enabled: true, expiresAt: '2027-03-31', createdAt: now - 5 * 86_400_000 },
  ]

  const redemptions: RedemptionRecord[] = [
    { id: 'rd-1', code: 'EM7K-OLD1-TEAM', type: 'team7', label: '团队版 7 天体验', effectText: '到期日 → 2027-01-31', createdAt: new Date(2026, 10, 18, 10, 20).getTime() },
    { id: 'rd-2', code: 'EM7K-OLD2-QA00', type: 'qa200', label: '问答额度 +200 次', effectText: '本月额度 +200', createdAt: new Date(2026, 9, 2, 15, 5).getTime() },
  ]

  const referralRecords: ReferralRecord[] = [
    { id: 'ref-1', name: '陈工', email: 'chen@example.com', status: 'paid', detail: '已升级专业版 · 返利 100 次已到账', bonus: 100, joinedAt: now - 21 * 86_400_000 },
    { id: 'ref-2', name: '李敏', email: 'limin@example.com', status: 'pending', detail: '未升级 · 待结算 50 次', bonus: 50, joinedAt: now - 9 * 86_400_000 },
    { id: 'ref-3', name: '王磊', email: 'wanglei@example.com', status: 'paid', detail: '已升级团队版 · 返利 200 次已到账', bonus: 200, joinedAt: now - 33 * 86_400_000 },
  ]

  const models: ModelEntry[] = [
    { id: 'm-deepseek', kind: 'chat', name: 'deepseek-chat', provider: 'OpenAI 兼容', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', keyLast4: '1234', hasKey: true, enabled: true, isDefault: true, createdAt: now - 40 * 86_400_000 },
    { id: 'm-qwen', kind: 'chat', name: 'qwen-plus（备用）', provider: 'OpenAI 兼容', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', keyLast4: '9A2F', hasKey: true, enabled: false, isDefault: false, createdAt: now - 25 * 86_400_000 },
    { id: 'm-openai-embed', kind: 'embedding', name: 'text-embedding-3-small', provider: 'OpenAI 兼容', baseUrl: 'https://api.openai.com/v1', model: 'text-embedding-3-small', keyLast4: 'B7E1', hasKey: true, enabled: true, isDefault: true, dimension: 1536, createdAt: now - 40 * 86_400_000 },
    { id: 'm-bge', kind: 'embedding', name: 'bge-m3（本地 Ollama）', provider: 'Ollama', baseUrl: 'http://127.0.0.1:11434', model: 'bge-m3', keyLast4: '', hasKey: false, enabled: false, isDefault: false, dimension: 1024, createdAt: now - 15 * 86_400_000 },
  ]

  const inviteCodes: InviteCode[] = [
    { id: 'inv-1', code: 'JJRHEMYM', maxUses: 5, usedCount: 1, bonusQa: 20, expiresAt: null, enabled: true, createdAt: now - 8 * 86_400_000 },
    { id: 'inv-2', code: 'K7M2QF4D', maxUses: 1, usedCount: 1, bonusQa: 10, expiresAt: null, enabled: true, createdAt: now - 14 * 86_400_000 },
    { id: 'inv-3', code: 'T8UI2XKA', maxUses: 1, usedCount: 0, bonusQa: 0, expiresAt: null, enabled: false, createdAt: now - 21 * 86_400_000 },
    { id: 'inv-4', code: 'WELCOME26', maxUses: 50, usedCount: 12, bonusQa: 0, expiresAt: '2027-01-31', enabled: true, createdAt: now - 30 * 86_400_000 },
  ]

  return {
    schema: 2,
    updatedAt: now,
    loggedIn: false,
    ui: { railCollapsed: false, notificationsReadAt: 0 },
    profile: {
      name: '张明', nickname: '张明', email: 'zhangming@company.com', emailVerified: true, role: '所有者', orgName: '示例科技',
      passwordChangedAt: now - 30 * 86_400_000,
    },
    stats: { kbCount: 4, docsIndexed: 86, sources: 12, qaMonth: 132, trend: [8, 11, 13, 15, 17, 19, 21] },
    due: { dailyUsed: 120, dailyLimit: 150, apiCalls: 1204, rateLimit: 60, storageUsed: 100, storageQuota: 100, sourceBonus: 0 },
    tiers: TIERS.map((t) => ({ ...t })),
    currentTierId: 'team',
    periodEnd: addDays(today, 30),
    kbs: KBS.map((k) => ({ ...k, dims: { ...k.dims } })),
    docs,
    sources,
    conversations: seedConversations(docs, sources, now),
    activeConversationId: 'conv-format',
    apiKeys,
    redeemCodes,
    redemptions,
    referrals: { link: 'https://enterprisemind.ai/r/EM7K2Q', invited: 3, totalBonus: 300, pending: 50, records: referralRecords },
    settings: { baseUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-configured-demo-key', chatModel: 'deepseek-chat', embeddingBaseUrl: '', embeddingModel: '' },
    orgs: seedOrgs(today),
    models,
    platformSettings: { registerMode: 'invite', defaultQaQuota: 100, defaultDocQuota: 20 },
    inviteCodes,
    platformReferral: { paidOut: 2300, inviters: 14, pending: 150, pendingPeople: 3 },
  }
}

export const REDEEM_LABELS: Record<RedeemCode['type'], string> = {
  team7: '团队版 7 天体验',
  pro7: '专业版 7 天体验',
  qa200: '问答额度 +200 次',
  source2: '数据源 +2 个',
}

export const REDEEM_SHORT: Record<RedeemCode['type'], string> = {
  team7: '团队版 7 天',
  pro7: '专业版 7 天',
  qa200: '问答 +200 次',
  source2: '数据源 +2 个',
}

export const CONNECTOR_TYPES = [
  { kind: '阿里云 OSS', icon: 'cloud', hint: 'Bucket 域名与 AccessKey' },
  { kind: '飞书云文档', icon: 'description', hint: '应用 App ID 与 App Secret' },
  { kind: 'Notion', icon: 'article', hint: 'Integration Token 与数据库授权' },
  { kind: 'WebDAV 文件服务器', icon: 'folder_shared', hint: '服务器地址与账号密码' },
  { kind: 'HTTP 接口', icon: 'api', hint: '自建文档服务的只读接口' },
  { kind: 'S3 兼容存储', icon: 'cloud_done', hint: 'Endpoint、Bucket 与密钥' },
]
