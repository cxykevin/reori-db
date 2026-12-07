# reori-db

零依赖、纯 ESM 的 reori.cn 分享数据库 HTTP 客户端，适用于浏览器、serverless、Deno 与 Bun。

## 安装

```sh
npm install reori-db
```
也可以直接导入 `src/reori-db.js`。

## 构造

```js
import { ReoriDB } from 'reori-db';
const db = new ReoriDB({
  base: 'https://reori.cn/f/abc123/.db/',
  token: 'optional-token',
});
```

`base` 支持完整 `.db/` 地址、分享根 `https://reori.cn/f/<code>`，以及浏览器中的相对 `./.db/`。可传 `shareToken`、`password`、自定义 `headers` 和 `fetch`。

## 方法

- `url(operation, params)`：生成接口地址。
- `info(options)`：获取分享状态与接口信息。
- `list(path, options)`：列目录，支持分页与递归。
- `stat(path, options)`：获取文件或目录元信息。
- `read(path, options)`：读取文本 JSON 响应。
- `readJSON(path, options)`：读取并解析 JSON，失败返回 fallback。
- `download(path, options)`：下载并返回原始 `Response`。
- `write(path, content, options)`：整体写入文本。
- `writeJSON(path, value, options)`：序列化后写入。
- `append(path, content, options)`：追加文本。
- `appendLine(path, line, options)`：追加一行并自动换行。
- `upload(path, body, options)`：原样上传二进制或文本 body。
- `delete(path, options)`：删除文件或目录。
- `mkdir(path, options)`：创建目录。
- `move(from, to, options)`：移动或重命名。
- `acl(options)`：读取 ACL。
- `setAcl(value, options)`：提交 ACL。
- `request(operation, options)`：发送底层请求。

## 认证

四种方式：已登录浏览器 cookie（无需令牌）、`token`（Authorization Bearer）、`shareToken`（`X-Share-Token`）、`password`（query `v`）。文档也描述了 `X-DB-Token` 与 query `t`，但本 SDK 不会默认发送它们，避免隐式凭证泄露。

## 安全说明

`Access-Control-Allow-Origin: *` 意味着任何站点都可能带着 token 请求；不要把账号 token 放进前端代码。前端场景只有 ACL 兜底：务必用 ACL scope 收窄权限，不能把 CORS 当作安全边界。

## 待联调确认

- `write` / `append` 的内容字段名（当前按文档推测使用 `content`）。
- 各接口响应 JSON 的具体结构。
- `stat`、`delete`、`mkdir` 的具体 body 字段是否需改为 JSON body（当前兼容采用 query path）。
- 账号注册、登录、刷新令牌的路径与字段。
- `move` body 字段及 `acl` 结构的最终服务端约定。
