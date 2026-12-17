# 面试拷打手册

用法：先不看答案，每题用 60–90 秒回答；答完再对照“答题骨架”。带 ★ 的是最容易被追问的点。

## 1. 三分钟项目介绍（照着讲两遍，再改成自己的话）

> Conduit 是一个按 RealWorld 官方规范实现的技术写作社区。用户可以注册登录、发布带标签的文章、评论、点赞、关注作者，并在首页切换全局 Feed 和自己关注的人的 Feed。  
> 技术栈是 Next.js App Router + TypeScript，数据库访问用 Drizzle ORM，本地是 SQLite，线上准备接 Turso；测试用 Vitest 和官方 RealWorld Playwright E2E 套件。  
> 我做了几个比较关键的设计：第一，鉴权用 JWT 放在 httpOnly Cookie 里，浏览器脚本读不到，同时 API 也兼容 RealWorld 规定的 Token 请求头；第二，点赞和关注用唯一索引加幂等写入，避免重复数据；第三，文章列表接口按规范不返回正文，分页、标签、作者、点赞筛选都在服务端做。  
> 目前本地验收结果是类型检查通过、15 个 Vitest 测试通过，官方 E2E 75 个用例通过、0 失败，65 个跳过的都是 fullstack 模式下不适用的 SPA/外部 API 用例；线上已部署到 Netlify + Turso，并通过生产冒烟验证。

追问时的落点：不要只背技术名，要能说出“为什么”和“哪里验证”。

## 2. 项目与架构

**Q1：为什么前后端放在一个 Next.js 项目里？**

- 这是一个单人在一周内交付的项目，单服务减少部署和联调成本：同一个仓库、同一个域名、同一套类型。
- Cookie 是同源自动携带，不需要处理跨域 CORS。
- 如果团队规模上来、需要独立扩容，可以把 Route Handlers 拆成独立后端，前端只保留 API 客户端。

**Q2：讲一下从登录按钮到页面变成已登录状态的完整链路。**

- `app/login/page.tsx` 收集表单 → `AuthProvider.login()` 发 `POST /api/users/login`。
- `app/api/users/login/route.ts` 校验参数、按邮箱查用户、`bcrypt.compare` 校验密码、`signToken` 签发 JWT、`setSessionCookie` 写 Cookie。
- 前端 `setUser` 更新 Context，导航栏读到用户，显示个人主页链接。
- 刷新页面时 `AuthProvider` 调 `GET /api/user`，服务端从 Cookie 验证 JWT 并查用户，恢复会话。

**Q3：为什么用 App Router 的客户端组件，不是全 SSR？**

- 页面交互多（点赞、关注、评论、草稿、分页切换），客户端组件直接管理这些状态更自然。
- 认证态来自 Cookie，客户端用 Context + `/api/user` 恢复会话，避免在每个页面重复写服务端取数逻辑。
- 代价是首屏会先渲染加载态，再发请求；如果要优化 SEO/首屏，可以把文章详情/列表改成 Server Component 直连数据库。这是可改进点。

## 3. 鉴权与安全

**Q4 ★：JWT 放哪里？为什么不放 localStorage？**

- 本项目浏览器端放在 httpOnly Cookie，脚本不能通过 `document.cookie` 读取，降低 XSS 窃取风险。
- 同时 `SameSite=Lax`，跨站 POST/PUT/DELETE 默认不携带 Cookie，降低 CSRF 风险。
- API 端兼容 `Authorization: Token <jwt>`，为了符合 RealWorld 的 API 约定并方便自动化测试。
- HTTP 下的 localhost 不能设 Secure；HTTPS 下会自动设 Secure。生产环境的 JWT 密钥必须通过 `JWT_SECRET` 注入。

**Q5：JWT 里有什么？过期了怎么办？能不能主动失效？**

- payload 有用户 ID、类型、签发时间、过期时间；签名算法 HS256。
- 过期或被篡改时，客户端收到 401，`AuthProvider` 把状态设为未登录，界面显示 Sign in。
- 局限：JWT 是无状态的，服务端没有黑名单，已泄露的 token 在过期前仍有效；做法是短期过期 + 刷新 token 或加黑名单。当前演示项目过期时间为 7 天。

**Q6 ★：怎么防止 B 用户删除 A 用户的文章或评论？**

- 先鉴权：401 区分“没登录”，403 区分“登录了但没权限”。
- 写操作先查数据库中的 `authorId`，和当前用户 ID 比较；不一致返回 403。
- 前端隐藏 Edit/Delete 按钮只是体验，不能当安全边界。
- 有 Vitest 和官方 E2E 覆盖“非作者看不到编辑按钮”等路径；接口代码里也做了后端校验。

**Q7：密码怎么存的？**

- 使用 bcrypt 哈希，带随机盐，数据库只存 hash；登录用 `bcrypt.compare`。
- 不存明文、不返回 hash。更新密码要求 8–64 位，空值或过短返回 422。
- 局限：没有找回密码、邮箱验证、登录限流；这些是下一步。

**Q8：XSS、CSRF、SQL 注入分别怎么防？**

- XSS：React 默认转义文本；没有用 `dangerouslySetInnerHTML`；文章正文按段落渲染成文本。头像 URL 有协议白名单，`javascript:` 等回退默认头像。项目没有跑官方 fullstack 模式下的 XSS 专用用例，不能声称“通过官方 XSS 测试”。
- CSRF：Cookie 设置 `SameSite=Lax`，状态变更接口都是 POST/PUT/DELETE；没有额外 CSRF token，更高安全要求时应加。
- SQL 注入：查询使用 Drizzle ORM 和 `sql` 模板的参数绑定，不拼接用户输入。

## 4. 数据库与数据建模

**Q9 ★：一共几张表？关系是什么？**

- 7 张：`users`、`follows`、`articles`、`tags`、`article_tags`、`comments`、`favorites`。
- 用户—用户：`follows` 自关联，复合唯一键 `(follower_id, following_id)`。
- 用户—文章：一对多；文章—标签：多对多（`article_tags` 中间表）。
- 文章—评论：一对多；用户—文章点赞：多对多（`favorites`）。

**Q10 ★：为什么关注、点赞要唯一索引？**

- 用户可能重复点击或重放请求；唯一索引在数据库层面保证不会出现重复关系。
- 接口使用 `ON CONFLICT DO NOTHING`（Drizzle 的 `onConflictDoNothing`）做幂等写入，重复操作不报错、不增加计数。
- 点赞数通过 `count(*)` 统计 `favorites` 行，不单独维护可能在并发下不一致的计数列。

**Q11：文章 slug 怎么生成？标题重复怎么办？**

- 标题转小写、去重音、非字母数字转 `-`，限制长度；纯中文会退化为 `article`。
- 生成前检查 slug 是否已存在；重复时依次尝试 `-2`、`-3`……。
- 更新标题时若标题变化，会生成新 slug；旧 slug 不再可用。slug 是 URL 标识，不是永久主键。

**Q12：分页怎么实现？为什么接口返回 `articlesCount`？**

- 使用 `limit` / `offset`，默认 API 20 条，前端每页 10 条。
- 查询总数用于计算总页数和渲染分页；总数与当前页数据分开查。
- 数据量很大时 offset 深分页会变慢，可以改为基于 `(created_at, id)` 的游标分页。

## 5. 功能、查询与性能

**Q13 ★：为什么文章列表不返回 `body`？**

- 遵循 RealWorld 2024 规范：列表只返回摘要，减少响应体，避免用户没点开的文章正文占用带宽。
- 代码里列表查询只选 9 个字段，正文只在单篇详情接口返回。
- 注意：关键词搜索需要匹配正文，所以数据库仍要查 `body`，只是不返回给客户端。

**Q14：文章列表查询会 N+1 吗？**

- 不会按文章逐条查。一次列表请求固定几类查询：当前用户鉴权、文章列表、总数、当前页文章的标签（一次 `IN` 查询）。
- 点赞数、是否点赞、是否关注作者用相关子查询在 SQL 中完成。
- 仍可优化：当前用户鉴权每请求查一次库；可以把用户信息缓存到 JWT claims，但要注意信息过期问题。

**Q15：搜索怎么做的？有什么局限？**

- 后端 `GET /api/articles?search=...`，用 `instr(lower(title/description/body), 关键词)` 做子串匹配。
- 优点：实现简单，中文/英文子串都能匹配，参数化绑定，无需额外服务。
- 局限：没有全文索引，数据量大时扫描成本高；不能做相关度排序、分词、高亮。下一步可用 SQLite FTS5 或 Meilisearch。

**Q16：草稿自动保存怎么做的？有哪些边界？**

- 新建文章时监听标题/摘要/正文/标签，450ms 防抖后写入 localStorage；刷新后从 localStorage 恢复；发布成功或手动丢弃时清除；每次保存显示时间。
- 边界：只在本机当前浏览器生效，不能跨设备；没有冲突合并；编辑已有文章时不使用草稿。

## 6. 测试与调试

**Q17 ★：为什么既写 Vitest 又跑 Playwright？**

- Vitest：单元测试（slug、工具函数、错误信息映射）和 API 集成测试（注册、校验、重复用户名、登录、列表结构、标签筛选、点赞）。
- Playwright：官方 RealWorld E2E，从真实浏览器走用户流程，验证页面、Cookie 会话、路由、分页、评论等；它能发现单测发现不了的“UI 选择器/交互/导航”问题。
- 分工：快的测逻辑，慢的测端到端契约。

**Q18 ★：官方 E2E 为什么有 65 个跳过？测试是不是不完整？**

- 官方套件在 `TEST_MODE=fullstack` 下运行，会按设计跳过只在 SPA + localStorage + 外部演示 API 场景才成立的用例（例如拦截 `api.realworld.show`、伪造 localStorage token、直接调外部 API 做 XSS 注入）。
- 跳过不是失败，也不代表我们把测试改绿；`e2e/` 是原样副本。
- 我们额外用自己的 Vitest 覆盖核心 API 逻辑；当然，要更完整可以再跑官方 Hurl/Bruno API 套件并补 SPA 场景。

**Q19：接官方测试时遇到的最真实问题是什么？**

- 页脚、导航、评论区重复出现相同 `href` 的元素，Playwright 严格模式报“多个匹配” → 按选择器契约调整页面结构。
- 登出时认证状态先变为未登录，被 Settings 的 effect 重定向到 `/login`，`waitForURL('/')` 失败 → 加 `loggingOut` 标志，避免登出过程触发受保护页重定向。
- 分页/标签切换时页面重置与 URL 参数不同步 → 用 URL 作为筛选项和页码的唯一来源，请求随参数变化。

**Q20：CI 里做了什么？**

- GitHub Actions 在 Ubuntu + Node 24 上执行：`npm ci` → `npm run typecheck` → `npm test` → 安装 Chromium → `npm run build` → 准备干净的 E2E 数据库 → 跑官方 E2E。
- 失败时上传 Playwright 报告和截图，方便定位。

## 7. 部署与扩展

**Q21 ★：为什么线上不能用本地 SQLite？Turso 解决什么？**

- Netlify/Vercel 这类 serverless 平台的实例文件系统是临时且不同实例不共享的，本地 `data/conduit.db` 不能作为持久化存储。
- Turso 提供 libSQL（SQLite 兼容）远程数据库，保留 SQLite 的使用方式和 SQL 语法，同时解决跨实例共享与持久化。
- 环境变量用 `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`，本地仍可继续用文件数据库；代码通过 `@libsql/client` 统一访问。
- 实际部署用的是 **Netlify + Turso**：GitHub `main` 推送后由 Netlify 云端构建并部署，Turso 库在 `aws-ap-northeast-1`。当前库已建表并写入种子数据；首次请求有自动建表/种子兜底，但生产应改成显式 migration 并关闭自动种子。
- 补充真实经历：最初尝试 Vercel，但新账号登录被手机号验证卡住（收不到短信验证码）；本机 Windows 上执行 Netlify 本地构建又遇到 Next standalone 符号链接的 EPERM，改成 Netlify 连接 GitHub 后在 Linux 云端构建成功。这些是部署链路问题，不是业务代码问题。

**Q22：如果用户涨到 10 万，瓶颈会在哪里？**

- 先量化：读写比例、写入 QPS、列表查询频率、数据库延迟。
- 读多写少：加索引、缓存热门列表/标签、分页游标化、考虑只读副本。
- 写多：SQLite/Turso 单写者模型可能不够，迁移 Postgres；热点计数独立表/缓存；加限流。
- 搜索换 FTS5/ES；图片接对象存储；异步任务（摘要、通知）出队列。

## 8. 短板与反思

**Q23：这个项目最大的不足是什么？**

- 没有邮箱验证、找回密码、登录限流、刷新 token；JWT 无法主动失效。
- 运行时自动建表和种子适合 demo，不适合严格生产变更管理。
- 搜索是子串匹配，没有全文索引。
- 官方 Hurl/Bruno API 套件没纳入 CI；部分安全用例在 fullstack 模式被跳过。
- 可以补：Drizzle migration、rate limit、CSRF token、对象存储头像、编辑草稿恢复、FTS5。

**Q24：AI 在你的开发过程中起了什么作用？**

- 诚实回答：把 AI 当结对编程/代码审查工具，用它加速初版、测试和排障；但需要自己跑通、读代码、做取舍、修问题。
- 能具体说出至少一个自己排查并修复的点、一个自己做的改动、一个自己想到的改进。
- 不要声称“完全手写”或“全靠 AI”；面试官会顺着追问细节。

## 9. 现场白板题（提前练）

1. 画出浏览器 → Next.js → Drizzle → SQLite 的登录请求时序。
2. 7 张表关系图，标出主键、唯一索引、外键。
3. 写一条 SQL：查当前用户关注的人的文章，按时间倒序分页。
4. 设计一个“收藏夹”功能的表和 API，要求不重复收藏、可以取消。
