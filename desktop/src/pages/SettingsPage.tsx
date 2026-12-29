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

export function SettingsPage({
  user,
  version,
  onLogout,
  platform,
}: {
  user: AuthUser
  version: string
  onLogout: () => void
  platform?: 'windows' | 'android'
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

  async function checkUpdate() {
    if (!platform) return
    setLoading(true)
    setMessage('')
    try {
      const latest = await fetchLatestUpdate(platform)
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
    <div className="max-w-2xl space-y-4">
      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">01</span>
          <h3 className="text-[15px] font-semibold">当前账号</h3>
        </div>
        <dl className="mt-4 space-y-2.5 text-[13px]">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">姓名</dt>
            <dd className="text-ink">{user.display_name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">邮箱</dt>
            <dd className="text-ink-2">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">角色</dt>
            <dd className="text-ink-2">{user.roles.length > 0 ? user.roles.map(roleLabel).join('、') : '—'}</dd>
          </div>
        </dl>
        <button onClick={onLogout} className="mt-4 h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink">
          退出登录
        </button>
      </section>

      <section className="rounded-card border border-rule bg-card p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">02</span>
          <h3 className="text-[15px] font-semibold">系统信息</h3>
        </div>
        {info ? (
          <dl className="mt-4 space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">服务</dt>
              <dd className="text-ink-2">{info.service}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">服务版本</dt>
              <dd className="font-mono tabular-nums text-ink-2">v{info.version}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">运行环境</dt>
              <dd className="text-ink-2">{info.environment}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">客户端版本</dt>
              <dd className="font-mono tabular-nums text-ink-2">v{version}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-[13px] text-ink-3">无法获取服务信息</p>
        )}
      </section>

      {platform ? (
        <section className="rounded-card border border-rule bg-card p-6">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[11px] tabular-nums text-ink-3">03</span>
            <h3 className="text-[15px] font-semibold">版本与更新</h3>
          </div>
          <p className="mt-1 text-[12px] text-ink-3">{platform === 'windows' ? 'PC 桌面端' : '移动端'} · 检查并下载最新版本</p>
          <button
            onClick={checkUpdate}
            disabled={loading}
            className="mt-4 h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message ? <p className="mt-4 text-[13px] text-ink-2">{message}</p> : null}
          {update ? (
            <div className="mt-2">
              <a href={update.download_url} target="_blank" rel="noreferrer" className="text-[13px] text-seal underline underline-offset-4">
                下载新版本 v{update.version}
              </a>
              {update.notes ? <p className="mt-1 text-[11px] text-ink-3">{update.notes}</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
