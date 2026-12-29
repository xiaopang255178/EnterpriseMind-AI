import { useState, type FormEvent, type ReactNode } from 'react'

type AuthScreen = 'login' | 'register' | 'forgot' | 'reset'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputCls =
  'h-12 w-full rounded-[11px] border border-ap-chip bg-white px-4 text-[17px] text-ap-ink placeholder:text-ap-muted outline-none transition-colors focus:border-ap-focus focus:shadow-[0_0_0_4px_rgba(0,113,227,0.15)]'
const primaryBtnCls =
  'h-12 w-full rounded-full bg-ap-primary text-[17px] text-white transition-transform duration-150 active:scale-[0.98] disabled:opacity-40'
const linkBtnCls = 'text-[14px] text-ap-primary hover:underline'

function Field({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
}: {
  label: string
  type?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  autoComplete?: string
  error?: string
}) {
  return (
    <label className="block text-left">
      <span className="sr-only">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? label}
        autoComplete={autoComplete}
        className={inputCls}
      />
      {error ? <p className="mt-1.5 text-[13px] leading-[1.3] text-ap-error">{error}</p> : null}
    </label>
  )
}

function CheckBadge() {
  return (
    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#e8f5e9]">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#1a7f37" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 12.5l5 5L20 6.5" />
      </svg>
    </div>
  )
}

function MobileShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen justify-center bg-white font-ap text-ap-ink">
      <div className="flex w-full max-w-md flex-col px-6 pb-10 pt-12">
        <div className="flex items-center justify-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-ap-ink text-[15px] font-semibold text-white">
            E
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.02em]">EnterpriseMind AI</span>
        </div>
        <div className="mt-10 flex flex-1 flex-col">{children}</div>
        <p className="mt-10 text-center text-[12px] leading-[1.3] text-ap-muted">
          继续即表示你同意《服务条款》与《隐私政策》
        </p>
      </div>
    </div>
  )
}

function LoginScreen({
  onAuthenticated,
  go,
}: {
  onAuthenticated: () => void
  go: (screen: AuthScreen) => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    const next: { email?: string; password?: string } = {}
    if (!EMAIL_RE.test(email.trim())) next.email = '请输入有效的企业邮箱'
    if (password.length < 6) next.password = '密码至少 6 位'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length > 0) return
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      if (password === '000000') {
        setFormError('邮箱或密码不正确，请重试')
        return
      }
      onAuthenticated()
    }, 450)
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-center text-[34px] font-semibold leading-[1.2] tracking-[-0.01em]">登录</h2>
      <p className="mt-2 text-center text-[17px] leading-[1.47] text-ap-muted">使用企业邮箱登录 EnterpriseMind AI</p>

      <div className="mt-8 space-y-4">
        <Field
          label="企业邮箱"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="name@company.com"
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label="密码"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="密码"
          autoComplete="current-password"
          error={errors.password}
        />
      </div>

      <div className="mt-3 text-right">
        <button type="button" onClick={() => go('forgot')} className={linkBtnCls}>
          忘记密码？
        </button>
      </div>

      {formError ? (
        <p className="mt-4 rounded-[11px] bg-[#fdecec] px-4 py-3 text-[14px] text-ap-error" role="alert">
          {formError}
        </p>
      ) : null}

      <button type="submit" disabled={loading} className={`${primaryBtnCls} mt-6`}>
        {loading ? '登录中…' : '登录'}
      </button>

      <p className="mt-6 text-center text-[14px] text-ap-muted">
        还没有账户？{' '}
        <button type="button" onClick={() => go('register')} className={linkBtnCls}>
          立即注册
        </button>
      </p>
    </form>
  )
}

function RegisterScreen({
  onAuthenticated,
  go,
}: {
  onAuthenticated: () => void
  go: (screen: AuthScreen) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = '请输入姓名'
    if (!EMAIL_RE.test(email.trim())) next.email = '请输入有效的企业邮箱'
    if (password.length < 8) next.password = '密码至少 8 位'
    if (!confirm || confirm !== password) next.confirm = '两次输入的密码不一致'
    if (!agree) next.agree = '请阅读并同意服务条款'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      onAuthenticated()
    }, 450)
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-center text-[34px] font-semibold leading-[1.2] tracking-[-0.01em]">注册</h2>
      <p className="mt-2 text-center text-[17px] leading-[1.47] text-ap-muted">创建你的 EnterpriseMind AI 工作区账户</p>

      <div className="mt-8 space-y-4">
        <Field label="姓名" value={name} onChange={setName} placeholder="你的姓名" autoComplete="name" error={errors.name} />
        <Field label="企业邮箱" type="email" value={email} onChange={setEmail} placeholder="name@company.com" autoComplete="email" error={errors.email} />
        <Field label="密码" type="password" value={password} onChange={setPassword} placeholder="至少 8 位密码" autoComplete="new-password" error={errors.password} />
        <Field label="确认密码" type="password" value={confirm} onChange={setConfirm} placeholder="再次输入密码" autoComplete="new-password" error={errors.confirm} />
      </div>

      <label className="mt-4 flex items-start gap-2.5 text-[13px] leading-[1.4] text-ap-muted">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-ap-primary"
        />
        <span>
          我已阅读并同意 <span className="text-ap-primary">《服务条款》</span> 与{' '}
          <span className="text-ap-primary">《隐私政策》</span>
        </span>
      </label>
      {errors.agree ? <p className="mt-1.5 text-[13px] leading-[1.3] text-ap-error">{errors.agree}</p> : null}

      <button type="submit" disabled={loading} className={`${primaryBtnCls} mt-6`}>
        {loading ? '创建中…' : '创建账户'}
      </button>

      <p className="mt-6 text-center text-[14px] text-ap-muted">
        已有账户？{' '}
        <button type="button" onClick={() => go('login')} className={linkBtnCls}>
          登录
        </button>
      </p>
    </form>
  )
}

function ForgotScreen({ go }: { go: (screen: AuthScreen) => void }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    if (!EMAIL_RE.test(email.trim())) {
      setError('请输入有效的企业邮箱')
      return
    }
    setError('')
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setSent(true)
    }, 450)
  }

  if (sent) {
    return (
      <div>
        <CheckBadge />
        <h2 className="mt-6 text-center text-[34px] font-semibold leading-[1.2] tracking-[-0.02em]">邮件已发送</h2>
        <p className="mt-3 text-center text-[17px] leading-[1.47] text-ap-muted">
          重置链接已发送至 {email}，请在 30 分钟内完成密码重设。
        </p>
        <button type="button" onClick={() => go('reset')} className={`${primaryBtnCls} mt-8`}>
          我已收到链接，设置新密码
        </button>
        <p className="mt-6 text-center text-[14px]">
          <button type="button" onClick={() => go('login')} className={linkBtnCls}>
            返回登录
          </button>
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-center text-[34px] font-semibold leading-[1.2] tracking-[-0.01em]">重设密码</h2>
      <p className="mt-2 text-center text-[17px] leading-[1.47] text-ap-muted">输入你的企业邮箱，我们将发送重置密码链接</p>

      <div className="mt-8">
        <Field label="企业邮箱" type="email" value={email} onChange={setEmail} placeholder="name@company.com" autoComplete="email" error={error} />
      </div>

      <button type="submit" disabled={loading} className={`${primaryBtnCls} mt-6`}>
        {loading ? '发送中…' : '发送重置链接'}
      </button>

      <p className="mt-6 text-center text-[14px]">
        <button type="button" onClick={() => go('login')} className={linkBtnCls}>
          返回登录
        </button>
      </p>
    </form>
  )
}

function ResetScreen({ go }: { go: (screen: AuthScreen) => void }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    const next: { password?: string; confirm?: string } = {}
    if (password.length < 8) next.password = '密码至少 8 位'
    if (!confirm || confirm !== password) next.confirm = '两次输入的密码不一致'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setDone(true)
    }, 450)
  }

  if (done) {
    return (
      <div>
        <CheckBadge />
        <h2 className="mt-6 text-center text-[34px] font-semibold leading-[1.2] tracking-[-0.02em]">密码已更新</h2>
        <p className="mt-3 text-center text-[17px] leading-[1.47] text-ap-muted">你现在可以使用新密码登录。</p>
        <button type="button" onClick={() => go('login')} className={`${primaryBtnCls} mt-8`}>
          返回登录
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-center text-[34px] font-semibold leading-[1.2] tracking-[-0.01em]">设置新密码</h2>
      <p className="mt-2 text-center text-[17px] leading-[1.47] text-ap-muted">请设置一个至少 8 位的新密码</p>

      <div className="mt-8 space-y-4">
        <Field label="新密码" type="password" value={password} onChange={setPassword} placeholder="至少 8 位密码" autoComplete="new-password" error={errors.password} />
        <Field label="确认新密码" type="password" value={confirm} onChange={setConfirm} placeholder="再次输入新密码" autoComplete="new-password" error={errors.confirm} />
      </div>

      <button type="submit" disabled={loading} className={`${primaryBtnCls} mt-6`}>
        {loading ? '保存中…' : '保存新密码'}
      </button>

      <p className="mt-6 text-center text-[14px]">
        <button type="button" onClick={() => go('login')} className={linkBtnCls}>
          返回登录
        </button>
      </p>
    </form>
  )
}

export function AuthFlow({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [screen, setScreen] = useState<AuthScreen>('login')

  return (
    <MobileShell>
      {screen === 'login' ? <LoginScreen onAuthenticated={onAuthenticated} go={setScreen} /> : null}
      {screen === 'register' ? <RegisterScreen onAuthenticated={onAuthenticated} go={setScreen} /> : null}
      {screen === 'forgot' ? <ForgotScreen go={setScreen} /> : null}
      {screen === 'reset' ? <ResetScreen go={setScreen} /> : null}
    </MobileShell>
  )
}