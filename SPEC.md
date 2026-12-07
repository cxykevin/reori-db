# reori.cn 分享数据库 API —— 已知事实（写 SDK 的唯一依据）

来源：https://reori.cn/docs 、https://reori.cn/blogs/docs.html （抓取于 2026-12-07，文档版本 1.9.2）

## 性质

不是数据库。是「云文件分享」站点上某个**文件夹分享**里的 `.data/` 目录，通过 HTTP JSON API 读写。
**没有连接串、没有端口、没有驱动、没有 SQL、没有事务。**
运行环境：浏览器 / serverless 前端，只用 `fetch`。

## 地址

```
https://reori.cn/f/<分享码>/.db/<操作>
```
静态页面推荐相对地址（自动跟随当前分享，不用硬编码分享码）：
```js
const DB = new URL('./.db/', location.href);
fetch(new URL('list', DB));
```
路径含 `.data` 段直接访问 → `403`，只能走 API。

## 认证（四选一）

| 身份 | 方式 |
|---|---|
| 分享所有者 | 浏览器已登录 cookie，无需令牌 |
| 轻量账号 | `Authorization: Bearer <token>` 或 `X-DB-Token: <token>` |
| 匿名 | 不带头，按 `.data/.acl.json` 的 `visitor` 判定 |
| 密码分享 | `?t=<访问令牌>` 或 `X-Share-Token`；或 `?v=<分享密码>` |

## 通用参数

| 名称 | 位置 | 说明 |
|---|---|---|
| `path` | query 或 JSON | 相对 `.data/` 的路径，空 = 根 |
| `encoding` | query 或 JSON | 默认自动识别 UTF-8 / UTF-8 BOM / GB18030；写入可传 `base64` |
| `recursive` | query | `1` = 递归，最深 8 层 |
| `limit` | query | 分页，最大 1000 |
| `offset` | query | 偏移 |
| `overwrite` | query | `1` 才允许覆盖同名文件 |
| `if_mtime` | JSON | 乐观锁，mtime 不一致返回 `409` |
| `create_dirs` | JSON | 默认 `true`；`false` 时父目录不存在返回 `409` |

路径安全：拒绝绝对路径、`..`、NUL、冒号、反斜杠逃逸；服务端二次校验。

## 接口

| 操作 | 方法与路径 | 说明 |
|---|---|---|
| info | `GET /.db/info` | 状态、空间用量、限制、接口列表 |
| list | `GET /.db/list` | 列目录 |
| stat | `GET /.db/stat` | 单文件/目录元信息 |
| read | `GET /.db/read` | JSON 返回文本内容 |
| download | `GET /.db/download` | 原始文件，支持 `Range`(206 + `Content-Range`)、`inline=1`；唯一非 JSON 响应 |
| write | `POST /.db/write` | 整体写入文本或 base64 |
| append | `POST /.db/append` | 末尾追加，并发追加不互相覆盖 |
| upload | `POST /.db/upload` | 原始字节，raw body 或 multipart |
| delete | `POST /.db/delete` | 删除文件或目录 |
| mkdir | `POST /.db/mkdir` | 新建目录 |
| move | `POST /.db/move` | 移动/重命名 |
| acl | `GET / POST /.db/acl` | 读/改权限；body `{"roles":[…],"rules":[…]}` |

`acl`：只有管理员（含所有者）可 POST；规则存 `.data/.acl.json`；`id` 小写字母开头、2–24 位。

## 响应

- 除 `download` 外全部 JSON
- 响应头：`Access-Control-Allow-Origin: *`、`Cache-Control: no-store`
- 跨域 OPTIONS 预检由浏览器自动处理

## 权限模型 `.acl.json`

- `roles[]`：`id` / `name` / `level`(`none`|`r`|`rw`) / `append` / `ops` / `read_scopes` / `write_scopes` / `order`
- `visitor`：未登录配置，不是普通身份组
- 读写范围：逗号分隔正则，路径以 `/` 开头，**整串匹配**
- 变量：`{userid}` `{user}` `{username}` `{role}`
- `!` 开头是黑名单，先黑后白，都没命中默认拒绝
- 空范围 = 该方向不限制

安全要点：`Access-Control-Allow-Origin: *` 意味着**任何站点都能带着你的 token 发请求**，token 不能放前端；前端场景只能靠 ACL 的 scope 收窄。

## 文档没给出的（禁止编造）

- `write` / `append` 的**内容字段名**（推测 `content`，未证实）
- 各接口的响应 JSON 具体结构
- 账号注册 / 登录 / 刷新令牌的路径与字段（原文截断）
- `stat` / `delete` / `mkdir` / `move` 的具体 body 字段

→ 这些位置必须**可配置并容错**，README 里标注「待联调确认」。

## 产品要求（本次交付）

1. 纯 ESM 的 `src/reori-db.js`，零依赖，只用 `fetch`（浏览器 / serverless / Deno / Bun 均可）
2. 手写 `src/reori-db.d.ts`（不用 tsc 生成，保证 d.ts 先于实现可读）
3. 错误类型：`ReoriDBError`（含 `status` / `code` / `payload` / `path`），409 冲突单独可识别
4. 支持三种 base：绝对站点地址 + 分享码、相对 `./.db/`、直接传完整 base URL
5. 所有 JSON 接口返回解析后的对象；`download` 返回 `Response`
6. `readJSON` / `writeJSON` / `appendLine` 便捷方法
7. `examples/` 下给 2 个可跑示例（html 页面 + serverless function 片段，不用 Node API）
