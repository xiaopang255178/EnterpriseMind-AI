import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { ApiError, getRegistrationPolicy, type RegisterMode } from '../api'
import { Button, FilterChip, ChipGroup, TextField } from '../components/ui'

export function AuthPage({ afterLoginPath = '/app/home' }: { afterLoginPath?: string } = {}) {
  const { actions, notify, navigate, user } = useStore()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [policy, setPolicy] = useState<RegisterMode>('open')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getRegistrationPolicy()
      .then((r) => setPolicy(r.mode))
      .catch(() => setPolicy('open'))
  }, [])

  useEffect(() => {
    if (user) navigate(afterLoginPath, 'fade')
  }, [user, navigate, afterLoginPath])

  const submit = async () => {
    setError('')
    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('请输入有效的工作邮箱')
      return
    }
    if (mode === 'login') {
      if (!password) {
        setError('请输入密码')
        return
      }
    } else {
      if (!name.trim()) {
        setError('请输入你的姓名')
        return
      }
      if (password.length < 8) {
        setError('密码至少需要 8 位字符')
        return
      }
      if (policy === 'closed') {
        setError('当前未开放注册，请联系平台管理员')
        return
      }
      if (policy === 'invite' && !inviteCode.trim()) {
        setError('请输入邀请码')
        return
      }
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        await actions.login(cleanEmail, password)
      } else {
        await actions.register({
          name: name.trim(),
          email: cleanEmail,
          password,
          ...(policy === 'invite' ? { invite_code: inviteCode.trim() } : {}),
        })
      }
      notify(mode === 'login' ? '登录成功' : '注册成功，已为你创建组织')
      navigate(afterLoginPath, 'fade')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '请求失败，请检查网络或稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const onEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      if (!busy) void submit()
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <span className="auth-mark material-symbols-rounded" aria-hidden="true">
          auto_awesome
        </span>
        <h1 className="auth-title">EnterpriseMind AI</h1>
        <p className="auth-sub">企业级 RAG 知识库与智能问答平台 · 登录以进入你的知识工作区</p>

        <ChipGroup>
          <FilterChip label="登录" selected={mode === 'login'} onClick={() => { setMode('login'); setError('') }} />
          <FilterChip
            label="注册"
            selected={mode === 'register'}
            onClick={() => {
              if (policy === 'closed') {
                setError('当前未开放注册，请联系平台管理员')
                return
              }
              setMode('register')
              setError('')
            }}
          />
        </ChipGroup>

        <div className="auth-form">
          {mode === 'register' ? (
            <TextField
              variant="outlined"
              label="姓名"
              leadingIcon="badge"
              value={name}
              onValueChange={setName}
              supportingText="显示在组织成员与回答署名中"
              required
              autoFocus
            />
          ) : null}

          <TextField
            variant="outlined"
            label="工作邮箱"
            leadingIcon="mail"
            type="email"
            value={email}
            onValueChange={setEmail}
            placeholder="name@company.com"
            onKeyDown={onEnter}
            required
          />

          <TextField
            variant="outlined"
            label="密码"
            leadingIcon="lock"
            type="password"
            value={password}
            onValueChange={setPassword}
            supportingText={mode === 'register' ? '至少 8 位字符' : undefined}
            onKeyDown={onEnter}
            required
          />

          {mode === 'register' && policy === 'invite' ? (
            <TextField
              variant="outlined"
              label="邀请码"
              leadingIcon="confirmation_number"
              value={inviteCode}
              onValueChange={setInviteCode}
              supportingText="当前为邀请码注册：请填写平台管理员发放的邀请码"
              onKeyDown={onEnter}
              required
            />
          ) : null}
        </div>

        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="auth-actions">
          <Button variant="filled" icon="login" grow disabled={busy} onClick={() => void submit()}>
            {busy ? '请稍候…' : mode === 'login' ? '登录' : '注册并进入'}
          </Button>
          <Button variant="text" onClick={() => navigate('/', 'fade')}>
            返回首页
          </Button>
        </div>

        <p className="auth-foot">
          {mode === 'login' ? '登录状态保存在本机浏览器，过期后会自动刷新。' : '注册后会为你创建一个独立组织，你将成为该组织的所有者。'}
        </p>
      </div>
    </div>
  )
}
