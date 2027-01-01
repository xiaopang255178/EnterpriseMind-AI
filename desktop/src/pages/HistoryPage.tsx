import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { conversationTimeLabel, kbOptionLabel } from '../lib'
import type { Conversation } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chevron,
  ConfirmDialog,
  EmptyState,
  FilterChip,
  IconButton,
  ListRow,
  Modal,
  Page,
  SearchBar,
  StackList,
  TextField,
  ChipGroup,
  anchorFromEvent,
  Menu,
} from '../components/ui'

const RANGES = ['全部', '近 7 天', '近 30 天'] as const

export function HistoryPage() {
  const { state, mutate, notify, navigate, actions } = useStore()
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<(typeof RANGES)[number]>('全部')
  const [menu, setMenu] = useState<{ conv: Conversation; anchor: ReturnType<typeof anchorFromEvent> } | null>(null)
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const now = Date.now()
    return [...state.conversations]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .filter((c) => {
        const qOk = !q || c.title.toLowerCase().includes(q) || kbOptionLabel(c.kbId, state).toLowerCase().includes(q)
        const days = (now - c.updatedAt) / 86_400_000
        const rOk = range === '全部' || (range === '近 7 天' ? days <= 7 : days <= 30)
        return qOk && rOk
      })
  }, [state, query, range])

  const openConversation = (conv: Conversation) => {
    mutate((d) => {
      d.activeConversationId = conv.id
    })
    navigate('/app/ask', 'slide')
  }

  const openRename = (conv: Conversation) => {
    setRenameTarget(conv)
    setRenameValue(conv.title)
    setRenameError('')
  }

  const saveRename = () => {
    if (!renameTarget) return
    const clean = renameValue.trim()
    if (!clean) {
      setRenameError('会话标题不能为空')
      return
    }
    mutate((d) => {
      const c = d.conversations.find((x) => x.id === renameTarget.id)
      if (c) c.title = clean.slice(0, 60)
    })
    notify('已更新会话标题')
    setRenameTarget(null)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    try {
      await actions.deleteConversation(target.id)
      setDeleteTarget(null)
      notify(`已删除会话「${target.title}」`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败，请稍后重试', { tone: 'error' })
    }
  }

  const hasFilter = query.trim() !== '' || range !== '全部'

  return (
    <Page title="会话记录" actions={<WorkspaceBell />}>
      <SearchBar value={query} onValueChange={setQuery} placeholder="搜索会话标题" />

      <div className="h-row">
        <ChipGroup>
          {RANGES.map((r) => (
            <FilterChip key={r} label={r} selected={range === r} onClick={() => setRange(r)} />
          ))}
        </ChipGroup>
        <span className="hint-text list-count-hint">共 {filtered.length} 条会话</span>
      </div>

      {filtered.length > 0 ? (
        <StackList>
          {filtered.map((conv) => (
            <ListRow
              key={conv.id}
              icon="forum"
              title={conv.title}
              subtitle={`${conversationTimeLabel(conv.updatedAt)} · ${kbOptionLabel(conv.kbId, state)} · ${conv.messageCount > 0 ? `${conv.messageCount} 条消息` : '点击继续对话'}`}
              onClick={() => openConversation(conv)}
              trailing={<Chevron />}
              trailingAction={
                <IconButton
                  icon="more_vert"
                  label={`管理会话 ${conv.title}`}
                  size="s"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenu({ conv, anchor: anchorFromEvent(e) })
                  }}
                />
              }
            />
          ))}
        </StackList>
      ) : (
        <EmptyState
          icon={hasFilter ? 'search_off' : 'forum'}
          title={hasFilter ? '没有找到会话' : '还没有会话记录'}
          description={
            hasFilter
              ? '换一个关键词，或把时间范围切回「全部」再试试。'
              : '去 AI 问答提出第一个问题，会话会自动保存在这里，方便随时回到上下文。'
          }
          action={
            hasFilter ? (
              <Button
                variant="outlined"
                onClick={() => {
                  setQuery('')
                  setRange('全部')
                }}
              >
                清除筛选
              </Button>
            ) : (
              <Button variant="filled" icon="auto_awesome" onClick={() => navigate('/app/ask', 'slide')}>
                去提问
              </Button>
            )
          }
        />
      )}

      <p className="hint-text">点击任意会话可回到 AI 问答继续追问；历史回答、来源引用与反馈状态都会保留。</p>

      <Menu
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        items={[
          {
            label: '打开会话',
            icon: 'open_in_new',
            onSelect: () => {
              if (menu) openConversation(menu.conv)
            },
          },
          {
            label: '重命名',
            icon: 'edit',
            onSelect: () => {
              if (menu) openRename(menu.conv)
            },
          },
          {
            label: '删除会话',
            icon: 'delete',
            danger: true,
            onSelect: () => {
              if (menu) setDeleteTarget(menu.conv)
            },
          },
        ]}
      />

      <Modal
        open={!!renameTarget}
        title="重命名会话"
        icon="edit"
        onClose={() => setRenameTarget(null)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setRenameTarget(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveRename}>
              保存
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="会话标题"
          value={renameValue}
          onValueChange={(v) => {
            setRenameValue(v)
            setRenameError('')
          }}
          error={!!renameError}
          errorText={renameError || undefined}
          maxLength={60}
          autoFocus
          required
        />
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除这条会话？"
        message={
          deleteTarget
            ? `「${deleteTarget.title}」及其 ${deleteTarget.messageCount} 条消息记录将被永久删除，无法恢复。`
            : ''
        }
        confirmLabel="删除会话"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
