# EnterpriseMind AI API 文档

> 基础地址：`/api/v1` · 统一响应结构 `{ code, message, data }` · 认证：`Authorization: Bearer <access_token>`
> 交互式文档：服务启动后访问 `http://<host>/docs`（Swagger UI）与 `/openapi.json`

## 认证（auth）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | /auth/login | 登录，返回 access/refresh token |
| POST | /auth/register | 自助注册（创建试用组织并成为所有者；受平台注册策略约束：open 直接成功 / invite 需 `invite_code` / closed 返回 403；新组织额度 = 平台默认额度 + 邀请码 bonus_qa） |
| GET | /auth/registration-policy | 公开：当前注册策略 `{mode: open\|invite\|closed}` |
| POST | /auth/refresh | 刷新 token |
| POST | /auth/logout | 登出 |
| GET | /auth/me | 当前用户信息 |

## 组织（organizations）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /organizations | 组织列表 |
| POST | /organizations | 创建组织 |
| GET | /organizations/{id} | 组织详情 |
| PATCH | /organizations/{id} | 更新组织 |
| DELETE | /organizations/{id} | 删除组织 |

## 用户（users）/ 角色（roles）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /users | 用户列表 |
| POST | /users | 添加成员（组织所有者 / 管理员；需组织 allow_member_add 为 true；owner 角色仅所有者可授予） |
| PATCH | /users/{id} | 修改成员（本人可改昵称与密码；修改他人或角色 / 状态需组织所有者 / 管理员） |
| DELETE | /users/{id} | 移除成员（组织所有者 / 管理员，不能删自己） |
| GET | /roles | 角色列表 |
| GET | /permissions | 权限码列表 |

## 知识库（knowledge-bases）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /knowledge-bases | 列表（组织隔离，含 document_count / member_count） |
| POST | /knowledge-bases | 创建 |
| GET | /knowledge-bases/{id} | 详情 |
| PATCH | /knowledge-bases/{id} | 更新 |
| DELETE | /knowledge-bases/{id} | 删除 |
| POST | /knowledge-bases/{id}/archive | 归档 |
| GET/POST/DELETE | /knowledge-bases/{id}/members | 成员管理 |

## 文档（documents）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | /documents/upload/{kb_id} | 上传文档（类型/大小/哈希校验） |
| GET | /documents | 文档列表（分页） |
| GET | /documents/{id} | 文档详情 |
| POST | /documents/{id}/retry | 失败重试 |
| DELETE | /documents/{id} | 删除 |
| GET | /documents/{id}/chunks | 切片列表 |
| GET | /documents/{id}/tasks | 处理任务 |

## 问答（qa）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | /qa/ask | 问答（检索→生成→引用/拒答），统一 `{code,message,data}` 封装，data 含 answer/refused/citations/conversation_id/message_id/latency_ms/confidence/model_source（org/platform/null）/notice |
| GET | /qa/conversations | 会话列表 |
| GET | /qa/conversations/{id}/messages | 消息历史 |
| POST | /qa/messages/{id}/feedback | 回答反馈 |
| DELETE | /qa/conversations/{id} | 删除会话 |

## 模型（models）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET/POST | /models/configs | 模型配置 CRUD |
| GET/PATCH/DELETE | /models/configs/{id} | 单条操作 |
| POST | /models/configs/{id}/test | 连通性测试 |
| GET/POST | /models/embedding-configs | Embedding 配置 |
| PATCH/DELETE | /models/embedding-configs/{id} | 单条操作 |

## 设置（settings）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /settings/api | 读取当前 API 配置（默认对话模型 + 启用中的 Embedding，密钥只返回是否已配置） |
| PUT | /settings/api | 保存 API 配置（base_url / api_key / model_name / timeout + embedding_*；api_key 留空表示不修改） |
| POST | /settings/api/test | 连通测试（返回 chat 与 embedding 各自的 ok/latency/ message） |

## 审计与分析（audit / analytics）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /audit/logs | 审计日志（分页/模块过滤） |
| GET | /analytics/overview | 基础数据统计 |
| GET | /analytics/trend?days=7 | 近 N 天每日问答次数与新增文档数（labels / qa / documents） |

## 平台（platform，仅平台管理员 `is_platform_admin`，否则 403）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /platform/overview | 平台总览（组织 / 用户 / 文档 / 会话数、平台模型与 Embedding 是否就绪、注册策略与默认额度） |
| GET | /platform/organizations?query=&page=&page_size= | 组织列表（成员数 / 文档数 / 会话数 / 额度 / 是否自配模型） |
| PATCH | /platform/organizations/{id} | 停用 / 启用（status）、调整 `quota_qa_total` / `quota_docs_total`、`allow_member_add`（是否允许组织管理员添加成员） |
| GET/POST | /platform/models | 平台对话模型 Key 池（scope=platform；Key 只回显掩码 `api_key_masked`） |
| PATCH/DELETE | /platform/models/{id} | 单条操作（设为默认时自动取消其他默认） |
| POST | /platform/models/{id}/test | 平台模型连通性测试 |
| GET/POST | /platform/embeddings | 平台 Embedding Key 池 |
| PATCH/DELETE | /platform/embeddings/{id} | 单条操作 |
| POST | /platform/embeddings/{id}/test | Embedding 连通性测试 |
| GET/POST | /platform/invite-codes | 邀请码列表 / 生成（8 位大写字母+数字，可手填自定义；max_uses / bonus_qa / expires_at / note） |
| PATCH/DELETE | /platform/invite-codes/{id} | 禁用 / 启用 / 删除 |
| GET/PUT | /platform/settings | 注册策略（open / invite / closed）与默认额度（default_quota_qa / default_quota_docs） |

## 系统（system）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /health | 健康检查 |
| GET | /updates/latest?platform=android\|windows | 最新版本 |

> AI生成
