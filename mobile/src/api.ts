export type Platform = 'android' | 'windows'

export type UpdateInfo = {
  platform: string
  version: string
  version_code: number
  download_url: string
  notes: string
  published_at: string | null
}

type ApiResponse<T> = {
  code: number
  message: string
  data: T | null
}

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export async function fetchLatestUpdate(platform: Platform): Promise<UpdateInfo | null> {
  const res = await fetch(`${API_BASE}/api/v1/updates/latest?platform=${platform}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = (await res.json()) as ApiResponse<UpdateInfo>
  if (body.code !== 0 || !body.data) return null
  return body.data
}