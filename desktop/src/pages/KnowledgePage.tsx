import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { askIntent } from '../intents'
import { kbSupporting } from '../lib'
import type { KnowledgeBase } from '../types'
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

const CATEGORIES = ['产品', '研发', '人事', '财务'] as const
const FILTERS = ['全部', ...CATEGORIES] as const

export function KnowledgePage() {
  const { state, actions, notify, navigate } = useStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>('全部')
  const [editing, setEditing] = useState<{ mode: 'create' | 'edit'; kbId?: string } | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<string>('产品')
  const [nameError, setNameError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeBase | null>(null)
  const [menu, setMenu] = useState<{ kb: KnowledgeBase; anchor: ReturnType<typeof anchorFromEvent> } | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.kbs.filter((k) => {
      const catOk = filter === '全部' || k.category === filter
      const qOk = !q || k.name.toLowerCase().includes(q) || k.category.toLowerCase().includes(q)
      return catOk && qOk
    })
  }, [state.kbs, query, filter])

  const openCreate = () => {
    setEditing({ mode: 'create' })
    setName('')
    setCategory(filter !== '全部' ? filter : '产品')
    setNameError('')
  }

  const openEdit = (kb: KnowledgeBase) => {
    setEditing({ mode: 'edit', kbId: kb.id })
    setName(kb.name)
    setCategory(kb.category || '产品')
    setNameError('')
  }

  const save = async () => {
    const clean = name.trim()
    if (!clean) {
      setNameError('请输入知识库名称')
      return
    }
    const dup = state.kbs.some((k) => k.id !== editing?.kbId && k.name.trim().toLowerCase() === clean.toLowerCase())
    if (dup) {
      setNameError('已存在同名知识库，请换一个名称')
      return
    }
    const cat = (CATEGORIES as readonly string[]).includes(category) ? category : '产品'
    try {
      if (editing?.mode === 'edit' && editing.kbId) {
        await actions.updateKb(editing.kbId, { name: clean, category: cat })
        notify(`已保存知识库「${clean}」`)
      } else {
        await actions.createKb(clean, cat)
        notify(`已创建知识库「${clean}」，可前往文档管理为它添加数据源`)
      }
      setEditing(null)
    } catch (e) {
      setNameError(e instanceof Error ? e.message : '保存失败，请稍后重试')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    try {
      await actions.deleteKb(target.id)
      setDeleteTarget(null)
      notify(`已删除知识库「${target.name}」`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败，请稍后重试', { tone: 'error' })
    }
  }

  const openAsk = (kb: KnowledgeBase) => {
    askIntent.preset = { question: '', kbId: kb.id, scopeAll: false }
    navigate('/app/ask', 'slide')
  }

  const editingKb = editing?.mode === 'edit' ? state.kbs.find((k) => k.id === editing.kbId) : undefined
  const hasActiveFilter = query.trim() !== '' || filter !== '全部'

  return (
    <Page title="知识库" actions={<WorkspaceBell />}>
      <div className="h-row gap-12">
        <SearchBar value={query} onValueChange={setQuery} placeholder="搜索知识库" className="grow" />
        <Button variant="filled" icon="add" onClick={openCreate}>
          新建知识库
        </Button>
      </div>

      <div className="h-row">
        <ChipGroup>
          {FILTERS.map((f) => (
            <FilterChip key={f} label={f} selected={filter === f} onClick={() => setFilter(f)} />
          ))}
        </ChipGroup>
        <span className="hint-text list-count-hint">共 {filtered.length} 个知识库</span>
      </div>

      {filtered.length > 0 ? (
        <StackList>
          {filtered.map((kb) => (
            <ListRow
              key={kb.id}
              icon="library_books"
              title={kb.name}
              subtitle={kbSupporting(kb)}
              onClick={() => openAsk(kb)}
              trailing={<Chevron />}
              trailingAction={
                <IconButton
                  icon="more_vert"
                  label={`管理知识库 ${kb.name}`}
                  size="s"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenu({ kb, anchor: anchorFromEvent(e) })
                  }}
                />
              }
            />
          ))}
        </StackList>
      ) : (
        <EmptyState
          icon={hasActiveFilter ? 'search_off' : 'library_books'}
          title={hasActiveFilter ? '没有找到知识库' : '还没有知识库'}
          description={
            hasActiveFilter
              ? '试试更换关键词或分类标签；也可以直接新建一个知识库。'
              : '新建知识库后，把远程数据源连接到它，就能在 AI 问答里检索并引用其中的内容。'
          }
          action={
            hasActiveFilter ? (
              <Button
                variant="outlined"
                onClick={() => {
                  setQuery('')
                  setFilter('全部')
                }}
              >
                清除筛选
              </Button>
            ) : (
              <Button variant="filled" icon="add" onClick={openCreate}>
                新建知识库
              </Button>
            )
          }
        />
      )}

      <p className="hint-text">点击知识库行可带着该知识库范围进入 AI 问答；使用行尾 ⋯ 可重命名、调整分类或删除。</p>

      <Menu
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        items={[
          {
            label: '编辑知识库',
            icon: 'edit',
            onSelect: () => {
              if (menu) openEdit(menu.kb)
            },
          },
          {
            label: '用该知识库提问',
            icon: 'forum',
            onSelect: () => {
              if (menu) openAsk(menu.kb)
            },
          },
          {
            label: '删除知识库',
            icon: 'delete',
            danger: true,
            onSelect: () => {
              if (menu) setDeleteTarget(menu.kb)
            },
          },
        ]}
      />

      <Modal
        open={!!editing}
        title={editing?.mode === 'edit' ? '编辑知识库' : '新建知识库'}
        icon={editing?.mode === 'edit' ? 'edit' : 'create_new_folder'}
        onClose={() => setEditing(null)}
        size="md"
        actions={
          <>
            {editing?.mode === 'edit' && editingKb ? (
              <Button
                variant="text"
                className="btn-danger-text"
                onClick={() => {
                  setEditing(null)
                  setDeleteTarget(editingKb)
                }}
              >
                删除知识库
              </Button>
            ) : null}
            <span className="grow" />
            <Button variant="text" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button variant="filled" onClick={save}>
              {editing?.mode === 'edit' ? '保存修改' : '创建知识库'}
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="知识库名称"
          leadingIcon="library_books"
          value={name}
          onValueChange={(v) => {
            setName(v)
            setNameError('')
          }}
          error={!!nameError}
          errorText={nameError || undefined}
          supportingText={nameError ? undefined : '名称会显示在问答的知识库范围与来源引用中'}
          maxLength={40}
          autoFocus
          required
        />
        <div className="form-stack">
          <span className="field-label">分类</span>
          <ChipGroup>
            {CATEGORIES.map((c) => (
              <FilterChip key={c} label={c} selected={category === c} onClick={() => setCategory(c)} />
            ))}
          </ChipGroup>
        </div>
        {editing?.mode === 'create' ? (
          <div className="modal-note">
            新建后文档数为 0。请到「文档管理」添加数据源并关联这个知识库；系统只保存连接信息与向量索引，不保存原文。
          </div>
        ) : (
          <div className="modal-note">重命名不会影响已建立的数据源连接和远程文档原文。</div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `删除知识库「${deleteTarget.name}」？` : '删除知识库'}
        message={
          deleteTarget
            ? `将同时移除 ${deleteTarget.docs} 篇文档的索引记录与 ${deleteTarget.sources} 个数据源关联；远程服务器上的原文不会被删除。此操作无法撤销。`
            : ''
        }
        confirmLabel="删除知识库"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Page>
  )
}
