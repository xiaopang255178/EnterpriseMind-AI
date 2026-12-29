import { useEffect, useState } from 'react'
import { getTokens, logout, me, onUnauthorized, setTokens, type AuthUser } from './api'
import { AuthFlow } from './auth'
import { AppShell, type NavKey } from './components/layout/AppShell'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { AuditPage } from './pages/AuditPage'
import { ChatPage } from './pages/ChatPage'
import { DashboardPage } from './pages/DashboardPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { KnowledgePage } from './pages/KnowledgePage'
import { ModelsPage } from './pages/ModelsPage'
import { SettingsPage } from './pages/SettingsPage'
import { UsersPage } from './pages/UsersPage'

const APP_VERSION = '1.2.0'

const PAGE_META: Record<NavKey, { title: string; description: string }> = {
  dashboard: { title: '工作台', description: '概览与最近动态' },
  knowledge: { title: '知识库', description: '创建并管理企业知识库' },
  documents: { title: '文档', description: '上传、解析与切片' },
  chat: { title: 'AI 问答', description: '基于知识库的检索增强问答' },
  models: { title: '模型管理', description: 'LLM 与 Embedding Provider 配置' },
  users: { title: '用户与权限', description: '组织成员与 RBAC 角色' },
  audit: { title: '审计日志', description: '登录、操作与模型调用记录' },
  analytics: { title: '数据分析', description: '活跃度、成功率与 Token 用量' },
  settings: { title: '系统设置', description: '运行参数与版本' },
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [booting, setBooting] = useState(true)
  const [page, setPage] = useState<NavKey>('dashboard')

  useEffect(() => {
    onUnauthorized(() => {
      setUser(null)
      setPage('dashboard')
    })
    if (!getTokens()) {
      setBooting(false)
      return
    }
    me()
      .then((u) => setUser(u))
      .catch(() => setTokens(null))
      .finally(() => setBooting(false))
  }, [])

  async function handleAuthed(u: AuthUser) {
    setUser(u)
    setPage('dashboard')
    try {
      setUser(await me())
    } catch {
      /* 保留登录返回的基本信息 */
    }
  }

  async function handleLogout() {
    await logout()
    setUser(null)
    setPage('dashboard')
  }

  if (booting) {
    return <div className="grid min-h-screen place-items-center bg-paper text-[13px] text-ink-3">正在恢复登录…</div>
  }

  if (!user) {
    return <AuthFlow onAuthenticated={handleAuthed} />
  }

  const meta = PAGE_META[page]

  return (
    <AppShell
      current={page}
      onNavigate={setPage}
      title={meta.title}
      description={meta.description}
      version={APP_VERSION}
      user={user}
      onLogout={handleLogout}
    >
      {page === 'dashboard' ? <DashboardPage onNavigate={setPage} /> : null}
      {page === 'knowledge' ? <KnowledgePage /> : null}
      {page === 'documents' ? <DocumentsPage /> : null}
      {page === 'chat' ? <ChatPage /> : null}
      {page === 'models' ? <ModelsPage /> : null}
      {page === 'users' ? <UsersPage /> : null}
      {page === 'audit' ? <AuditPage /> : null}
      {page === 'analytics' ? <AnalyticsPage /> : null}
      {page === 'settings' ? (
        <SettingsPage user={user} version={APP_VERSION} onLogout={handleLogout} platform="windows" />
      ) : null}
    </AppShell>
  )
}
