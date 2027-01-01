import { useCallback, useEffect, useState } from 'react'
import * as api from '../api'
import { useStore } from '../store'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chip,
  ChipGroup,
  EmptyState,
  FilterChip,
  ListRow,
  Modal,
  Page,
  SearchBar,
  StackList,
  TextField,
} from '../components/ui'

const ROLE_LABEL: Record<string, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
  viewer: '只读成员',
}

const ROLE_OPTIONS: { code: string; label: string; desc: string }[] = [
  { code: 'member', label: '成员', desc: '参与知识库、文档与问答' },
  { code: 'admin', label: '管理员', desc: '可管理成员、知识库与系统设置' },
  { code: 'viewer', label: '只读成员', desc: '只读访问知识库与问答' },
  { code: 'owner', label: '所有者', desc: '组织最高权限，可授予所有者身份' },
]

export function MembersPage() {
  const { user, notify } = useStore()
  const [members, setMembers] = useState<api.OrgUser[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [allowAdd, setAllowAdd] = useState<boolean | null>(null)
  const [query, setQuery] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('member')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const roles = user?.roles ?? []
  const isOwner = roles.includes('owner')
  const canManage = isOwner || roles.includes('admin')
  const roleChoices = ROLE_OPTIONS.filter((r) => r.code !== 'owner' || isOwner)

  const reload = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setLoadError('')
    try {
      const [list, org] = await Promise.all([api.listUsers(), api.getOrg(user.org_id)])
      setMembers(list)
      setAllowAdd(org.allow_member_add !== false)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '成员列表加载失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void reload()
  }, [reload])

  const filtered = members.filter((m) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      m.display_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (ROLE_LABEL[m.roles[0]] ?? '').includes(q)
    )
  })

  const openAdd = () => {
    setName('')
    setEmail('')
    setPassword('')
    setRole('member')
    setFormError('')
    setAddOpen(true)
  }

  const submitAdd = async () => {
    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('请输入有效的邮箱地址')
      return
    }
    if (password.length < 8) {
      setFormError('初始密码至少 8 位字符')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const created = await api.createUser({
        email: cleanEmail,
        password,
        display_name: name.trim(),
        role_code: role,
      })
      setAddOpen(false)
      notify(`已添加成员「${created.display_name || created.email}」，请把登录邮箱和初始密码告知对方`)
      await reload()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : '添加失败，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  const selectedRole = ROLE_OPTIONS.find((r) => r.code === role) ?? ROLE_OPTIONS[0]

  return (
    <Page title="成员管理" actions={<WorkspaceBell />}>
      <div className="h-row wrap" style={{ justifyContent: 'space-between' }}>
        <h2 className="section-heading sh-sm">组织成员（{members.length}）</h2>
        {canManage ? (
          <Button
            variant="filled"
            icon="person_add"
            onClick={openAdd}
            disabled={allowAdd === false}
          >
            添加成员
          </Button>
        ) : null}
      </div>

      {canManage && allowAdd === false ? (
        <div className="modal-note is-error">
          当前组织尚未开放「添加成员」：平台管理员在管理后台「组织与套餐」中关闭了该组织的成员添加。如需添加同事，请联系平台管理员开启后再试。
        </div>
      ) : null}
      {!canManage ? (
        <div className="modal-note">只有组织所有者与组织管理员可以添加成员；你可以查看本组织的成员列表。</div>
      ) : null}

      {members.length > 0 ? (
        <SearchBar value={query} onValueChange={setQuery} placeholder="搜索姓名、邮箱或角色" />
      ) : null}

      {loading && members.length === 0 ? (
        <p className="hint-text">正在加载成员列表…</p>
      ) : loadError ? (
        <div className="modal-note is-error">
          {loadError}
          <div style={{ marginTop: 12 }}>
            <Button variant="outlined" icon="refresh" onClick={() => void reload()}>
              重新加载
            </Button>
          </div>
        </div>
      ) : filtered.length > 0 ? (
        <StackList>
          {filtered.map((m) => (
            <ListRow
              key={m.id}
              icon="account_circle"
              iconTone={m.status === 'active' ? 'primary' : 'plain'}
              title={`${m.display_name || m.username}${m.id === user?.id ? '（我）' : ''}`}
              subtitle={`${m.email} · ${ROLE_LABEL[m.roles[0] ?? ''] ?? m.roles[0] ?? '成员'}${m.status === 'active' ? '' : ' · 已停用'}`}
              trailing={<Chip icon="badge">{ROLE_LABEL[m.roles[0] ?? ''] ?? '成员'}</Chip>}
            />
          ))}
        </StackList>
      ) : members.length === 0 ? (
        <EmptyState
          icon="group"
          title="还没有成员"
          description={canManage ? '点击右上角「添加成员」，为同事创建登录账号并加入本组织。' : '组织管理员添加成员后会显示在这里。'}
          action={
            canManage && allowAdd !== false ? (
              <Button variant="outlined" icon="person_add" onClick={openAdd}>
                添加成员
              </Button>
            ) : undefined
          }
        />
      ) : (
        <EmptyState
          icon="search"
          title="没有找到成员"
          description="换一个姓名、邮箱或角色关键词再试试。"
          action={
            <Button variant="outlined" onClick={() => setQuery('')}>
              清除搜索
            </Button>
          }
        />
      )}

      <p className="hint-text">
        同事无需自行注册：由组织所有者或管理员在此添加账号后，成员用邮箱与初始密码登录即归属本组织，角色为普通成员，不会额外创建组织。
      </p>

      <Modal
        open={addOpen}
        title="添加成员"
        icon="person_add"
        onClose={() => setAddOpen(false)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setAddOpen(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={() => void submitAdd()} disabled={saving}>
              {saving ? '正在添加…' : '添加成员'}
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="姓名"
          leadingIcon="badge"
          value={name}
          onValueChange={(v) => {
            setName(v)
            setFormError('')
          }}
          supportingText="显示在成员列表与问答署名中"
          maxLength={40}
          autoFocus
        />
        <TextField
          variant="outlined"
          label="登录邮箱"
          leadingIcon="mail"
          type="email"
          value={email}
          onValueChange={(v) => {
            setEmail(v)
            setFormError('')
          }}
          supportingText="成员用该邮箱 + 初始密码登录"
          required
        />
        <TextField
          variant="outlined"
          label="初始密码"
          leadingIcon="lock"
          type="password"
          value={password}
          onValueChange={(v) => {
            setPassword(v)
            setFormError('')
          }}
          supportingText="至少 8 位；请通过线下或企业内部渠道告知本人，并提醒首次登录后修改"
          required
        />
        <div className="form-stack">
          <span className="field-label">角色</span>
          <ChipGroup>
            {roleChoices.map((r) => (
              <FilterChip key={r.code} label={r.label} selected={role === r.code} onClick={() => setRole(r.code)} />
            ))}
          </ChipGroup>
          <span className="hint-text">{selectedRole.desc}</span>
        </div>
        {formError ? <span className="field-error-text">{formError}</span> : null}
        <div className="modal-note">
          新成员将直接加入当前组织，使用上面的邮箱与初始密码登录，不会另外创建组织。
        </div>
      </Modal>
    </Page>
  )
}
