# DeepSeek 自主改代码 Agent（deepseek-agent）

> 用 **OpenCode 2 CLI**（`@opencode/cli@2.7.0`）+ **DeepSeek** 自主改仓库代码：改完自动过门禁，推到独立分支并开 **Draft PR** 给人审，**绝不直推或合并 `main`**。与站点构建完全解耦，不进 `dist/`，不影响前端。

## 两种触发方式

| 方式 | 怎么用 | 说明 |
|---|---|---|
| **Actions 手动**（推荐） | 仓库 **Actions → deepseek-agent → Run workflow**，填 `task`（必填，自然语言任务）和 `model`（`deepseek-flash` 默认 / `deepseek-v4-pro`） | 只有仓库 owner 能点 |
| **Issue 评论** | 在一个普通 **Issue**（不是 PR）里，由仓库 owner（`@alexander-fisher114514`）评论：`/ds 任务内容` | 机器人评论、PR 评论、非 owner 评论一律忽略；模型固定为 `deepseek-flash` |

建议固定开一个 Issue 当「指令收件箱」，每次在里面评论 `/ds 任务内容` 即可。

一次运行的流程：`checkout → pnpm install → 安装 OpenCode 2 CLI（锁定 2.7.0）→ 解析任务与模型 → opencode run（仅此步注入 DEEPSEEK_API_KEY）→ 独立门禁 pnpm run test / pnpm run check / pnpm run build → 守卫检查并推分支 agent/deepseek-<run_id> + 开 Draft PR → 上传脱敏诊断 artifact（保留 7 天）`。

## 模型与成本量级

| 模型（OpenCode 里写作 `deepseek/<模型>`） | 对应版本 | 特点 | 官方牌价（每 1M tokens，高峰价 / 低谷价） |
|---|---|---|---|
| `deepseek-flash`（**默认**） | DeepSeek-V4.1-Flash-1214 | 支持文本 + 图片；1M 上下文、384K 输出 | 输入缓存未命中 $0.30 / $0.15；输出 $1.20 / $0.60 |
| `deepseek-v4-pro` | DeepSeek-V4-Pro-0813 | 仅文本；更强也更贵 | 输入缓存未命中 $1.32 / $0.66；输出 $3.96 / $1.98 |

- **`deepseek-chat` / `deepseek-reasoner` 已退役**（2026-07-24 停用），旧名 `deepseek-v4-flash` 也已被重定向；白名单只认上面两个当前有效模型。
- 高峰时段为 UTC 周一至周五 01:00–04:00、06:00–10:00（即北京时间 09:00–12:00、14:00–18:00 工作日），其余为低谷价（半价）。
- **成本量级估算**（按官方牌价，非账单承诺）：一次中等任务（多轮工具调用，约 20–60 万输入 tokens、2–6 万输出 tokens）
  - `deepseek-flash`：约 **$0.06–$0.30 / 次**（低谷价减半）；
  - `deepseek-v4-pro`：约 **$0.35–$1.05 / 次**（低谷价减半）。
  - 实际以 DeepSeek 控制台账单为准；本轮接入本身**未触发任何真实收费 API 调用（$0）**。

## 密钥：复用现有 `DEEPSEEK_API_KEY`

- **无需新建 Secret**：直接复用仓库已配置的 Actions Secret **`DEEPSEEK_API_KEY`**（与 `pipeline-assist` 共用；在 **Settings → Secrets and variables → Actions** 管理）。
- 该密钥**只**注入到 `Run OpenCode 2 CLI with DeepSeek` 这一个 step 的 `env`，**不在 job 级 env**，也不写进代码、日志、配置或 PR 正文。
- 若 Secret 缺失：OpenCode step 输出 notice 并优雅跳过（不请求 API、不建分支、不开 PR、exit 0）。

## 安全红线

1. **触发守卫**：仅 `workflow_dispatch`，或「`issue_comment` + 非 PR + 非 bot + 评论人 == 仓库 owner + 评论以 `/ds` 开头」。**不使用 `pull_request_target`**，不在任何 fork PR 上运行。
2. **最小权限**：workflow 只声明 `contents: write`、`pull-requests: write`；`concurrency: deepseek-agent`（不取消进行中）；`timeout-minutes: 30`。
3. **不碰 `main`**：agent 改动一律提交到 `agent/deepseek-${GITHUB_RUN_ID}` 新分支，只开 `--draft` PR，**不自动合并、不直推 main**；无改动时打印 notice 并正常结束。
4. **改动守卫**：若改动命中 `.github/workflows/` 或 `opencode.jsonc`，**拒绝提交与建 PR 并 exit 1**。
5. **`opencode.jsonc` 双重上锁**：`permissions` 拒绝编辑 `.github/workflows/*`、`opencode.jsonc`，拒绝读取 `*.env` / `*.env.*`（仅放行 `*.env.example`），拒绝 `external_directory`；`policies`（`tool.use`，`--auto` 无法绕过）硬拒绝 `git push`、`gh pr create/merge/api`、编辑 workflow/`opencode.jsonc`/`*.env`、`external_directory`、`webfetch`。
6. **独立门禁**：agent 改完后由 workflow 自己再跑 `pnpm run test`、`pnpm run check`、`pnpm run build`（env 与 `deploy-pages.yml` 对齐：Node 24、pnpm 11、`COMMERCIAL_MODE=true`、`SITE_URL`）。
7. **提示词约束**：要求遵循仓库 `AGENTS.md`，不许 commit/push/开 PR、不许改 `.github/workflows/`，遇歧义按最小改动并在回复里列明判断。
8. **诊断脱敏**：诊断 artifact 上传前用 `sed` 擦除 `sk-[A-Za-z0-9_-]{20,}` 形态密钥和 `Bearer` 令牌（若环境有密钥值也会被整段替换），仅保留 7 天。

## 回滚

- **单个任务改坏了**：关掉对应 Draft PR / 删除 `agent/deepseek-<run_id>` 分支即可，`main` 从未被动过。
- **想临时停用**：在 GitHub 上 disable `deepseek-agent` workflow，或提一个普通 PR 删除 `.github/workflows/deepseek-agent.yml`（并可按需删除 `opencode.jsonc`、本文件）。
- **怀疑密钥泄露**：立刻到 DeepSeek 控制台吊销并轮换 API key，然后更新仓库 Secret `DEEPSEEK_API_KEY`（一个 Secret 同时影响 `deepseek-agent` 与 `pipeline-assist`）。诊断 artifact 保留 7 天自动过期。

## 本地校验（改这三个文件后自测）

```bash
# 1) workflow YAML 可解析 + 所有 run 块 bash -n 通过
python3 - <<'PY'
import yaml, subprocess, tempfile
wf = yaml.safe_load(open('.github/workflows/deepseek-agent.yml'))
for i, s in enumerate(wf['jobs']['agent']['steps']):
    if 'run' in s:
        with tempfile.NamedTemporaryFile('w', suffix='.sh', delete=False) as f:
            f.write(s['run'])
        subprocess.run(['bash', '-n', f.name], check=True)
        print('bash -n OK:', s.get('name', i))
PY

# 2) opencode.jsonc 去注释后 JSON 合法
node -e "const s=require('fs').readFileSync('opencode.jsonc','utf8').replace(/^\s*\/\/.*$/gm,''); JSON.parse(s); console.log('JSONC OK')"

# 3) 仓库门禁
pnpm run test && pnpm run test:deepseek && pnpm run check && pnpm run build
node ./scripts/qa-a5.mjs --check-dist
```
