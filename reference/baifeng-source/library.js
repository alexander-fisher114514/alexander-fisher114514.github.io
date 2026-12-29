// The library uses a fixed sample snapshot, like the model and news pages.
const libSymbols = {
  cherry: ['#fff0f1', '<path d="M11 22Q17 16 18 7Q27 13 24 24" fill="none" stroke="#2e6946" stroke-width="2.3"/><path d="M17 9Q7 12 5 4Q18 2 17 9" fill="#51bf73"/><circle cx="11" cy="23" r="7.2" fill="#f33e58"/><circle cx="24" cy="25" r="7" fill="#d92349"/><path d="M7 22q0-2 3-3M21 23q1-2 3-2" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/>'],
  dify: ['#2264fb','<path d="M4 10c7 5 15 1 20 5l6-2-4 5 5 3-7 1c-9 11-17-1-20-12" fill="white"/><path d="M10 6q12 1 13 7-8-1-13-7M7 19l11 3-9 5q3-5-2-8" fill="#badcff"/><circle cx="21" cy="17" r="1.3" fill="#305bd4"/>'],
  ollama: ['#fff','<path d="M9 16Q3 3 10 4q3 1 3 7 5-3 10 0 0-6 3-7 7-1 1 12 6 5 1 12-10 8-20 0-5-7 1-12ZM11 25q1-5 7-5t7 5q0 5-7 6-7-1-7-6M16 24h4m-2 0v3" stroke="#151719" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" fill="none"/><g fill="#151719"><circle cx="12" cy="18" r="1.5"/><circle cx="24" cy="18" r="1.5"/></g>'],
  vllm: ['#f0f8ff','<path d="M4 5h9v14l-9 10" fill="#ffb621"/><path d="M12 32V20L28 5h6L16 32" fill="#27a9de"/><path d="M16 15V5h9" fill="#45c8ed"/>'],
  webui: ['#101012','<circle cx="12" cy="18" r="7.3" fill="none" stroke="white" stroke-width="3.8"/><path d="M24 11h5v14h-5z" fill="white"/>'],
  continue: ['#18181b','<path d="M7 9h14l8 9-8 9H7l9-9Z" fill="#d6ff8b"/>'],
  litellm: ['#12172a','<path d="M21 3 7 21h9l-1 12 14-20H19Z" fill="#e6edff"/>'],
  mineru: ['#dce6ff','<path d="m5 25 4-15 9 12 9-12 4 15" stroke="#1649dc" stroke-width="5" fill="none" stroke-linejoin="round"/>'],
  n8n: ['#fff0f5','<g fill="none" stroke="#e34564" stroke-width="2.7"><path d="M9 21h4m6-1c5-1 2-8 7-8M19 22c5 0 3 5 7 5"/><circle cx="6" cy="21" r="3"/><circle cx="16" cy="21" r="3"/><circle cx="29" cy="12" r="3"/><circle cx="29" cy="27" r="3"/></g>'],
  langfuse: ['#18181b','<g stroke-linecap="round" stroke-width="3.7"><path d="m8 13 10-6 10 6" stroke="#4e95ff"/><path d="m8 21 10-6 10 6" stroke="#ff9b57"/><path d="m8 29 10-6 10 6" stroke="white"/></g>'],
  comfy: ['#1934f0','<path d="M27 11Q25 7 18 7a11 11 0 0 0 0 22q7 0 9-4" fill="none" stroke="white" stroke-width="5"/><circle cx="21" cy="18" r="5" fill="white"/>'],
  lobe: ['#f4efff','<path d="M5 12Q18 2 31 12v9q-2 7-12 7l-6 4v-5q-9-1-8-15" fill="#5949df"/><path d="M10 14h16M12 20h12" stroke="white" stroke-width="3" stroke-linecap="round"/>']
};
function toolLogo(id, size = 36) {
  const [bg, art] = libSymbols[id] || libSymbols.webui;
  return `<svg class="lib-logo" width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="9" fill="${bg}"/>${art}</svg>`;
}
const libCategories = ['全部','对话与知识库','编程与 Agent','本地部署推理','评测监控','多模态创作','效率脚本'];
const libDeploys = ['全部','在线免部署','桌面客户端','Docker 自托管','需 GPU'];
const TOOLS = [
  ['cherry','Cherry Studio','统一管理多平台 API 密钥，在桌面端切换模型、检索本地知识库。','CherryHQ/cherry-studio',1,2,14.2,2,'AGPL-3.0','把常用的模型和助手放在同一工作区|导入 PDF 与 Markdown，按文档内容检索答案|为不同任务保存独立的提示词和模型设置','安装对应系统的桌面版|在模型服务中填入 API Key，或连接本机的 Ollama|新建知识库，导入文档后在对话中引用','导入大文档前先调整切片大小。使用云端模型时，选中的上下文会发送至对应服务。'],
  ['dify','Dify','用可视化画布串联模型、知识库与业务接口，搭建 AI 工作流。','langgenius/dify',2,3,58.6,1,'Dify License','可视化调试多步骤工作流|用文档构建可检索的知识库|将应用发布为网页或 API','配置 Docker 与 Docker Compose|按仓库说明启动服务并创建管理员|添加模型供应商，新建工作流并运行测试','自托管前检查内存、端口和向量数据库配置。提供多租户服务时应先核对许可条款。'],
  ['ollama','Ollama','用一条命令在本机运行开源模型，提供统一的本地推理接口。','ollama/ollama',3,2,92.4,6,'MIT','离线运行量化模型|通过本地接口连接聊天客户端|管理多个模型和量化版本','下载并安装适合本机的版本|在终端执行 ollama run qwen2.5:7b|在客户端选择 Ollama 作为模型服务','下载前检查模型体积、可用内存及模型自身的许可条款。'],
  ['vllm','vLLM','通过 PagedAttention 优化显存占用，面向并发请求提供推理服务。','vllm-project/vllm',3,4,31.8,3,'Apache-2.0','批量处理并发推理请求|提高长文本场景的显存利用率|提供兼容 OpenAI 的接口','核对 GPU、驱动与运行环境版本|按文档安装 vLLM 并准备模型权重|启动服务，使用短请求验证输出','显存需求随上下文和并发数增长。部署前先进行小规模压力测试。'],
  ['webui','Open WebUI','自托管对话界面，连接 Ollama 或云端模型并管理团队知识库。','open-webui/open-webui',1,3,54.2,0,'Open WebUI','集中管理团队聊天记录|对接多种模型服务|给对话添加文档上下文','准备 Docker 环境|创建数据卷，运行官方容器|注册管理员并连接模型服务','开放外网前关闭公开注册并配置访问权限。'],
  ['continue','Continue','在 VS Code 和 JetBrains 中使用自己的模型进行补全和代码审查。','continuedev/continue',2,2,18.5,4,'Apache-2.0','在编辑器中解释选中代码|按项目设置模型与规则|结合上下文获得补全建议','安装编辑器扩展|选择模型并填写连接信息|打开项目，选中一段代码开始提问','涉及私有代码时，请先确认所选模型的隐私与数据保留条款。'],
  ['litellm','LiteLLM','用统一接口调用多个模型，按应用设置预算、限流和故障转移。','BerriAI/litellm',4,3,16.9,2,'MIT','归集模型调用记录|为不同项目分配独立额度|配置备用模型与失败重试','准备模型供应商凭据|在配置文件中添加模型路由|启动代理并创建访问密钥','请妥善保存主密钥，日志中避免保留敏感提示词。'],
  ['mineru','MinerU','将复杂 PDF 与论文中的表格、公式和图像整理成 Markdown。','opendatalab/MinerU',6,4,12.1,5,'MinerU License','批量解析文档|保留常用公式与表格的结构|为知识库准备文本内容','安装运行环境并下载权重|选择待处理的 PDF 和输出目录|启动解析，核对公式与表格结果','扫描件的识别结果受原稿质量影响，建议对关键数值复核。'],
  ['n8n','n8n','借助可视化节点连接外部服务，让重复的日常操作自动运行。','n8n-io/n8n',6,3,49.3,2,'Fair-code','串联定时任务和应用接口|在业务流程中加入模型判断|记录节点输出并重试失败任务','部署服务并创建工作空间|添加凭据和触发器|测试节点并启用工作流','发布前检查每个节点的权限。商业托管场景需单独确认授权。'],
  ['langfuse','Langfuse','追踪模型调用链、响应时间和费用变化，对比提示词版本。','langfuse/langfuse',4,1,8.4,7,'MIT / EE','拆解每次推理的延迟与用量|对比提示词版本|维护回归测试集','建立项目并生成访问密钥|按应用语言接入 SDK|运行一次请求，在控制台查看追踪记录','线上采集前请配置敏感信息脱敏及数据保留周期。'],
  ['comfy','ComfyUI','用节点连接图像生成、局部重绘与放大流程，复用创作参数。','Comfy-Org/ComfyUI',5,4,67.1,1,'GPL-3.0','在画布上编辑图像处理流程|保存参数以便复现结果|按任务组合不同模型','安装桌面版或配置运行环境|把合法取得的权重放入模型目录|载入基础工作流并执行','第三方节点具有本地运行权限。安装扩展前请检查来源。'],
  ['lobe','LobeChat','在浏览器中创建个人助手，跨设备整理多模型对话与收藏。','lobehub/lobehub',1,1,51.6,104,'LobeHub','在浏览器里使用多种模型|按用途保存助手|管理常用对话','打开项目主页的在线入口|创建账号并选择可用模型|新建助手，设置提示词并开始对话','云端服务与自托管版本的权益不同，以当前版本说明为准。']
].map(([id,name,desc,repo,cat,mode,stars,days,license,features,steps,warning]) => ({
  id,name,desc,cat,mode,stars,days,license,features,steps,warning,
  url:'https://github.com/'+repo, deploy:libDeploys[mode]
}));
const libState = {cat:0, mode:0, order:'推荐', recent:false, perkCat:0, limited:false};
function libSet(key, value) {
  libState[key]=value;
  repaint();
  for (const active of document.querySelectorAll('[data-lib-filter] [aria-pressed="true"]')) {
    const group=active.parentElement;
    if (group.scrollWidth>group.clientWidth) group.scrollLeft=active.offsetLeft-(group.clientWidth-active.offsetWidth)/2;
  }
}
function libFilters(items,key,label) {
  return `<div class="lib-pills" role="group" aria-label="${label}" data-lib-filter="${key}">${items.map((x,i)=>`<button aria-pressed="${libState[key]===i}" onclick="libSet('${key}',${i})">${x}</button>`).join('')}</div>`;
}
function libExternal(url, body, classes='') {
  return `<a class="${classes}" href="${url}" rel="noopener noreferrer" target="_blank">${body} ${icon('up',15)}</a>`;
}
function libToolCard(t) {
  return `<article class="panel lib-tool">
    <div class="lib-head">${toolLogo(t.id,46)}<div><h2><button onclick="go('tool','${t.id}')">${t.name}</button></h2><small>${libCategories[t.cat]}</small></div><span class="lib-stars">${icon('star',14)} ${t.stars}k</span></div>
    <p>${t.desc}</p>
    <div class="lib-type"><span class="tag">${t.deploy}</span><span class="tag">${t.license}</span></div>
    <div class="lib-tail"><small>${t.days===0?'今天':t.days+' 天前'}更新</small>${libExternal(t.url,'GitHub')}<button onclick="go('tool','${t.id}')">详情与配套 ${icon('arrow',15)}</button></div>
  </article>`;
}
function toolsPage() {
  const s=libState;
  let visible=TOOLS.filter(t=>(!s.cat||t.cat===s.cat)&&(!s.mode||t.mode===s.mode)&&(!s.recent||t.days<=90));
  if (s.order==='Star 数') visible.sort((a,b)=>b.stars-a.stars);
  if (s.order==='最近更新') visible.sort((a,b)=>a.days-b.days);
  return `${pageTitle('OPEN SOURCE','开源工具库','按使用场景和部署方式，挑选适合你的 GitHub 项目。')}
    <section class="lib-page lib-tools">
      <div class="lib-controls">
        ${libFilters(libCategories,'cat','项目分类')}
        <div class="lib-sort"><span>部署门槛</span>${libFilters(libDeploys,'mode','部署门槛')}
        <div class="lib-sort-end"><label><input type="checkbox" ${s.recent?'checked':''} onchange="libSet('recent',this.checked)">近 90 天有更新</label>
        <select aria-label="工具排序" onchange="libSet('order',this.value)">${['推荐','Star 数','最近更新'].map(x=>`<option ${x===s.order?'selected':''}>${x}</option>`).join('')}</select><span>${visible.length} 项</span></div></div>
      </div>
      <div class="lib-grid">${visible.map(libToolCard).join('')||`<div class="panel lib-empty">没有符合当前条件的项目<button class="btn" onclick="Object.assign(libState,{cat:0,mode:0,recent:false});repaint()">重置筛选</button></div>`}</div>
      <p class="lib-note">星标与更新记录为页面示例。部署前请查阅仓库的最新许可和硬件要求。</p>
    </section>`;
}
function toolPage(id) {
  const t=TOOLS.find(x=>x.id===id)||TOOLS[0];
  const meta=[['GitHub Star',t.stars+'k'],['最近提交',t.days>0?t.days+' 天前':'今天'],['开源协议',t.license],['部署门槛',t.deploy]];
  const recommended=t.id==='comfy'||t.id==='mineru'?'cloud':'api';
  return `<section class="lib-page lib-detail">
    <button class="lib-back" onclick="go('tools')">${icon('arrow',16)} 返回工具库</button>
    <header class="lib-profile">${toolLogo(t.id,78)}
      <div><small>${libCategories[t.cat]} &nbsp; / &nbsp; ${t.deploy}</small><h1>${t.name}</h1><p>${t.desc}</p></div>
      ${libExternal(t.url,icon('github',18)+' 访问 GitHub','btn primary')}
    </header>
    <div class="lib-columns">
      <article class="panel lib-guide">
        <h2>适用场景</h2><ul>${t.features.split('|').map(x=>`<li>${icon('check',16)} ${x}</li>`).join('')}</ul>
        <h2>快速上手</h2><ol>${t.steps.split('|').map((x,i)=>`<li><span>0${i+1}</span>${x}</li>`).join('')}</ol>
        ${['mineru','comfy','vllm','langfuse','ollama'].includes(t.id)?`<h2>配套工具</h2>${(t.id==='ollama'?['cherry','webui']:['ollama','dify']).map(id=>`<button class="lib-related" onclick="go('tool','${id}')">${toolLogo(id,27)} ${TOOLS.find(x=>x.id===id).name} ${icon('arrow',16)}</button>`).join('')}`:`<h2>推荐搭配模型</h2>${MODELS.slice(0,3).map(({id,name,price},i)=>`<button class="lib-related" onclick="go('model','${id}')">${logo(id,25)} <strong>${name}</strong><span>${['逻辑推理','编程与重构','多模态理解'][i]}</span><b>$${price.toFixed(4)} / 次</b>${icon('arrow',15)}</button>`).join('')}`}
      </article>
      <aside>
        <section class="panel lib-meta"><h2>项目状态</h2>${meta.map(([key,value])=>`<div><span>${key}</span><strong>${value}</strong></div>`).join('')}</section>
        <section class="panel lib-note-box"><h2>${icon('shield',17)} 使用提醒</h2><p>${t.warning}</p></section>
        <section class="panel lib-offer"><h2>省钱配套</h2><button onclick="openPerk('${recommended}')">${PERKS.find(x=>x.id===recommended).name}${icon('arrow',16)}</button><button onclick="go('bundles')">场景省钱套装 ${icon('arrow',16)}</button></section>
      </aside>
    </div>
  </section>`;
}

const libPerkCats=['全部','API 与云算力','编程与效率','VPS 与域名','开发者教育包'];
const PERKS = [
  ['api','API 新人免费体验额度','无需绑卡，注册后创建首个 API 密钥。',1,'bolt','Google AI Studio','12-29','仅限支持的国家和地区，按模型限制每分钟请求量。','https://ai.google.dev/gemini-api/docs/pricing','免费层'],
  ['cloud','云算力开发者赠额','完成开发者认证，领取云服务试用额度。',1,'cpu','Google Cloud','12-28','部分 GPU 实例不在试用范围内，启用付费项前请设置预算提醒。','https://cloud.google.com/free','新用户'],
  ['cdn','免费 DNS 与 CDN 计划','绑定已有域名，为个人站点启用全球加速。',3,'globe','Cloudflare','12-26','需拥有域名并修改名称服务器。免费计划不含所有高级安全功能。','https://www.cloudflare.com/plans/free/','长期可用'],
  ['edu','学生开发者资源包','通过在校身份验证，获取开发工具与云服务权益。',4,'book','GitHub Education','12-28','需提供可验证的在读证明，到期后需要重新认证。不同合作方的兑换时限可能不同。','https://education.github.com/pack','学生专享'],
  ['vps','轻量云主机试用','为独立项目申请入门实例与存储配额。',3,'box','AWS Lightsail','12-28','仅限指定实例和地区。试用结束后可能按量扣费，请及时备份并停用。','https://aws.amazon.com/lightsail/pricing/','限新户'],
  ['ide','编程工具教育授权','使用学校邮箱验证，申请专业开发工具。',2,'code','JetBrains','12-28','仅限非商业学习和教学用途，续期时需要重新验证身份。','https://www.jetbrains.com/community/education/','教育优惠'],
  ['trial','云平台开发体验额度','示例额度为 50 美元，自发放起 60 天内有效。',1,'clock','云服务体验','12-28','限新用户，实际额度、地区和到期日以活动页为准。','https://cloud.google.com/free','剩余 5 天',true],
  ['host','轻量云主机体验月','为短期开发或演示环境申请试用主机。',3,'clock','主机试用','12-28','需完成身份验证。活动结束前请备份文件，并检查是否开启自动续费。','https://aws.amazon.com/free/','剩余 12 天',true]
].map(([id,name,desc,cat,symbol,source,date,warning,url,offer,limited=false])=>({id,name,desc,cat,symbol,source,date,warning,url,offer,limited,category:libPerkCats[cat]}));
function openPerk(id) {
  const p=PERKS.find(x=>x.id===id)||PERKS[0];
  modal(p.name,`<div class="lib-pop">
    <div class="lib-mini">${icon(p.symbol,18)} ${p.source} <span class="tag">${p.offer}</span></div>
    <h3>领取条件</h3><p>${p.desc}</p>
    <h3>使用提醒</h3><p>${p.warning}</p>
    <small>示例核验日 2026-${p.date} · 权益和有效期以官方页面为准</small>
    ${libExternal(p.url,'查看官方方案','btn primary')}
  </div>`);
}
function libPerkNav(active) {
  return `<div class="tabs lib-perk-nav">${['常青高价值','限时机会','场景省钱套装'].map((label,i)=>`<button class="${active===i?'active':''}" aria-pressed="${active===i}" onclick="libPerkSection(${i})">${i===2?icon('layers',16):''}${label}</button>`).join('')}</div>`;
}
function libPerkSection(i) {
  libState.limited=i===1;
  libState.perkCat=0;
  if(i===2) go('bundles');
  else if(document.querySelector('.lib-perks')) repaint();
  else go('perks');
}
function perksPage() {
  const s=libState, list=PERKS.filter(p=>p.limited===s.limited);
  const items=list.filter(p=>!s.perkCat||p.cat===s.perkCat);
  return `${pageTitle('BENEFITS','福利专区','从 API 体验额度到开发者教育包，先看领取门槛，再选适合你的权益。')}
    <section class="lib-page lib-perks">
      ${libPerkNav(s.limited?1:0)}
      <div class="lib-perk-filters">${libFilters(libPerkCats,'perkCat','福利类型')}<span>${items.length} 项权益</span></div>
      <div class="lib-grid">
        ${items.map(p=>`<article class="panel lib-ticket" data-p="${p.cat}">
            <div class="lib-mini"><span class="lib-emblem">${icon(p.symbol,22)}</span><strong>${p.source}</strong><span class="tag">${p.offer}</span></div>
            <h2><button onclick="openPerk('${p.id}')">${p.name}</button></h2><p>${p.desc}</p>
            <div class="lib-tail"><small>${icon('shield',14)} ${p.date} 核验</small><button onclick="openPerk('${p.id}')">查看领取条件 ${icon('arrow',15)}</button></div>
          </article>`).join('')||`<div class="panel lib-empty">该类别暂无${s.limited?'限时':'常青'}权益<button class="btn" onclick="libSet('perkCat',0)">查看全部类别</button></div>`}
      </div>
      ${s.limited?`<details class="panel lib-expired"><summary>已结束的活动 · 2 项</summary><div>开源项目云资源计划 <small>12-20 结束</small></div><div>开发者年度订阅优惠 <small>12-12 结束</small></div></details>`:''}
      <p class="lib-note">权益、核验记录与限时活动为设计示例，请以各服务的最新官方条款为准。</p>
    </section>`;
}
const libPacks = [
  {title:'零显卡起步套装',desc:'刚接触 AI 的办公与学习用户',kicker:'ESSENTIALS',symbol:'bolt',tag:'轻量入门',benefit:'$0',unit:'起 / 月',note:'基础问答无需单独购置硬件',items:[
    ['Qwen 2.5','轻量对话，处理摘要与常规写作。','model','qwen'],
    ['LobeChat','浏览器中创建助手，免本地部署。','tool','lobe'],
    ['API 新人体验额度','在免费层内尝试多种模型。','perk','api']
  ],steps:['创建在线助手，选择可用的免费模型。','准备一份简短文档，尝试摘要和问答。','检查免费层用量并设置请求上限。']},
  {title:'独立开发 API 组合',desc:'频繁调用 API 与开发 Agent 的用户',kicker:'DEVELOPER',symbol:'code',tag:'编辑推荐',benefit:'64%',unit:'预估降本',note:'优先复用缓存，按任务路由模型',items:[
    ['DeepSeek-R1','把高难度推理交给专用模型。','model','deepseek'],
    ['LiteLLM','集中管理接口、预算与备用模型。','tool','litellm'],
    ['免费 DNS 与 CDN','为项目站点接入基础加速服务。','perk','cdn']
  ],steps:['准备模型密钥，在网关添加主要与备用路由。','把重复指令放在提示词开头，观察缓存命中。','为每个项目设置预算，按月对照实际账单。']},
  {title:'内容创作与效率套装',desc:'经常写长文、整理文献与报告的用户',kicker:'CREATOR',symbol:'book',tag:'内容创作',benefit:'128K',unit:'上下文',note:'从资料检索到长文编排',items:[
    ['GPT-4o','整合图片与文字，梳理创作提纲。','model','gpt'],
    ['Cherry Studio','用本地知识库归类写作素材。','tool','cherry'],
    ['学生开发者资源包','符合教育条件时申请协作工具。','perk','edu']
  ],steps:['按项目整理素材，在知识库中导入文档。','分章节生成提纲，并核对每段引用的原文。','统一校对风格，导出 Markdown 后排版。']}
];
function openBundle(index=0) {
  const pack=libPacks[index]||libPacks[0];
  modal(pack.title,`<div class="lib-pop"><h3>资源清单</h3>${pack.items.map(([name,,route,id],i)=>`<button class="lib-related" onclick="libJump(this,'${route}','${id}')"><span>${['模型','工具','福利'][i]}</span><strong>${name}</strong>${icon('arrow',16)}</button>`).join('')}
    <h3>搭配步骤</h3><ol>${pack.steps.map(step=>`<li>${step}</li>`).join('')}</ol><small>费用为示例估算，实际开销取决于调用次数、上下文长度与服务商定价。</small></div>`);
}
function libJump(btn,route,id) {
  const dialog=btn.closest('dialog');
  if (dialog) dialog.close();
  if(route==='perk') openPerk(id); else go(route,id);
}
function bundlesPage() {
  return `${pageTitle('STARTER KITS','场景省钱套装','把模型、开源工具和可用权益组合起来，按自己的工作方式选一套。')}
    <section class="lib-page lib-bundles">
      ${libPerkNav(2)}
      <div class="lib-grid">
        ${libPacks.map((k,i)=>`<article class="panel lib-pack" data-p="${i+1}">
          <header><div class="lib-mini"><span>0${i+1} / ${k.kicker}</span><span class="tag">${k.tag}</span></div>
          <h2>${k.title}</h2><p>${k.desc}</p>
          <div class="lib-benefit"><strong>${k.benefit}</strong> ${k.unit}<span>${icon(k.symbol,32)}</span></div></header>
          <div class="lib-pack-body">
            ${k.items.map(([name,desc,route,id],j)=>`<button class="lib-resource" onclick="${route==='perk'?`openPerk('${id}')`:`go('${route}','${id}')`}"><small>${['模型','工具','福利'][j]}</small><span><strong>${name}</strong>${desc}</span>${icon('up',15)}</button>`).join('')}
            <p>${k.note}</p><button class="btn ${i===1?'primary':''}" onclick="openBundle(${i})">查看完整清单 ${icon('arrow',16)}</button>
          </div>
        </article>`).join('')}
      </div><p class="lib-note">费用与降幅为示例估算，具体价格与使用限制请查看各服务的官方说明。</p>
    </section>`;
}
