"""reori.cn 分享数据库 —— JS SDK 编写 workflow。

节点：
1. 写：agent 在 reori-db/ 里实现 src/reori-db.js + src/reori-db.d.ts + 文档/示例
2. 验：tsc --noEmit + node --test 契约测试；不过则把错误喂回 agent 修，最多 3 轮
3. 报告：写 reori-db/REPORT.md
"""

import os
import subprocess
import traceback

import dynworkflow as d

SDK = "reori-db"
ROOT = os.path.abspath(SDK)

P_WRITE = """在 `reori-db/` 目录下实现一个零依赖、纯 ESM 的 `reori.cn`「分享数据库」HTTP 客户端 SDK。

## 先读这两份文件（唯一事实来源）

1. `reori-db/SPEC.md` —— 接口事实、认证方式、权限模型、以及**明确未证实的字段**
2. `reori-db/test/smoke.test.mjs` —— 契约测试，**必须全部通过**，不许改测试

## 必交付文件

1. `src/reori-db.js`
   - 纯 JS（不是 TS），ESM，`export { ReoriDB, ReoriDBError, ReoriDBError as default }`
   - 只能用全局 `fetch` / `Headers` / `URL` / `URLSearchParams` / `Response` / `AbortController`
   - **禁止** `require`、`process`、`Buffer`、`fs`、`node:` 前缀 import、任何第三方依赖
2. `src/reori-db.d.ts` —— 手写声明，和实现逐条对应（含所有选项、响应类型、错误类字段）
3. `package.json` —— `type: module`、`main`/`types`/`exports` 指向 `src/reori-db.js` 与 `src/reori-db.d.ts`
4. `tsconfig.json` —— `strict: true`、`noEmit: true`、`allowJs: false`、`lib: ["ES2022", "DOM"]`，保证 `tsc --noEmit -p .` 通过
5. `README.md` —— 安装、构造参数、每个方法一行说明、认证四种方式、安全说明（**只有 ACL 兜底**）、以及「待联调确认」清单
6. `examples/browser.html` 和 `examples/serverless.mjs` —— 两个能直接看懂的用法示例，不用任何 Node API

## 实现要点（测试里都断言了）

- 构造：`new ReoriDB({ base, token, shareToken, password, fetch, headers })`
  - `base` 三种写法都要支持：完整 `.db/` 结尾、分享根 `https://reori.cn/f/<code>`、相对 `./.db/`（用 `globalThis.location?.href` 解析）
  - 归一化后 `url('list')` 必须得到 `<base>.db/list`
- 认证：`token` → `Authorization: Bearer`；`shareToken` → `X-Share-Token`；`password` → query `v`
- 方法：`url` / `info` / `list` / `stat` / `read` / `readJSON` / `download` / `write` / `writeJSON` / `append` / `appendLine` / `upload` / `delete` / `mkdir` / `move` / `acl` / `setAcl` / `request`
  - `list(path, {limit, offset, recursive})`：未传的**不要**塞进 query；`recursive: true` → `recursive=1`
  - `write(path, content, {encoding, ifMtime, createDirs})`：JSON body 用 `path` / `content`，并把 `ifMtime` → `if_mtime`、`createDirs` → `create_dirs`
  - `appendLine(path, line)`：内容自动补 `\\n`
  - `upload(path, body, {overwrite})`：body 原样传给 fetch，`path`/`overwrite` 走 query
  - `move(from, to)`：body `{from, to}`
  - `download`：返回原始 `Response`，不解析
  - 所有请求方法都要能把 `{signal}` 透传给 fetch
- 响应：非 2xx 抛 `ReoriDBError`（`status` / `operation` / `code` / `payload` / `path`）；空 body（204）返回 `null`；其余 JSON 解析后返回
- 路径归一化：统一成以 `/` 开头，根为 `/`；拒绝 `..`、NUL、反斜杠，抛 `TypeError`
- 代码里对「未证实字段」的位置加 `// TODO(confirm):` 注释

## 纪律

- 改完必须自己跑：`cd reori-db && tsc --noEmit -p . && node --test test/smoke.test.mjs`，全绿才算完
- 不要改 `test/smoke.test.mjs`
- 最后用 3 行说明：实现了什么、验证结果、还有哪些待联调"""

P_FIX = """上一轮实现没通过验证，请修复。错误输出如下（截断）：

```
{errors}
```

要求：
- 只改 `reori-db/src/reori-db.js` / `src/reori-db.d.ts` / `package.json` / `tsconfig.json` / `README.md` / `examples/` 下的文件
- **不要改** `test/smoke.test.mjs`（它是契约）
- 修完自己跑 `cd reori-db && tsc --noEmit -p . && node --test test/smoke.test.mjs`，全绿再停"""


def sh(args, timeout=240):
    try:
        r = subprocess.run(
            args, cwd=ROOT, capture_output=True, text=True, timeout=timeout
        )
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except Exception as e:  # noqa: BLE001
        return 1, f"{type(e).__name__}: {e}"


def run_checks():
    """返回 (ok, text)。"""
    parts, ok = [], True

    rc, out = sh(["tsc", "--noEmit", "-p", "."])
    parts.append(f"$ tsc --noEmit -p .  (rc={rc})\n{out.strip()[:4000]}")
    ok = ok and rc == 0

    rc, out = sh(["node", "--test", "test/smoke.test.mjs"])
    parts.append(f"$ node --test  (rc={rc})\n{out.strip()[:6000]}")
    ok = ok and rc == 0

    # 禁止出现 Node 专有 API
    rc, out = sh(["grep", "-nE", r"require\\(|process\\.|Buffer\\.|from ['\\\"]node:", "src/reori-db.js"])
    if rc == 0 and out.strip():
        ok = False
        parts.append("$ 禁用 API 检查 (命中即失败)\n" + out.strip()[:2000])
    else:
        parts.append("$ 禁用 API 检查 (rc=1 无命中) OK")

    for f in ("src/reori-db.js", "src/reori-db.d.ts", "README.md"):
        parts.append(f"{f}: {'存在' if os.path.exists(os.path.join(ROOT, f)) else '缺失'}")
        if not os.path.exists(os.path.join(ROOT, f)):
            ok = False

    return ok, "\n\n".join(parts)


flow = d.Flow("reori-db-sdk")


@flow.node("写 SDK 并验证")
def build() -> d.TaskGenerator:
    res = yield d.Agent(P_WRITE, path=SDK)
    log = [f"## 第一轮产出\n\n{str(res)[:2000]}"]

    ok, rep = run_checks()
    log.append(f"## 第一轮验证 ok={ok}\n\n```\n{rep}\n```")

    for i in range(3):
        if ok:
            break
        res = yield d.Agent(P_FIX.format(errors=rep[:6000]), path=SDK)
        log.append(f"## 第 {i + 2} 轮修复\n\n{str(res)[:1500]}")
        ok, rep = run_checks()
        log.append(f"## 第 {i + 2} 轮验证 ok={ok}\n\n```\n{rep}\n```")

    lines = [
        "# reori-db SDK 交付报告",
        "",
        f"- 最终验证：{'✅ 全绿' if ok else '❌ 仍有失败'}",
        f"- 目录：`{SDK}/`",
        "",
        "## 文件",
        "",
    ]
    for dirpath, _dirs, files in os.walk(ROOT):
        for fn in sorted(files):
            p = os.path.join(dirpath, fn)
            lines.append(f"- `{os.path.relpath(p, ROOT)}` ({os.path.getsize(p)} B)")
    lines += ["", "## 验证日志", "", *log]

    with open(os.path.join(ROOT, "REPORT.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

    return d.Result(
        f"{'PASS' if ok else 'FAIL'}; "
        f"{len([1 for _r, _d, fs in os.walk(ROOT) for _ in fs])} files"
    )


if __name__ == "__main__":
    try:
        flow.run(build())
        print("WORKFLOW OK")
    except Exception:
        traceback.print_exc()
        print("WORKFLOW FAILED")
