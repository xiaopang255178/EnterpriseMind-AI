export interface AskIntent {
  question: string
  kbId?: string
  scopeAll?: boolean
}

// 页面跳转时携带的一次性意图（例如从驾驶舱推荐问题跳到 AI 问答并自动填入）
export const askIntent: { preset: AskIntent | null } = { preset: null }

export interface OrgFocusIntent {
  orgId: string | null
  filter: 'expiring' | null
}

export const orgFocusIntent: OrgFocusIntent = { orgId: null, filter: null }
