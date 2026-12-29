import { useEffect, useState } from 'react'
import { listAuditLogs, type AuditLog } from '../api'
import { fmtDateTime } from '../lib/format'

const MODULE_LABEL: Record<string, string> = {
  'knowledge-bases': '知识库',
  documents: '文档',
  qa: '问答',
  models: '模型配置',
  users: '成员',
  roles: '角色',
  auth: '认证',
  audit: '审计',
  analytics: '统计',
}

const PAGE_SIZE = 15

export function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [module, setModule] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load(targetPage = page, targetModule = module) {
    setLoading(true)
    try {
      setError('')
      const data = await listAuditLogs({ module: targetModule || undefined, page: targetPage, page_size: PAGE_SIZE })
      setLogs(data.items)
      setTotal(data.total)
      setPage(data.page)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(1, module)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={module}
            onChange={(e) => setModule(e.target.value)}
            className="h-9 rounded-control border border-rule bg-card px-3 text-[13px] text-ink outline-none focus:border-ink-2"
          >
            <option value="">全部模块</option>
            {Object.entries(MODULE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <span className="text-[12px] tabular-nums text-ink-3">共 {total} 条</span>
        </div>
      </section>

      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <section className="rounded-card border border-rule bg-card p-5">
        {loading ? (
          <p className="text-[13px] text-ink-3">正在加载…</p>
        ) : logs.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-ink-3">暂无审计记录</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule text-[12px] text-ink-3">
                  <th className="py-2 pr-4 font-normal">时间</th>
                  <th className="py-2 pr-4 font-normal">模块</th>
                  <th className="py-2 pr-4 font-normal">动作</th>
                  <th className="py-2 pr-4 font-normal">用户</th>
                  <th className="py-2 pr-4 font-normal">IP</th>
                  <th className="py-2 font-normal">结果</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const status = typeof log.detail?.status === 'number' ? log.detail.status : null
                  const ok = status !== null && status < 400
                  const uid =
                    typeof log.detail?.user_id === 'number' || typeof log.detail?.user_id === 'string'
                      ? String(log.detail.user_id)
                      : '—'
                  return (
                    <tr key={log.id} className="border-b border-rule/70 last:border-0">
                      <td className="py-2.5 pr-4 font-mono text-[11px] tabular-nums text-ink-3">{fmtDateTime(log.created_at)}</td>
                      <td className="py-2.5 pr-4 text-ink-2">{MODULE_LABEL[log.module] ?? log.module}</td>
                      <td className="max-w-[300px] truncate py-2.5 pr-4 font-mono text-[11px] text-ink-2">{log.action}</td>
                      <td className="py-2.5 pr-4 tabular-nums text-ink-3">{uid}</td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-ink-3">{log.ip_address || '—'}</td>
                      <td className="py-2.5">
                        {status !== null ? (
                          <span className={`inline-flex items-center gap-1.5 text-[12px] ${ok ? 'text-ink-2' : 'text-bad'}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-good' : 'bg-bad'}`} />
                            {status}
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-3">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <div className="mt-4 flex items-center justify-end gap-3 text-[12px] text-ink-3">
            <button
              disabled={page <= 1}
              onClick={() => load(page - 1)}
              className="h-8 rounded-control border border-rule px-3 text-ink-2 transition-colors hover:bg-raised disabled:opacity-40"
            >
              上一页
            </button>
            <span className="tabular-nums">
              {page} / {pages}
            </span>
            <button
              disabled={page >= pages}
              onClick={() => load(page + 1)}
              className="h-8 rounded-control border border-rule px-3 text-ink-2 transition-colors hover:bg-raised disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        ) : null}
      </section>
    </div>
  )
}
