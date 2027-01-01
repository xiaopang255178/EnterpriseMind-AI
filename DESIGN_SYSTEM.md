# EnterpriseMind AI 设计规范（Design System）

> v1.7.0 · 2027-01-01 · PC 端（Web 管理端 + Windows 桌面端）改为 Material 3 Expressive 深色风格（见 frontend/src/index.css 的 M3 角色 token，Purple 配色）；移动端仍为 v1.5.0 深色工作台

## 1. 设计方向

- **PC 管理端（工作台、AI 问答、知识库、文档、会话记录、管理页）**：深色知识库工作台 —— 墨蓝黑底 + 石板卡片 + 细线边框，靛蓝 → 紫渐变只用于主操作（Ask AI / 保存），页面结构对齐参考图：左侧固定侧边栏（品牌 / 组织切换 / 分组导航 / 团队用量卡 / 账号区）+ 顶栏（标题 + 副标题 / 帮助 / 通知 / 账号）+ 主内容区。
- **AI 问答主屏（默认首页）**：提问卡片（知识库范围 + 附件 + 新对话 + Ask AI）→ 来源知识库 chips → 推荐问题 → 筛选条（知识库 / 时间范围 / 来源文档）→ 回答卡（问题、AI 回答、置信度徽章、相关来源、复制 / 有帮助 / 需改进 / 收藏）+ 右栏（响应时间 / 引用来源 / 置信度 三指标 + 来源引用面板）→ 继续追问。
- **认证界面（登录 / 注册）**：Apple 风格（保留）—— 纯黑顶栏、深色 tile、Action Blue 胶囊按钮、parchment 画布、SF 字体栈。
- **移动端（v1.5.0 起）**：同一深色主题的紧凑单列布局 —— 顶栏（渐变星标 + 品牌 +「当前页 · 版本」+ 账号胶囊）、底部五栏导航（工作台 / 知识库 / AI 问答 / 会话 / 设置）、工作台（2×2 KPI 组 + 开始提问 / 知识库 + 近 7 天问答趋势 + 最近文档）、AI 问答（提问卡片、来源知识库横向 chips、推荐问题、检索范围、回答卡、三栏指标、来源引用、继续追问）、新增会话记录页（搜索 / 全部·近 7 天·近 30 天 / 删除确认 / 打开继续对话）、系统设置（团队用量卡 + API 配置 + 检查更新）；认证页保留 Apple 浅色。
- 三端使用同一套 design token 结构（Tailwind CSS v4 `@theme`，定义在各自 `src/index.css`）：PC 端（frontend / desktop）与移动端（mobile）均为深色知识库工作台；`mobile/src/auth.tsx` 通过 `colorScheme: light` 维持 Apple 浅色认证页。

## 2. 颜色

### 2.1 PC 管理端 / 移动端 token（深色知识库工作台，三端一致）

| Token | 值 | 用途 |
|---|---|---|
| `paper` | `#0a0c12` | 页面底色 |
| `paper-soft` | `#0b0e15` | 侧栏 / 移动端顶栏与底栏 / 次级表面 |
| `card` | `#10141c` | 卡片、面板、输入卡 |
| `raised` | `#1a2030` | 选中行 / 输入 / 悬停 / 徽章底 |
| `rule` | `#1d2434` | 细线、边框 |
| `rule-strong` | `#2d3a55` | 强调细线、悬停边框 |
| `ink` | `#e7eaf2` | 主文字 |
| `ink-2` | `#9aa3b8` | 次文字 |
| `ink-3` | `#667089` | 弱文字 / 图标 |
| `seal` | `#6c7bff` | 靛蓝强调：激活导航、链接、聚焦、图标 |
| `seal-soft` | `#1b2148` | 强调底（浅） |
| `good` | `#34d399` | 成功 / 已就绪 / 高置信度 |
| `warn` | `#f59e0b` | 处理中 / 中等置信度 |
| `bad` | `#f87171` | 失败 / 低置信度 / 错误 |

渐变：`.ai-gradient` = `linear-gradient(135deg, #5b6bf9 0%, #8b5cf6 100%)`，只用于主按钮（Ask AI、新建、保存）与品牌/头像底。

### 2.2 认证界面 token（Apple，保留）

| Token | 值 | 用途 |
|---|---|---|
| `ap-primary` | `#0066cc` | 唯一交互色：胶囊主按钮、链接 |
| `ap-focus` | `#0071e3` | 聚焦环 |
| `ap-ink` | `#1d1d1f` | 文字 |
| `ap-muted` | `#7a7a7a` | 辅助文字 |
| `ap-parchment` | `#f5f5f7` | 画布 / 页脚 |
| `ap-hairline` / `ap-chip` | `#e0e0e0` / `#d2d2d7` | 边框 / 输入框描边 |
| `ap-tile` | `#272729` | 深色产品 tile |
| `ap-tile-2` | `#2a2a2c` | 深色 tile 次级 |
| `ap-error` | `#d70015` | 错误提示 |

## 3. 字体

- PC 管理端：`font-sans`（Noto Sans SC → PingFang SC → Microsoft YaHei → 系统）、`font-mono`（JetBrains Mono → IBM Plex Mono → Consolas），数字指标统一 `tabular-nums`。
- 认证：`font-ap`（Noto Sans SC / SF Pro Display / Segoe UI / 微软雅黑）。

| 用途 | 字号 / 字重 / 行高 / 字距 |
|---|---|
| 顶栏页面标题 | 21px / 600 / 1.25 / -0.01em |
| 卡片 / 区块标题 | 13–15px / 500–600 |
| 正文 | 13–14px / 400 / 1.6–1.75 |
| KPI 数字 | 20px / 500 / 1 / -0.02em，mono |
| 标签 / 辅助 | 11–12px，ink-3 |

## 4. 间距

- 基础单位 4px（Tailwind 默认刻度：1 = 4px）
- 主内容区：`px-8 py-5`（32 / 20）；顶栏高 68px；侧边栏宽 248px
- 卡片内边距：`p-4` ~ `p-5`（16 ~ 20）；卡片间距：`gap-4`（16）
- 圆角：控件 8–10px、卡片 12–14px、大面板 / 输入卡 16px、徽章 / 头像 full

## 5. 组件规范

### 按钮
- 主按钮：`ai-gradient` + 白字，13px medium，`h-9 px-4 rounded-[10px]`；hover 提亮、disabled 40% 透明
- 次按钮：`bg-card` + 1px `rule` 边框，hover `rule-strong`
- 文本按钮：`text-ink-3` → hover `text-ink`；危险操作 hover `text-bad`
- 认证主按钮：Apple Action Blue，高 48px，`active:scale-95`

### 卡片 / 面板
- `bg-card` + 1px `rule`，`rounded-[14px]~[16px]`，无强阴影；模态层用 `bg-black/60`

### 侧边栏（AppShell）
- 品牌（渐变星标 + EnterpriseMind AI / 企业知识库 · 智能问答）→ 组织切换卡（渐变方块首字母 + 组织名 + chevron）→ 分组导航（工作区 / 管理，Active 项 `bg-seal/15` 且图标 `text-seal`）→ 团队用量卡（累计问答用量进度条 + 版本号）→ 账号行（头像 + 名称/邮箱 + ⋯ 菜单：系统设置 / 退出登录）

### 顶栏
- sticky 68px，`bg-paper/95` + 细线；左：页面标题 + 副标题；右：帮助、通知（审计）、账号胶囊（头像 + 名称 + 角色 + chevron）

### 状态与指标
- 置信度徽章：高 ≥85% `good`、中 ≥65% `warn`、低 `bad`、无引用「未找到依据 0%」`ink-3`
- 文档状态点：已就绪 `good`、处理中 `warn`、失败 `bad`、待处理 `ink-3`
- 右栏指标：响应时间（s）/ 引用来源（条）/ 置信度（%）

### 移动端（mobile）
- 顶栏：sticky，渐变星标方块 + EnterpriseMind AI /「当前页 · vX.Y.Z」+ 右侧账号胶囊（渐变头像首字母 + 名称）→ 点击进入设置
- 底部导航：固定 5 栏（工作台 / 知识库 / AI 问答 / 会话 / 设置）；active 为 `text-ink` + 图标 `text-seal` + 顶部渐变短线，底栏 `bg-paper-soft/95` + 细线 + 安全区留白
- 工作台：2×2 KPI 组共享外框与分隔线（不再 2×2 独立卡片）→ 主按钮「开始提问」（ai-gradient）+ 次按钮「知识库」→ 问答趋势柱状图 → 最近上传文档行卡
- AI 问答：提问卡片（textarea + 知识库范围 + 附件上传 + 新对话 / 历史会话 + Ask AI）→ 来源知识库横向滚动 chips → 空会话显示推荐问题 → 检索范围（知识库 / 时间范围 / 来源文档 + 清空筛选）→ 更早消息折叠 → 回答卡 → 三栏指标组 → 来源引用面板（默认 3 条 + 展开）→ 继续追问（换一组）
- 会话记录：搜索 + 全部 / 近 7 天 / 近 30 天筛选 + 行内二次确认删除 + 点击行打开会话回到问答页继续追问
- 触控目标高度 ≥ 32–36px，卡片圆角 `rounded-[14px]~[16px]`，内边距 p-3.5~4；hover 反馈改为 `active:*`

### 平台控制台（PlatformPage，仅平台管理员可见）
- 侧边栏在「管理」分组之后追加「平台管理 → 平台控制台」（仅 `user.is_platform_admin` 渲染，图标盾牌对勾；页面渲染同样以 `is_platform_admin` 兜底）
- 页内 4 个页签（分段控件 `bg-card` + `border-rule` + `p-1`，激活 `bg-seal/15 font-medium text-ink`）：总览 / 组织 / 模型 Key / 邀请码与策略
- 总览：4 个 KPI 卡（组织 / 用户 / 文档 / 问答会话）+ 平台状态列表（注册策略、新组织默认额度、平台对话模型与 Embedding 是否就绪、Key 池数量）；平台默认模型缺失时顶部 `warn` 提示条
- 组织：搜索框 + 表格（组织 / 状态点 / 成员 / 文档 / 问答额度 / 文档额度 / 模型来源标签「组织自配 / 平台默认」/ 行操作：编辑额度、停用启用）；编辑额度弹窗复用既有弹窗样式（`bg-black/60` 遮罩 + `rounded-card border-rule bg-card p-6`）
- 模型 Key：平台对话模型与平台 Embedding 两个区块列表，行内「测试 / 设为默认 / 编辑 / 删除」；Key 只显示 `api_key_masked`；新增编辑弹窗：配置名称 / 接口类型 / 地址 / 模型名 / 超时 / Key（编辑留空不改）/ 是否默认 / 是否启用
- 邀请码与策略：注册策略与默认额度表单（注册策略 / 默认问答额度 / 默认文档额度）；邀请码生成表单（邀请码可留空自动生成 / 备注 / 可用次数 / 附带问答额度 / 过期时间）+ 表格（点击邀请码复制；已用/上限、附带额度、有效期、状态：可用 / 已过期 / 已用尽 / 已停用；停用启用、删除）

### 表单
- 输入框：`h-9 rounded-[10px] border border-rule bg-paper`，聚焦 `border-seal/60`；弹窗输入 `bg-paper`
- 原生 `<select>` 使用深色 `color-scheme: dark`，`option` 底色 `#10141c`

## 6. 动效
- hover 140–160ms 颜色/边框过渡；按钮 hover 提亮；Ask AI 生成中按钮文字「回答中…」+ 回答区脉冲提示
- 不使用装饰性大幅动画

## 7. 断点（Tailwind 默认）
- sm 640 / md 768 / lg 1024 / xl 1280（问答区 xl 起为左内容 + 右 340px 指标栏两栏）

## 8. 代码位置
- Tokens：`frontend/src/index.css`（desktop 同步同一份深色 token）；`mobile/src/index.css` 为同一份深色 token（另保留 Apple 认证变量）
- Apple 认证：`src/auth.tsx`
- 主布局：`frontend/src/components/layout/AppShell.tsx`（desktop 同步）
- 页面：`frontend/src/pages/*.tsx`（desktop 同步；含 `HistoryPage.tsx`）；`mobile/src/pages/*.tsx`（Dashboard / Knowledge / Chat / History / Settings）

> AI生成
