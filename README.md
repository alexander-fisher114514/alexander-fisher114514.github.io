# 小特效率库 · AI 全量数据库 (v2.0 · 黑白远峰版)

基于《小特效率库 · AI 全量数据库网站结构与数据交付包 (v2.0)》与《网站视觉效果设计 · 黑白远峰主题》全新构建的 Astro + TypeScript 静态站点。

## 核心架构与功能

- **视觉体系（黑白远峰 / Distant Peaks）**：深曜黑背景（`#070707`）、远峰摄影视窗与视差轮播、胶片颗粒纹理、毛玻璃吸顶导航、激光分段计量条（`.seg-meter`）、面板微光跟随与滚动渐显动效。
- **全站路由**：
  - `/`：首页（三屏远峰视窗、今日选型速览、多维雷达实时预览、近 10 天核心动态、精选福利与工具、场景省钱起步套装）
  - `/models/`：模型库对比总台（桌面 `260px | 1fr | 320px` 三栏 8 维/7 维雷达工作台、全量可排序排行榜、移动端横向胶囊 + Bottom Sheet 抽屉 + Scroll-Snap 摘要 + 吸底导出栏）
  - `/models/[slug]/`：单模型档案卡（`01–06` 全插槽：1:1 虚拟形象预留槽、核心指标条、推荐渠道转化块、独立雷达叠加同档均线、八维逐项解析、月 Token 成本测算与多渠道比价表、平替/工具/异动三联动区）
  - `/news/`、`/news/changes/`、`/news/archive/`：AI 动态雷达、模型异动日志与按月历史归档
  - `/tools/`、`/tools/[slug]/`：6 大场景 GitHub 开源工具库与运行省钱配套详情
  - `/perks/`、`/perks/bundles/`：零币圈合规双轨福利专区（含限时倒计时与页底默认折叠失效归档）与场景省钱套装
  - `/go/[slug]/` + `functions/go/[slug].js`：统一返佣外链中转层（兼容 Cloudflare Pages Functions 302 与 GitHub Pages 静态降级）
  - `/about/`、`/disclosure/`、`/rss.xml`、`/llms.txt`、`/sitemap.xml`、`/robots.txt`、`/404.html`

## 本地开发与构建校验

```bash
pnpm install
pnpm run dev                 # 启动本地开发服务器
pnpm run test                # 运行数据底座与雷达几何单元测试
pnpm run build               # 执行 Ajv 六大 Schema + 商用合规校验并构建 dist/
pnpm run data:validate:dist  # 对构建产物 dist/ 执行路由、反币圈/反小红书与 /go/ 披露验收
```

## 上线前可配置项

- `SITE_URL`：正式自定义域名（GitHub Actions 自动读取 Pages Origin）。
- `ARTIFICIAL_ANALYSIS_API_KEY`：拉取 Artificial Analysis v2 接口所需的 `x-api-key`。
- `data/affiliate-links.json`（或 CI 变量 `TRISS_PUBLIC_PARTNER_LINKS`）：填入真实返佣 `target_url` 并将 `status` 设为 `active` 即可激活 `/go/[slug]/` 推广跳转；`pending_config` 状态下前端自动降级官方直链并隐藏推广标签。
