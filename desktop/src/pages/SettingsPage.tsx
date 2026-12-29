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
    <div className="max-w-2xl rounded-card border border-rule bg-card p-6">
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[11px] tabular-nums text-ink-3">01</span>
        <h3 className="text-[15px] font-semibold">版本与更新</h3>
      </div>
      <p className="mt-1 text-[12px] text-ink-3">PC 桌面端 · 检查并下载最新版本</p>

      <div className="mt-5 flex items-center justify-between rounded-control border border-rule bg-paper px-4 py-3">
        <span className="text-[13px] text-ink-2">当前版本</span>
        <span className="font-mono text-[12px] tabular-nums text-ink-3">v{version}</span>
      </div>

      <button
        onClick={handleCheck}
        disabled={loading}
        className="mt-4 h-9 rounded-control bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-50"
      >
        {loading ? '检查中…' : '检查更新'}
      </button>

      {message ? <p className="mt-4 text-[13px] text-ink-2">{message}</p> : null}
      {update ? (
        <div className="mt-2">
          <a
            href={update.download_url}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] text-seal underline underline-offset-4"
          >
            下载新版本 v{update.version}
          </a>
          {update.notes ? <p className="mt-1 text-[11px] text-ink-3">{update.notes}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
