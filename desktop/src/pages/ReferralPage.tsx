import { useState } from 'react'
import { useStore } from '../store'
import { copyText, fmtInt } from '../lib'
import type { ReferralRecord } from '../types'
import { WorkspaceBell } from '../components/Notifications'
import {
  Button,
  Chip,
  ChipGroup,
  EmptyState,
  FilledCard,
  ListRow,
  Modal,
  Page,
  StackList,
} from '../components/ui'

export function ReferralPage() {
  const { state, notify } = useStore()
  const ref = state.referrals
  const [detail, setDetail] = useState<ReferralRecord | null>(null)

  const copyLink = async () => {
    const ok = await copyText(ref.link)
    if (ok) notify('邀请链接已复制，发给好友注册并升级套餐后即可获得返利')
    else notify('复制失败，请手动选择链接文本复制', { tone: 'error' })
  }

  return (
    <Page title="邀请返利" actions={<WorkspaceBell />}>
      <ChipGroup>
        <Chip icon="group">已邀请 {fmtInt(ref.invited)} 人</Chip>
        <Chip icon="card_giftcard">累计返利 {fmtInt(ref.totalBonus)} 次问答</Chip>
        <Chip icon="pending">待结算 {fmtInt(ref.pending)} 次</Chip>
      </ChipGroup>

      <FilledCard
        className="info-card-tall"
        height={130}
        title="我的邀请链接"
        body={`${ref.link} · 好友注册并升级套餐后，你获得 100 次问答返利`}
        trailing={
          <span className="qr-mark" aria-hidden="true">
            <span className="material-symbols-rounded">qr_code_2</span>
          </span>
        }
      />

      <div className="h-row">
        <Button variant="filled" icon="content_copy" onClick={copyLink}>
          复制邀请链接
        </Button>
        <span className="hint-text">好友通过链接注册并升级套餐后，返利自动到账</span>
      </div>

      <h2 className="section-heading sh-md">邀请记录</h2>

      {ref.records.length > 0 ? (
        <StackList>
          {ref.records.map((r) => (
            <ListRow
              key={r.id}
              icon="person"
              title={`${r.name}（${r.email}）`}
              subtitle={r.detail}
              onClick={() => setDetail(r)}
            />
          ))}
        </StackList>
      ) : (
        <EmptyState
          icon="person_add"
          title="还没有邀请记录"
          description="复制上方邀请链接发给同事或朋友，对方注册并升级套餐后，记录与返利会出现在这里。"
        />
      )}

      <p className="hint-text">返利以问答次数形式发放到当月额度；被邀请人未升级前显示为待结算，升级后自动转为已到账。</p>

      <Modal
        open={!!detail}
        title={detail ? `${detail.name} 的邀请` : '邀请详情'}
        icon="person"
        onClose={() => setDetail(null)}
        size="sm"
        actions={
          <Button variant="filled" onClick={() => setDetail(null)}>
            关闭
          </Button>
        }
      >
        {detail ? (
          <>
            <div className="h-row wrap">
              {detail.status === 'paid' ? (
                <Chip icon="check_circle" selected>
                  返利已到账
                </Chip>
              ) : (
                <Chip icon="pending">待结算</Chip>
              )}
              <Chip icon="card_giftcard">{fmtInt(detail.bonus)} 次问答</Chip>
            </div>
            <div className="detail-grid">
              <span className="detail-key">被邀请人</span>
              <span className="detail-val">
                {detail.name}（{detail.email}）
              </span>
              <span className="detail-key">状态说明</span>
              <span className="detail-val">{detail.detail}</span>
              <span className="detail-key">邀请时间</span>
              <span className="detail-val">
                {new Date(detail.joinedAt).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })}
              </span>
              <span className="detail-key">返利计算</span>
              <span className="detail-val">
                {detail.status === 'paid' ? '好友已升级付费套餐，返利已计入当月问答额度。' : '好友尚未升级套餐，升级后自动结算到账。'}
              </span>
            </div>
          </>
        ) : null}
      </Modal>
    </Page>
  )
}
