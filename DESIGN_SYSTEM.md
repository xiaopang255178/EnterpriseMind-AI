# EnterpriseMind AI 设计规范（Design System）

> v1.0 · 2026-12-28 · 适用于 Web 管理端 / 桌面端 / 移动端

## 1. 设计方向

- **管理端（工作台、知识库、问答、管理页）**：Cohere 风格 —— 克制编辑感、数据密集但不杂乱，白画布 + 近黑主色 + 深绿 / 珊瑚点缀，扁平无阴影。
- **认证界面（登录 / 注册 / 忘记密码 / 重置密码）**：Apple 风格 —— 纯黑顶栏、深色 tile、Action Blue 胶囊按钮、parchment 画布、SF 字体栈。
- 三端共用同一套 design token（Tailwind CSS v4 `@theme`，定义在各自 `src/index.css`）。

## 2. 颜色

### 2.1 管理端 token（Cohere）

| Token | 值 | 用途 |
|---|---|---|
| `primary` | `#17171c` | 主按钮、激活导航、主文字强调 |
| `ink` | `#212121` | 正文主色 |
| `deep-green` | `#003c33` | AI 头像、深色强调块 |
| `dark-navy` | `#071829` | 深色信息块 |
| `soft-stone` | `#eeece7` | 卡片底、次级底纹 |
| `pale-green` | `#edfce9` | 清爽卡片底 / 标签 |
| `pale-blue` | `#f1f5ff` | 信息卡片底 |
| `hairline` | `#d9d9dd` | 分割线、边框 |
| `muted` | `#93939f` | 辅助文字、标签 |
| `coral` | `#ff7759` | 品牌点缀（圆点、活动标记） |
| `action-blue` | `#1863dc` | 链接、信息强调 |
| `canvas` | `#ffffff` | 主画布 |
| `canvas-soft` | `#faf9f6` | 页面背景 |
| `success` | `#1a7f37` | 成功状态 |
| `warning` | `#b26a00` | 处理中 / 警告 |
| `danger` | `#c0392b` | 失败 / 错误 |

### 2.2 认证界面 token（Apple）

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

- 管理端：`font-display`（Space Grotesk → Inter → 系统）、`font-body`（Inter → Segoe UI → 微软雅黑）、`font-mono`（JetBrains Mono → Cascadia Code → Consolas）
- 认证：`font-ap`（-apple-system / SF Pro Display / SF Pro Text / Segoe UI / 微软雅黑）

| 用途 | 字号 / 字重 / 行高 / 字距 |
|---|---|
| 页面大标题（仪表盘问候） | 34px / 500 / 1.15 / -0.02em |
| 区块标题 | 15–20px / 500 |
| 卡片标题 | 20px / 500 |
| 正文 | 13–14px / 400 / 1.6 |
| KPI 数字 | 38px / 400 / 1 / -0.03em |
| 标签 / 辅助 | 10–12px mono，uppercase，tracking 0.18–0.28em |

## 4. 间距

- 基础单位 4px（Tailwind 默认刻度：1 = 4px）
- 页面内边距：`px-8 py-7`（32 / 28）
- 卡片内边距：`p-5` ~ `p-6`（20 ~ 24）
- 卡片间距：`gap-4`（16）
- 顶栏高度 64px；侧边栏宽 232px
- 移动端页面左右边距 20px，底部导航高约 48px

## 5. 圆角

| Token | 值 | 用途 |
|---|---|---|
| `rounded-chip` | 8px | 标签、小按钮、导航项 |
| `rounded-panel` | 16px | 输入容器、引用卡片 |
| `rounded-card` | 22px | 内容卡片（媒体卡） |
| `rounded-pill` | 9999px | 主按钮、筛选 chip、版本标签 |

## 6. 组件规范

### 按钮
- 主按钮：`rounded-pill` + `bg-primary` + 白字，13px medium，`px-5 py-2.5`
- 次按钮：`rounded-pill` + 白底 + 1px `hairline` 边框
- 认证主按钮：Apple Action Blue，高 48px，`active:scale-95`

### 卡片
- 白底 + 1px `hairline`，`rounded-card`（22px），`p-6`，无阴影
- 色调卡片：`bg-soft-stone` / `bg-pale-green` / `bg-pale-blue`

### 状态徽章
- 已就绪：`#e7f6ec` / `text-success`；处理中：`#fdf3e1` / `text-warning`；失败：`#fdecec` / `text-danger`
- `rounded-pill`，11px

### 导航
- 侧边栏固定 232px；分组标签 mono 10px；激活项 `bg-primary` 白字 `rounded-chip`
- 顶栏 sticky 64px，白底 90% + backdrop-blur；左：标题 + 描述；右：搜索 / 版本 chip / 头像

### 表单
- 输入框高 44–48px；管理端搜索用 `rounded-pill`，认证界面 11px 圆角 + 1px `ap-chip`
- 状态：default / focus（`ap-focus` 外发光）/ error（红色提示文字 + `#fdecec` 错误条）/ loading（按钮文字省略号 + disabled）
- 演示错误态：登录密码输入 `000000` 触发「邮箱或密码不正确，请重试」

## 7. 动效
- 按钮 `active: scale(0.95)`（Apple）；hover 背景过渡 150ms
- 不使用装饰性渐变与阴影

## 8. 断点（Tailwind 默认）
- sm 640 / md 768 / lg 1024 / xl 1280

## 9. 代码位置
- Tokens：`frontend/src/index.css`（desktop / mobile 同步同一份）
- Apple 认证：`src/auth.tsx`
- 主布局：`frontend/src/components/layout/AppShell.tsx`，`desktop/src/components/layout/AppShell.tsx`
- 页面：`frontend/src/pages/*.tsx`、`desktop/src/pages/*.tsx`、`mobile/src/pages/*.tsx`

> AI生成
