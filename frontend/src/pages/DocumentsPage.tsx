import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import {
  deleteDocument,
  listChunks,
  listDocuments,
  listKbs,
  listTasks,
  retryDocument,
  uploadDocument,
  type Chunk,
  type DocumentItem,
  type Kb,
  type ProcessingTask,
} from '../api'
import { docStatus, fmtBytes, fmtDateTime } from '../lib/format'

const PAGE_SIZE = 10

export function DocumentsPage() {
  const [kbs, setKbs] = useState<Kb[]>([])
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [kbFilter, setKbFilter] = useState<number | ''>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploadKb, setUploadKb] = useState<number | ''>('')
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const [detail, setDetail] = useState<DocumentItem | null>(null)
  const [chunks, setChunks] = useState<Chunk[]>([])
  const [tasks, setTasks] = useState<ProcessingTask[]>([])

  async function load(targetPage = page) {
    setLoading(true)
    try {
      setError('')
      const data = await listDocuments({
        kb_id: kbFilter === '' ? undefined : kbFilter,
        page: targetPage,
        page_size: PAGE_SIZE,
      })
      setDocs(data.items)
      setTotal(data.total)
      setPage(data.page)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    listKbs()
      .then((list) => {
        setKbs(list)
        setUploadKb((cur) => (cur === '' && list.length > 0 ? list[0].id : cur))
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    load(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kbFilter])

  const kbName = useMemo(() => Object.fromEntries(kbs.map((k) => [k.id, k.name])), [kbs])
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  async function onUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (uploadKb === '') {
      setUploadMsg('请先选择目标知识库')
      return
    }
    setUploading(true)
    setUploadMsg('')
    try {
      const doc = await uploadDocument(uploadKb, file)
      setUploadMsg(`已上传并处理：${doc.filename}（${docStatus(doc.status).label}）`)
      await load(1)
    } catch (err) {
      setUploadMsg((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  async function openDetail(doc: DocumentItem) {
    setDetail(doc)
    setChunks([])
    setTasks([])
    try {
      const [c, t] = await Promise.all([listChunks(doc.id), listTasks(doc.id)])
      setChunks(c)
      setTasks(t)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function onRetry(doc: DocumentItem) {
    try {
      await retryDocument(doc.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function onDelete(doc: DocumentItem) {
    if (!window.confirm(`删除文档「${doc.filename}」？`)) return
    try {
      await deleteDocument(doc.id)
      if (detail?.id === doc.id) setDetail(null)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={kbFilter}
            onChange={(e) => setKbFilter(e.target.value === '' ? '' : Number(e.target.value))}
            className="h-9 rounded-control border border-rule bg-card px-3 text-[13px] text-ink outline-none focus:border-ink-2"
          >
            <option value="">全部知识库</option>
            {kbs.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
          <span className="text-[12px] tabular-nums text-ink-3">共 {total} 篇</span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={uploadKb}
            onChange={(e) => setUploadKb(e.target.value === '' ? '' : Number(e.target.value))}
            className="h-9 rounded-control border border-rule bg-card px-3 text-[13px] text-ink outline-none focus:border-ink-2"
          >
            {kbs.length === 0 ? <option value="">先创建知识库</option> : null}
            {kbs.map((k) => (
              <option key={k.id} value={k.id}>
                上传到：{k.name}
              </option>
            ))}
          </select>
          <label
            className={`inline-flex h-9 cursor-pointer items-center rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 ${
              uploading || kbs.length === 0 ? 'opacity-50' : ''
            }`}
          >
            {uploading ? '上传中…' : '上传文档'}
            <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={onUpload} disabled={uploading || kbs.length === 0} />
          </label>
        </div>
      </section>

      {uploadMsg ? <p className="text-[12px] text-ink-2">{uploadMsg}</p> : null}
      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <section className="rounded-card border border-rule bg-card p-5">
        {loading ? (
          <p className="text-[13px] text-ink-3">正在加载…</p>
        ) : docs.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-ink-3">还没有文档，上传 PDF、DOCX 或 TXT 开始构建知识库</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule text-[12px] text-ink-3">
                  <th className="py-2 pr-4 font-normal">文档</th>
                  <th className="py-2 pr-4 font-normal">知识库</th>
                  <th className="py-2 pr-4 font-normal">状态</th>
                  <th className="py-2 pr-4 font-normal">大小</th>
                  <th className="py-2 pr-4 font-normal">上传时间</th>
                  <th className="py-2 font-normal">操作</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => {
                  const st = docStatus(doc.status)
                  return (
                    <tr key={doc.id} className="border-b border-rule/70 last:border-0">
                      <td className="max-w-[260px] truncate py-3 pr-4 font-medium">{doc.filename}</td>
                      <td className="py-3 pr-4 text-ink-2">{kbName[doc.kb_id] ?? `#${doc.kb_id}`}</td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-[11px] tabular-nums text-ink-3">{fmtBytes(doc.file_size)}</td>
                      <td className="py-3 pr-4 font-mono text-[11px] tabular-nums text-ink-3">{fmtDateTime(doc.created_at)}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-3 text-[12px]">
                          <button onClick={() => openDetail(doc)} className="text-ink-2 transition-colors hover:text-ink">
                            详情
                          </button>
                          {doc.status === 'failed' ? (
                            <button onClick={() => onRetry(doc)} className="text-ink-2 transition-colors hover:text-ink">
                              重试
                            </button>
                          ) : null}
                          <button onClick={() => onDelete(doc)} className="text-ink-3 transition-colors hover:text-bad">
                            删除
                          </button>
                        </div>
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

      {detail ? (
        <section className="rounded-card border border-rule bg-card p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-[15px] font-semibold">{detail.filename}</h3>
              <p className="mt-1 text-[12px] text-ink-3">
                {docStatus(detail.status).label} · {chunks.length} 个切片 · {tasks.length} 条任务
                {detail.error_message ? ` · ${detail.error_message}` : ''}
              </p>
            </div>
            <button onClick={() => setDetail(null)} className="text-[12px] text-ink-3 transition-colors hover:text-ink">
              关闭
            </button>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <div>
              <p className="text-[12px] text-ink-3">处理任务</p>
              {tasks.length === 0 ? (
                <p className="mt-2 text-[12px] text-ink-3">暂无任务</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {tasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between rounded-control border border-rule bg-paper px-3 py-2 text-[12px]">
                      <span className="text-ink-2">
                        {t.task_type} · {t.status}
                      </span>
                      <span className="font-mono tabular-nums text-ink-3">
                        {t.progress}% · 尝试 {t.attempts} 次
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="text-[12px] text-ink-3">切片内容</p>
              {chunks.length === 0 ? (
                <p className="mt-2 text-[12px] text-ink-3">暂无切片</p>
              ) : (
                <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                  {chunks.map((c) => (
                    <li key={c.id} className="rounded-control border border-rule bg-paper px-3 py-2">
                      <p className="font-mono text-[11px] text-ink-3">
                        #{c.chunk_index} · {c.token_count} 字符
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{c.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}
