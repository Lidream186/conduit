# Conduit

> 按 [RealWorld 官方规范](https://github.com/realworld-apps/realworld) 从 0 实现的全栈技术写作社区。  
> Next.js App Router · TypeScript · Drizzle ORM · SQLite / libSQL (Turso) · Playwright · GitHub Actions

Conduit 是一个类似 Medium 的发布社区：注册登录、写文章、加标签、评论、关注作者、点赞，以及只看你关注的人的 Feed。项目不依赖“下载一个成品改名字”，所有页面、REST API、数据库模型和测试接入均为本项目自行实现。

![Conduit 首页](docs/screenshots/home.png)

## 项目亮点

- **完整全栈闭环**：Next.js 单服务，React 前端 + Route Handlers REST API + Drizzle ORM + SQLite，轻薄本几乎零配置即可跑起来。
- **官方验收标准**：接入 RealWorld 官方 Playwright E2E 套件（`fullstack` 模式），不是自己写几个“成功”断言。
- **真实业务建模**：7 张关系表、唯一索引、外键级联、JWT 会话、资源归属权限、重复标题 slug 去重、幂等写入。
- **可展示的加分功能**：关键词搜索、编辑器草稿自动保存/刷新恢复、响应式移动端布局。
- **工程化**：TypeScript 严格模式、Vitest 单元与 API 集成测试、GitHub Actions、Drizzle 配置、托管数据库（Turso）与 Vercel 部署路径。

## 页面预览

| 文章详情 | 编辑器（草稿恢复） |
| --- | --- |
| ![文章详情](docs/screenshots/article.png) | ![编辑器](docs/screenshots/editor.png) |

移动端：

<img src="docs/screenshots/home-mobile.png" alt="移动端首页" width="320" />

**配套材料**

- [一周带练手册](docs/LEARNING.md)：每天读什么、做什么、如何验收，含 Day 1 链路讲解与参考答案
- [面试拷打手册](docs/INTERVIEW.md)：三分钟项目介绍、24 道问题与答题骨架、白板题
- [2 分钟演示脚本](docs/DEMO_SCRIPT.md)：录屏分镜与口播稿

## 功能

- 注册、登录、退出，JWT + httpOnly Cookie 会话；同时兼容 `Authorization: Token <jwt>` 供 API 客户端使用
- 文章列表、详情、发布、编辑、删除；标题变更自动重新生成唯一 slug
- 标签：文章多对多关联、标签筛选、热门标签侧栏
- 评论：发布、加载、仅作者可删除
- 社交：关注/取关作者、仅看关注用户的 Feed、点赞/取消点赞
- 个人主页：个人资料、我的文章、我赞过的文章
- 分页：URL 状态 `?page=N`、标签/Feed/个人主页筛选组合
- 关键词搜索：标题、摘要、正文匹配（`GET /api/articles?search=...`），独立搜索结果页
- 草稿自动保存：新建文章时防抖写入 localStorage，刷新后恢复，可一键丢弃
- 响应式界面、加载态、空状态、错误提示、默认头像、XSS 安全的文本渲染
- 数据库与种子内容自动初始化；无需手动执行建表脚本

## 技术栈

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 前端 | Next.js 16 (App Router)、React 19、TypeScript | 客户端组件负责交互，App Router 负责路由与布局 |
| 样式 | 原生 CSS + CSS 变量 | 无 UI 框架依赖，启动快、包体小 |
| API | Next.js Route Handlers | 遵守 RealWorld 端点、状态码与错误格式 |
| ORM | Drizzle ORM | 类型安全 schema，SQLite/libSQL 驱动 |
| 数据库 | SQLite（本地）/ Turso（线上） | 本地单文件；线上 serverless SQLite 兼容 |
| 鉴权 | jose (JWT)、bcryptjs | httpOnly Cookie、密码哈希、过期时间 7 天 |
| 校验 | 手写校验器 + 明确错误字段 | 精确返回 `{"errors": {"field": [...]}}` |
| 测试 | Vitest、Playwright（官方 E2E） | 单元/API 集成 + 真实浏览器流程 |
| CI | GitHub Actions | typecheck → unit → build → E2E |

## 架构

```mermaid
flowchart LR
  B[Browser / React] -->|fetch /api/*| N[Next.js App Router]
  N --> R[Route Handlers]
  R --> A[Auth: JWT cookie\nor Token header]
  R --> Q[Data layer:\nDrizzle queries & serializers]
  Q --> D[(SQLite file locally\nlibSQL / Turso in cloud)]
  T[Official RealWorld\nPlaywright E2E] -.->|TEST_MODE=fullstack| B
```

### 关键设计

1. **单服务 + 单文件数据库**：本地不需要 Docker、Postgres 或 Redis；`npm run dev` 即可运行。线上使用 Turso，解决 serverless 文件系统不持久的问题。
2. **鉴权双通道**：浏览器使用 httpOnly Cookie（不把 JWT 暴露给 XSS），测试/API 客户端仍可用 RealWorld 规定的 `Authorization: Token <jwt>`。
3. **自动建表与幂等种子**：服务首次请求自动建表；空库时写入 4 个演示用户、4 篇文章、评论、关注与点赞，确保首页有内容、E2E 有跨用户场景。
4. **数据库写入幂等**：关注、点赞使用复合唯一索引 + `ON CONFLICT DO NOTHING`，重复点击不会产生重复行。
5. **Slug 去重**：标题 kebab-case 化，重名自动追加 `-2`、`-3`，纯中文标题回退到 `article`。
6. **API 边界明确**：多篇列表不返回 `body`（RealWorld 2024 规范），单篇返回完整字段；错误格式与状态码对齐官方规范。

## 本地运行

要求：Node.js ≥ 20.9（推荐 24）与 npm。Windows / macOS / Linux 均可。

```bash
cd conduit
npm ci
cp .env.example .env.local
npm run dev
```

打开 <http://localhost:3000>。Windows 上可用 `Copy-Item .env.example .env.local`。

**演示账号**

```text
邮箱：demo@conduit.dev
密码：demo12345
```

数据库默认位于 `data/conduit.db`，首次运行会自动创建表并写入种子内容。`.env.local` 在 `.gitignore` 中，只影响本机。

> 本地开发模式有回退密钥；`NODE_ENV=production` 时必须设置 `JWT_SECRET`，否则认证接口会拒绝启动。

## 测试与质量

```bash
npm run typecheck      # tsc --noEmit
npm test               # Vitest：单元 + API 集成
npm run prepare:e2e    # 删除并准备干净的 E2E 数据库
npm run build
npm run test:e2e:run   # 官方 RealWorld Playwright E2E
```

本机验收结果（2026-12-16）：

| 检查 | 结果 |
| --- | --- |
| TypeScript 严格类型检查 | 通过 |
| Vitest | 15 个测试全部通过（2 个文件） |
| RealWorld 官方 Playwright E2E（fullstack 模式） | **75 通过 / 0 失败 / 65 跳过** |

说明：

- `e2e/` 是官方 `specs/e2e` 的原样副本，不修改测试来“通过”，只实现应用本身。
- 65 个跳过项是官方套件在 `fullstack` 模式下按设计跳过的 SPA/localStorage 专用断言和外部 API 专用断言，不是失败。
- 本地 Windows 会优先使用系统自带的 Edge（Chromium 内核）执行浏览器测试；Linux/CI 使用 Playwright 安装的 Chromium。
- E2E 在 `TEST_MODE=fullstack` 下运行，不依赖外部 `api.realworld.show`。每个用例都通过真实 UI 注册用户、发布文章、互动并断言页面。
- 当前尚未运行官方 Hurl/Bruno API 套件；已有自写 Vitest API 集成测试覆盖核心响应结构、校验、标签与点赞路径。（列为下一步）

## API 覆盖

遵循 RealWorld API 的主要端点：

| 能力 | 端点 |
| --- | --- |
| 认证 | `POST /api/users`、`POST /api/users/login`、`GET/PUT /api/user`、`POST /api/users/logout`（扩展） |
| 用户资料 | `GET /api/profiles/:username`、`POST/DELETE /api/profiles/:username/follow` |
| 文章 | `GET/POST /api/articles`、`GET /api/articles/feed`、`GET/PUT/DELETE /api/articles/:slug` |
| 点赞 | `POST/DELETE /api/articles/:slug/favorite` |
| 评论 | `GET/POST /api/articles/:slug/comments`、`DELETE /api/articles/:slug/comments/:id` |
| 标签 | `GET /api/tags` |
| 健康检查（扩展） | `GET /api/health` |

扩展查询参数：`GET /api/articles?search=keyword`，与 `tag`、`author`、`favorited`、`limit`、`offset` 可组合。

## 目录结构

```text
conduit/
├─ app/
│  ├─ api/                 # REST Route Handlers
│  ├─ article/[slug]/      # 文章详情（文章/评论/点赞/关注）
│  ├─ editor/              # 新建/编辑文章 + 草稿
│  ├─ profile/[username]/  # 个人主页与收藏
│  ├─ login/ register/ settings/
│  ├─ search/ tag/[tag]/   # 搜索与标签筛选
│  ├─ globals.css          # 设计系统与响应式样式
│  └─ layout.tsx
├─ components/             # AuthProvider、Navbar、ArticleView 等
├─ lib/
│  ├─ db/                  # Drizzle schema、连接、种子数据
│  ├─ auth.ts              # JWT、Cookie、密码
│  ├─ articles.ts          # 文章/标签查询与组装
│  ├─ profiles.ts comments.ts
│  └─ client-api.ts        # 浏览器端 fetch 封装与错误转换
├─ tests/                  # Vitest
├─ e2e/                    # 官方 RealWorld Playwright 套件（原样）
├─ scripts/                # E2E 准备、构建清理、种子、演示验证
├─ docs/screenshots/
├─ drizzle.config.ts
└─ playwright.config.ts
```

## 部署：Vercel + Turso

线上演示需要你的 Vercel 与 Turso 账号授权。代码和配置已准备就绪，按下面步骤约 5 分钟可上线：

1. 在 Turso 创建数据库：

   ```bash
   turso auth login
   turso db create conduit
   turso db show conduit --url
   turso db tokens create conduit
   ```

2. 把仓库推到 GitHub，在 Vercel 中 Import Project（Framework 选 Next.js）。
3. 在 Vercel 项目 Environment Variables 中设置：

   ```text
   TURSO_DATABASE_URL = libsql://...
   TURSO_AUTH_TOKEN   = ...
   JWT_SECRET         = 至少 32 字节的随机字符串
   ```

   也支持 `DATABASE_URL` / `DATABASE_AUTH_TOKEN` 这两个名字（二选一）。

4. Deploy。首次请求会自动建表并写入演示数据，不需要额外手工迁移。
5. 如果本地要用同一个 Turso 库：把环境变量写进 `.env.local`，运行 `npm run db:seed` 确认连通，再开 `npm run dev`。

**重要**：不要把本地 `data/conduit.db` 当作 Vercel 的持久数据库，serverless 实例的文件系统是临时的。线上必须使用 Turso（或其他 libSQL 兼容服务）。

> 当前状态：待授权部署。部署完成后把线上地址加到本 README 顶部，并把“在线 Demo”写进简历。

### 生成 JWT_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 一周迭代记录（实际交付）

- **D1**：项目骨架、Drizzle 7 表模型、自动建表/种子、JWT + Cookie 鉴权、登录注册页
- **D2**：文章 CRUD、标签、slug 去重、分页、首页/标签页
- **D3**：评论、点赞、关注、个人主页、个性化 Feed
- **D4**：接入官方 E2E，修掉严格选择器冲突、登出重定向竞态、导航与分页边界
- **D5**：关键词搜索、编辑器草稿自动保存、错误/加载/空状态、移动端响应式
- **D6**：Vitest 单元/API 测试、GitHub Actions、README、演示截图、部署配置
- **D7**：待办：账号授权后的线上部署、演示视频录制、带练与模拟面试

## 简历写法

```text
Conduit 技术社区｜个人全栈项目
技术栈：Next.js (App Router)、TypeScript、Drizzle ORM、SQLite / libSQL (Turso)、
JWT、Playwright、Vitest、GitHub Actions

- 依据 RealWorld 官方规范从 0 实现技术写作社区：JWT + httpOnly Cookie 鉴权，
  文章/标签/评论 CRUD、关注、个性化 Feed、点赞、分页与关键词搜索。
- 使用 Drizzle ORM 建模 7 张关系表；通过复合唯一索引与幂等写入避免重复关注/点赞，
  标题变更时自动生成去重 slug，文章列表不返回正文以减小响应体。
- 接入 RealWorld 官方 Playwright E2E 套件（fullstack 模式），75 个用例通过、0 失败；
  编写 15 个 Vitest 单元与 API 集成测试；GitHub Actions 执行类型检查、单测、构建与 E2E。
- 实现编辑器草稿本地自动保存/恢复与关键词搜索，完成响应式界面；支持 Vercel + Turso 部署。
```

> 最后一条中的 “支持 Vercel + Turso 部署” 可在真正上线后改成 “已部署至 Vercel + Turso，在线 Demo：<url>”。不要提前写“已上线”。

## 面试可以讲什么

- 为什么用 Cookie 而不是 localStorage 存 JWT？如何同时兼容 RealWorld 的 `Token` 请求头？
- 为什么关注/点赞要有唯一索引？`ON CONFLICT DO NOTHING` 解决了什么并发问题？
- 文章列表为什么单独做标签查询而不是 N+1？标题重复时如何保证 slug 唯一？
- 接官方 E2E 时发现了哪些真实问题（严格模式多元素、登出后重定向竞态、page/form 竞态）？
- 如果数据量到百万级，关键词 `INSTR` 搜索要如何换成 FTS5 或外部搜索引擎？
- 为什么 Vercel 上不能用本地 SQLite 文件？Turso 的 libSQL 协议解决了什么？

## 已知边界与下一步

- 关键词搜索当前是数据库 `INSTR` 子串匹配，适合当前数据量；下一步可升级 SQLite FTS5 或 Meilisearch。
- 未实现邮箱验证、找回密码、限流、图片上传、富文本编辑器。
- 草稿只保存在本机浏览器（localStorage），不同设备不同步。
- 官方 Hurl/Bruno API 套件尚未纳入 CI。
- 线上部署与简历投递尚未完成。

## 许可

本项目代码使用 MIT License。`e2e/` 目录来自 RealWorld 官方仓库，仅用于验证，遵循其上游许可；详见 [LICENSE](LICENSE)。
