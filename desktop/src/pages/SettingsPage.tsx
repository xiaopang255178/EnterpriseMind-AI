import { useState } from 'react'
import { fetchLatestUpdate, type UpdateInfo } from '../api'

export function SettingsPage({ version, versionCode }: { version: string; versionCode: number }) {
  const [loading, setLoading] = useState(false)
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [message, setMessage] = useState('')

  async function handleCheck() {
    setLoading(true)
    setMessage('')
    try {
      const info = await fetchLatestUpdate('windows')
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
    <div className="max-w-2xl rounded-card border border-hairline bg-white p-8">
      <h3 className="text-[15px] font-medium">版本与更新</h3>
      <p className="mt-1 text-[12px] text-muted">PC 桌面端 · 检查并下载最新版本</p>

      <div className="mt-6 flex items-center justify-between rounded-panel bg-soft-stone px-5 py-4">
        <span className="text-[13px] text-ink/70">当前版本</span>
        <span className="font-mono text-[12px] text-muted">v{version}</span>
      </div>

      <button
        onClick={handleCheck}
        disabled={loading}
        className="mt-5 rounded-pill bg-primary px-5 py-2.5 text-[13px] font-medium text-white disabled:opacity-50"
      >
        {loading ? '检查中…' : '检查更新'}
      </button>

      {message ? <p className="mt-4 text-[13px] text-ink/70">{message}</p> : null}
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
  )
}