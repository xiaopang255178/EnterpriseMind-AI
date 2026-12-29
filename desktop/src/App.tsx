import { useState } from 'react'
import { AuthFlow } from './auth'
import { AppShell, type NavKey } from './components/layout/AppShell'
import { ChatPage } from './pages/ChatPage'
import { DashboardPage } from './pages/DashboardPage'
import { KnowledgePage } from './pages/KnowledgePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { SettingsPage } from './pages/SettingsPage'

const APP_VERSION = '1.0.0'
const APP_VERSION_CODE = 10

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
  const [authed, setAuthed] = useState(false)
  const [page, setPage] = useState<NavKey>('dashboard')

  if (!authed) {
    return <AuthFlow onAuthenticated={() => setAuthed(true)} />
  }

  const meta = PAGE_META[page]

  return (
    <AppShell
      current={page}
      onNavigate={setPage}
      title={meta.title}
      description={meta.description}
      version={APP_VERSION}
      onLogout={() => setAuthed(false)}
    >
      {page === 'dashboard' ? <DashboardPage /> : null}
      {page === 'knowledge' ? <KnowledgePage /> : null}
      {page === 'chat' ? <ChatPage /> : null}
      {page === 'settings' ? <SettingsPage version={APP_VERSION} versionCode={APP_VERSION_CODE} /> : null}
      {page === 'documents' || page === 'models' || page === 'users' || page === 'audit' || page === 'analytics' ? (
        <PlaceholderPage title={meta.title} description={meta.description} />
      ) : null}
    </AppShell>
  )
}