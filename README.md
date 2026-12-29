# Triss-Tools — Astro pSEO Templates (#246)

Static Astro 5 site for **Triss-Tools** overseas pSEO pages, upgraded to template spec **#246**: three template families (C / B / A), a shared compliance contract, and an automated verification suite. Raw `seo_data` v1 field names are never guessed — the mapping boundary stays inside `src/lib/seo-data-adapter.ts`.

## Visual Identity

- Theme: 黑白远峰 (dark monochrome). Tokens and subset fonts in `src/styles/tokens.css` and `public/baifeng/`
- Page styles: `src/styles/global.css`
- Model comparison components: `ModelRadar`, `CompareCards`, `BottomSheet`, `ModelCompare` (preview with sample data at `/design/model-compare/`, noindex; tests: `pnpm run test:radar`)
- Brand: `Triss-Tools`

## Template Families & Routes

### Template C — LLM API pricing (priority 1)

| Route | File | What it is |
| --- | --- | --- |
| `/pricing/llm-api/` | `src/pages/pricing/llm-api.astro` | Master pricing table across providers: dependency-free sortable columns (inline `<script is:inline>`, `data-sortable-table`) plus a native-JS token-cost calculator (`data-cost-calculator`: input/output tokens + calls per month → monthly and per-call cost). No external libraries, no popups. |
| `/pricing/<provider>/` | `src/pages/pricing/[slug].astro` + `src/components/templates/ProviderPricingTemplate.astro` | Provider detail pages for 9 providers (OpenAI, Anthropic, Google Gemini, DeepSeek, Mistral, xAI, Groq, Cohere, Together AI). Each model row carries `source_url` + `checked_at`; every row is marked `isSkeletonPreview: true` with `noindex, nofollow` until real data is bound. |
| `/pricing/` | `src/pages/pricing/index.astro` | Pricing hub: link to the master table, provider grid, legacy tier list. |
| weekly script | `scripts/weekly-price-diff.mjs` | Compares two price snapshots (`price-snapshot-v1`) and pushes a short change summary to ntfy. |

Legacy `/pricing/skeleton-pricing-sample/` (tier cards + comparison matrix) is kept and upgraded to the #246 contract.

### Template B — Alternatives (priority 2)

| Route | File | What it is |
| --- | --- | --- |
| `/alternatives/<tool>/` | `src/pages/alternatives/[slug].astro` | 5–10 alternatives per page; **every item carries a `missing` field** (gap / absent capability). Items are sorted verified-first, untested ones explicitly labelled `Unverified / Pending Test`; verified ones carry `Verified / 实测`. |
| `/alternatives/` | `src/pages/alternatives/index.astro` | Hub listing published and reserved slots from `data/batch-plan.json`. |

Skeleton pages: `openai`, `jasper` (fixtures in `src/lib/template-fixtures.ts`). Batch interface reserves 18 entries (target 15–20).

### Template A — Compare (priority 3)

| Route | File | What it is |
| --- | --- | --- |
| `/compare/<a-vs-b>/` | `src/pages/compare/[slug].astro` | Canonical slug is alphabetical (`a-vs-b`). Page renders exactly once each: Verdict, price table, feature matrix, China availability, Who it's for, FAQ (5). |
| `/compare/<b-vs-a>/` | `src/pages/compare/[slug].astro` (`mode: 'redirect'`) + `src/components/RedirectPage.astro` | Reverse order emits a redirect page: `meta refresh`, `rel=canonical` to the alphabetical URL, `noindex`, `data-redirect-status="301"`. |
| `/compare/` | `src/pages/compare/index.astro` | Hub listing published and reserved compare slugs. |

Canonical slug helpers live in `src/lib/compare.ts` (`canonicalCompareSlug`, `isCanonicalCompareSlug`, `reverseCompareSlug`).

**301 output.** `astro.config.mjs` registers a `compareRedirectManifest()` integration that runs on `astro:build:done` and writes, from the published compare slugs in `data/batch-plan.json`:

- `dist/_redirects` — one line per reverse slug: `/compare/claude-vs-chatgpt/ /compare/chatgpt-vs-claude/ 301`
- `dist/redirects.json` — `{ generatedAt, rules: [{ from, to, status: 301 }] }`

The static reverse pages stay in place as a fallback for hosts that do not read `_redirects`; the sitemap filter in `astro.config.mjs` excludes every reverse path so only canonical URLs are indexed.

Skeleton pages: `chatgpt-vs-claude`, `claude-vs-gemini` (with reverse redirect pages `claude-vs-chatgpt`, `gemini-vs-claude`). Batch interface reserves 25 entries (target 20–30).

### Legacy archetypes (kept, upgraded to #246)

- `/rankings/<slug>/` + `/rankings/` — leaderboard with comparison matrix, summary slot, FAQ, internal links, budgeted affiliate slots.
- `/pricing/skeleton-pricing-sample/` — pricing tier breakdown.

## Universal Rules (#246) — enforced in components and in `scripts/verify-compliance.mjs`

1. **Provenance & freshness.** Every numeric / price / metric structure carries `source_url` + `checked_at`. `src/lib/freshness.ts` marks anything older than 30 days as **Needs Review / 待复核** (`data-freshness="needs-review"`); `--check-dist` prints a warning for each stale page or cell instead of silently passing it. Preview samples are fresh (checked yesterday) except Cohere, which is deliberately stale to exercise the review path and produce the two expected warnings.
2. **Per-page required elements.** H1 (exactly one), ~160-character summary (120–220 chars, `data-page-summary`), a core comparison / parameter table, FAQ 3–5 items matching the `FAQPage` JSON-LD `mainEntity` count, JSON-LD (`Organization`, `WebSite`, `BreadcrumbList`, page-type schema), breadcrumbs (`<nav class="breadcrumbs">` + `BreadcrumbList`), 4–6 internal links, and an updated date (`data-updated-at`). `--check-dist` asserts each item on every template page.
3. **Affiliate compliance.** At most 3 affiliate buttons per page (`MAX_AFFILIATE_SLOTS_PER_PAGE`; `planAffiliateBudget()` caps and truncates, extra refs become `capped`), zero popups (no `alert`/`confirm`/`prompt`/`window.open`), every affiliate link `rel="sponsored nofollow noopener noreferrer"`, and a top-of-page **推广 / Sponsored Disclosure** block. Pages with no affiliate refs list entries neutrally and ordering never depends on commission.
4. **Forbidden words.** `src/lib/content-guard.ts` blocks absolutist claims (`best`, `#1`, `top-rated`, `100%`, `guaranteed`, `绝对`, `第一`, `最好`, `最强`, `唯一`, `完美`, `永久`, …) and piracy terms (`crack`, `keygen`, `pirated`, `破解`, `注册机`, …). It runs twice: as a guard on sample data (`assertCleanRecord`) and as a scan of every built page's visible text, titles and meta descriptions.

## Repository Layout

```
src/lib/contracts.ts          Constants, budget planner, ViewModels for every archetype
src/lib/freshness.ts          30-day freshness rule + provenance assertion
src/lib/content-guard.ts      Forbidden-word rules + guards
src/lib/compare.ts            Canonical alphabetical compare slugs
src/lib/page-contract.ts      Page-level contract assertions (used by data guards)
src/lib/schema.ts             JSON-LD builders (organization, website, breadcrumb, FAQ, per-archetype)
src/lib/pricing-data.ts       Template C provider/model fixtures (9 providers, 2 models each)
src/lib/template-fixtures.ts  Template B + A fixtures
src/lib/skeleton-fixtures.ts  Legacy ranking / pricing fixtures
src/lib/batch-plan.ts         Batch plan loader + capacity checks
src/lib/seo-data-adapter.ts   THE ONLY place where raw seo_data v1 fields may be mapped
src/components/               AffiliateSlot, SponsoredDisclosure, FreshnessBadge, ProvenanceLine,
                              FaqSection, RelatedLinks, Breadcrumbs, EditorialMetaBar,
                              InternalLinkRail, RedirectPage, templates/ProviderPricingTemplate
src/layouts/MagazineLayout.astro
data/batch-plan.json          Batch interface: 9 providers / 18 alternatives / 25 compare
data/price-snapshots/         snapshot-a.json, snapshot-b.json (sample price snapshots)
scripts/                      altare-seo-sync.mjs, batch-scaffold.mjs, weekly-price-diff.mjs, verify-compliance.mjs
```

## Rollout Order

| Order | Template | Scope | Capacity | Reserved now |
| --- | --- | --- | --- | --- |
| 1 | C | `/pricing/llm-api` master table + 8–10 provider detail pages | 8–10 providers | 9 published |
| 2 | B | `/alternatives/<tool>` pages (5–10 alternatives each, mandatory `missing`) | 15–20 pages | 18 entries, 2 published |
| 3 | A | `/compare/<a-vs-b>` pages (canonical alphabetical + reverse 301) | 20–30 pages | 25 entries, 2 published |

`data/batch-plan.json` (`schemaVersion: pseo-template-batch-v1`) is the single source of truth for this plan; `pnpm run scaffold:batch` validates its shape and copies the counts into `data/manifest.json`.

## Commands

```bash
# Compliance unit tests (contracts, freshness boundary, forbidden words, slugs, ntfy, batch plan)
pnpm run verify:compliance

# Dry-run Altare seo_data endpoint configuration (no network)
pnpm run sync:seo -- --dry-run

# Pull seo_data from Altare (requires TRISS_HUB_TOKEN in environment)
pnpm run sync:seo -- --pull

# Validate batch plan + regenerate data/manifest.json
pnpm run scaffold:batch

# Weekly price diff (dry run, then push)
pnpm run price:diff -- --prev data/price-snapshots/snapshot-a.json --next data/price-snapshots/snapshot-b.json --dry-run

# Typecheck and static build -> ./dist/
pnpm run check
pnpm run build

# Post-build static verification (HTML, schema, links, affiliate rel, redirects, sitemap)
pnpm run verify:dist        # same as: node ./scripts/verify-compliance.mjs --check-dist
```

### Weekly price diff → ntfy

`scripts/weekly-price-diff.mjs` reads `NTFY_TOPIC` and `NTFY_URL` (default `https://ntfy.sh`) from the environment only. `NTFY_TOPIC` must be a single topic token. Logs print only counts and HTTP status (`ntfy PUSH topic=redacted changes=3 status=200`); the topic name and message body are never logged. Snapshots use `schema_version: price-snapshot-v1` with rows of `{ provider, model, input_per_million, output_per_million }`.

## Skeleton Preview & `noindex`

Before `seo_data` v1 is bound, every generated page renders placeholder content with `isSkeletonPreview: true` and `noindex, nofollow`. `ALLOW_SKELETON_PREVIEW` defaults to `true`; the adapter falls back to skeleton fixtures only while it is not `false`. Once real data is bound, set `ALLOW_SKELETON_PREVIEW=false` and provide `SITE_URL` plus `AFFILIATE_CONFIG_PATH`.

## Activating `seo_data` v1 Once Contract Lands

1. Implement the field mapping inside `src/lib/seo-data-adapter.ts` (`adaptSeoDataV1Document`) and wire it into `scripts/batch-scaffold.mjs` to populate `data/manifest.json` with `isSkeletonPreview: false`. No other file should read raw v1 field names.
2. Set `ALLOW_SKELETON_PREVIEW=false` and `SITE_URL=<production-origin>` in the build environment.
3. Provide `AFFILIATE_CONFIG_PATH` externally (outside version control) to bind approved `config_key` entries; `affiliate_ref` remains `config_key | null` and plaintext affiliate URLs never enter the repo.
4. Re-run `pnpm run verify:compliance`, `pnpm run build`, `pnpm run verify:dist`.


## v2 Hardening — red-team audit + 10 long-tail keyword seeds (2026-12-29)

Source material: `/workspace/triss_pseo_redteam_audit_20261229.md` (red-team review of a programmatic SEO site against 2026 Google guidance) and `/workspace/triss_pseo_longtail_keywords_10_20261229.md` (10 English long-tail seeds; the evidence is a Hark search approximation, not a direct Google pull). Every #241/#246 rule and test stays in place; v2 adds the layers below.

### 1. Template contracts v2 (`src/lib/contracts.ts`, `src/components/templates/*`)

- **Template A — `/compare/[slug]/`.** `data-test-gate="both-tested|pending"`: a pair only becomes indexable when both sides carry measured data; pending pairs render `data-test-gate-note`, stay `noindex, nofollow` and are kept out of the sitemap. New blocks: benchmark table (`data-benchmark-section`: same prompt set id, same time window, TTFT ms, tokens/s, error rate %, latency p50/p95 — unmeasured cells show "Pending test"), task cost (`data-task-cost-section`: task label, task count, USD cost per side, measured date) plus a redacted bill screenshot slot (`ScreenshotSlot kind="bill"`), public protocol artifacts (`data-protocol-artifacts`: test script + raw CSV link slots), and the scenario verdict (`data-scenario-verdict`: `data-choose-a-when` ≥2 items, `data-choose-b-when` ≥2 items, one-line summary). `assertScenarioVerdict()` in `src/lib/content-guard.ts` rejects fence-sitting wording (`BANNED_VERDICT_PHRASES`, e.g. "it depends", "各有千秋"). Template similarity: `scripts/template-similarity.mjs` (`pnpm run template:similarity`), 8-word shingles, `MAX_TEMPLATE_SHARED_SHINGLE_RATIO = 0.5`; `--check-dist` compares every compare page against its siblings (current 0.107–0.152).
- **Template B — `/alternatives/[slug]/`.** Replacement reasons (`data-replacement-reason`, each with an https source link), signup & billing block (`data-signup-billing`: `data-signup-field` for `cardRequired`, `freeQuota`, `cnPayment`, `invoice`, plus a pending screenshot slot), per-candidate fit-for-purpose block with source link, measured vs unmeasured state (`data-measured="true|false"`; sample metrics are labelled "Sample metrics · pending real test", unmeasured ones "Not measured yet / 未实测"), at least 3 verified candidates (`MIN_VERIFIED_ALTERNATIVES`) and at least 2 purchase channels per candidate including one official channel (`MIN_PURCHASE_CHANNELS_PER_ITEM`, never affiliate-tagged). The mandatory `missing` fields are unchanged.
- **Template C — `/pricing/[slug]/` and keyword pages.** Price change log (`data-price-change-log` + `data-price-change-status="bound|pending"`: rows carry `data-change-date`, `data-old-price`, `data-new-price` and an official source link; otherwise a "Price change log pending" placeholder), `核实于 YYYY-MM-DD / Verified on YYYY-MM-DD` on every price row (`data-verified-on`), hidden-cost fields (`data-hidden-costs`: cacheBilling, batchDiscount, minimumSpend, fxTaxNote, rpmTpmLimits), monthly cost example (`data-monthly-cost-example`) and a redacted bill screenshot slot.

### 2. Site-wide trust layer

- Every page renders a byline (`data-byline`, author slug `triss`, `data-last-verified="YYYY-MM-DD"`), an AI disclosure (`data-ai-disclosure`: what is fetched or generated automatically and who reviews it, `data-ai-reviewed-by` / `data-ai-reviewed-at`), the FTC sentence pair `FTC_DISCLOSURE_EN` + `FTC_DISCLOSURE_CN` inside the top disclosure, an inline disclosure near recommendations (`data-near-recommendation-disclosure`), and `PAID_LINK_LABEL` ("推广链接 / paid link") beside any partner slot.
- New trust pages: `/about/`, `/methodology/`, `/disclosure/`, `/author/triss/` (profile data in `data/author.json`; contact is pending). Footer gains a trust column, header gains an About link.
- Content guard v2: extra forbidden patterns (ranking claims, traffic promises, income claims, cracked/pirated terms) and `assertScenarioVerdict`.

### 3. Technical

- **Sitemap v2** (`scripts/sitemap-v2.mjs`, replaces `@astrojs/sitemap`): only pages whose `<main>` is `data-indexable="true"`, no `changefreq` / `priority`, and `<lastmod>` driven by the content hash plus the page's `updatedAt` through `data/sitemap-state.json` (same hash keeps the previous lastmod; the build clock is never used). Writes `dist/sitemap-0.xml` and `dist/sitemap-index.xml`. `robots.txt` keeps exactly one `Sitemap:` line pointing at the sitemap index.
- **IndexNow** (`scripts/indexnow-push.mjs`, `pnpm run indexnow:push`): reads `INDEXNOW_KEY` from the environment only, sends at most 10,000 URLs per POST, supports `--dry-run`, and logs counts and status codes only (`key=redacted`). Only Bing, Yandex, Seznam, Naver, Yep, Internet Archive and Amazonbot consume IndexNow; it has no direct effect on Google indexing.

### 4. 90-day rollout (`data/batch-plan.json` → `rollout`)

- Phase 1 (days 1–14, W1–W2): 10 pages — total price table, methodology, About/author, disclosure and 5 Phase 1 keyword pages.
- Phase 2 (days 15–45, W3–W6): 17 pages — remaining provider pricing pages and alternatives.
- Phase 3 (days 46–90, W7–W13): 17 pages — compare pairs and more alternatives, only with measured data and checked demand.
- `maxIndexablePages: 35`; every entry carries `phase`, `plannedWeek`, `indexable` and `searchDemand`. All current entries are `indexable: false` until evidence lands, so only the 4 trust pages are indexable in the current build.

### 5. Keyword seeds (`data/keyword-seeds.json` + `src/lib/keyword-seeds.ts`)

- 10 seeds: 7 C (`/models/…`, 模型库), 2 A (`/compare/…`), 1 `/perks/` (福利专区, AMD Token Lab 免费额度); phases 5 / 3 / 2. 旧路由 `/pricing/models/<id>/` 与 `/free-tier/amd-token-lab/` 以静态兼容 301 页保留。
- Every seed carries `evidence.status: pending-google-verification` and the label 待 Google 排名与搜索量复核; price rows carry `sourceUrl` and `checkedAt: 2026-12-29`; `validateKeywordSeeds()` forces `indexable: false`.
- Routes: `/models/groq-llama-3-3-70b/`, `/models/llama-3-1-8b-instant/`, `/models/cerebras-llama-3-3-70b/`, `/models/together-ai-llama-3-3-70b/`, `/models/groq-gpt-oss-120b/`, `/models/tencent-hunyuan-hy4/`, `/models/vultr-h100/`, `/perks/`, `/compare/alibaba-cloud-vs-tencent-cloud/`, `/compare/runpod-vs-vultr/`. 主栏目页：`/models/`（模型库，合并原 /ranking/、/benchmarks/、/price-watch/）与 `/perks/`（福利专区）。
- Deadline boxes are factual countdowns only (AMD d3 / d3-flash retirement; Tencent Hunyuan HY4 half-price window ends 2027-01-01).

### 6. Verification

`pnpm run check` → 0 errors / 0 warnings / 0 hints. `pnpm run build` → 39 pages, `sitemap-v2 pages=4`, `compare-redirects rules=4`. `node ./scripts/verify-compliance.mjs --check-dist` → PASS. New unit tests in `verify-compliance.mjs`: v2 forbidden copy, scenario verdict guard, keyword seeds, sitemap v2, IndexNow, template similarity. See `VERIFICATION_REPORT.md` for the current result and the list of items still waiting on external binding.

## Template A 双侧实测基准采样（`scripts/benchmark-pairs.mjs`）

对 OpenOrange `man` 模型池的 4 对优先组合（`chatgpt-vs-claude`、`claude-vs-gemini`、`claude-vs-deepseek`、`chatgpt-vs-gemini`）用同一套 30 条固定 prompt（`data/benchmarks/prompt-set-v1.json`，摘要 8 / 代码 8 / 长文 7 / 结构化 7）做双侧采样。脚本为 Node 22 ESM，零第三方依赖。

```bash
# 本地模拟，不发任何网络请求（生成示例 CSV + summary）
node ./scripts/benchmark-pairs.mjs --dry-run
# 只跑一对 / 调试前 N 条
node ./scripts/benchmark-pairs.mjs --pair chatgpt-vs-claude --limit 5
# 单元测试（node --test）
pnpm run test:benchmark        # node --test ./scripts/benchmark-pairs.test.mjs
```

- **环境变量（只从进程环境读取，不自动加载 .env；可配 `node --env-file=.env`）**：`OPENORANGE_API_KEY`（真实运行必需）、`OPENORANGE_BASE_URL`（默认 `https://man.openorange.cloud/v1`）、`OPENORANGE_MODELS_A` / `OPENORANGE_MODELS_B`（逗号分隔；支持 `family=model` 标签，如 `chatgpt=gpt-5.1,claude=claude-sonnet-4-5`，未打标签的第一项作为兜底）。key 绝不打印、落盘或写入 CSV，日志只写 `key=redacted`，错误文本中的 key 也会被替换。
- **接口与指标**：OpenAI 兼容流式 `POST /chat/completions`（`stream: true`，`stream_options.include_usage`）。`ttft_ms` 为首个内容 token 的时间，`total_ms` 为流结束总耗时，`output_tokens` 取 `usage.completion_tokens`（缺失时按字符数 /4 估算，并在第 12 列 `tokens_estimated=true` 标注），`tokens_per_sec` 为输出 token 除以首 token 之后的生成耗时。
- **产物**：`data/benchmarks/<slug>.csv`（每行 `prompt_id, category, side, model, ttft_ms, total_ms, output_tokens, tokens_per_sec, status, error, checked_at, tokens_estimated`，统计不混入 CSV）与 `data/benchmarks/<slug>.summary.json`（每侧 TTFT p50/p95、tokens/s 均值、错误率、估算 token 行数、`prompts_ok_both_sides` / `complete` 供 Template A 的 both-tested 门槛使用）。
- **断点续跑**：同一 slug 重跑时，CSV 中已 `status=ok` 的 `(prompt_id, side)` 直接跳过，仅重试 error 行；日志输出 `resume_skipped=N attempted=M`。
- **健康检查与退出码**：真实运行先 `GET {base}/models`（404/405 时退回首个请求）；若返回 5xx/503 或响应文本含 `degraded` / `No capacity`，整个 run 标记 skipped 且**退出码 2**，不写任何错误数据（中途遇到同样中止，不写入该行）。`0` 成功，`1` 配置/请求错误（如缺少 key、未知 pair）。


## 定价页文本哈希每日监控（price-page-hash-diff）

用来替代手动 14 天保活免费节点：GitHub Actions 每天北京时间 07:15（`cron: '15 23 * * *'`）抓取 15 个核心厂商官方定价页，把可见文本归一化后算 sha256，与上一次的哈希比对。**没有变化就什么都不做**（不提交、不开 issue、不推通知）；只有哈希变了、清单新增页面或抓取状态翻转时，才提交状态并提醒。

### 监控清单（`data/price-watch-pages.json`）

| # | id | 厂商 | 页面 | 分类 |
| --- | --- | --- | --- | --- |
| 1 | `tencent-tokenhub` | Tencent Cloud | [腾讯云 TokenHub 大模型服务平台 模型价格](https://cloud.tencent.com/document/product/1823/130055) | domestic |
| 2 | `aliyun-bailian` | Alibaba Cloud | [阿里云百炼 大模型服务平台 产品与计费入口](https://www.aliyun.com/product/bailian) | domestic |
| 3 | `deepseek-pricing` | DeepSeek | [DeepSeek API Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing) | domestic |
| 4 | `moonshot-kimi-pricing` | Moonshot AI (Kimi) | [Kimi API 开放平台 模型推理价格说明](https://platform.kimi.com/docs/pricing/chat) | domestic |
| 5 | `zhipu-bigmodel-pricing` | Zhipu AI (BigModel) | [智谱 BigModel API 定价](https://docs.bigmodel.cn/cn/guide/start/pricing) | domestic |
| 6 | `minimax-pricing` | MiniMax | [MiniMax 开放平台 定价概览](https://platform.minimax.cn/docs/pricing/overview) | domestic |
| 7 | `siliconflow-pricing` | SiliconFlow | [硅基流动 大模型 API 价格方案](https://www.siliconflow.cn/pricing) | domestic |
| 8 | `openai-api-pricing` | OpenAI | [OpenAI API Pricing](https://platform.openai.com/docs/pricing) | global |
| 9 | `anthropic-api-pricing` | Anthropic | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) | global |
| 10 | `google-vertex-pricing` | Google Cloud | [Vertex AI / Model Garden 生成式 AI 模型价格](https://cloud.google.com/vertex-ai/generative-ai/pricing) | global |
| 11 | `together-pricing` | Together AI | [Together AI Pricing](https://www.together.ai/pricing) | global |
| 12 | `cerebras-pricing` | Cerebras | [Cerebras Inference Pricing](https://www.cerebras.ai/pricing) | global |
| 13 | `runpod-pricing` | RunPod | [RunPod GPU Cloud Pricing](https://www.runpod.io/pricing) | cloud-gpu |
| 14 | `vast-gpu-pricing` | Vast.ai | [Vast.ai GPU Pricing](https://vast.ai/pricing) | cloud-gpu |
| 15 | `lambda-gpu-pricing` | Lambda | [Lambda GPU Cloud Pricing](https://lambda.ai/pricing) | cloud-gpu |

15 个 URL 均在 2026-12-29 由本地 Node 24 `fetch` 实测返回 HTTP 200 且能提取到可见文本（15/15）。两处替代：`ai.google.dev/gemini-api/docs/pricing` 已改为 aistudio.google.com 纯 JS 渲染、静态 HTML 里没有可见文本，改用静态的 `cloud.google.com/vertex-ai/generative-ai/pricing`（Vertex AI / Model Garden 价格表）；`help.aliyun.com` 在本地沙盒 TLS 握手被重置，阿里云先用 `aliyun.com/product/bailian` 官方产品页（含计费入口）占位，CI 网络能访问时可换成百炼计费文档。

### 脚本用法（`scripts/price-page-hash-diff.mjs`，Node 24 ESM，零第三方依赖）

```bash
pnpm run price:hash                      # = node ./scripts/price-page-hash-diff.mjs
node ./scripts/price-page-hash-diff.mjs --dry-run       # 只出报告，不写 state
node ./scripts/price-page-hash-diff.mjs --only deepseek-pricing
node ./scripts/price-page-hash-diff.mjs --out-dir /tmp/pw --state /tmp/pw/state.json --timeout-ms 30000 --retries 1 --concurrency 4
```

- **流程**：并发抓取（默认 4，桌面 Chrome UA，单页超时 45s，失败重试 1 次）→ 去 `script/style/noscript/svg` 与标签、解码实体、压缩空白，并把 ISO 时间戳、UUID、16 位以上 hex、10–13 位 epoch、`HH:MM:SS` 替换成占位符 → sha256。
- **状态文件**：`data/price-hashes/state.json`（入库；按 id 记 `hash / firstSeen / lastChanged / lastStatus / lastError`）。无变化时内容逐字节不变，所以 workflow 不会产生空提交。首次运行（没有 state）建立基线：全部 `changed=false`、`baseline: true`。
- **报告文件**：`data/price-hashes/latest-report.json`（不入库）记录每页 `id, vendor, url, status, httpStatus, hash, previousHash, changed, changeType, firstSeen, lastChanged, error`；`data/price-hashes/CHANGES.md`（入库）是给人看的变动摘要（旧哈希 → 新哈希、检测时间、新增页面、抓取失败列表），只在有变化/新增/失败时重写。
- **退出码**：`0` 无论有无变化或抓取失败（变化列表会打印到 stdout）；只有清单或参数错误才 `1`。抓取失败不致命：保留上一次的好哈希，只在 `lastError / lastStatus` 记录。
- **参数**：`--pages <file>`、`--out-dir <dir>`、`--state <file>`、`--timeout-ms <n>`、`--retries <n>`、`--concurrency <n>`、`--only <id[,id...]>`、`--dry-run`、`--no-report`、`--help`。

### GitHub Actions（`.github/workflows/price-page-hash-diff.yml`）

- **触发**：每日 `cron: '15 23 * * *'`（UTC 23:15 = 北京时间次日 07:15，避开整点）＋ 手动 `workflow_dispatch`。
- **权限**：`contents: write`（提交 state）、`issues: write`（提醒）。
- **步骤**：checkout → setup-node 24 → 跑脚本 → 写 job summary → `git add -A data/price-hashes` 后 `git diff --staged --quiet` 判断，有差异才 commit + push（无变化不提交）→ 有变化时用 `actions/github-script` 找 label 为 `price-watch` 的 open issue：有就追加评论，没有就新建 `[price-watch] pricing page changed YYYY-MM-DD` → 若配置了 `NTFY_TOPIC` secret 再推一条 ntfy。
- **开启提醒**：
  - Issue：无需配置，`issues: write` 已开；在仓库 Issues 里按 `price-watch` 标签查看。
  - ntfy：仓库 Settings → Secrets and variables → Actions → New repository secret，Name 填 `NTFY_TOPIC`，值填你的 ntfy topic；没配这个 secret 时该步骤自动跳过、不报错。只推 `https://ntfy.sh/<topic>`，topic 不写进日志。
- **首次上线**：仓库 push 到 GitHub 后先手动跑一次 `workflow_dispatch` 确认 15 个页面都能抓到，之后每天自动跑。

### 本地验证（2026-12-29）

- **基线**：15/15 页面 HTTP 200，`baseline=true`，`changed=0`，`failed=0`。
- **第二次运行**：15/15 成功、`changed=0`，`state.json` 与基线逐字节一致（不会产生空提交）。
- **变化检测**：用伪造旧哈希的 state 跑（`--state /tmp/demo-state.json --out-dir /tmp/price-demo`），2 个页面被标 `CHANGED` 并写入 `CHANGES.md`；`--only deepseek-pricing --dry-run` 同样报 `CHANGED` 且 state 文件 md5 不变。
- **失败 / 新增**：临时清单加入不可达域名和 OpenRouter 页面，退出码仍为 0，新页面标 `NEW`，不可达页面标 `fetch_failed` 并保留旧哈希。

## GitHub Pages 部署交接（2026-12-29，交 pappy）

仓库已含两份 workflow，推到 GitHub `main` 分支即生效：

1. `.github/workflows/deploy-pages.yml`：push 到 `main` 或手动触发 → `pnpm install --frozen-lockfile` → `SITE_URL=<Pages 域名> pnpm run build` → `verify-compliance --check-dist` → 上传 `dist/` 并发布到 GitHub Pages（Settings → Pages → Source 选 **GitHub Actions**）。
2. `.github/workflows/price-page-hash-diff.yml`：每日 `23:15 UTC`（北京 07:15）抓 15 个官方定价页做文本哈希 diff，有变化才提交回 `data/price-hashes/` 并在 `price-watch` issue 留痕；可选仓库 secret `NTFY_TOPIC` 推 ntfy。

注意：
- 站内链接与 `_astro/` 资源是根路径写法，建议仓库命名为 `<owner>.github.io`（用户站，挂在域名根）；若用项目子路径仓库，需要先给 Astro 加 `base` 并全站改链接，否则样式与内链会 404。
- 本地 `data/` 下除 `price-watch-pages.json`、`price-hashes/` 外均被 `.gitignore` 忽略，但构建必需的 `keyword-seeds.json`、`batch-plan.json`、`author.json`、`manifest.json`、`sitemap-state.json`、`schema/`、`benchmarks/`、`antigravity_verified_20261229/` 等已强制入库，直接 `git clone` 即可构建。
- 环境变量（`TRISS_HUB_TOKEN`、`NTFY_TOPIC`、`OPENORANGE_API_KEY` 等）只在 `.env.example` 留空占位，仓库与压缩包不含任何密钥。
