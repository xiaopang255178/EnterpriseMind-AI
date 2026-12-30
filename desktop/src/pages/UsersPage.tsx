import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  createRole,
  createUser,
  deleteRole,
  deleteUser,
  listPermissions,
  listRoles,
  listUsers,
  updateUser,
  type OrgUser,
  type Permission,
  type Role,
} from '../api'
import { fmtDateTime, roleLabel } from '../lib/format'

const inputCls = 'mt-1 h-9 w-full rounded-control border border-rule bg-paper px-3 text-[13px] outline-none focus:border-ink-2'

export function UsersPage() {
  const [users, setUsers] = useState<OrgUser[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [perms, setPerms] = useState<Permission[]>([])
  const [error, setError] = useState('')
  const [userModal, setUserModal] = useState(false)
  const [userForm, setUserForm] = useState({ email: '', display_name: '', password: '', role_code: 'member' })
  const [roleModal, setRoleModal] = useState(false)
  const [roleForm, setRoleForm] = useState({ code: '', name: '', description: '', permission_codes: [] as string[] })
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      const [u, r, p] = await Promise.all([listUsers(), listRoles(), listPermissions()])
      setUsers(u)
      setRoles(r)
      setPerms(p)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const permName = useMemo(() => Object.fromEntries(perms.map((p) => [p.code, p.name])), [perms])

  async function changeRole(user: OrgUser, roleCode: string) {
    try {
      await updateUser(user.id, { role_code: roleCode })
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function toggleStatus(user: OrgUser) {
    try {
      await updateUser(user.id, { status: user.status === 'active' ? 'disabled' : 'active' })
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function removeUser(user: OrgUser) {
    if (!window.confirm(`删除成员「${user.display_name}」？`)) return
    try {
      await deleteUser(user.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function submitUser(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!userForm.email.trim() || userForm.password.length < 6) {
      setFormError('请输入邮箱，密码至少 6 位')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await createUser({
        email: userForm.email.trim(),
        display_name: userForm.display_name.trim(),
        password: userForm.password,
        role_code: userForm.role_code,
      })
      setUserModal(false)
      setUserForm({ email: '', display_name: '', password: '', role_code: 'member' })
      await load()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function submitRole(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!roleForm.code.trim() || !roleForm.name.trim()) {
      setFormError('请填写角色标识与名称')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await createRole({
        code: roleForm.code.trim(),
        name: roleForm.name.trim(),
        description: roleForm.description.trim(),
        permission_codes: roleForm.permission_codes,
      })
      setRoleModal(false)
      setRoleForm({ code: '', name: '', description: '', permission_codes: [] })
      await load()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function removeRole(role: Role) {
    if (!window.confirm(`删除角色「${role.name}」？`)) return
    try {
      await deleteRole(role.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function togglePerm(code: string) {
    setRoleForm((f) => ({
      ...f,
      permission_codes: f.permission_codes.includes(code)
        ? f.permission_codes.filter((c) => c !== code)
        : [...f.permission_codes, code],
    }))
  }

  return (
    <div className="space-y-4">
      {error ? <p className="rounded-control border border-rule bg-card px-4 py-3 text-[13px] text-bad">{error}</p> : null}

      <section className="rounded-card border border-rule bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] tabular-nums text-ink-3">01</span>
              <h3 className="text-[15px] font-semibold">组织成员</h3>
            </div>
            <p className="mt-1 text-[12px] text-ink-3">共 {users.length} 位成员</p>
          </div>
          <button
            onClick={() => {
              setFormError('')
              setUserModal(true)
            }}
            className="h-9 shrink-0 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
          >
            新建成员
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-rule text-[12px] text-ink-3">
                <th className="py-2 pr-4 font-normal">成员</th>
                <th className="py-2 pr-4 font-normal">邮箱</th>
                <th className="py-2 pr-4 font-normal">角色</th>
                <th className="py-2 pr-4 font-normal">状态</th>
                <th className="py-2 pr-4 font-normal">最近登录</th>
                <th className="py-2 font-normal">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-rule/70 last:border-0">
                  <td className="py-3 pr-4 font-medium">{u.display_name || u.username}</td>
                  <td className="py-3 pr-4 text-ink-2">{u.email}</td>
                  <td className="py-3 pr-4">
                    <select
                      value={u.roles[0] ?? ''}
                      onChange={(e) => changeRole(u, e.target.value)}
                      className="h-8 rounded-control border border-rule bg-paper px-2 text-[12px] outline-none focus:border-ink-2"
                    >
                      {roles.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name || roleLabel(r.code)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-4 text-[12px] text-ink-2">{u.status === 'active' ? '正常' : '已禁用'}</td>
                  <td className="py-3 pr-4 font-mono text-[11px] tabular-nums text-ink-3">{fmtDateTime(u.last_login_at)}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-3 text-[12px]">
                      <button onClick={() => toggleStatus(u)} className="text-ink-2 transition-colors hover:text-ink">
                        {u.status === 'active' ? '禁用' : '启用'}
                      </button>
                      <button onClick={() => removeUser(u)} className="text-ink-3 transition-colors hover:text-bad">
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-card border border-rule bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] tabular-nums text-ink-3">02</span>
              <h3 className="text-[15px] font-semibold">角色与权限</h3>
            </div>
            <p className="mt-1 text-[12px] text-ink-3">RBAC 角色决定成员可执行的操作</p>
          </div>
          <button
            onClick={() => {
              setFormError('')
              setRoleModal(true)
            }}
            className="h-9 shrink-0 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised hover:text-ink"
          >
            新建角色
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {roles.map((r) => (
            <article key={r.id} className="rounded-control border border-rule bg-paper p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[13px] font-medium">
                    {r.name} <span className="font-mono text-[11px] text-ink-3">{r.code}</span>
                    {r.is_system ? <span className="ml-2 text-[11px] text-ink-3">内置</span> : null}
                  </p>
                  <p className="mt-1 text-[12px] text-ink-2">
                    {r.permissions.length > 0 ? r.permissions.map((c) => permName[c] ?? c).join('、') : '无权限'}
                  </p>
                </div>
                {!r.is_system ? (
                  <button onClick={() => removeRole(r)} className="text-[12px] text-ink-3 transition-colors hover:text-bad">
                    删除
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      {userModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/60 px-4" onClick={() => setUserModal(false)}>
          <form onSubmit={submitUser} onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">新建成员</h3>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-[12px] text-ink-3">邮箱</span>
                <input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} placeholder="name@company.com" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">姓名</span>
                <input value={userForm.display_name} onChange={(e) => setUserForm({ ...userForm, display_name: e.target.value })} placeholder="显示名称" className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">初始密码（至少 6 位）</span>
                <input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink-3">角色</span>
                <select value={userForm.role_code} onChange={(e) => setUserForm({ ...userForm, role_code: e.target.value })} className={inputCls}>
                  {roles.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name || roleLabel(r.code)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setUserModal(false)} className="h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised">
                取消
              </button>
              <button type="submit" disabled={saving} className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50">
                {saving ? '创建中…' : '创建'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {roleModal ? (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => setRoleModal(false)}>
          <form onSubmit={submitRole} onClick={(e) => e.stopPropagation()} className="w-full max-w-[480px] rounded-card border border-rule bg-card p-6">
            <h3 className="text-[17px] font-semibold">新建角色</h3>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] text-ink-3">角色标识</span>
                  <input value={roleForm.code} onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })} placeholder="editor" className={inputCls} />
                </label>
                <label className="block">
                  <span className="text-[12px] text-ink-3">名称</span>
                  <input value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} placeholder="编辑者" className={inputCls} />
                </label>
              </div>
              <label className="block">
                <span className="text-[12px] text-ink-3">描述</span>
                <input value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} className={inputCls} />
              </label>
              <div>
                <span className="text-[12px] text-ink-3">权限</span>
                <div className="mt-1.5 grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto rounded-control border border-rule bg-paper p-2.5">
                  {perms.map((p) => (
                    <label key={p.code} className="flex items-center gap-2 text-[12px] text-ink-2">
                      <input
                        type="checkbox"
                        checked={roleForm.permission_codes.includes(p.code)}
                        onChange={() => togglePerm(p.code)}
                        className="h-3.5 w-3.5 accent-ink"
                      />
                      {p.name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            {formError ? <p className="mt-3 text-[12px] text-bad">{formError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setRoleModal(false)} className="h-9 rounded-control border border-rule px-4 text-[13px] text-ink-2 transition-colors hover:bg-raised">
                取消
              </button>
              <button type="submit" disabled={saving} className="h-9 rounded-control ai-gradient px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50">
                {saving ? '创建中…' : '创建'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}
