# EnterpriseMind AI 项目框架

> 企业级 RAG 知识库与智能问答平台 · UI 风格：深色知识库工作台（PC + 移动端）；认证页 Apple 风格
> 文档版本：v0.18（v1.3.0 系统设置新增 API 配置；Embedding 读取组织启用配置；清理占位模型配置）

## 1. 项目定位

EnterpriseMind AI 是面向企业组织的「知识库 + RAG 问答 + AI 模型管理 + 企业治理」一体化平台：

- 多租户组织隔离（所有业务数据带 `org_id`，查询强制过滤）
- 知识库与文档全生命周期管理（上传 → 解析 → 切片 → 向量化 → 检索）
- RAG 检索增强问答（含来源引用、拒答、多轮会话、用户反馈）
- 统一 LLM / Embedding Provider 管理（在线 API + Ollama 本地模型）
- RBAC 角色权限 + 知识库级成员权限
- 审计日志与运营数据分析
- v2 扩展：Agent 工具调用与任务编排

## 2. 技术架构（已确认）

| 层 | 选型 | 职责与落地 |
|---|---|---|
| 前端 | React、TypeScript、Tailwind CSS、shadcn/ui | SPA 管理后台（Vite 构建）；shadcn/ui 组件 + Tailwind 主题 token 按 Cohere DESIGN.md 映射 |
| 后端 | Python、FastAPI、Pydantic、SQLAlchemy | REST API `/api/v1`；Pydantic 入参出参校验，SQLAlchemy 2.0 ORM |
| 数据库 | PostgreSQL、pgvector、Alembic | 业务表 + 向量列；全部 schema 变更走 Alembic 迁移 |
| 缓存与任务 | Redis；文档任务队列按需要引入 | Redis 作缓存 / 限流；文档处理任务写入 processing_tasks，执行队列按需引入 |
| 文件存储 | MinIO（S3 兼容对象存储） | 原始文档与衍生文件入 MinIO，DB 只存 storage_key |
| 文档解析 | PyMuPDF、python-docx、文本解析工具 | PDF 用 PyMuPDF，DOCX 用 python-docx，TXT 做编码探测读取 |
| AI 模型 | 在线模型 API、Ollama 本地模型 | Provider 抽象层：OpenAI 兼容在线 API + Ollama；Embedding 独立配置 |
| 部署 | Docker、Docker Compose、Nginx | nginx + backend + postgres + redis + minio（可选 ollama）；Nginx 托管前端构建产物并反代 API |
| 测试 | Pytest、前端组件测试、API 集成测试 | 后端 pytest；前端组件测试（如 Vitest + Testing Library）；API 集成测试覆盖权限隔离与 RAG 链路 |
| 移动端（Android） | React、TypeScript、Vite、Tailwind CSS、Capacitor | mobile/ 手机适配界面（工作台 / 知识库 / AI 问答 / 会话记录 / 设置，与 PC 同一深色主题）；APK 通过本地回环 WebView 托管 mobile/dist；mobile/android/ 为 Capacitor 生成的 Android 原生工程 |
| PC 端（Windows） | React、TypeScript、Vite、Tailwind CSS、Electron | desktop/ 桌面宽屏界面（工作台 / 设置）；Electron 主进程 desktop/electron/main.cjs |
| 版本更新 | release/release.json + /api/v1/updates/latest | 移动端 / 桌面端设置页「检查更新」；VPS 发布后填入下载地址 |

## 3. 目录结构

```
EnterpriseMind AI/
├── FRAMEWORK.md                  # 项目框架文档（模块 / 数据表 / API / 里程碑 / 版本规则）
├── DESIGN_SYSTEM.md              # 设计规范（颜色 / 字体 / 间距 / 圆角 / 组件）
├── README.md                     # 项目说明（目录结构与 FRAMEWORK.md 保持一致）
├── LICENSE
├── version.json                  # 单一版本源（version + version_code）
├── .gitignore
├── scripts/
│   └── bump_version.py           # 版本号迭代 + 全位置同步脚本
├── deploy/
│   ├── docker-compose.yml        # db（pgvector）+ backend + nginx
│   ├── Dockerfile.backend
│   ├── nginx.conf                # 静态资源托管 + /api 反向代理 + /downloads
│   ├── scripts/
│   │   ├── build_apk.py          # 构建 Android WebView APK
│   │   └── build_windows.py      # 打包 Electron 便携版 zip
│   └── android-webview/          # APK 外壳源码（MainActivity.java / 清单 / 图标脚本）
├── backend/
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── pytest.ini
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/0001_initial.py  # 初始迁移（6 张基础表 + pgvector 扩展）
│   ├── app/
│   │   ├── main.py               # FastAPI 入口：路由 / CORS / 统一异常响应
│   │   ├── core/
│   │   │   ├── config.py         # Pydantic Settings（.env / 环境变量）
│   │   │   ├── security.py       # bcrypt 密码哈希、JWT 签发与校验
│   │   │   ├── deps.py           # get_current_user / 角色权限查询
│   │   │   └── responses.py      # 统一响应 {code, message, data}
│   │   ├── db/
│   │   │   ├── base.py           # Declarative Base
│   │   │   ├── session.py        # engine / SessionLocal / get_db
│   │   │   └── seed.py           # 幂等种子：权限 / 组织 / 内置角色 / 管理员
│   │   ├── models/__init__.py    # 基础数据表模型
│   │   ├── schemas/              # Pydantic 请求 / 响应模型（auth / org / user / role）
│   │   ├── routers/              # auth / organizations / users / roles
│   │   └── services/             # 业务与 AI 服务（后续阶段）
│   └── tests/                    # pytest：健康检查 / 认证 / 用户 / 角色 / 组织
├── frontend/                     # Web 管理端（React + TS + Vite + Tailwind）
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── index.html
│   └── src/
│       ├── main.tsx · App.tsx · auth.tsx · index.css
│       ├── components/layout/AppShell.tsx
│       └── pages/                # DashboardPage / KnowledgePage / ChatPage / PlaceholderPage
├── desktop/                      # PC 桌面端（React + TS + Vite + Electron）
│   ├── electron/main.cjs         # Electron 主进程
│   ├── package.json · vite.config.ts · tsconfig.json · index.html
│   └── src/
│       ├── main.tsx · App.tsx · auth.tsx · api.ts · index.css
│       ├── components/layout/AppShell.tsx
│       └── pages/                # DashboardPage / KnowledgePage / ChatPage / SettingsPage / PlaceholderPage
├── mobile/                       # 安卓端（React + TS + Vite + Capacitor）
│   ├── capacitor.config.ts
│   ├── android/                  # Capacitor 生成的 Android 原生工程
│   ├── package.json · vite.config.ts · tsconfig.json · index.html
│   └── src/
│       ├── main.tsx · App.tsx · auth.tsx · api.ts · index.css
│       └── pages/                # Dashboard / Knowledge / Chat / Settings（手机适配版）
└── release/
    ├── EnterpriseMind-AI-Android-v*.apk   # Android 安装包（按版本命名，不入库）
    ├── EnterpriseMind-AI-Windows-v*.zip  # Windows 便携版（本地构建产物，不入库）
    ├── release.example.json              # 发布清单模板（占位地址，不含真实地址）
    └── release.json                      # 本地 / 服务器使用，不入库（见 .gitignore）
```

## 4. 数据库表设计目录（17 张表）

### 4.1 组织与权限（01 / 07）

| # | 表 | 说明 | 核心字段 |
|---|---|---|---|
| 1 | organizations | 企业组织 | id, name, slug, status, created_at, updated_at |
| 2 | users | 用户 | id, org_id, username, email, password_hash, display_name, status(active/disabled), last_login_at, created_at, updated_at |
| 3 | roles | 角色 | id, org_id, code, name, description, is_system, created_at |
| 4 | permissions | 权限 | id, code, name, module, description |
| 5 | user_roles | 用户角色关联 | id, user_id, role_id, created_at（user_id + role_id 唯一） |
| 6 | role_permissions | 角色权限关联 | role_id, permission_id |

### 4.2 知识库与文档（03 / 04）

| # | 表 | 说明 | 核心字段 |
|---|---|---|---|
| 7 | knowledge_bases | 知识库 | id, org_id, name, description, category, tags, status(active/archived), created_by, created_at, updated_at |
| 8 | kb_members | 知识库成员 | id, kb_id, user_id, access_level(owner/editor/viewer), added_by, created_at |
| 9 | documents | 文档 | id, org_id, kb_id, filename, file_type, file_size, file_hash, storage_key, version, status(pending/parsing/chunking/embedding/ready/failed), error_message, uploaded_by, created_at, updated_at, deleted_at |
| 10 | document_chunks | 文档切片及向量 | id, document_id, kb_id, org_id, chunk_index, content, token_count, embedding vector, metadata(jsonb), created_at |
| 15 | processing_tasks | 文档处理任务 | id, org_id, kb_id, document_id, task_type(parse/chunk/embed), status(pending/running/succeeded/failed), progress, error_message, attempts, started_at, finished_at, created_at |

### 4.3 对话与反馈（05）

| # | 表 | 说明 | 核心字段 |
|---|---|---|---|
| 11 | conversations | 对话会话 | id, org_id, user_id, kb_id, title, created_at, updated_at |
| 12 | messages | 对话消息 | id, conversation_id, role(user/assistant/system), content, citations(jsonb), prompt_tokens, completion_tokens, latency_ms, created_at |
| 17 | feedbacks | 回答反馈 | id, org_id, message_id, user_id, rating(up/down), comment, created_at |

### 4.4 模型配置（06）

| # | 表 | 说明 | 核心字段 |
|---|---|---|---|
| 13 | model_configs | 模型配置 | id, org_id, name, provider_type(openai_compatible/ollama), base_url, api_key_encrypted, model_name, timeout_seconds, is_default, enabled, created_by, created_at, updated_at |
| 14 | embedding_configs | 向量模型配置 | id, org_id, name, provider_type, base_url, api_key_encrypted, model_name, dimension, version, is_active, created_by, created_at |

### 4.5 审计（08）

| # | 表 | 说明 | 核心字段 |
|---|---|---|---|
| 16 | audit_logs | 操作审计 | id, org_id, user_id, module, action, target_type, target_id, detail(jsonb), ip_address, user_agent, created_at |

### 4.6 与功能的归并说明（不单独建表）

- **Refresh Token**：不落库；Redis 保存 refresh token（可吊销），access token 无状态校验。
- **文档版本**：`documents.version` 记录当前版本号，MinIO 对象键带版本号；历史版本保留策略编码时确认。
- **模型调用记录 / 错误日志**：并入 `audit_logs`（module=model, action=model_call / model_call_error, detail 存 tokens、耗时、错误信息）。
- **登录日志**：并入 `audit_logs`（module=auth, action=login / logout / login_failed）。
- **系统参数**：走配置文件 / 环境变量，无独立表（系统设置页可改的项仅限少量运行参数）。
- **Agent（10 · v2）**：后续版本再补表与页面。

## 5. 后端 API 设计（前缀 /api/v1）

| 模块 | 路由文件 | 关键接口 |
|---|---|---|
| 01 认证组织 | routers/auth.py, routers/orgs.py | POST /auth/login · POST /auth/register · POST /auth/refresh · POST /auth/logout · GET /auth/me · POST /orgs · POST /users/invite · PATCH /users/{id}/status |
| 02 工作台 | routers/dashboard.py | GET /dashboard/overview · GET /dashboard/recent-documents · GET /dashboard/recent-activities · GET /dashboard/qa-trend |
| 03 知识库 | routers/knowledge_bases.py | GET/POST /knowledge-bases · GET/PATCH/DELETE /knowledge-bases/{id} · POST /knowledge-bases/{id}/archive · GET/POST/DELETE /knowledge-bases/{id}/members |
| 04 文档 | routers/documents.py | POST /knowledge-bases/{id}/documents · GET /documents · GET /documents/{id} · POST /documents/{id}/retry · DELETE /documents/{id} · GET /documents/{id}/chunks · GET /documents/{id}/tasks |
| 05 问答 | routers/qa.py | POST /qa/ask · POST /qa/stream(SSE) · GET /conversations · GET /conversations/{id}/messages · POST /messages/{id}/feedback · DELETE /conversations/{id} |
| 06 模型 | routers/models.py | GET/POST /models/configs · GET/PATCH/DELETE /models/configs/{id} · POST /models/configs/{id}/test · GET/POST /embedding-configs · PATCH/DELETE /embedding-configs/{id} · POST /embedding-configs/{id}/test |
| 07 权限 | routers/roles.py, routers/users.py | GET/POST/PATCH/DELETE /roles · GET/POST/DELETE /role-permissions · GET /users · PUT /users/{id}/roles · GET /permissions |
| 08 审计系统 | routers/audit.py, routers/system.py | GET /audit/logs · GET /audit/model-calls · GET /system/status · GET/PATCH /system/settings |
| 09 分析 | routers/analytics.py | GET /analytics/active-users · GET /analytics/document-success-rate · GET /analytics/model-usage · GET /analytics/qa-feedback |
| 10 Agent | routers/agents.py（v2） | GET/POST /agents · POST /agents/{id}/run · GET /agent-executions |

## 6. 前端页面目录（10 组）

| # | 页面 | 路由 | 页面文件 | 核心区块 |
|---|---|---|---|---|
| 1 | 登录页 / 注册页 | /login · /register | LoginPage.tsx · RegisterPage.tsx | 品牌左栏 + 表单右栏；登录、注册（加入组织 / 创建组织） |
| 2 | 工作台仪表盘 | /dashboard | DashboardPage.tsx | KPI 指标行（知识库 / 文档 / 问答次数）· 最近上传文档 · 最近活动 · 问答趋势与使用统计 |
| 3 | AI 智能问答页 | /chat | ChatPage.tsx | 三栏：知识库与会话 / 对话区 / 来源引用；含流式回答、反馈、新建会话 |
| 4 | 知识库列表页 / 知识库详情页 | /knowledge · /knowledge/:id | KnowledgeListPage.tsx · KnowledgeDetailPage.tsx | 列表卡片、创建 / 编辑 / 归档 / 删除；详情含文档、成员与访问范围、描述 / 分类 / 标签 |
| 5 | 文档管理页 / 文档处理详情页 | /documents · /documents/:id | DocumentsPage.tsx · DocumentDetailPage.tsx | 上传区、状态徽章、失败原因与重试、切片预览、处理任务进度、删除清理 |
| 6 | 模型管理页 / 模型连接测试页 | /models · /models/test | ModelsPage.tsx · ModelTestPage.tsx | 在线 API 与 Ollama 配置、超时、默认模型；Embedding 配置与版本；连通性测试 |
| 7 | 用户管理页 / 角色权限页 | /users · /roles | UsersPage.tsx · RolesPage.tsx | 邀请、启用 / 禁用、角色分配；角色与权限矩阵；知识库成员权限 |
| 8 | 审计日志页 | /audit | AuditPage.tsx | 操作日志 / 登录日志 / 模型调用记录（筛选、分页） |
| 9 | 数据分析页 | /analytics | AnalyticsPage.tsx | 用户活跃度 · 文档处理成功率 · 模型调用量与 Token 用量 · 问答反馈与检索效果 |
| 10 | 系统设置页 | /settings | SettingsPage.tsx | 系统参数与运行状态 |

> 认证界面风格：登录页 / 注册页 / 忘记密码 / 重置密码采用 Apple 设计规范（Action Blue #0066cc、胶囊按钮、parchment 画布、深色 tile、SF 字体栈），三端（Web / 移动端 / 桌面端）均通过 src/auth.tsx 实现；其余管理界面为深色知识库工作台风格（v1.4.0 起 PC 端，v1.5.0 起移动端）。

## 7. 权限模型

- **组织隔离**：全部业务表带 `org_id`，所有查询强制注入当前用户 `org_id`。
- **RBAC**：内置角色 `owner / admin / member / viewer`（roles 可扩展）；用户与角色为多对多（user_roles）；权限码按模块定义，如 `kb:create`、`doc:delete`、`model:manage`、`audit:view`。
- **知识库级权限**：`kb_members.access_level = owner / editor / viewer`，与组织角色取交集。
- **后端校验**：FastAPI 依赖 `require_permission(code)` + `ensure_kb_access(kb_id, level)`。
- **跨组织隔离测试**：pytest 集成测试覆盖不同 org 的用户不能读取 / 检索对方数据。

## 8. RAG 处理链路

**文档入库**：上传 → 类型 / 大小 / 哈希校验 → 写入 MinIO（获得 storage_key）→ 创建文档记录（pending）与 processing_task → 解析（PyMuPDF / python-docx / TXT）→ 文本清洗 → 切片（含 overlap）→ Embedding → 写入 document_chunks（pgvector）→ ready；失败写 error_message，可 retry；删除文档时清理 chunks、MinIO 对象与处理任务。

**检索问答**：问题 → 权限解析（可访问 KB 列表）→ 预处理 + Query Embedding → pgvector 相似度检索 Top-K（强制 org_id / kb_id 过滤）→ 上下文组装 + Prompt 模板 → LLM 生成（在线 API / Ollama）→ 答案 + 来源引用 / 拒答 → 保存消息 → 写审计日志 → 用户反馈写入 feedbacks。

**拒答条件**：检索命中低于阈值、无可用上下文、模型判断无法回答。

**异步处理**：文档解析 / 切片 / Embedding 走后台任务并记录 processing_tasks；初期用 FastAPI 后台任务执行，任务队列就绪后迁入 Worker（Redis 队列）。

## 9. 开发里程碑

| 阶段 | 内容 | 模块 | 交付 |
|---|---|---|---|
| P0 | 项目骨架 | — | Vite + React + TS + Tailwind + shadcn/ui 初始化；FastAPI 骨架 + Alembic 初始迁移（17 张表）；docker-compose（nginx / postgres+pgvector / redis / minio，可选 ollama）；Cohere token 注入 Tailwind 主题 |
| P1 | 认证与组织 + 基础 RBAC | 01、07 | 登录 / 注册 / 刷新 / JWT、组织管理、用户邀请与启停、角色权限、种子管理员；登录页 + 注册页 + 用户管理页 + 角色权限页 |
| P2 | 知识库 + 文档处理 | 03、04 | KB CRUD、MinIO 上传、PyMuPDF / python-docx 解析、切片、Embedding、processing_tasks 状态与重试；知识库列表 / 详情页、文档管理 / 处理详情页 |
| P3 | RAG 问答 | 05 | 检索、生成、引用、多轮会话、反馈；AI 智能问答三栏页 |
| P4 | 模型管理 | 06 | model_configs / embedding_configs、在线 API 与 Ollama 连通性测试、Embedding 版本；模型管理页 + 连接测试页 |
| P5 | 审计与系统 | 08 | 操作日志、登录日志、模型调用日志、系统参数与运行状态；审计日志页 + 系统设置页 |
| P6 | 工作台 + 分析 | 02、09 | 概览指标、趋势、活跃度、成功率、Token 用量；工作台仪表盘 + 数据分析页 |
| P7 | Agent 扩展 | 10 | 工具调用、任务编排、业务系统连接器、执行记录（后续版本） |

**进度 · 阶段 1 已完成**：环境检查 → Git 仓库初始化（首次提交）→ FastAPI 健康检查（/api/v1/health、/health）→ Web 前端（Vite + React + TS + Tailwind，5173 端口）→ 移动端（mobile/ + Capacitor Android 工程，5174 端口）→ 桌面端（desktop/ + Electron，5175 端口）→ 更新接口 /api/v1/updates/latest 与三端设置入口「检查更新」。

**进度 · 阶段 2 已完成（v0.3.0）**：设计规范（DESIGN_SYSTEM.md + 三端 tokens）、登录表单状态（loading / 错误 / 校验）、主布局 AppShell（侧边栏 + 顶栏）、工作台仪表盘（KPI + 趋势图 + 最近文档 + 活动）、知识库页、AI 三栏问答页（知识库范围 / 对话区 / 来源引用；Web 完整版 + 桌面端复用 + 移动端适配版）。

**进度 · 阶段 3 已完成（v0.4.0）**：PostgreSQL 16 + pgvector 容器（db 服务，pgdata 卷，vector 扩展已启用）；SQLAlchemy 2.0 + Alembic（0001_initial 迁移建 organizations / users / roles / permissions / user_roles / role_permissions）；bcrypt 密码哈希 + PyJWT access/refresh 令牌 + OAuth2 Bearer 认证依赖；API：POST /api/v1/auth/login|refresh|logout、GET /api/v1/auth/me、organizations / users / roles / permissions 的 CRUD；种子数据（demo 组织、4 个内置角色、16 个权限、admin@enterprisemind.ai / Admin@123）；pytest 23 passed（SQLite 隔离测试）。

建议 P1 先打通「登录 → 注册 → 组织 → 用户 → 角色权限」这一条纵向链路，后续每个模块都复用同一套认证与权限底座。

## 10. 工程约定

- 所有业务接口前缀 `/api/v1`，统一响应结构 `{ code, message, data }`。
- 所有列表接口支持分页 `page / page_size`，返回 `{ items, total }`。
- 时间统一 UTC ISO8601，前端按本地时区渲染。
- 所有写操作写审计日志（模块 / 动作 / 目标 / 详情）。
- 敏感配置（api_key）加密存储，接口返回时脱敏（只返回是否已配置与尾号）。
- 前端按 Cohere 设计 token 定义 Tailwind 主题变量，并用 shadcn/ui 组件落地：白画布 + 近黑 pill CTA + 22px 媒体卡片 + 深绿产品带；不引入额外品牌色。
- 数据库变更一律通过 Alembic 迁移；种子数据用独立 seed 脚本（默认组织 / 管理员 / 角色权限）。
- 文件只存 MinIO，DB 保存 storage_key；桶默认 `enterprisemind`，对象键 `{org_id}/{kb_id}/{doc_id}/v{version}/{filename}`。
- 上传限制：仅 PDF / DOCX / TXT，限制文件大小上限。
- Redis：缓存与限流、refresh token 存储；文档任务队列按需引入，接入前用 FastAPI 后台任务实现异步。
- Nginx：托管前端构建产物 dist，`/api` 反代到 backend；SSE 流式接口需关闭代理缓冲（`proxy_buffering off`）。
- TypeScript 开启 strict；前端 API 层统一处理 JWT 注入与 401 → refresh。
- 测试：后端 Pytest（单元 + API 集成测试），前端组件测试（Vitest + Testing Library 默认）。
- 版本更新：release/release.json 维护 android / windows 的 version、version_code、download_url、notes；客户端设置页调用 GET /api/v1/updates/latest?platform=android|windows；VPS 发布后替换 download_url。

## 11. 环境变量（deploy/.env.example 规划）

```
# 数据库
DATABASE_URL=postgresql+psycopg://em_user:em_pass@postgres:5432/enterprisemind

# Redis
REDIS_URL=redis://redis:6379/0

# MinIO
MINIO_ENDPOINT=minio:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=change-me
MINIO_BUCKET=enterprisemind
MINIO_SECURE=false

# 认证
JWT_SECRET_KEY=change-me
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=14
ENCRYPTION_KEY=change-me-32-bytes

# 上传
MAX_UPLOAD_SIZE_MB=50

# AI
OLLAMA_BASE_URL=http://ollama:11434
```

## 12. 种子数据（seed 脚本规划）

- 默认组织：`EnterpriseMind Demo Org`
- 默认管理员：`admin@enterprisemind.ai / Admin@123`（首次登录后建议修改）
- 内置角色：`owner / admin / member / viewer`
- 权限码与角色权限映射（写入 role_permissions）
- 管理员通过 user_roles 关联 owner 角色

## 13. 待确认 / 默认假设（编码前可调整）

| 项 | 默认假设 | 说明 |
|---|---|---|
| 前端构建 | Vite | React + TS 社区标准 |
| 路由 | React Router | 路径路由，不使用 Hash |
| 前端状态管理 | Zustand / TanStack Query | 未在架构中指定，P1 前确认 |
| 前端测试 | Vitest + Testing Library | 组件测试默认方案 |
| 后端依赖管理 | requirements.txt 或 pyproject.toml（uv） | P0 时定 |
| 文档任务队列 | 先 FastAPI 后台任务，P2 接 Redis 队列 | 具体用 Celery / ARQ / RQ 到 P2 再定 |
| 登录态存储 | localStorage 存 access token，refresh token 经 httpOnly cookie 或 localStorage | P1 前确认 |
| 注册策略 | 开放注册默认进入默认组织并赋予 member 角色 | 或仅凭邀请码注册 |

## 14. 线上部署与发布（阶段 1）

> 敏感信息已脱敏：VPS 地址、下载链接等统一以 `VPS_HOST` 占位，真实地址仅保存在本地配置 / 服务器端，不入库。

- VPS：VPS_HOST（Ubuntu 24.04，Docker 29 + Compose v5），项目目录 /opt/enterprisemind-ai
- 对外地址：https://em.xiaopang.bond（v2.1.2 起 Cloudflare 隧道 cloudflared 容器 → nginx:80，无端口 HTTPS；保留 http://em.xiaopang.bond:8080 兼容 v2.1.1 客户端，以及 http://VPS_HOST:8080、http://VPS_HOST:13080 直连）
- 容器：deploy-db-1（pgvector/pgvector:pg16）· deploy-backend-1（FastAPI，容器内 8000）· deploy-nginx-1（nginx:alpine，8080:80）
- 健康检查：GET http://VPS_HOST:8080/api/v1/health
- 更新接口：GET http://VPS_HOST:8080/api/v1/updates/latest?platform=android|windows
- 下载地址（按版本命名）：http://VPS_HOST:8080/downloads/EnterpriseMind-AI-Android-v{VERSION}.apk · http://VPS_HOST:8080/downloads/EnterpriseMind-AI-Windows-v{VERSION}.zip
- 重新部署：deploy/docker-compose.yml + deploy/Dockerfile.backend + deploy/nginx.conf 上传到 /opt/enterprisemind-ai 后执行 docker compose -f deploy/docker-compose.yml up -d --build
- 容器启动时自动执行 alembic upgrade head + seed（幂等）
- 客户端打包：移动端 / 桌面端构建时注入 VITE_API_BASE_URL=http://VPS_HOST:8080；APK 外壳源码在 deploy/android-webview/（aapt2 / javac / d8 / zipalign / apksigner，build-tools 34.0.0 + JDK 17）

## 15. 版本迭代规则

- 单一版本源：根目录 version.json（version + version_code）。
- 每次改动代码的步骤，先用 `python scripts/bump_version.py patch|minor|major`（或 `--set x.y.z`；`--show` 查看）迭代版本号；脚本自动同步：
  - backend/app/core/config.py 的 app_version
  - frontend / desktop / mobile 的 package.json version
  - 三端 App.tsx 的 APP_VERSION（移动端 / 桌面端另有 APP_VERSION_CODE）
  - deploy/android-webview/AndroidManifest.xml 的 versionCode / versionName
  - release/release.json 的 version / version_code / download_url 文件名
- 递增规则：新功能 / 新界面 +minor；修复 +patch；大版本 +major；version_code 每次 +1。
- 发布顺序：bump → 三端构建 → deploy/scripts/build_apk.py 与 build_windows.py（输出带新版本号的文件名）→ 上传 release / frontend dist / backend → VPS 重建 backend 容器 → 验证 /api/v1/health 与 /api/v1/updates/latest 返回新版本。
- 客户端检查更新：比较远端 version_code 与本地 APP_VERSION_CODE，大于本地才提示「发现新版本」，否则提示「当前已是最新版本 vX」。
- 当前规则应用记录：0.1.0（阶段 1 初始化）→ 0.2.0（Apple 风格认证界面）→ 0.3.0（Apple 认证界面接入真实 JWT）→ 0.4.0（RAG 主链路 v1）→ 0.5.0（阶段 4 知识库与文档管理）→ 0.6.0 → 0.7.0 → 0.8.0 → 0.9.0 → 1.0.0 → 1.1.0（unslop 界面打磨）→ 1.2.0（前端接真实后端）→ 1.3.0（API 配置）→ 1.4.0（PC 端深色工作台界面重做）→ 1.5.0（移动端深色工作台界面重做 + 会话记录页） → 1.6.0（平台基座 T1：数据模型与迁移 0006） → 1.6.1（平台基座 T2：平台管理员权限与种子） → 1.6.2（平台基座 T3：模型解析回退与 model_source） → 1.6.3（平台基座 T4：平台路由组 /api/v1/platform/*） → 1.6.4（平台基座 T5：注册策略三态与邀请码原子核销） → 1.6.5（平台基座 T6：前端 API 层（平台接口类型与函数）） → 1.6.6（平台基座 T7：平台控制台页面与导航入口） → 1.6.7（平台基座 T8：三端注册页适配注册策略） → 1.6.8（平台基座 T9：全量回归与文档同步（收尾）） → 1.7.0（PC 端界面按 M3 Expressive 重写并接入后端（Web + 桌面端同步）） → 1.8.0（独立管理后台：/admin/ 地址 + 独立 Windows 客户端） → 1.8.1（移除工作区内嵌管理后台入口） → 1.8.2（修复独立管理后台客户端无法连接服务器） → 1.9.0（组织成员管理（组织管理员添加成员 + 平台按组织开关）） → 1.9.1（打包时间戳统一为构建时间并自动同步桌面客户端） → 2.0.0（Android 端原生重写（Jetpack Compose + Material 3 Expressive）） → 2.1.0（域名登录（Web 域名访问 + PC/手机登录页服务器地址设置）） → 2.1.1（域名经 Cloudflare 代理（8080 端口）） → 2.1.2（无端口访问（Cloudflare 隧道 → https://em.xiaopang.bond）） → 2.1.3（AI 问答页发送按钮（纸飞机动画 + 输入框居中））。

## 16. 版本—阶段对应表

> 每个阶段完成后完整走一次闭环（bump → 三端构建 → 打包 → VPS 发布 → 验证 → GitHub 推送 → Release）。

| 版本 | 阶段 | 完成内容 | 状态 |
|---|---|---|---|
| 0.1.0 | 阶段 1 | 项目骨架：FastAPI 健康检查、Vite + React + TS + Tailwind、Web/移动端/桌面端、更新接口 | 已上线 |
| 0.2.0 | 阶段 1 | Apple 风格认证界面（登录/注册/忘记/重置） | 已上线 |
| 0.3.0 | 阶段 2 | 前端 UI：设计规范、表单状态、主布局、工作台、知识库、AI 三栏问答 | 已上线 |
| 0.4.0 | 阶段 3 | 数据库与后端基础：PostgreSQL+pgvector、Alembic、JWT 登录、基础 CRUD API | 已上线 |
| 0.5.0 | 阶段 4 | 知识库与文档管理：知识库 CRUD、文档上传（存储抽象）、PDF/DOCX/TXT 解析清洗、切片、处理任务与失败重试 | 已上线 |
| 0.6.0 | 阶段 5 | RAG 核心引擎：Embedding 向量化、pgvector 写入、组织/知识库权限过滤的 Top-K 检索、上下文组装、回答生成、拒答与来源引用、会话与反馈 | 已上线 |
| 0.7.0 | 阶段 6 | 双模型接入：统一 LLM Provider、OpenAI 兼容在线 API 与 Ollama 本地模型、密钥脱敏、超时与错误处理、模型选择、连通性测试、Embedding 配置 | 已上线 |
| 0.8.0 | 阶段 7 | 企业级功能：RBAC 角色权限与接口校验、组织隔离与知识库成员权限、审计日志中间件、基础数据统计与管理后台 | 已上线 |
| 0.9.0 | 阶段 8 | 测试与安全加固：后端单元/API 测试 42 项、越权访问拦截、租户隔离、文件类型安全、Prompt 注入防护 | 已上线 |
| 1.0.0 | 阶段 9 | Docker 部署与交付：前后端 Dockerfile、Compose、环境变量模板、持久化与重启恢复验证、README/API 文档/架构图 | 已上线 |
| 1.1.0 | 界面打磨 | unslop 去 AI 味改造：纸本档案方向（暖纸色阶 + 墨 + 朱砂点缀）、中性统计卡、手绘感趋势图、索引卡来源引用、中文优先字体与 4px 网格 | 已上线 |
| 1.2.0 | 功能接入 | 前端接入真实后端：真实登录/注册与 token 刷新、知识库/文档/问答/模型/成员角色/审计/统计全链路 API、统一 `{code,message,data}` 响应、后端新增注册/趋势接口、知识库计数、问答返回会话与消息 ID | 已上线 |
| 1.3.0 | API 配置 | 系统设置新增 API 配置（Base URL / Key / 模型 / Embedding，可选自定义域名）、`/settings/api` 读写与连通测试、Embedding 改为读取组织启用配置、清理占位模型配置 | 已上线 |
| 1.4.0 | PC 界面重做 | 按参考图重做 PC 端为深色知识库工作台：侧边栏（品牌/组织切换/导航/用量/账号）+ 顶栏（标题/帮助/通知/账号），AI 问答主屏（提问卡片、来源知识库 chips、推荐问题、筛选条、回答卡 + 置信度、响应时间/引用/置信度指标、来源引用面板、继续追问）；新增会话记录页；/qa/ask 支持 days 与 document_id 过滤并返回 latency_ms / confidence | 已上线 |
| 1.5.0 | 移动端界面重做 | 手机端按 PC 端同一深色知识库工作台重做：顶栏（渐变星标 + 品牌 + 当前页·版本 + 账号胶囊）+ 底部五栏导航（工作台 / 知识库 / AI 问答 / 会话 / 设置）；工作台（2×2 KPI 组、开始提问/知识库、近 7 天问答趋势柱状图、最近文档）；AI 问答主屏（提问卡片 + 知识库范围 + 附件上传 + 新对话/历史会话 + Ask AI、来源知识库 chips、推荐问题、检索范围（知识库/时间/来源文档 + 清空筛选）、回答卡（置信度徽章/响应耗时/相关来源/复制·有帮助·需改进·收藏）、三栏指标、来源引用面板、继续追问（换一组））；新增会话记录页（搜索、全部/近 7 天/近 30 天、行内确认删除、打开继续对话）；系统设置（团队用量卡、API 配置、账号、检查更新按 version_code 比较）；认证页保留 Apple 浅色风格 | 已上线 |
| 1.6.0 | 平台基座 T1 | 数据模型与迁移 0006：users.is_platform_admin；organizations 新增 quota_qa_total / quota_docs_total；model_configs / embedding_configs 增加 scope 与可空 org_id（平台默认 / 启用项部分唯一索引）；新增 invite_codes、platform_settings 表 | 已上线 |
| 1.6.1 | 平台基座 T2 | 平台管理员权限与种子：core/deps.py 新增 require_platform_admin；/auth/login、/auth/register、/auth/me 返回 is_platform_admin；种子管理员标记为平台管理员；新增 platform_settings 服务（读取合并默认值 / 更新 / 首次写入默认行：register_mode 取 env REGISTER_MODE 默认 open、默认额度 100 / 20）；新增 tests/test_platform.py | 已上线 |
| 1.6.2 | 平台基座 T3 | 模型解析回退：llm.py 新增 get_platform_default_model / get_platform_embedding / resolve_chat_model / resolve_embedding（组织自配优先 → 平台默认 Key → 都无）；问答、检索、文档向量化统一走解析函数；/qa/ask 返回 model_source（org / platform / null）与 notice（未配置模型时提示检索摘要模式）；/settings/api 返回平台兜底状态；新增 3 项测试 | 已上线 |
| 1.6.3 | 平台基座 T4 | 新增平台路由组 /api/v1/platform/*（routers/platform.py，注册进 main.py）：overview；organizations 列表/搜索/分页 + PATCH 停用启用/调整额度；models 与 embeddings 平台 Key 池 CRUD + 设为默认唯一 + 测试 + Key 掩码；invite-codes 生成/禁用/删除；settings 读写（register_mode / 默认额度）；全部依赖 require_platform_admin，平台操作写审计（detail.platform=true）；tests/test_platform.py 扩展 5 项；API.md 新增平台接口表 | 已上线 |
| 1.6.4 | 平台基座 T5 | 注册流程与注册策略：RegisterRequest 增加 invite_code；POST /auth/register 按 platform_settings.register_mode 处理（closed → 403 未开放注册；invite → services/registration.py 原子核销邀请码，无效/过期/用尽/禁用 → 400 邀请码无效或已用尽；open 直接创建）；新组织 quota_qa_total = 默认额度 + 邀请码 bonus_qa，quota_docs_total = 默认额度；新增公开端点 GET /auth/registration-policy；新增 tests/test_registration.py 3 项并修复一处测试顺序；API.md 同步 | 已上线 |
| 1.6.5 | 平台基座 T6 | 前端 API 层：frontend/src/api.ts 新增平台控制台类型与函数（platformOverview、platformOrganizations、platformUpdateOrg、platformModels / platformEmbeddings 增删改查与连通测试、platformInvites 生成/禁用/删除、platformSettings 读写）；AuthUser.is_platform_admin；register 支持 invite_code；getRegistrationPolicy；AskResult 增加 model_source 与 notice；ApiConfig 增加 platform_fallback / platform_model / platform_embedding_fallback；desktop/src/api.ts 同步同一份 | 已上线 |
| 1.6.6 | 平台基座 T7 | 平台控制台页面：新增 frontend/src/pages/PlatformPage.tsx（4 个页签：总览 KPI 与平台状态及模型未配置告警；组织搜索/表格/编辑额度弹窗/停用启用；平台对话模型与 Embedding Key 池列表含测试、设为默认、掩码、增删改弹窗；邀请码生成与列表、注册策略与默认额度）；AppShell 的 NavKey 增加 platform，仅平台管理员显示「平台管理 → 平台控制台」；App.tsx 增加 PAGE_META 与渲染（仅 is_platform_admin）；desktop/src 由 sync_desktop 同步；DESIGN_SYSTEM.md 增加平台控制台规范 | 已上线 |
| 1.6.7 | 平台基座 T8 | 注册页适配注册策略（Web / 桌面 / 手机）：AuthFlow 启动时调用 GET /auth/registration-policy；closed → 顶部导航与登录页隐藏注册入口，注册页显示「当前未开放注册」并返回登录；invite → 注册表单顶部显示必填邀请码输入并随注册提交；open → 原样；mobile/src/api.ts 增加 RegisterMode、getRegistrationPolicy 与 register 的 invite_code；desktop/src/auth.tsx 同步 | 已上线 |
| 1.6.8 | 平台基座 T9（收尾） | 全量回归与文档同步：后端 pytest 61 项通过；三端构建通过；线上端到端复核（平台控制台 4 个页签 / 组织与邀请码数据、邀请码注册成功与错码拒绝、closed 隐藏入口、PC 与手机端既有流程无报错）；README 简介补充平台控制台与 API.md 文档条目；1.6.0–1.6.8 共 9 个版本逐步交付平台基座 | 已上线 |
| 1.7.0 | PC 端界面重写（M3 Expressive） | PC 端（Web 管理端 + Windows 桌面端）界面整体重做为 Material 3 Expressive 深色风格（Purple 配色、Roboto、胶囊按钮/20dp 卡片/28dp 对话框）：工作区 12 屏（落地页、首页·知识库驾驶舱、AI 问答、知识库、文档管理·数据源、会话记录、套餐与账单、API 密钥、兑换、邀请返利、用户信息管理、系统设置）+ 管理后台独立 6 屏（运营总览、组织与套餐、套餐档位、模型 Key 池、邀请码与注册策略、兑换码管理）；接入真实后端（JWT 登录/注册与注册策略、知识库 CRUD、/qa/ask 问答与会话、反馈、分析统计、API 配置、平台管理接口）；商业化模块（套餐/兑换/API 密钥/邀请返利/数据源）本地存储；桌面端同步同一套界面并重新打包 | 已上线 |
| 1.8.0 | 独立管理后台（Web 地址 + 独立应用） | 新增独立管理后台：前端多入口构建（admin.html + admin-main.tsx + AdminApp，登录后默认进入 /admin/overview，非平台管理员显示无权限提示）；nginx 新增 /admin → admin.html 与 /admin/assets/ 映射；新增独立管理后台桌面客户端（deploy/admin-electron/main.cjs + deploy/scripts/build_admin_windows.py，Electron 加载 admin.html，独立应用名与数据目录）；原有工作区内嵌管理后台保留 | 已上线 |
| 1.8.1 | 移除工作区内嵌管理后台入口 | 工作区应用移除内嵌管理后台：App.tsx 删除 /admin/* 路由与管理后台页面引用、NavRail 删除底部「管理后台」入口并改为纯工作区导航；工作区访问 /admin* 时重定向（已登录回工作区首页，未登录回落地页）；store 增加 scope（workspace|admin），平台级数据（组织分页、模型 Key 池、邀请码、平台策略）仅由独立管理后台（AdminApp，scope=admin）加载；/admin/ 独立地址与独立管理后台客户端不变 | 已上线 |
| 1.8.2 | 修复独立管理后台客户端无法连接服务器 | 修复独立管理后台客户端无法连接服务器：原因是后台 Electron 客户端以 file:// 加载 frontend/dist（未配置 VITE_API_BASE_URL 时 API 地址为相对路径 /api/v1，被解析成 file:///api/v1）；build_admin_windows.py 改为先以 VITE_API_BASE_URL（取自 desktop/.env.production，可用同名环境变量覆盖）构建 frontend/dist-admin 再打包，并校验产物 JS 已内嵌后端地址；Web 端 /admin/ 仍用 frontend/dist 的同源相对地址，工作区桌面端与移动端不受影响 | 已上线 |
| 1.9.0 | 组织成员管理（组织管理员添加成员 + 平台按组织开关） | 组织成员管理：organizations 新增 allow_member_add（迁移 0007，默认允许）；POST /users 校验组织所有者/管理员权限、组织状态、allow_member_add 开关与角色可授予范围（仅所有者可授予 owner），用户名冲突自动加后缀；PATCH/DELETE /users 增加权限校验（本人可改昵称密码，他人需管理员，管理员不能改/删所有者、不能改自己角色）；平台 PATCH /platform/organizations/{id} 支持 allow_member_add 并写入审计；工作区新增「成员管理」页面（/app/members）：成员列表、搜索、添加成员对话框（姓名/邮箱/初始密码/角色），关闭开关后禁用添加并提示；管理后台组织详情与行菜单新增「允许添加成员 / 关闭添加成员」切换与状态标签 | 已上线 |
| 1.9.1 | 打包时间戳统一为构建时间并自动同步桌面客户端 | 打包时间戳统一：build_windows.py 与 build_admin_windows.py 在压缩前把安装目录内所有文件与目录的修改时间统一设为本次构建时间（stamp_tree），zip 条目随之带构建时间；打包完成后若桌面存在已解压的 EnterpriseMind-AI / EnterpriseMind-AI-Admin 文件夹，自动用新构建内容覆盖同步（copy2 保留构建时间戳，程序运行时跳过被占用文件） | 已上线 |
| 2.0.0 | Android 端原生重写（Jetpack Compose + Material 3 Expressive） | Android 端由 WebView 壳改为原生 Jetpack Compose 应用（android/ 模块）：Gradle 9.8.2 + AGP 9.4.1 + Kotlin 2.5.0（AGP 内置 Kotlin）+ Compose BOM 2026.12.00 + material3 1.5.0；MaterialExpressiveTheme + MotionScheme.expressive()、浅色/深色 Blue 配色角色完全按设计稿、emphasized 字体用于标题/按钮/标签页、圆角（按钮胶囊、卡片 20dp、对话框 28dp、输入框 16dp）；五个主屏（移动工作台、知识库、AI 智能问答、任务中心、个人中心）+ 登录 + 知识库详情 / 文档详情 / 成员列表；底部导航 5 项（secondaryContainer 指示器）、顶部应用栏滚动变 surfaceContainer、PrimaryTabRow、FilterChip、EmCard（primaryContainer/secondaryContainer/surfaceContainerHighest）、相连列表项（72dp、40dp primaryContainer 圆形图标、3dp 间距、外侧 28dp 内侧 8dp）、空状态与确认对话框；交互带涟漪与按压缩放，屏幕切换使用 MotionScheme.expressive() 的 spring 规格（详情从右侧滑入、底部标签淡入）；数据接真实后端（登录、知识库、文档片段、问答、会话、反馈、成员、修改密码），任务 / 最近访问 / 主题 / 通知偏好 / 引用显示偏好用 DataStore 持久化；build_apk.py 改为 Gradle assembleRelease 并校验签名与版本（compileSdk 37.1，targetSdk 37，minSdk 26） | 已上线 |
| 2.1.0 | 域名登录（Web 域名访问 + PC / 手机登录页服务器地址设置） | 域名登录：deploy/nginx.conf server_name 增加 em.xiaopang.bond，docker-compose nginx 端口新增 13080:80（保留 8080:80 兼容旧客户端）；frontend/src/api.ts 的 API 根地址改为运行时读取（localStorage 覆盖 + 构建时 VITE_API_BASE_URL 默认值），新增 normalizeServerUrl / getApiBase / setApiBase / isServerConfigurable / probeServer；AuthPage（Web 与桌面共用）在桌面客户端构建（存在 VITE_API_BASE_URL）时显示「服务器地址」折叠面板：域名或 IP 输入、自动补全协议、测试连接（GET /api/v1/health）、保存地址（切换地址清理旧登录态）、恢复默认；Web 端仍为同源相对地址，通过域名直接访问即可登录；desktop/.env.production 与 build_admin_windows 注入的默认地址改为 http://em.xiaopang.bond:13080；Android：DEFAULT_SERVER 改为 http://em.xiaopang.bond:13080，setServerUrl 规范化输入（补协议、去尾斜杠），LoginScreen 登录页常显服务器地址输入框与「恢复默认地址」按钮；release.json 更新地址同步为 em.xiaopang.bond:13080；后端 CORS 无需调整（Web 同源 / Electron file:// origin null 已在白名单） | 已上线 |
| 2.1.1 | 域名经 Cloudflare 代理（8080 端口） | 域名经 Cloudflare 代理：Cloudflare 把 em.xiaopang.bond 记录切为已代理（橙色云朵），经 Cloudflare 支持的 HTTP 8080 端口回源到 160.202.46.207:8080（EnterpriseMind nginx 原有映射）；Web 端通过 http://em.xiaopang.bond:8080 访问登录；desktop/.env.production（工作区桌面端与管理后台客户端共用）默认 API 地址改为 http://em.xiaopang.bond:8080；AuthPage 服务器地址占位提示改为 em.xiaopang.bond:8080；Android DEFAULT_SERVER、登录页占位与恢复默认按钮改为 http://em.xiaopang.bond:8080；release.json 下载地址改为 http://em.xiaopang.bond:8080/downloads/...；VPS 保留 8080 与 13080 两个直连端口映射，旧客户端与 IP 直连不受影响；注意域名开代理后 em.xiaopang.bond:13080 不再可用 | 已上线 |
| 2.1.2 | 无端口访问（Cloudflare 隧道 → https://em.xiaopang.bond） | 无端口访问：em.xiaopang.bond 的 DNS 由 A 记录改为指向隧道的 CNAME（e8acd081-e047-4b89-8067-51339c4b9fb5.cfargotunnel.com，已代理）；docker-compose 新增 cloudflared 服务（cloudflare/cloudflared:latest，tunnel run --token ${CF_TUNNEL_TOKEN}，token 只写在服务器 deploy/.env，不进仓库），隧道 Public Hostname：em.xiaopang.bond → http://nginx:80；Cloudflare 边缘 443/80 → 隧道 → nginx 容器 80，访问地址统一为 https://em.xiaopang.bond（无端口、HTTPS 有效）；desktop/.env.production 与 build_admin_windows 注入的默认地址改为 https://em.xiaopang.bond；AuthPage 占位提示改为 https://em.xiaopang.bond；Android DEFAULT_SERVER、占位与恢复默认按钮改为 https://em.xiaopang.bond；release.json 下载地址改为 https://em.xiaopang.bond/downloads/...；VPS 保留 8080/13080 直连端口与 http://em.xiaopang.bond:8080 兼容 v2.1.1 客户端（em:13080 经 Cloudflare 不可用） | 已上线 |
| 2.1.3 | AI 问答页发送按钮（纸飞机动画 + 输入框居中） | AI 问答页改版：新增纸飞机发送按钮组件 frontend/src/components/FoldSend.tsx + FoldSend.css（React Bits FoldSend，motion/react 实现折叠→等待→飞行→打勾→复位动画），配色取 Material 3 token（primary 底 / on-primary 字），文案中文化（发送 / 发送中 / 已发送 / 重试），放在输入框右侧；AskPage：原「Ask AI」按钮移除，相关提示文案改为「发送」，ask() 返回成功与否驱动按钮状态；顶部提问行改为居中布局（.ask-top-row 居中、.ask-input 弹性宽 720px，窄屏自动换行），响应 / 来源 / 置信度指标胶囊移到下方居中一行（.ask-metrics-row）；输入框提示文字 label 改为需求描述提示词（Command button 英文提示词全文）；frontend/package.json 新增依赖 motion@^15.1.0；desktop/src 同步 | 已上线（本次） |

> AI生成