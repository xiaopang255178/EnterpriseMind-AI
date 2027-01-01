import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { orgFocusIntent } from '../../intents'
import { daysUntil, fmtInt, orgSupporting } from '../../lib'
import type { Org } from '../../types'
import { AdminAccountButton } from '../../components/Notifications'
import {
  Button,
  Chevron,
  Chip,
  ChipGroup,
  ListRow,
  Modal,
  Page,
  StackList,
} from '../../components/ui'

const FAILURE_DETAIL: Record<string, string> = {
  demo: 'WebDAV 文件服务器 · 凭据过期，需更新访问令牌',
  xinghe: '阿里云 OSS · AccessKey 已失效，同步任务已暂停',
  lanhai: '飞书云文档 · 应用授权已过期，需要重新授权',
}

export function AdminOverviewPage() {
  const { state, navigate } = useStore()
  const [syncOpen, setSyncOpen] = useState(false)

  const totalUsers = useMemo(() => state.orgs.reduce((n, o) => n + o.members, 0), [state.orgs])
  const totalQa = useMemo(() => state.orgs.reduce((n, o) => n + o.qaUsed, 0), [state.orgs])
  const defaultChat = state.models.find((m) => m.kind === 'chat' && m.isDefault && m.enabled)
  const anyChat = state.models.find((m) => m.kind === 'chat' && m.enabled)
  const modelReady = !!defaultChat
  const failedTotal = state.orgs.reduce((n, o) => n + o.syncFailures, 0)
  const failedOrgs = state.orgs.filter((o) => o.syncFailures > 0)
  const expiring = state.orgs.filter((o) => {
    if (o.status === 'disabled' || !o.expiresAt) return false
    const d = daysUntil(o.expiresAt)
    return d <= 7 && d >= -60
  })
  const recentOrgs = state.orgs.slice(0, 4)
  const paidOut = state.platformReferral.paidOut
  const pending = state.platformReferral.pending

  const openOrg = (org: Org) => {
    orgFocusIntent.orgId = org.id
    orgFocusIntent.filter = null
    navigate('/admin/orgs', 'slide')
  }

  const openExpiring = () => {
    orgFocusIntent.orgId = null
    orgFocusIntent.filter = 'expiring'
    navigate('/admin/orgs', 'slide')
  }

  return (
    <Page title="运营总览" actions={<AdminAccountButton />}>
      <div className="admin-top-row">
        <ChipGroup>
          <Chip icon="business">组织 {fmtInt(state.orgs.length)}</Chip>
          <Chip icon="group">用户 {fmtInt(totalUsers)}</Chip>
          <Chip icon="forum">本月问答 {fmtInt(totalQa)}</Chip>
          <Chip icon={modelReady ? 'check_circle' : 'error'} error={!modelReady}>
            {modelReady ? '平台模型已就绪' : '平台模型未就绪'}
          </Chip>
        </ChipGroup>
        <h2 className="section-heading sh-md">平台告警</h2>
      </div>

      <div className="admin-overview-cols">
        {/* 左列：最近组织 */}
        <section aria-label="最近组织" className="v-col">
          <h2 className="section-heading sh-md">最近组织</h2>
          {recentOrgs.length > 0 ? (
            <StackList>
              {recentOrgs.map((org) => (
                <ListRow
                  key={org.id}
                  icon="business"
                  title={`${org.name}（${org.slug}）`}
                  subtitle={orgSupporting(state, org)}
                  onClick={() => openOrg(org)}
                  trailing={<Chevron />}
                />
              ))}
            </StackList>
          ) : (
            <div className="inline-empty">还没有组织。</div>
          )}
          <p className="hint-text">点击组织可进入「组织与套餐」并定位到该组织，进行额度调整、停用或续期。</p>
        </section>

        {/* 右列：平台告警 + 本月邀请返利 */}
        <aside className="admin-side">
          <StackList>
            <ListRow
              icon="error"
              iconTone={failedTotal > 0 ? 'error' : 'plain'}
              title={failedTotal > 0 ? `${failedTotal} 个数据源同步失败` : '数据源同步正常'}
              subtitle={failedTotal > 0 ? 'WebDAV 凭据过期等 · 查看' : '全部组织的数据源连接均正常'}
              onClick={() => setSyncOpen(true)}
              trailing={<Chevron />}
            />
            <ListRow
              icon="schedule"
              iconTone={expiring.length > 0 ? 'tertiary' : 'plain'}
              title={expiring.length > 0 ? `${expiring.length} 个套餐 7 天内到期` : '近 7 天没有到期套餐'}
              subtitle={expiring.length > 0 ? expiring.map((o) => o.name).join('、') : '所有付费与试用组织到期日均在 7 天之外'}
              onClick={openExpiring}
              trailing={<Chevron />}
            />
            <ListRow
              icon={modelReady ? 'check_circle' : 'error'}
              iconTone={modelReady ? 'primary' : 'error'}
              title={modelReady ? '平台对话模型已就绪' : '平台对话模型尚未就绪'}
              subtitle={
                modelReady && defaultChat
                  ? `${defaultChat.name} · 已设为默认`
                  : anyChat
                    ? `${anyChat.name} · 已启用但未设为默认，请前往配置`
                    : '尚未配置可用的对话模型，请前往「模型 Key 池」新增'
              }
              onClick={() => navigate('/admin/models', 'fade')}
              trailing={<Chevron />}
            />
          </StackList>

          <h2 className="section-heading sh-sm" style={{ marginTop: 6 }}>
            邀请返利（本月）
          </h2>
          <StackList>
            <ListRow
              icon="card_giftcard"
              title={`已发放返利 ${fmtInt(paidOut)} 次问答`}
              subtitle={`覆盖 ${fmtInt(state.platformReferral.inviters)} 位邀请人`}
            />
            <ListRow
              icon="pending"
              iconTone="tertiary"
              title={`待结算 ${fmtInt(pending)} 次`}
              subtitle={`${fmtInt(state.platformReferral.pendingPeople)} 位被邀请人未升级套餐`}
            />
          </StackList>
          <p className="hint-text">返利在被邀请人升级付费套餐后自动结算，计入邀请人的当月问答额度。</p>
        </aside>
      </div>

      <p className="hint-text">数据每 2 分钟自动汇总一次；组织、套餐或模型 Key 的变更会立即反映到本页。</p>

      <Modal
        open={syncOpen}
        title="数据源同步失败"
        icon="sync_problem"
        onClose={() => setSyncOpen(false)}
        size="md"
        actions={
          <>
            <Button variant="text" onClick={() => setSyncOpen(false)}>
              关闭
            </Button>
            <Button
              variant="filled"
              icon="database"
              onClick={() => {
                setSyncOpen(false)
                navigate('/app/sources', 'slide')
              }}
            >
              前往当前组织数据源
            </Button>
          </>
        }
      >
        {failedOrgs.length > 0 ? (
          <StackList>
            {failedOrgs.map((org) => (
              <ListRow
                key={org.id}
                icon="sync_problem"
                iconTone="error"
                title={org.name}
                subtitle={FAILURE_DETAIL[org.slug] ?? `${org.syncFailures} 个数据源同步失败`}
                onClick={() => {
                  setSyncOpen(false)
                  openOrg(org)
                }}
                trailing={<Chevron />}
              />
            ))}
          </StackList>
        ) : (
          <div className="modal-note">当前没有数据源同步失败，所有连接均正常。</div>
        )}
        <div className="modal-note">
          平台不保存原文；同步失败只影响新索引的建立与按需读取原文。当前组织（示例科技）可直接前往「文档管理」更新凭据并重试。
        </div>
      </Modal>
    </Page>
  )
}
