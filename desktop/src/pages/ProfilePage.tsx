import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { fmtInt, monthlyLimits } from '../lib'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chevron,
  ConfirmDialog,
  FilledCard,
  ListRow,
  Modal,
  Page,
  StackList,
  TextField,
} from '../components/ui'

export function ProfilePage() {
  const { state, mutate, notify, navigate, actions } = useStore()
  const limits = useMemo(() => monthlyLimits(state), [state])
  const { org, tier } = limits
  const [accountOpen, setAccountOpen] = useState(false)
  const [nicknameOpen, setNicknameOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)

  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [nickError, setNickError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [pwdError, setPwdError] = useState('')

  const periodEnd = state.periodEnd || org.expiresAt || '长期有效'
  const memberLimit = limits.membersLimit === null ? '不限' : fmtInt(limits.membersLimit)
  const qaLimit = limits.qaLimit === null ? '不限' : fmtInt(limits.qaLimit)
  const planLine = `到期 ${periodEnd} · 成员 ${fmtInt(limits.membersUsed)} / ${memberLimit} · 本月问答 ${fmtInt(limits.qaUsed)} / ${qaLimit}`
  const passwordDays = Math.max(0, Math.floor((Date.now() - state.profile.passwordChangedAt) / 86_400_000))
  const passwordLabel = passwordDays <= 0 ? '今天' : `${passwordDays} 天前`

  const openNickname = () => {
    setNickname(state.profile.nickname)
    setNickError('')
    setNicknameOpen(true)
  }

  const saveNickname = async () => {
    const clean = nickname.trim()
    if (!clean) {
      setNickError('昵称不能为空')
      return
    }
    try {
      await actions.updateDisplayName(clean)
      setNicknameOpen(false)
      notify(`昵称已更新为「${clean}」`)
    } catch (e) {
      setNickError(e instanceof Error ? e.message : '保存失败，请稍后重试')
    }
  }

  const openEmail = () => {
    setEmail(state.profile.email)
    setEmailError('')
    setEmailOpen(true)
  }

  const saveEmail = () => {
    const clean = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailError('请输入有效的邮箱地址')
      return
    }
    if (clean.toLowerCase() === state.profile.email.toLowerCase()) {
      setEmailError('新邮箱与当前邮箱相同')
      return
    }
    mutate((d) => {
      d.profile.email = clean
      d.profile.emailVerified = false
    })
    setEmailOpen(false)
    notify(`验证邮件已发送至 ${clean}，请完成邮箱验证`)
  }

  const openPassword = () => {
    setCurrentPwd('')
    setNewPwd('')
    setConfirmPwd('')
    setPwdError('')
    setPasswordOpen(true)
  }

  const savePassword = async () => {
    if (!currentPwd) {
      setPwdError('请输入当前密码')
      return
    }
    if (newPwd.length < 8) {
      setPwdError('新密码至少需要 8 位字符')
      return
    }
    if (newPwd === currentPwd) {
      setPwdError('新密码不能与当前密码相同')
      return
    }
    if (newPwd !== confirmPwd) {
      setPwdError('两次输入的新密码不一致')
      return
    }
    try {
      await actions.changePassword(newPwd)
      setPasswordOpen(false)
      notify('密码已更新，其他设备上的登录会话需要重新验证')
    } catch (e) {
      setPwdError(e instanceof Error ? e.message : '修改失败，请稍后重试')
    }
  }

  const doLogout = async () => {
    await actions.logout()
    setLogoutOpen(false)
    notify('已退出登录')
    navigate('/', 'fade')
  }

  return (
    <Page title="用户信息" actions={<WorkspaceBell />}>
      <div className="profile-head-row">
        <h2 className="section-heading sh-md flex-none">账户信息</h2>
        <FilledCard
          className="grow profile-plan-card"
          height={140}
          title={tier.name}
          body={planLine}
          onClick={() => navigate('/app/billing', 'slide')}
          trailing={
            <span className="plan-card-link">
              查看套餐与账单
              <span className="material-symbols-rounded" aria-hidden="true">chevron_right</span>
            </span>
          }
          ariaLabel="查看套餐与账单"
        />
      </div>

      <StackList>
        <ListRow
          icon="account_circle"
          title={state.profile.name}
          subtitle={`${state.profile.email} · 组织：${state.profile.orgName} · 角色：${state.profile.role}`}
          onClick={() => setAccountOpen(true)}
        />
        <ListRow
          icon="badge"
          title="昵称"
          subtitle={state.profile.nickname}
          onClick={openNickname}
        />
        <ListRow
          icon="mail"
          title="邮箱"
          subtitle={`${state.profile.email} · ${state.profile.emailVerified ? '已验证' : '未验证'}`}
          onClick={openEmail}
        />
      </StackList>

      <h2 className="section-heading sh-md">安全</h2>
      <StackList>
        <ListRow
          icon="lock"
          title="修改密码"
          subtitle={`上次修改：${passwordLabel}`}
          onClick={openPassword}
          trailing={<Chevron />}
        />
        <ListRow
          icon="logout"
          iconTone="error"
          title="退出登录"
          subtitle="退出当前设备"
          onClick={() => setLogoutOpen(true)}
          trailing={<Chevron />}
        />
      </StackList>

      <p className="hint-text">账户信息、昵称与邮箱可直接点击对应行修改；修改后立即保存在当前浏览器。</p>

      {/* 账户信息 */}
      <Modal
        open={accountOpen}
        title="账户信息"
        icon="account_circle"
        onClose={() => setAccountOpen(false)}
        size="md"
        actions={
          <Button variant="filled" onClick={() => setAccountOpen(false)}>
            关闭
          </Button>
        }
      >
        <div className="detail-grid">
          <span className="detail-key">姓名</span>
          <span className="detail-val">{state.profile.name}</span>
          <span className="detail-key">昵称</span>
          <span className="detail-val">{state.profile.nickname}</span>
          <span className="detail-key">邮箱</span>
          <span className="detail-val">
            {state.profile.email}（{state.profile.emailVerified ? '已验证' : '未验证'}）
          </span>
          <span className="detail-key">所属组织</span>
          <span className="detail-val">{state.profile.orgName}（{org.slug}）</span>
          <span className="detail-key">组织角色</span>
          <span className="detail-val">{state.profile.role}</span>
          <span className="detail-key">当前套餐</span>
          <span className="detail-val">{tier.name}</span>
        </div>
        <div className="modal-note">组织所有者可以管理成员与套餐；如需转让所有权，请联系平台管理员。</div>
      </Modal>

      {/* 修改昵称 */}
      <Modal
        open={nicknameOpen}
        title="修改昵称"
        icon="badge"
        onClose={() => setNicknameOpen(false)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setNicknameOpen(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveNickname}>
              保存
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="昵称"
          leadingIcon="badge"
          value={nickname}
          onValueChange={(v) => {
            setNickname(v)
            setNickError('')
          }}
          error={!!nickError}
          errorText={nickError || undefined}
          supportingText={nickError ? undefined : '昵称会显示在问候语、邀请记录与团队协作中'}
          maxLength={20}
          autoFocus
          required
        />
      </Modal>

      {/* 修改邮箱 */}
      <Modal
        open={emailOpen}
        title="修改邮箱"
        icon="mail"
        onClose={() => setEmailOpen(false)}
        size="sm"
        actions={
          <>
            <Button variant="text" onClick={() => setEmailOpen(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={saveEmail}>
              保存并发送验证
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="登录邮箱"
          leadingIcon="mail"
          type="email"
          value={email}
          onValueChange={(v) => {
            setEmail(v)
            setEmailError('')
          }}
          error={!!emailError}
          errorText={emailError || undefined}
          supportingText={emailError ? undefined : '修改后需要重新验证；验证邮件会发送到新邮箱'}
          autoFocus
          required
        />
        <div className="modal-note">邮箱用于登录、接收额度与到期提醒，以及邀请返利结算通知。</div>
      </Modal>

      {/* 修改密码 */}
      <Modal
        open={passwordOpen}
        title="修改密码"
        icon="lock"
        onClose={() => setPasswordOpen(false)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setPasswordOpen(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={savePassword}>
              更新密码
            </Button>
          </>
        }
      >
        <TextField
          variant="outlined"
          label="当前密码"
          leadingIcon="lock"
          type="password"
          value={currentPwd}
          onValueChange={(v) => {
            setCurrentPwd(v)
            setPwdError('')
          }}
          autoFocus
          required
        />
        <div className="form-grid">
          <TextField
            variant="outlined"
            label="新密码"
            type="password"
            value={newPwd}
            onValueChange={(v) => {
              setNewPwd(v)
              setPwdError('')
            }}
            supportingText="至少 8 位，建议包含字母与数字"
            required
          />
          <TextField
            variant="outlined"
            label="确认新密码"
            type="password"
            value={confirmPwd}
            onValueChange={(v) => {
              setConfirmPwd(v)
              setPwdError('')
            }}
            error={!!pwdError}
            errorText={pwdError || undefined}
            required
          />
        </div>
        <div className="modal-note">更新密码后，其他设备上的登录会话需要重新验证；当前设备保持登录。</div>
      </Modal>

      <ConfirmDialog
        open={logoutOpen}
        title="退出登录？"
        message="退出后将返回落地页。示例科技工作区的数据仍保存在当前浏览器中，下次登录可继续使用。"
        confirmLabel="退出登录"
        danger
        onConfirm={doLogout}
        onClose={() => setLogoutOpen(false)}
      />
    </Page>
  )
}
