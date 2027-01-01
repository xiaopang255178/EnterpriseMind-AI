import type { AppState, DataSource, InviteCode, ModelEntry, Org, PlanTier, RedeemCode } from './types'
import { REDEEM_SHORT } from './seed'

export { uid } from './seed'

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function fmtInt(n: number): string {
  return n.toLocaleString('en-US')
}

export function formatDate(input: string | number): string {
  const d = typeof input === 'number' ? new Date(input) : new Date(`${input}T00:00:00`)
  if (Number.isNaN(d.getTime())) return String(input)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function formatShort(input: string | number): string {
  const d = typeof input === 'number' ? new Date(input) : new Date(`${input}T00:00:00`)
  if (Number.isNaN(d.getTime())) return String(input)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function relativeTime(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts)
  const min = Math.floor(diff / 60_000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hours = Math.floor(min / 60)
  if (hours < 24 && startOfDay(ts) === startOfDay(now)) return `${hours} 小时前`
  const dayDiff = Math.round((startOfDay(now) - startOfDay(ts)) / 86_400_000)
  if (dayDiff === 1) return '昨天'
  if (dayDiff > 1 && dayDiff < 7) return `${dayDiff} 天前`
  return formatShort(ts)
}

export function conversationTimeLabel(ts: number, now = Date.now()): string {
  const dayDiff = Math.round((startOfDay(now) - startOfDay(ts)) / 86_400_000)
  if (dayDiff === 0) return `今天 ${formatTime(ts)}`
  if (dayDiff === 1) return `昨天 ${formatTime(ts)}`
  return `${formatShort(ts)} ${formatTime(ts)}`
}

export function daysUntil(dateStr: string, now = Date.now()): number {
  const target = new Date(`${dateStr}T23:59:59`).getTime()
  return Math.ceil((target - now) / 86_400_000)
}

export function extractHost(url: string): string {
  try {
    const u = new URL(url)
    return u.host + (u.pathname !== '/' ? u.pathname.replace(/\/$/, '') : '')
  } catch {
    return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  }
}

export function tierById(state: AppState, id: string): PlanTier {
  return state.tiers.find((t) => t.id === id) ?? state.tiers[0]
}

export function currentOrg(state: AppState): Org {
  return state.orgs.find((o) => o.slug === 'demo') ?? state.orgs[0]
}

export function qaLimitOf(org: Org, tier: PlanTier): number | null {
  if (org.qaQuota === -1) return null
  return org.qaQuota ?? tier.qaQuota
}

export function tierPriceLabel(tier: PlanTier): string {
  if (tier.price === null) return '定制报价'
  return `¥${fmtInt(tier.price)} / 月`
}

export function tierLimit(value: number | null, unit: string): string {
  return value === null ? '不限' : `${fmtInt(value)} ${unit}`.trim()
}

export function tierSupporting(tier: PlanTier): string {
  if (tier.id === 'enterprise' || (tier.price === null && tier.qaQuota === null)) {
    return '定制报价 · 问答不限 · 数据源不限 · 成员不限 · 私有化部署 · 专属 Key 池'
  }
  return [
    tierPriceLabel(tier),
    `问答 ${tierLimit(tier.qaQuota, '次')}`,
    `数据源 ${tierLimit(tier.sourceQuota, '个')}`,
    `成员 ${tierLimit(tier.memberQuota, '人')}`,
    `密钥 ${tierLimit(tier.keyQuota, '个')}`,
    tier.referral ? '含邀请返利' : '不含邀请返利',
  ].join(' · ')
}

export function tierChipLabel(tier: PlanTier): string {
  if (tier.price === null) return `${tier.name} 定制`
  if (tier.price === 0) return tier.name
  return `${tier.name} ¥${fmtInt(tier.price)}/月`
}

export function orgSupporting(state: AppState, org: Org): string {
  const tier = tierById(state, org.tierId)
  const memberLimit = tier.memberQuota === null ? '不限' : fmtInt(tier.memberQuota)
  const qaLimit = qaLimitOf(org, tier)
  if (org.status === 'disabled') {
    return `${tier.name} · 成员 ${org.members} / ${memberLimit} · 已停用${org.note ? `（${org.note}）` : ''}`
  }
  const parts = [tier.name, `成员 ${org.members} / ${memberLimit}`, `本月问答 ${fmtInt(org.qaUsed)} / ${qaLimit === null ? '不限' : fmtInt(qaLimit)}`]
  if (org.status === 'trial') parts.push('试用')
  else if (org.privateDeploy || tier.privateDeploy) parts.push('私有化部署')
  else if (org.expiresAt) parts.push(`到期 ${org.expiresAt}`)
  return parts.join(' · ')
}

export function orgCategory(org: Org): 'trial' | 'paid' | 'disabled' {
  if (org.status === 'disabled') return 'disabled'
  if (org.status === 'trial') return 'trial'
  return 'paid'
}

export function sourceSupporting(s: DataSource): string {
  if (s.status === 'failed') return `同步失败：${s.error ?? '连接异常，点击重试'}`
  return `已连接 · 文档 ${fmtInt(s.docs)} · 最近同步 ${s.lastSyncLabel}`
}

export function kbSupporting(k: { docs: number; sources: number; coverage: number; members: number }): string {
  return `文档 ${fmtInt(k.docs)} · 数据源 ${k.sources} 个 · 覆盖 ${k.coverage}% · 成员 ${k.members}`
}

export type RedeemStatus = 'valid' | 'used' | 'disabled' | 'expired'

export function redeemStatus(c: RedeemCode, now = Date.now()): RedeemStatus {
  if (c.usedCount >= c.maxUses) return 'used'
  if (!c.enabled) return 'disabled'
  if (c.expiresAt && daysUntil(c.expiresAt, now) < 0) return 'expired'
  return 'valid'
}

export function redeemSupporting(c: RedeemCode, now = Date.now()): string {
  const base = `${REDEEM_SHORT[c.type]} · 已用 ${c.usedCount} / ${c.maxUses}`
  const st = redeemStatus(c, now)
  if (st === 'used') return `${base} · 已核销`
  if (st === 'disabled') return `${base} · 已停用`
  if (st === 'expired') return `${base} · 已过期`
  const days = c.expiresAt ? daysUntil(c.expiresAt, now) : 9999
  if (c.expiresAt && days <= 45) return `${base} · ${c.expiresAt} 到期`
  return `${base} · 有效`
}

export type InviteStatus = 'valid' | 'used' | 'disabled' | 'expired'

export function inviteStatus(c: InviteCode, now = Date.now()): InviteStatus {
  if (!c.enabled) return 'disabled'
  if (c.usedCount >= c.maxUses) return 'used'
  if (c.expiresAt && daysUntil(c.expiresAt, now) < 0) return 'expired'
  return 'valid'
}

export function inviteSupporting(c: InviteCode, now = Date.now()): string {
  const base = `已用 ${c.usedCount} / ${c.maxUses}${c.bonusQa > 0 ? ` · 附带 +${c.bonusQa} 次` : ''}`
  const st = inviteStatus(c, now)
  if (st === 'disabled') return `${base} · 已停用`
  if (st === 'used') return `${base} · 已用尽`
  if (st === 'expired') return `${base} · 已过期`
  if (c.expiresAt) return `${base} · ${c.expiresAt} 到期`
  return `${base} · 有效`
}

export function modelSupporting(m: ModelEntry): string {
  const host = extractHost(m.baseUrl).replace(/^api\./, 'api.').replace(/\/v1$/, '').replace(/\/compatible-mode$/, '')
  const parts = [m.provider, host]
  if (m.hasKey) parts.push(`Key ****${m.keyLast4}`)
  if (m.enabled) parts.push(m.kind === 'chat' ? (m.isDefault ? '默认' : '启用') : '启用')
  else parts.push(m.hasKey ? '已停用' : '未启用')
  if (m.kind === 'embedding' && m.dimension && m.enabled) parts.push(`${m.dimension} 维`)
  return parts.join(' · ')
}

export function apiKeyScopeLabel(state: AppState, kbIds: string[] | null): string {
  if (kbIds === null) return '全部'
  const names = kbIds.map((id) => state.kbs.find((k) => k.id === id)?.name).filter(Boolean)
  return names.length ? names.join('、') : '未授权知识库'
}

export function apiKeySupporting(state: AppState, key: AppState['apiKeys'][number], now = Date.now()): string {
  const created = `创建 ${formatShort(key.createdAt)}`
  if (!key.enabled) {
    return `已停用 · ${created} · ${key.lastUsedAt ? `最近使用 ${relativeTime(key.lastUsedAt, now)}` : '从未使用'}`
  }
  const used = key.lastUsedAt ? `最近使用 ${relativeTime(key.lastUsedAt, now)}` : '从未使用'
  return `${created} · ${used} · 可读知识库：${apiKeyScopeLabel(state, key.kbIds)}`
}

export function kbOptionLabel(kbId: string, state: AppState): string {
  return state.kbs.find((k) => k.id === kbId)?.name ?? '已删除的知识库'
}

export function monthlyLimits(state: AppState) {
  const org = currentOrg(state)
  const tier = tierById(state, org.tierId)
  const qaLimit = qaLimitOf(org, tier)
  const sourcesLimit = tier.sourceQuota === null ? null : tier.sourceQuota + state.due.sourceBonus
  const membersLimit = tier.memberQuota
  const keysLimit = tier.keyQuota
  return {
    org,
    tier,
    qaUsed: org.qaUsed,
    qaLimit,
    sourcesUsed: state.stats.sources,
    sourcesLimit,
    membersUsed: org.members,
    membersLimit,
    keysUsed: state.apiKeys.length,
    keysLimit,
    storageUsed: state.due.storageUsed,
    storageQuota: state.due.storageQuota,
  }
}

export function pct(used: number, limit: number | null): number {
  if (limit === null || limit <= 0) return 0
  return clamp(Math.round((used / limit) * 100), 0, 100)
}

export function randomCode(len: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  const arr = new Uint32Array(len)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(arr)
  else for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 1e9)
  for (let i = 0; i < len; i++) out += alphabet[arr[i] % alphabet.length]
  return out
}

export function redeemCodeString(): string {
  return `EM7K-${randomCode(4)}-${randomCode(4)}`
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fallback below */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export function downloadCsv(filename: string, rows: string[][]): void {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
