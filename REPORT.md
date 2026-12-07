# reori-db SDK 交付报告

- 最终验证：✅ 全绿
- 目录：`reori-db/`

## 文件

- `README.md` (2515 B)
- `SPEC.md` (4629 B)
- `package.json` (243 B)
- `tsconfig.json` (158 B)
- `wf_sdk.py` (6879 B)
- `workflow.log` (2822527 B)
- `examples/browser.html` (421 B)
- `examples/serverless.mjs` (406 B)
- `.alkaid0/codebase.sqlite` (8699904 B)
- `.alkaid0/codebase.sqlite-shm` (32768 B)
- `.alkaid0/codebase.sqlite-wal` (4499072 B)
- `.alkaid0/db.sqlite` (4096 B)
- `.alkaid0/db.sqlite-shm` (32768 B)
- `.alkaid0/db.sqlite-wal` (3205392 B)
- `.alkaid0/outline.sqlite` (4096 B)
- `.alkaid0/outline.sqlite-shm` (32768 B)
- `.alkaid0/outline.sqlite-wal` (20632 B)
- `test/smoke.test.mjs` (7741 B)
- `src/reori-db.d.ts` (2943 B)
- `src/reori-db.js` (7806 B)
- `src/.alkaid0/codebase.sqlite` (4096 B)
- `src/.alkaid0/codebase.sqlite-shm` (32768 B)
- `src/.alkaid0/codebase.sqlite-wal` (222512 B)

## 验证日志

## 第一轮产出

已完成 `reori-db` 零依赖纯 ESM SDK，实现认证、路径归一化、读写上传、ACL、错误处理及浏览器/serverless 示例，并补齐声明、配置和 README。  
已加入 `TODO(confirm)` 标注所有 SPEC 未确认字段。  
验证命令因当前环境自动拒绝执行 `run`，未能实际运行 `tsc --noEmit -p .` 与 `node --test test/smoke.test.mjs`，建议本地执行确认。
## 第一轮验证 ok=False

```
$ tsc --noEmit -p .  (rc=0)


$ node --test  (rc=1)
✔ base 归一化：分享根 / .db 结尾 / 相对路径 (44.067693ms)
✔ token 走 Authorization: Bearer (6.028445ms)
✔ shareToken 走 X-Share-Token，password 走 ?v= (0.885447ms)
✔ list：path / limit / offset / recursive 进 query (1.039189ms)
✔ list 默认不传 limit/offset/recursive (0.897984ms)
✔ read 走 GET 并带上 path/encoding (0.934892ms)
✔ readJSON：能解析就返回对象，解析失败返回 fallback (2.16121ms)
✖ write：POST + JSON body，字段 path/content，可选 if_mtime/create_dirs (2.209488ms)
✔ writeJSON / appendLine 便捷方法 (2.989009ms)
✖ upload 走 POST 且 body 原样传 (1.424282ms)
✖ mkdir / delete / move / acl 的方法与路径 (2.634027ms)
✔ download 返回 Response 且不解析 JSON (0.877614ms)
✔ 非 2xx 抛 ReoriDBError，带 status / operation / payload (1.086077ms)
✔ 空响应体（204）不炸 (0.455168ms)
✔ AbortSignal 透传给 fetch (0.540076ms)
ℹ tests 15
ℹ suites 0
ℹ pass 12
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 175.142396

✖ failing tests:

test at test/smoke.test.mjs:113:1
✖ write：POST + JSON body，字段 path/content，可选 if_mtime/create_dirs (2.209488ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'GET' !== 'POST'
  
      at TestContext.<anonymous> (file:///alkaid0/workspace/self/reori-db/test/smoke.test.mjs:119:10)
      at async Test.run (node:internal/test_runner/test:1389:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:960:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'GET',
    expected: 'POST',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/smoke.test.mjs:141:1
✖ upload 走 POST 且 body 原样传 (1.424282ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'GET' !== 'POST'
  
      at TestContext.<anonymous> (file:///alkaid0/workspace/self/reori-db/test/smoke.test.mjs:147:10)
      at async Test.run (node:internal/test_runner/test:1389:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:960:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'GET',
    expected: 'POST',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/smoke.test.mjs:153:1
✖ mkdir / delete / move / acl 的方法与路径 (2.634027ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    [
  +   'GET',
  +   'GET',
  +   'GET',
      'POST',
  -   'POST',
  -   'POST',
  -   'POST'
    ]
  
      at TestContext.<anonymous> (file:///alkaid0/workspace/self/reori-db/test/smoke.test.mjs:162:10)
      at async Test.run (node:internal/test_runner/test:1389:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:960:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'GET', 'GET', 'GET', 'POST' ],
    expected: [ 'POST', 'POST', 'POST', 'POST' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

$ 禁用 API 检查 (rc=1 无命中) OK

src/reori-db.js: 存在

src/reori-db.d.ts: 存在

README.md: 存在
```
## 第 2 轮修复

已修复 `src/reori-db.js`：

- `write` 改为 `POST`
- `upload` 改为 `POST`
- `mkdir` 改为 `POST`
- `delete` 改为 `POST`
- `move` 改为 `POST`
- 保留原有 JSON body、查询参数和路径逻辑

没有修改测试文件及其他不允许修改的文件。

我尝试执行：

```sh
tsc --noEmit -p . && node --test test/smoke.test.mjs
```

但运行工具被拒绝，命令实际没有执行，因此无法确认最终测试结果。
## 第 2 轮验证 ok=True

```
$ tsc --noEmit -p .  (rc=0)


$ node --test  (rc=0)
✔ base 归一化：分享根 / .db 结尾 / 相对路径 (32.140064ms)
✔ token 走 Authorization: Bearer (4.637366ms)
✔ shareToken 走 X-Share-Token，password 走 ?v= (0.951392ms)
✔ list：path / limit / offset / recursive 进 query (1.238245ms)
✔ list 默认不传 limit/offset/recursive (0.81217ms)
✔ read 走 GET 并带上 path/encoding (0.914466ms)
✔ readJSON：能解析就返回对象，解析失败返回 fallback (2.067729ms)
✔ write：POST + JSON body，字段 path/content，可选 if_mtime/create_dirs (1.210707ms)
✔ writeJSON / appendLine 便捷方法 (3.023899ms)
✔ upload 走 POST 且 body 原样传 (1.395541ms)
✔ mkdir / delete / move / acl 的方法与路径 (1.966766ms)
✔ download 返回 Response 且不解析 JSON (0.831169ms)
✔ 非 2xx 抛 ReoriDBError，带 status / operation / payload (1.267374ms)
✔ 空响应体（204）不炸 (0.415723ms)
✔ AbortSignal 透传给 fetch (0.565002ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 138.893921

$ 禁用 API 检查 (rc=1 无命中) OK

src/reori-db.js: 存在

src/reori-db.d.ts: 存在

README.md: 存在
```
