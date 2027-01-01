# EnterpriseMind AI

> 企业级 RAG 知识库与智能问答平台 · Web 管理端 + Android + Windows 桌面端

## 项目简介

EnterpriseMind AI 是面向企业组织的「知识库 + RAG 问答 + AI 模型管理 + 企业治理」一体化平台：多租户组织隔离、知识库与文档全生命周期管理、RAG 检索增强问答（来源引用 / 拒答 / 多轮会话）、统一 LLM / Embedding Provider 管理（在线 API + Ollama）、RBAC 权限、审计与运营分析；平台控制台面向平台管理员提供组织与额度管理、平台模型 Key 池（组织未自配时自动兑底）、邀请码与注册策略（开放 / 邀请码 / 关闭）。

## 技术架构

| 层 | 选型 |
|---|---|
| 前端（Web 管理端） | React、TypeScript、Tailwind CSS、Vite |
| 移动端（Android） | React + TypeScript + Vite + Capacitor |
| 桌面端（Windows） | React + TypeScript + Vite + Electron |
| 后端 | Python、FastAPI、Pydantic、SQLAlchemy 2.0、Alembic |
| 认证 | bcrypt 密码哈希 + PyJWT（access / refresh）+ OAuth2 Bearer |
| 数据库 | PostgreSQL 16 + pgvector |
| 部署 | Docker、Docker Compose、Nginx |
| 测试 | Pytest（后端）+ 前端组件测试 + API 集成测试 |

当前版本见根目录 `version.json`（版本迭代规则见 `FRAMEWORK.md` 第 15 节）。

## 目录结构

与 `FRAMEWORK.md` 第 3 节一致：

```
EnterpriseMind AI/
├── FRAMEWORK.md                  # 项目框架文档（模块 / 数据表 / API / 里程碑 / 版本规则）
├── DESIGN_SYSTEM.md              # 设计规范（颜色 / 字体 / 间距 / 圆角 / 组件）
├── README.md                     # 项目说明（目录结构与 FRAMEWORK.md 保持一致）
├── API.md                        # API 文档（接口清单与说明）
├── LICENSE
├── version.json                  # 单一版本源（version + version_code）
├── .gitignore
├── scripts/
│   └── bump_version.py           # 版本号迭代 + 全位置同步脚本
├── deploy/
│   ├── docker-compose.yml        # db（pgvector）+ backend + nginx（构建式前端）
│   ├── Dockerfile.backend
│   ├── Dockerfile.frontend       # 前端多阶段构建（node 构建 → nginx 托管）
│   ├── nginx.conf                # 静态资源托管 + /api 反向代理 + /downloads
│   ├── .env.example              # 环境变量模板
│   └── scripts/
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

## 项目文档

- [FRAMEWORK.md](FRAMEWORK.md)：项目框架（功能模块、17 张数据表、API 设计、里程碑、版本迭代规则）
- [API.md](API.md)：后端接口清单（认证、知识库、文档、问答、模型、平台控制台、系统）
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)：设计规范（PC 与移动端深色知识库工作台、平台控制台、认证页 Apple 风格）
- [PLAN_TRIAL.md](PLAN_TRIAL.md)：对外试用版升级设计（v1.6.0–v1.10.0 平台化改造路线图、决策日志与验收标准）

## 独立管理后台

- Web：`http://VPS_HOST:8080/admin/`（独立登录页与 6 屏后台，仅平台管理员可进入）
- Windows 客户端：`release/EnterpriseMind-AI-Admin-Windows-v{VERSION}.zip`（解压运行 `EnterpriseMind-AI-Admin.exe`）
- 工作区应用（主站 / Windows 桌面端 / Android）不再内嵌管理后台入口，平台管理员也需通过上述入口进入。

## 本地开发

```bash
# 后端（backend/，Python 3.12）
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt
.venv/Scripts/python -m pytest -q
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000

# Web 管理端（frontend/）
npm install
npm run dev        # http://localhost:5173

# 移动端（mobile/）
npm install
npm run dev        # http://localhost:5174

# 桌面端（desktop/）
npm install
npm run dev        # http://localhost:5175
```

## 敏感信息说明

本仓库不包含 VPS 真实地址、密钥或下载链接：文档中的地址统一使用 `VPS_HOST` 占位；`release/release.json` 仅在本地 / 服务器保留（模板见 `release/release.example.json`），安装包（APK / zip）也不入库。

## License

见 [LICENSE](LICENSE)。

> AI生成
