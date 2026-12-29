export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

const DOC_STATUS: Record<string, { label: string; dot: string }> = {
  pending: { label: '待处理', dot: 'bg-ink-3' },
  parsing: { label: '解析中', dot: 'bg-warn' },
  chunking: { label: '切片中', dot: 'bg-warn' },
  embedding: { label: '向量化中', dot: 'bg-warn' },
  ready: { label: '已就绪', dot: 'bg-good' },
  failed: { label: '失败', dot: 'bg-bad' },
  deleted: { label: '已删除', dot: 'bg-ink-3' },
}

export function docStatus(status: string): { label: string; dot: string } {
  return DOC_STATUS[status] ?? { label: status, dot: 'bg-ink-3' }
}

export const ROLE_LABEL: Record<string, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
  viewer: '只读成员',
}

export function roleLabel(code: string): string {
  return ROLE_LABEL[code] ?? code
}
