import { useEffect, useState } from 'react'
import { AuthFlow } from './auth'

const APP_VERSION = '0.2.0'

type HealthData = {
  status: string
  service: string
  version: string
  environment: string
  timestamp: string
}

type ApiResponse<T> = {
  code: number
  message: string
  data: T
}

function App() {
  const [authed, setAuthed] = useState(false)
  const [health, setHealth] = useState<HealthData | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/v1/health')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<ApiResponse<HealthData>>
      })
      .then((body) => {
        if (!cancelled) setHealth(body.data)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!authed) {
    return <AuthFlow onAuthenticated={() => setAuthed(true)} />
  }

  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-coral" />
          <span className="text-[15px] font-medium tracking-tight">EnterpriseMind AI</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden font-mono text-xs tracking-[0.28px] text-muted sm:inline">
            v{APP_VERSION}
          </span>
          <button onClick={() => setAuthed(false)} className="text-sm text-ink/60 hover:text-ink">
            退出登录
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-16">
        <p className="font-mono text-xs uppercase tracking-[0.28px] text-coral">
          Enterprise RAG Platform
        </p>
        <h1 className="mt-5 max-w-3xl font-display text-5xl leading-none tracking-[-0.03em] sm:text-7xl">
          企业级知识库与智能问答平台
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-[1.4] text-ink/70">
          知识库管理、文档解析切片、RAG 检索问答、模型管理与审计治理，一体化交付。
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-5">
          <a
            href="http://127.0.0.1:8000/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-[32px] bg-primary px-6 py-3 text-sm font-medium text-white hover:opacity-90"
          >
            查看 API 文档
          </a>
          <a href="#status" className="text-sm text-ink underline underline-offset-4">
            查看服务状态
          </a>
        </div>

        <section id="status" className="mt-16 grid gap-4 md:grid-cols-3">
          <article className="rounded-card bg-soft-stone p-8">
            <p className="font-mono text-xs uppercase tracking-[0.28px] text-muted">Backend</p>
            <p className="mt-4 text-2xl leading-tight">
              {health ? 'FastAPI 运行正常' : failed ? '后端未连接' : '检查中…'}
            </p>
            <p className="mt-3 text-sm text-ink/60">
              {health
                ? `${health.service} · v${health.version} · ${health.environment}`
                : '启动后端：uvicorn app.main:app --port 8000'}
            </p>
          </article>
          <article className="rounded-card bg-pale-green p-8">
            <p className="font-mono text-xs uppercase tracking-[0.28px] text-muted">Frontend</p>
            <p className="mt-4 text-2xl leading-tight">React + TypeScript</p>
            <p className="mt-6 text-sm text-ink/60">Vite · Tailwind CSS · Cohere 设计 token</p>
          </article>
          <article className="rounded-card bg-pale-blue p-8">
            <p className="font-mono text-xs uppercase tracking-[0.28px] text-muted">Next</p>
            <p className="mt-4 text-2xl leading-tight">P1 · 认证与组织</p>
            <p className="mt-6 text-sm text-ink/60">登录 / 注册 · 组织管理 · RBAC 权限</p>
          </article>
        </section>
      </main>
    </div>
  )
}

export default App