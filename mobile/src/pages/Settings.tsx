import { useState } from 'react'
import { fetchLatestUpdate, type UpdateInfo } from '../api'

export function Settings({
  version,
  versionCode,
  onLogout,
}: {
  version: string
  versionCode: number
  onLogout: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  async function handleCheck() {
    setLoading(true)
    setMessage('')
    try {
      const info = await fetchLatestUpdate('android')
      if (info && info.version_code > versionCode) {
        setUpdate(info)
        setMessage(`发现新版本 v${info.version}`)
      } else if (info) {
        setUpdate(null)
        setMessage(`当前已是最新版本 v${version}`)
      } else {
        setUpdate(null)
        setMessage('当前已是最新版本，或服务端尚未发布版本')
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
      <h1 className="text-[24px] font-medium tracking-tight">设置</h1>

      <div className="mt-5 rounded-card bg-soft-stone">
        <div className="flex items-center justify-between px-4 py-4">
          <span className="text-[13px] text-ink/70">当前版本</span>
          <span className="font-mono text-[11px] text-muted">v{version}</span>
        </div>
        <div className="border-t border-hairline px-4 py-4">
          <button
            onClick={handleCheck}
            disabled={loading}
            className="rounded-pill bg-primary px-5 py-2.5 text-[13px] font-medium text-white disabled:opacity-50"
          >
            {loading ? '检查中…' : '检查更新'}
          </button>
          {message ? <p className="mt-3 text-[12px] text-ink/70">{message}</p> : null}
          {update ? (
            <div className="mt-2">
              <a
                href={update.download_url}
                target="_blank"
                rel="noreferrer"
                className="text-[13px] text-action-blue underline underline-offset-4"
              >
                下载新版本 v{update.version}
              </a>
              {update.notes ? <p className="mt-1 text-[11px] text-muted">{update.notes}</p> : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 rounded-card bg-soft-stone">
        <button onClick={onLogout} className="w-full px-4 py-4 text-left text-[13px] text-[#d70015]">
          退出登录
        </button>
      </div>
    </div>
  )
}