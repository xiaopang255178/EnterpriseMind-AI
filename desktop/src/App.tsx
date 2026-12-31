import { useEffect, useState } from 'react'
import { getTokens, logout, me, onUnauthorized, setTokens, type AuthUser } from './api'
import { AuthFlow } from './auth'
import { AppShell, type NavKey } from './components/layout/AppShell'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { AuditPage } from './pages/AuditPage'
import { ChatPage } from './pages/ChatPage'
import { DashboardPage } from './pages/DashboardPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { HistoryPage } from './pages/HistoryPage'
import { KnowledgePage } from './pages/KnowledgePage'
import { ModelsPage } from './pages/ModelsPage'
import { PlatformPage } from './pages/PlatformPage'
import { SettingsPage } from './pages/SettingsPage'
import { UsersPage } from './pages/UsersPage'

const APP_VERSION = '1.6.6'

const PAGE_META: Record<NavKey, { title: string; description: string }> = {
  chat: { title: 'AI 问答', description: '基于企业知识库的检索增强问答，回答附带来源引用' },
  documents: { title: '文档', description: '上传、解析与切片，知识库的来源文件' },
  knowledge: { title: '知识库', description: '创建并管理企业知识库' },
  history: { title: '会话记录', description: '查看历史问答会话与回答' },
  dashboard: { title: '工作台', description: '概览与最近动态' },
  users: { title: '用户与权限', description: '组织成员与 RBAC 角色' },
  models: { title: '模型管理', description: 'LLM 与 Embedding Provider 配置' },
  analytics: { title: '数据分析', description: '活跃度、成功率与 Token 用量' },
  audit: { title: '审计日志', description: '登录、操作与模型调用记录' },
  settings: { title: '系统设置', description: 'API 配置、运行参数与版本' },
  platform: { title: '平台控制台', description: '平台侧配置：组织与额度、平台模型 Key 池、邀请码与注册策略' },
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [booting, setBooting] = useState(true)
  const [page, setPage] = useState<NavKey>('chat')
  const [chatConversationId, setChatConversationId] = useState<number | null>(null)

  useEffect(() => {
    onUnauthorized(() => {
      setUser(null)
      setPage('chat')
      setChatConversationId(null)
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
    setPage('chat')
    setChatConversationId(null)
    try {
      setUser(await me())
    } catch {
      /* 保留登录返回的基本信息 */
    }
  }

  async function handleLogout() {
    await logout()
    setUser(null)
    setPage('chat')
    setChatConversationId(null)
  }

  if (booting) {
    return <div className="grid min-h-screen place-items-center bg-paper text-[13px] text-ink-3">正在恢复登录…</div>
  }

  if (!user) {
    return <AuthFlow onAuthenticated={handleAuthed} />
  }

  const meta = PAGE_META[page]
  const avatarChar = (user.display_name || user.email || '我').trim().charAt(0)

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
      {page === 'chat' ? (
        <ChatPage
          key={chatConversationId ?? 'new'}
          initialConversationId={chatConversationId}
          avatarChar={avatarChar}
          onNavigate={setPage}
          onNewConversation={() => setChatConversationId(null)}
        />
      ) : null}
      {page === 'history' ? (
        <HistoryPage
          onOpen={(id) => {
            setChatConversationId(id)
            setPage('chat')
          }}
        />
      ) : null}
      {page === 'dashboard' ? <DashboardPage onNavigate={setPage} /> : null}
      {page === 'knowledge' ? <KnowledgePage /> : null}
      {page === 'documents' ? <DocumentsPage /> : null}
      {page === 'models' ? <ModelsPage /> : null}
      {page === 'users' ? <UsersPage /> : null}
      {page === 'audit' ? <AuditPage /> : null}
      {page === 'analytics' ? <AnalyticsPage /> : null}
      {page === 'platform' && user.is_platform_admin ? <PlatformPage /> : null}
      {page === 'settings' ? <SettingsPage user={user} version={APP_VERSION} onLogout={handleLogout} platform="windows" /> : null}
    </AppShell>
  )
}

export default App
