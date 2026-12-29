# 黑白远峰原稿源码（参考用，非构建产物）

来源：`网站视觉效果设计.zip`（老板云盘视觉定版包）解压出的原型源码，原样拷贝，未做任何改动。
- 页面：`site.html`（原型壳）＋ `home.js` / `models.js` / `library.js` / `app.js`
- 样式：`base.css`（含 5 套主题变量，`t1` = 黑白远峰：`--bg:#070707; --panel:#101010; --soft:#1e1e1e; --text:#fafafa; --muted:#a5a5a5; --accent:#fff; --on-accent:#080808; --line:#323232; --radius:6px; --btnrad:3px; color-scheme:dark`）、`home.css`、`models.css`、`library.css`
- 数据：`data.js`（MODELS/NEWS 样例，8 维 dims 顺序：推理/代码/数学/多模态/长文本/指令遵循/速度/性价比）
- 资产：`assets/`（woff2 字体 space/mono/sans/serif、grain.png、peak0-2.webp、orbit.webp、mascot.svg、xt.svg、厂商 logo svg 及授权 txt）
- 未纳入：`设计预览/` 下 5 套主题的 PNG 预览图（约 32MB，冗余大图）、`.check/` 校验脚本缓存。

用途：OpenHands PR-2 请直接基于本目录的真实原稿代码做 Astro 组件移植（tokens.css 变量、8 维雷达 SVG、375px Bottom Sheet、scroll-snap 对比卡），不要凭文字描述仿写。
合并前清理：本目录是参考源码，最终合入 main 前请删除整个 `reference/` 目录或只保留经裁剪的最小片段。
