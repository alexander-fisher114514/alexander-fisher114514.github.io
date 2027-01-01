# DeepSeek API 管道辅助（pipeline-assist）

> 独立于站点构建的**后台草稿工**：只给人手审阅用，不进前端、不进 `dist/`、不自动合并。

## 用途与边界

- **只做数据管道 / 查找辅助草稿**：多源字段映射草稿、重复模型 / 工具名初筛、中文摘要与标签候选。
- **绝不进前端**：`src/pages/`、`src/components/`、`public/`、`data/` 与站点构建一律不引用本脚本；`deploy-pages.yml`（`deploy-github-pages`）一行未改，站点构建不依赖它。
- **AI 产出只是草稿**：必须人工核验来源后再决定是否入库；产物只落在 Actions Artifact 或独立分支的 `pipeline-out/`。
- **不发隐私数据**：输入只放公开评测元数据 / 公开页面摘录 / 公开工具名，别放个人信息、账号数据、小窝内容。

## 密钥（由老板本人填写）

1. 打开仓库 **Settings → Secrets and variables → Actions**。
2. 在 **Secrets** 新建 Repository secret，名字固定为 **`DEEPSEEK_API_KEY`**，值填你的 DeepSeek API key。
3. 未配置时工作流会输出一条 notice 提示，脚本打印脱敏 WARN 后优雅跳过（exit 0、不发起任何请求、不开 PR）。
4. 密钥只存在于这个 Secret 里：不进代码、仓库文件、日志、测试、PR 正文。CI 测试全部 mock，`$0`、不用真密钥。

## 手动触发

工作流：`.github/workflows/pipeline-assist.yml`（名字 `pipeline-assist`，仅 `workflow_dispatch`，**不挂在 push 上**）。

仓库 **Actions → pipeline-assist → Run workflow**，填写：

| 输入 | 说明 |
|---|---|
| `input_file` | JSON 任务清单路径（必填），数组：`[{"id":"t1","prompt":"...","system":"可选"}]`（`id` 唯一、`prompt` 非空） |
| `model` | 默认 `deepseek-flash`；可改 `deepseek-chat` / `deepseek-reasoner` 等 |
| `mode` | `open-pr`（默认）或 `artifact-only` |
| `branch_name` | 仅 `open-pr` 用；留空自动生成 `pipeline/deepseek-assist-<run_id>`，禁止 `main` / `master` |
| `pr_title` | 仅 `open-pr` 用的 PR 标题 |

两种模式：

- **`artifact-only`**：只把结果 JSON 上传为 Actions Artifact（保留 **14 天**），不动仓库。
- **`open-pr`**：当结果有效（`status` 为 `ok` 或 `partial`）时，新建独立分支、提交 `pipeline-out/deepseek-assist-result.json`、用 `gh pr create` 开独立 PR，**绝不直推 `main`、绝不自动合并**。结果无效（`skipped` / `error`）时只留 Artifact，不开 PR。
- 两种模式都始终上传 Artifact（`deepseek-assist-result`）。

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `DEEPSEEK_API_KEY` | 空 | **唯一**密钥入口；缺失即优雅跳过（exit 0） |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | OpenAI 兼容接口，请求 `POST <base>/chat/completions` |
| `DEEPSEEK_MODEL` | `deepseek-flash` | 运行时覆盖模型 |
| `DEEPSEEK_TIMEOUT_MS` | `60000` | 单次请求超时（毫秒），超时降级为 `timeout`，不重试 |
| `DEEPSEEK_MAX_REQUESTS` | 不设（`null`） | 可选：本次运行最多 HTTP 请求数（含重试），超出的任务标 `max_requests_reached` |
| `DEEPSEEK_MAX_TOKENS` | 不设（`null`） | 可选：请求体附带 `max_tokens`；不设则不传，不硬写死上限 |
| `DEEPSEEK_RETRY_BASE_MS` | `1000` | 可选：429/5xx 那一次重试前的退避基数（指数退避，封顶 8s） |

## 本地运行与测试

```bash
# 试跑校验（不发请求、不写文件）
node scripts/pipeline/deepseek-assist.mjs --input tasks.json --dry-run

# 真实运行（需要自己环境里有 DEEPSEEK_API_KEY；不设则优雅跳过）
node scripts/pipeline/deepseek-assist.mjs --input tasks.json --output pipeline-out/deepseek-assist-result.json

# 单测（全 mock，无网络、无真密钥）
pnpm run test:deepseek   # 等价于 node --test scripts/pipeline/deepseek-assist.test.mjs
```

CLI 参数：`--input <path>`（必填）、`--output <path>`（默认 `pipeline-out/deepseek-assist-result.json`）、`--dry-run`、`--strict`、`--help`。

## 脱敏与降级原则

- **日志严格脱敏**：屏幕/日志只输出 `run_id`、`model`、`calls`、`prompt_tokens`、`completion_tokens`、`status`、`duration_ms` 七个字段；绝不打印 `Authorization`、API key、原始 headers、提示词、请求体或响应错误体。结果文件里的模型输出也过 `redact()`（`sk-…`、`Bearer …`、密钥值统一替换为 `[REDACTED]`）。
- **失败降级**：无 Key → `status: "skipped"`（`reason: "missing_api_key"`）；401 / 402 / 429 / 5xx / 超时 / 网络错误 → 对应任务记 `status: "error"` 与错误码（`http_401`、`http_402`、`http_429`、`http_500`、`timeout`、`network_error`），重叠状态 `partial` / `error` / `skipped`。默认 **exit 0**；加 `--strict` 时非 `ok` 才 exit 1；参数/输入校验错误 exit 2。
- **重试有界**：只对 `429` 与 `5xx` 退避重试 **1 次**；`400/401/402` 与其他 4xx 不重试；401/402 后剩余任务记 `skipped`（`aborted_after_http_401/402`）。
- **不破坏现有文件**：结果原子写入（临时文件 + rename）；若本次失败（`skipped`/`error`）但目标路径已有有效的 `ok`/`partial` 结果，原文件保持不动，失败元信息改写到同目录 `*.error.json` 旁路文件。
- **结果结构**：`run_id / model / status / reason / dry_run / started_at / duration_ms / calls / tasks_total / tasks_ok / prompt_tokens / completion_tokens / limits / base_url_host / results[]`，`results[]` 含 `id / status / content / usage / attempts / duration_ms / error`。不存提示词、不存密钥、不存原始错误体。
