# v1.6.0 实现计划 · 平台基座

> 依据 `PLAN_TRIAL.md` 第 4 节（对外试用版升级设计）· 2026-12-30 · 状态：待确认后开工（本计划阶段不改任何代码）

## 1. 本版目标与边界

**交付目标**：平台管理员身份 + Web 端平台控制台（总览 / 组织 / 模型 Key 池 / 邀请码与注册策略）；平台级模型 Key 池，组织未自配时自动回退平台 Key；注册支持开放 / 邀请码 / 关闭三种模式并作用于三端注册页。

**不在本版（后续版本）**：配额预扣与 429 引导、Redis 限流（1.7.0）；默认密码 / JWT / HTTPS / 备份加固（1.8.0）；RQ 队列（1.9.0）；截图、视频与演示发布（1.10.0）。

## 2. 任务拆分

| 编号 | 任务 | 涉及文件 | 验收 |
|---|---|---|---|
| T1 | 数据模型与迁移 `0006_platform_base` | `backend/app/models/__init__.py`、`backend/alembic/versions/0006_platform_base.py` | `alembic upgrade head` 在 SQLite 测试库通过，`downgrade` 可回退；PG 在 VPS 容器启动时自动升级 |
| T2 | 平台管理员权限与种子 | `backend/app/core/deps.py`、`routers/auth.py`、`schemas/auth.py`、`db/seed.py` | `/auth/me` 返回 `is_platform_admin`；普通用户访问 `/platform/*` 得 403，平台管理员 200；现有 49 项测试不回归 |
| T3 | 模型解析：组织自配优先 → 平台默认回退 | `services/llm.py`、`routers/qa.py`、`services/rag.py`、`services/embedding.py`、`routers/documents.py`、`routers/settings_api.py` | 单测覆盖：组织默认 / 仅平台默认 / 都没有（中文提示“未配置模型”）；`/qa/ask` 响应增加 `model_source`（`org` / `platform`） |
| T4 | 平台路由组 `/api/v1/platform/*` | 新增 `backend/app/routers/platform.py`（注册进 `app/main.py`）、复用 `schemas/models.py` | 接口全部走 `require_platform_admin`；Key 只回显掩码；平台操作写审计（`detail.platform = true`） |
| T5 | 注册流程与注册策略 | `routers/auth.py`、`schemas/auth.py`、新增 `services/registration.py` | 三种策略；邀请码过期 / 用尽 / 无效各返回明确中文错误；同一邀请码并发注册只能成功一次；新组织额度 = 默认值 + 邀请码 `bonus_qa` |
| T6 | 前端 API 层（Web / 桌面） | `frontend/src/api.ts`、`desktop/src/api.ts`（由 `sync_desktop.py` 同步） | 类型：`AuthUser.is_platform_admin`、`PlatformOverview`、`PlatformOrg`、`InviteCode`、`PlatformSettings`；函数：平台系列、`getRegistrationPolicy()`；`register()` 带 `invite_code`；`AskResult.model_source?` |
| T7 | 平台控制台页面 | 新增 `frontend/src/pages/PlatformPage.tsx`；改 `components/layout/AppShell.tsx`、`App.tsx`（`PAGE_META`、渲染） | 仅 `is_platform_admin` 显示「平台管理 → 平台控制台」导航；4 个页签：总览 / 组织 / 模型 Key / 邀请码与策略；深色工作台既有 token，不新增颜色 |
| T8 | 注册页适配（Web / 桌面 / 手机） | `frontend/src/auth.tsx`、`mobile/src/auth.tsx` | `closed` 隐藏注册入口并提示；`invite` 显示必填邀请码输入；`open` 不变 |
| T9 | 测试、构建与发布闭环 | 全部 | pytest 全绿；三端 tsc + vite；bump 1.6.0（code 16）；APK / Windows zip；VPS 发布；线上验证；GitHub push；Release v1.6.0；文档同步 |

## 3. T1 数据模型与迁移细节

- `users` 增加 `is_platform_admin BOOLEAN NOT NULL DEFAULT false`。
- `organizations` 增加 `quota_qa_total INT NOT NULL DEFAULT 100`、`quota_docs_total INT NOT NULL DEFAULT 20`（`status` 字段已有，复用）。
- `model_configs` / `embedding_configs`：
  - 增加 `scope VARCHAR(16) NOT NULL DEFAULT 'org'`；`org_id` 改为可空（平台级配置 `org_id IS NULL`）。
  - 部分唯一索引：`model_configs(scope) WHERE scope='platform' AND is_default` 唯一（`is_default` 默认生效条件随 `enabled`，由服务层同时校验）；`embedding_configs(scope) WHERE scope='platform' AND is_active` 唯一。分别用 `postgresql_where` / `sqlite_where` 写；SQLite 侧用 `batch_alter_table` 完成列修改。
- 新表：
  - `invite_codes`：`id`、`code`（唯一索引）、`note`、`max_uses`、`used_count`（默认 0）、`bonus_qa`（默认 0）、`expires_at`（可空）、`enabled`（默认 true）、`created_by`（FK users，SET NULL）、`created_at`。
  - `platform_settings`：`key`（主键）、`value`（JSON）、`updated_at`。
- 现有查询都带 `ModelConfig.org_id == org_id`，`org_id` 放开可空后行为不变；平台级查询统一加 `scope == 'platform'`。

## 4. T4 平台接口清单

| 方法与路径 | 作用 |
|---|---|
| `GET /api/v1/platform/overview` | 组织数、用户数、文档数、问答数、平台默认模型是否就绪、注册策略、平台 ModelConfig 数 |
| `GET /api/v1/platform/organizations?query=&page=&page_size=` | 组织列表：名称、slug、状态、创建时间、成员数、文档数、额度、是否已自配模型 |
| `PATCH /api/v1/platform/organizations/{id}` | 停用 / 启用（`status`）、调整 `quota_qa_total` / `quota_docs_total` |
| `GET/POST /api/v1/platform/models`、`PATCH/DELETE /{id}`、`POST /{id}/test` | 平台对话模型 Key 池（`scope='platform'`，Key 仅掩码返回，设为默认时取消其他默认） |
| `GET/POST /api/v1/platform/embeddings`、`PATCH/DELETE /{id}` | 平台 Embedding Key 池 |
| `GET/POST /api/v1/platform/invite-codes`、`PATCH/{id}`（禁用）、`DELETE/{id}` | 生成邀请码（8 位大写字母数字，可指定 `max_uses`、`expires_at`、`bonus_qa`、`note`） |
| `GET/PUT /api/v1/platform/settings` | `register_mode`（open / invite / closed）、`default_quota_qa`、`default_quota_docs` |
| `GET /api/v1/auth/registration-policy`（公开） | 仅返回 `{ mode }`，供三端注册页渲染 |

## 5. T5 注册流程要点

1. `RegisterRequest` 增加 `invite_code: str | None`。
2. 读取 `platform_settings.register_mode`；未写入时取环境变量 `REGISTER_MODE`，默认 `open`（保证本地开发与既有测试通过；VPS 发布后在控制台切为 `invite`）。
3. `open`：直接创建组织。`invite`：一条原子语句核销——
   `UPDATE invite_codes SET used_count = used_count + 1 WHERE code = :code AND used_count < max_uses AND (expires_at IS NULL OR expires_at > now()) AND enabled RETURNING *`（SQLite 用 `UPDATE` 后检查 `rowcount` 再查询），无命中返回 400「邀请码无效或已用尽」。`closed`：403「当前未开放注册」。
4. 新组织 `quota_qa_total = 默认额度 + invite.bonus_qa`、`quota_docs_total = 默认额度`；创建者授予 owner 角色；写审计日志。

## 6. T7 平台控制台页面结构（Web / 桌面）

- 侧边栏新增分组「平台管理」→「平台控制台」（仅平台管理员可见）；`NavKey` 增加 `platform`。
- 页内 4 个页签（沿用现有卡片 / 表格 / 弹窗与深色 token）：
  1. **总览**：4 个 KPI（组织 / 用户 / 文档 / 问答次数）+ 状态行（平台默认模型是否就绪、当前注册策略）；平台默认模型未配置时显示醒目提示。
  2. **组织**：搜索 + 表格（名称 / 状态 / 成员 / 文档 / 问答额度 / 文档额度 / 模型来源），行操作：启用 / 停用、编辑额度弹窗。
  3. **模型 Key**：对话模型与 Embedding 两个列表，新增 / 编辑 / 删除 / 设为默认 / 测试连接；Key 只显示掩码。
  4. **邀请码与策略**：注册策略单选 + 默认额度保存；邀请码生成表单 + 列表（已用 / 上限 / 过期时间 / 附带额度 / 停用删除）。
- `desktop` 通过 `.temp/sync_desktop.py` 由 `frontend/src` 同步（`App.tsx` 由脚本生成）。

## 7. 测试清单

- `backend/tests/test_platform.py`（新）：403 / 200 权限；总览数据；组织停用与额度修改；平台 Key 新增 / 设为默认（唯一）/ 删除 / 测试（mock HTTP）；Key 掩码；邀请码生成、核销、过期、用尽、并发一次性；`register_mode` 三态；`/auth/registration-policy`。
- `backend/tests/test_registration.py`（新）：邀请码注册成功且额度含 `bonus_qa`；缺码 / 错码失败；`closed` 拒绝；`open` 直接成功。
- `backend/tests/test_rag.py` 扩展：模型解析顺序（组织自配 → 平台默认 → 无模型报错）与 `model_source` 字段。
- 迁移测试：SQLite 临时库执行 `alembic upgrade head` 成功。
- 端到端（Playwright，线上或本地预览）：平台管理员进控制台 → 改注册策略为邀请码 → 生成邀请码 → 新访客注册页看到邀请码输入并用码注册成功 → 新用户无自配模型直接提问成功（走平台 Key）→ 停用组织后该用户提问被拒。

## 8. 风险与回滚

- **注册策略默认值**：代码默认 `open` 以免破坏现有测试与本地开发；VPS 发布后在控制台切换为 `invite`（并在线上验证）。若忘记切换，由发布检查清单中的“注册策略 = invite”一项兜底。
- **迁移回退**：`downgrade` 删除新列与新表（先备份数据库）；`org_id` 改回非空前需确认无平台级记录。
- **平台级 Key 泄漏**：接口与日志只出现掩码，沿用 `mask_key`。
- **权限越界**：`require_platform_admin` 统一依赖，普通组织拥有者仍只能管理自己组织。

## 9. 完成定义（DoD）

- [ ] 后端 pytest 全绿（现有 49 项 + 新增用例）
- [ ] 三端 tsc + vite 构建通过
- [ ] bump 1.6.0（version_code 16），三端版本号、AndroidManifest、release.json 同步
- [ ] APK 与 Windows zip 生成
- [ ] VPS 发布完成：backend / frontend / release 更新，`alembic upgrade head` 成功，health = 1.6.0，updates = 1.6.0
- [ ] 线上验证：平台管理员控制台可用；注册策略切为邀请码后，无码被拒、有码成功；新组织未自配模型时问答走平台 Key
- [ ] GitHub main 推送 + Release v1.6.0 上传 APK / Windows zip
- [ ] `FRAMEWORK.md`（版本表）、`API.md`（platform 接口）、`DESIGN_SYSTEM.md`（平台控制台）、`README.md` 同步

## 10. 开工前默认取值（如不另行指定则按此执行）

1. 邀请码格式：8 位大写字母 + 数字自动生成，允许平台管理员手填自定义。
2. 平台默认模型沿用现有 `ModelConfig` 字段与默认超时 60 秒。
3. 发布后 VPS 的注册策略改为 `invite`；需要开放时在控制台切 `open`。

> AI生成
