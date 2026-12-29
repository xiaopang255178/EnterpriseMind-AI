import { useEffect, useState } from 'react'
import { fetchLatestUpdate, health, type AuthUser, type HealthInfo, type UpdateInfo } from '../api'
import { roleLabel } from '../lib/format'

function cmpVersion(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n) || 0)
  const pb = b.split('.').map((n) => Number(n) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export function Settings({
  user,
  version,
  onLogout,
}: {
  user: AuthUser
  version: string
  onLogout: () => void
}) {
  const [info, setInfo] = useState<HealthInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    health()
      .then(setInfo)
      .catch(() => setInfo(null))
  }, [])

  async function handleCheck() {
    setLoading(true)
    setMessage('')
    try {
      const latest = await fetchLatestUpdate('android')
      if (latest && cmpVersion(latest.version, version) > 0) {
        setUpdate(latest)
        setMessage(`发现新版本 v${latest.version}`)
      } else {
        setUpdate(null)
        setMessage(latest ? `当前已是最新版本 v${version}` : '未获取到版本信息')
      }
    } catch {
      setUpdate(null)
      setMessage('无法连接更新服务，请检查服务器地址')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-[20px] font-semibold">设置</h1>

      <div className="mt-4 rounded-card border border-rule bg-card p-4">
        <p className="text-[12px] text-ink-3">当前账号</p>
        <p className="mt-1.5 text-[15px] font-medium">{user.display_name}</p>
        <p className="mt-0.5 text-[12px] text-ink-3">{user.email}</p>
        <p className="mt-1 text-[12px] text-ink-2">{user.roles.length > 0 ? user.roles.map(roleLabel).join('、') : '—'}</p>
      </div>

      <div className="mt-4 rounded-card border border-rule bg-card">
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px] text-ink-2">客户端版本</span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">v{version}</span>
        </div>
        <div className="flex items-center justify-between border-t border-rule px-4 py-3.5">
          <span className="text-[13px] text-ink-2">服务版本</span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">{info ? `v${info.version}` : '—'}</span>
        </div>
        <div className="border-t border-rule px-4 py-4">
          <button
            onClick={handleCheck}
            disabled={loading}
            className="h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message ? <p className="mt-3 text-[12px] text-ink-2">{message}</p> : null}
          {update ? (
            <div className="mt-2">
              <a href={update.download_url} target="_blank" rel="noreferrer" className="text-[13px] text-seal underline underline-offset-4">
                下载新版本 v{update.version}
              </a>
              {update.notes ? <p className="mt-1 text-[11px] text-ink-3">{update.notes}</p> : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 rounded-card border border-rule bg-card">
        <button onClick={onLogout} className="h-12 w-full px-4 text-left text-[13px] text-bad transition-colors hover:bg-raised/60">
          退出登录
        </button>
      </div>
    </div>
  )
}
