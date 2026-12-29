# pSEO v2 加固验证报告（2026-12-29）

依据 `/workspace/triss_pseo_redteam_audit_20261229.md`（红队审查）与 `/workspace/triss_pseo_longtail_keywords_10_20261229.md`（10 个英文长尾词种子，证据为 Hark 搜索近似）完成 v2 升级。既有 #241/#246 的合规规则与测试全部保留。

## 改动清单

**模板契约 v2**（`src/lib/contracts.ts`、`src/components/templates/*`）
- 模板 A `/compare/[slug]/`：`data-test-gate="both-tested|pending"`（未双侧实测则 noindex 且不进 sitemap）、基准表（同 prompt 集、同时间段、TTFT、tokens/s、错误率、p50/p95）、单任务成本块 + 脱敏账单截图位、公开测试脚本/原始 CSV 链接位、场景化结论（`data-choose-a-when` / `data-choose-b-when` 各 ≥2 条 + 一句话结论）。
- 模板 B `/alternatives/[slug]/`：替换理由（每条带 https 来源）、注册与计费块（是否绑卡、免费额度、国内支付、开票）+ 截图位、每个候选的“适合用途”来源理由、实测/未实测标注、至少 3 个已测候选、每个候选 ≥2 个购买渠道且至少 1 个官方渠道（不带联盟标记）、保留强制 `missing` 字段。
- 模板 C `/pricing/[slug]/` 与关键词页：价格变更日志（日期、旧价、新价、官网来源链接；或 pending 占位）、每行价格 `核实于 YYYY-MM-DD / Verified on`、5 个隐性费用字段（缓存计费、批处理折扣、最低消费、汇率/含税、RPM/TPM 限流）、月度费用示例 + 脱敏账单截图位。

**内容护栏 v2**（`src/lib/content-guard.ts`）
- 新增禁词规则（排名断言、流量承诺、收益承诺、破解/盗版词）与 `assertScenarioVerdict()`（每侧 ≥2 条具体场景、结论 ≥12 字、命中 `BANNED_VERDICT_PHRASES` 即失败）。

**全站信任层**
- 新组件 `Byline`、`AiDisclosure`、`InlineDisclosure`、`ScreenshotSlot`；`MagazineLayout` 全站输出 byline（作者 `triss`、最后核实日期）、AI 参与说明、`data-indexable` 门禁。
- 顶部披露块补 `FTC_DISCLOSURE_EN` + `FTC_DISCLOSURE_CN`；联盟槽位旁加 `推广链接 / paid link`；新增 `/about/`、`/methodology/`、`/disclosure/`、`/author/triss/` 四个信任页与页脚信任列。

**技术项**
- `scripts/sitemap-v2.mjs` 取代 `@astrojs/sitemap`：只收 `data-indexable="true"` 页面，去掉 changefreq/priority，`<lastmod>` 由内容 hash + 页面 `updatedAt` 经 `data/sitemap-state.json` 决定（不用构建时钟），输出 `sitemap-0.xml` + `sitemap-index.xml`；`robots.txt` 仅一行 Sitemap 指向索引。
- `scripts/indexnow-push.mjs`（`pnpm run indexnow:push`）：`INDEXNOW_KEY` 仅读环境变量，单次 ≤10,000 URL，支持 `--dry-run`，日志只打计数与状态码（`key=redacted`）。README 说明其只对 Bing 等引擎有效、对 Google 收录无直接作用。
- `scripts/template-similarity.mjs`（`pnpm run template:similarity`）：8 词 shingle 模板化占比；`--check-dist` 对 4 个 compare 页逐页比对，阈值 0.5。

**90 天发布计划**（`data/batch-plan.json` → `rollout`）：Phase 1（1–14 天）10 页、Phase 2（15–45 天）17 页、Phase 3（46–90 天）17 页，`maxIndexablePages: 35`；每条带 `phase` / `plannedWeek` / `indexable` / `searchDemand`，当前全部 `indexable: false`。

**关键词种子**（`data/keyword-seeds.json`、`src/lib/keyword-seeds.ts`）：10 条（7 个 C → `/models/<slug>/`、2 个 A、1 个 `/perks/`），阶段 5/3/2，全部带 `sourceUrl` + `checkedAt: 2026-12-29`、`evidence.status: pending-google-verification`、标注“待 Google 排名与搜索量复核”、强制 `indexable: false`；AMD d3 退役与腾讯混元 HY4 半价截止（2027-01-01）做成日期倒计时框。

**新增页面**：`/about/`、`/methodology/`、`/disclosure/`、`/author/triss/`、7 个 `/models/*/`、`/perks/`（旧 `/pricing/models/*/`、`/free-tier/amd-token-lab/` 保留为兼容 301 跳转页）、2 个新 compare 页（alibaba-cloud-vs-tencent-cloud、runpod-vs-vultr）及其反向 301 重定向页。

**校验脚本**：`scripts/verify-compliance.mjs` 追加 6 组 v2 单元测试（禁词、场景结论、关键词种子、sitemap v2、IndexNow、模板相似度）与 `--check-dist` 的 v2 断言（byline / AI 披露 / FTC 披露 / paid link 标签 / 三模板新字段 / 关键词页证据标注 / 仅 indexable 进 sitemap / 双向一致 / robots 单行 Sitemap / 模板化占比）。

**文档**：`README.md` 新增 “v2 Hardening” 章节；`.env.example` 增加 `INDEXNOW_KEY=`。

## 2026-12-30 补丁：角落披露仅首页 + 可关闭（老板 via pappy #475）
- `src/components/SponsoredDisclosure.astro`：保留角落小字（`data-disclosure-variant="corner"`、`data-disclosure-scope="home"`、链 `/disclosure/`），新增 `×` 关闭按钮（`data-disclosure-close="true"`）和 `is:inline` 关闭脚本（`triss-disclosure-dismissed` 记入 `localStorage`，已关闭则不再显示）。
- `src/layouts/MagazineLayout.astro`：仅 `cleanPath === '/'` 渲染该角落浮条；内页不再挂浮条，页脚保留「推广披露」整句与 `/disclosure/` 链接。
- 含联盟推广位（`data-affiliate-state="placeholder|bound"`）的内页在推广位旁补 `InlineDisclosure`（`/pricing/llm-api/`、旧定价骨架页、旧榜单骨架页），保持就近 FTC 中文整句。
- `scripts/verify-compliance.mjs`：首页断言角落变体 + `data-disclosure-scope="home"` + `/disclosure/` 链接 + `×` 按钮 + 关闭脚本 token（`triss-disclosure-dismissed`、`localStorage.getItem/setItem`、`data-disclosure-close`、`bar.hidden = true`）；其余活页面断言不渲染角落浮条；所有活页面页脚保留「推广披露」与 `/disclosure/` 链接；含推广位页面正文须含 FTC 中文整句。
- 校验：build 53 页、`verify-compliance --check-dist` PASS（仅 2 条预期 Cohere WARN）、`pnpm run check` 0 errors / 0 warnings / 1 hint、`test:benchmark` 21/21。

## 验证结果

| 命令 | 结果 |
| --- | --- |
| `pnpm run check` | 0 errors / 0 warnings / 0 hints（60 files） |
| `pnpm run build` | 成功，39 pages；`sitemap-v2 pages=4 changed=0 unchanged=4`（state 命中，lastmod 保持 2026-12-29）；`compare-redirects rules=4` |
| `node ./scripts/verify-compliance.mjs --check-dist` | PASS |

PASS 摘要：`html_pages=39, content_pages=30, hubs=5, provider_pages=9, alternatives_pages=2, compare_pages=4, keyword_pages=8, trust_pages=4, redirect_pages=4`，v2 单元测试 `v2_forbidden_copy / v2_scenario_verdict / v2_keyword_seeds / v2_sitemap / v2_indexnow / v2_template_similarity` 全部 ok。仅有 2 条预期内的 freshness 警告（Cohere 样例页故意过期，用于走“Needs Review / 待复核”路径）。

补充实测：
- 当前 sitemap 只含 4 个信任页（`/about/`、`/author/triss/`、`/disclosure/`、`/methodology/`），其余 35 页因骨架预览/未实测保持 noindex；`robots.txt` 为 `Sitemap: https://example.invalid/sitemap-index.xml`。
- 4 个 compare 页正文与同组页面的 8 词 shingle 共享占比：chatgpt-vs-claude 0.152、claude-vs-gemini 0.145、alibaba-cloud-vs-tencent-cloud 0.107、runpod-vs-vultr 0.127（阈值 0.5，正文 5688–6416 字符）。
- `node ./scripts/indexnow-push.mjs --dry-run`：`indexnow DRY-RUN urls=4 chunks=1 status=skipped key=redacted`。
- `pnpm run template:similarity`：4 个 compare 页全部 `status=ok`（同上占比）。

## 已知未绑定项

1. `seo_data` v1 契约未落地（`data/manifest.json` 为 `pending_v1`），所有骨架页 `isSkeletonPreview: true`；绑定前只有 4 个信任页可索引。
2. 模板 A 的实测基准（TTFT/tokens/s/错误率/p50/p95）、单任务成本、脱敏账单截图、测试脚本与原始 CSV 链接：字段与占位已就位，值均为 pending（`data-test-gate="pending"`）。
3. 模板 B 的已测候选当前是样例数据，页面标 “Sample metrics · pending real test”，尚未接入真实实测。
4. 模板 C 价格变更日志：`/models/vultr-h100/` 为 pending 占位，其余关键词页为样例行（含日期、旧价、新价与官网链接）。
5. 作者联系方式：`data/author.json` 中 `contact` 为 pending、`email` 为 null；未编造。
6. `AFFILIATE_CONFIG_PATH` 未提供，联盟槽位为 placeholder；`INDEXNOW_KEY` 未配置，只能 `--dry-run`；`SITE_URL` 未配置，canonical 与 sitemap 使用 `https://example.invalid`。
7. 关键词证据为 Hark 近似而非 Google 直抓：全部种子标“待 Google 排名与搜索量复核”并保持 noindex，未宣称排名或流量。
8. 注册/计费流程截图与账单截图为待绑定槽位（`ScreenshotSlot`，`data-screenshot-status="pending"`）。
