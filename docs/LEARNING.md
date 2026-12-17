# 一周带练手册：把 Conduit 变成你的项目

这份手册配合 [README](../README.md) 使用。目标不是“看完所有代码”，而是让你能**演示、讲清、改动、排障、扛面试**。

## 0. 本周验收标准

- 不看稿用 3 分钟讲清：Conduit 是什么、用户能做什么、技术栈是什么。
- 白板画出三条链路：注册登录、发布文章、点赞/关注/Feed。
- 能解释三个取舍：Cookie vs localStorage、SQLite/Turso vs Postgres、关键词搜索 vs FTS5。
- 独立完成至少一个小改动，并让它通过类型检查和测试。
- 通过一次 30 分钟模拟面试。

> 一周后你不需要闭卷默写代码。你需要做到：**给出一个文件或问题，能快速定位；关掉代码，能把它讲明白。**

## 1. 每天怎么练

每天 45–60 分钟，固定循环：

1. **随机抽查（10 分钟）**：我随机问昨天学的内容，你先答，再对答案。
2. **拆一段真实链路（15 分钟）**：我在代码里指一段，从 UI 讲到数据库。
3. **动手改一点（20 分钟）**：你写代码，我只给提示；卡住 10 分钟以上再具体帮。
4. **验收与复述（10 分钟）**：跑 `npm run typecheck`、`npm test`；你用自己的话复述改动和原因。

规则：

- 每次只改一个清楚的小目标，不做“大重构”。
- 先自己查 5 分钟，再来问；提问时带上你看到的报错或现象。
- 不修改 `e2e/` 里的官方测试来让测试变绿；只改应用代码。
- 不要照抄这段话术。每个结论都要能自己重讲一遍。
- 每天留一条“能写在简历/讲给面试官”的收获。

## 2. Day 1：先看产品，再看登录链路

### 2.1 你来做（10–15 分钟）

打开 <http://localhost:3000>（或 `npm run dev`），完成：

1. 用 `demo@conduit.dev / demo12345` 登录。
2. 发一篇文章，标题随意。
3. 给一篇文章点赞。
4. 关注一个作者，并评论一篇文章。
5. 刷新首页，确认点赞数、关注状态和评论仍然在。

打开开发者工具（`F12`）→ Network → 筛选 `Fetch/XHR`，记录以下动作的请求：

| 动作 | 预期方法 | 预期 URL |
| --- | --- | --- |
| 登录 | `POST` | `/api/users/login` |
| 发布文章 | `POST` | `/api/articles` |
| 点赞（或取消） | `POST`（或 `DELETE`） | `/api/articles/:slug/favorite` |
| 关注（或取关） | `POST`（或 `DELETE`） | `/api/profiles/:username/follow` |

页面加载时你还会看到这些请求：

| 动作 | 方法与 URL | 用途 |
| --- | --- | --- |
| 检查会话 | `GET /api/user` | 有 Cookie 返回用户；没有则 401 |
| 首页文章 | `GET /api/articles?limit=10&offset=0` | 全局 Feed |
| 关注流 | `GET /api/articles/feed?...` | Your Feed |
| 标签侧栏 | `GET /api/tags` | 热门标签 |

### 2.2 三个问题（先自己答，再看参考答案）

**Q1：刷新页面后为什么还能保持登录？浏览器里存了什么？为什么 JavaScript 读不到？**

<details>
<summary>参考答案</summary>

登录成功时，服务端用 `Set-Cookie` 设置 `conduit_token`，值是签名的 JWT。属性包括：

- `HttpOnly`：页面 JavaScript 不能通过 `document.cookie` 读取，降低 XSS 窃取风险。
- `SameSite=Lax`：跨站请求时默认不携带，降低 CSRF 风险。
- `Secure`：HTTPS 下启用（本地 HTTP 不启用，方便开发）。
- `Path=/`、`Max-Age=7 天`：全站有效，7 天过期。

页面加载时，`AuthProvider` 调 `GET /api/user`，浏览器自动携带 Cookie；服务端 `getCurrentUser()` 验证 JWT、按用户 ID 查库，然后返回当前用户。刷新后用户信息重新取回，所以仍然登录。也可以在 DevTools → Application → Cookies 里看到这个 Cookie（但脚本读不到）。

对应代码：`components/AuthProvider.tsx`、`app/api/users/login/route.ts`、`lib/auth.ts`。

</details>

**Q2：首页文章列表是哪个 API 返回的？响应 JSON 最外层有哪两个字段？**

<details>
<summary>参考答案</summary>

- 全局 Feed：`GET /api/articles?limit=10&offset=0`。
- 关注流：`GET /api/articles/feed?limit=10&offset=0`。
- 最外层字段是 `articles`（数组）和 `articlesCount`（总数，用于分页）。

`HomeView` 根据 URL 里的 `feed`、`tag`、`page` 决定请求哪个接口，把 `articles` 交给 `ArticlePreview` 渲染，并用 `articlesCount` 计算分页。

</details>

**Q3：点击 “Publish Article” 后地址变成 `/article/...`，是整页刷新还是前端路由跳转？你怎么确认？**

<details>
<summary>参考答案</summary>

是 **客户端路由跳转**。发布请求成功之后，`EditorScreen` 调用 `router.push('/article/' + slug)`。Network 里只有 `POST /api/articles` 的 Fetch/XHR 请求，没有新的 document 请求；页面也不会整页重载，标题和正文表单不会出现浏览器刷新时的白屏。

随后 `ArticleView` 挂载，再请求 `GET /api/articles/:slug` 与 `GET /api/articles/:slug/comments`。

</details>

### 2.3 读完这三段，Day 1 就算过关

按顺序读，不用看别的：

1. `app/login/page.tsx`：表单收集 email/password，调用 `useAuth().login()`，成功后 `router.push('/')`。
2. `components/AuthProvider.tsx`：`login()` 发 `POST /api/users/login`；`loadUser()` 发 `GET /api/user`；把用户放进 Context；同时暴露 `window.__conduit_debug__` 给官方 E2E。
3. `app/api/users/login/route.ts` → `lib/auth.ts` → `lib/db/schema.ts`：
   - 校验 email/password；
   - 按 email 查用户；
   - `bcrypt.compare` 验证密码哈希；
   - `signToken(user.id)` 签发 JWT；
   - `setSessionCookie()` 写入 httpOnly Cookie；
   - 返回 `{ user: { username, email, token, bio, image } }`。

再顺手看一眼 `app/api/user/route.ts` 的 `GET`：这就是“刷新后恢复登录”的入口。

### 2.4 自查：能否不看笔记回答

- `'use client'` 出现在哪些文件里？为什么登录页需要它？
- JWT 存在哪里？它的 payload 里有什么？密钥从哪里来？
- 为什么接口返回的 user 里有 `token`，但浏览器 JavaScript 读不到 Cookie？
- 如果没有 Cookie，但请求头带了 `Authorization: Token <jwt>`，代码还能识别吗？在哪里？
- `GET /api/user` 返回 401 时，前端会发生什么？

## 3. Day 2–7 路线

| 天 | 主题 | 主要代码 | 动手任务（由我按你的节奏定稿） | 过关标志 |
| --- | --- | --- | --- | --- |
| Day 2 | 发布文章全链路 | `EditorScreen`、`app/api/articles/route.ts`、`lib/articles.ts`、`lib/slug.ts` | 给文章列表增加可选排序参数并接一个 UI 开关（默认行为不变） | `npm test` 通过，新参数有测试 |
| Day 3 | 关系建模与权限 | 7 张表、`articles.ts`、评论/点赞/关注接口 | 新增一条 API 集成测试，覆盖“非作者不能删除”的 403 | 能解释为什么需要唯一索引、为什么手动删关联表 |
| Day 4 | 测试体系 | `tests/`、`e2e/`、`playwright.config.ts`、CI | 读懂并修改一个 Vitest 用例；挑选一个官方 E2E 用例讲清它断言什么 | 能解释 75 通过 / 65 跳过 / 0 失败 |
| Day 5 | 搜索、草稿与安全 | `SearchView`、`EditorScreen`、`lib/http.ts`、`lib/format.ts` | 给关键词搜索加最小长度限制和对应测试 | 知道 `INSTR` 搜索的局限，能说出 FTS5 方案 |
| Day 6 | 部署与运维 | `.env.example`、README 部署章节、CI、Turso | 用 GitHub 登录 Netlify/Turso，配置环境变量并上线 | 线上地址可访问，注册/发文章可用 |
| Day 7 | 模拟面试与包装 | 全部 | 30 分钟白板面试 + 3 分钟演示视频 + 简历定稿 | 10 个问题答出 8 个以上 |

> 部署已在交付阶段实际完成：线上地址 <https://conduit-lidream186.netlify.app>。带练到 Day 6 时会复盘这次部署的真实过程：Vercel 手机号验证收不到短信 → 改用 Netlify；Windows 本地 Netlify 构建因符号链接权限失败 → 让 Netlify 在 Linux 云端构建；Turso 建库后先 `db:seed` 再跑生产冒烟。

## 4. 源码地图（按问题找文件）

| 我想知道…… | 先看这里 |
| --- | --- |
| 某个页面怎么对应 URL？ | `app/**/page.tsx` |
| 某个 API 怎么实现？ | `app/api/**/route.ts` |
| 用户/文章/标签/评论长什么样？ | `lib/db/schema.ts` |
| 登录和 Cookie 怎么工作？ | `lib/auth.ts` |
| 文章列表、筛选、标签怎么查？ | `lib/articles.ts` |
| 为什么评论、点赞是两张表？ | `lib/db/schema.ts` |
| 前端怎么发请求、怎么显示错误？ | `lib/client-api.ts`、`components/ErrorList.tsx` |
| 官方测试依赖哪些选择器？ | `e2e/SELECTORS.md` |
| 哪些测试是真正的行为验收？ | `e2e/*.spec.ts` |

### 必须能讲清的三条链路

1. **登录 / 会话恢复**：登录页 → `AuthProvider.login` → `/api/users/login` → 密码校验 + JWT + Cookie → `/api/user` 恢复会话 → 导航栏状态。
2. **发布文章**：`EditorScreen` → `POST /api/articles` → 鉴权 + 校验 + 唯一 slug + 文章/标签写入 → `router.push` → `ArticleView`。
3. **点赞 / 关注 / Feed**：按钮 → favorite/follow 接口 → 唯一索引 + 幂等写入 → `favorites` / `follows` 表 → 过滤查询 → 分页。

### 必须能解释的三个取舍

- **Cookie vs localStorage**：Cookie + httpOnly 降低 XSS 窃取风险；localStorage 方便 SPA，但可被脚本读取。本项目浏览器用 Cookie，同时兼容 RealWorld 的 Token 请求头。
- **SQLite/Turso vs Postgres**：SQLite 单文件、零运维、适合单区和中小数据量；Netlify/Vercel 等 serverless 平台的临时文件系统不能存本地 SQLite，所以线上用 Turso/libSQL；数据量或并发继续增长时可迁移 Postgres。
- **关键词搜索 vs FTS5**：当前用 `INSTR(lower(...), keyword)` 做子串匹配，简单、可直接用 SQLite，但大数据量下无法利用全文索引；下一步可以建 FTS5 虚表或改用外部搜索引擎。

## 5. 最后自测：这 10 个问题能不看代码答吗？

1. 登录后 Cookie 里有什么？为什么 `document.cookie` 读不到？
2. 一次发文章请求会在数据库里写哪几张表？
3. 为什么点赞和关注表要有唯一索引？
4. 文章列表为什么不返回 `body`？
5. 怎么防止用户 B 删除用户 A 的文章或评论？
6. 文章标题改了以后，旧的 `/article/:slug` URL 会怎样？
7. 为什么 `AuthProvider` 要在浏览器启动时调用 `/api/user`？
8. Vitest 和 Playwright 分别应该测什么？
9. 官方 E2E 的 65 个跳过代表测试失败吗？为什么？
10. 为什么本地 SQLite 不能直接放到 Netlify/Vercel 这类 serverless 平台？Turso 解决了哪一层问题？

答不出来的题目就是接下来要重点补的地方。把 Day 1 的请求记录和三个问题答案发给我，我们就从你观察到的现象开始拆代码。
