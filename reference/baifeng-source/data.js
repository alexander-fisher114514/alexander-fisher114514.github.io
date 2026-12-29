const MODELS = [
 {id:'deepseek',name:'DeepSeek-R1',score:91.2,value:94.1,speed:38.5,latency:1850,price:0.0028,context:'128K',color:'#4378ff',desc:'复杂推理与数学解题，适合多步规划。',dims:[95,92,84,0,83,82,78,94],open:true,url:'https://chat.deepseek.com/'},
 {id:'claude',name:'Claude Sonnet',score:88.4,value:71.0,speed:64,latency:420,price:0.024,context:'200K',color:'#e87441',desc:'代码生成与重构，擅长处理长文档。',dims:[86,96,95,88,91,90,85,71],open:false,url:'https://claude.ai/'},
 {id:'gpt',name:'GPT-4o',score:86.1,value:74.5,speed:82.1,latency:310,price:0.015,context:'128K',color:'#23b38f',desc:'图文理解与实时问答，响应迅速。',dims:[82,87,91,94,81,84,93,75],open:false,url:'https://chatgpt.com/'},
 {id:'gemini',name:'Gemini Pro',score:85.8,value:79.6,speed:59.3,latency:435,price:0.011,context:'1M',color:'#995fea',desc:'长上下文检索与跨文档信息提取。',dims:[86,85,88,89,98,87,82,80],open:false,url:'https://gemini.google.com/'},
 {id:'qwen',name:'Qwen2.5-7B',score:76.6,value:96.4,speed:87.2,latency:250,price:0.0008,context:'128K',color:'#8b70ff',desc:'低成本中文摘要，可在本地部署。',dims:[73,79,80,0,74,72,95,96],open:true,url:'https://chat.qwen.ai/'}
];
const NEWS=[
 ['12.29','降价','DeepSeek-R1 缓存输入价格下调 50%','重复使用的上下文命中缓存后，输入费用降至每百万 Token 0.05 美元。','将系统提示和固定文档放在请求开头，连续对话就能复用这部分输入。','model','deepseek','S'],
 ['12.28','新模型','新一代 70B 视觉推理模型开放权重','新模型支持 128K 上下文，可同时处理多张图像和文档。','需要离线分析图片时，可先用本地工具测试显存占用和响应速度。','tool','ollama','S'],
 ['12.26','接口退场','旧版 v1 文本接口将于明年 2 月停用','示例服务商将于 2027 年 2 月 28 日关闭旧版兼容接口，过期请求将返回 410。','列出仍在使用的端点，用小流量验证 v2 返回格式后再迁移。','tools','','A'],
 ['12.25','限免','云平台新增开发者体验额度','新开发者完成身份验证后可申请云资源体验，具体条件以供应商页面为准。','先设置预算上限，在试用期结束前释放空闲实例。','perks','','A'],
 ['12.24','开源','Cherry Studio 新增 MCP 工具调用','多模型桌面客户端可连接本地工具，在会话中调用搜索和文档服务。','只为可信工具开放必要的文件权限，使用前检查调用参数。','tool','cherry','B'],
 ['12.22','降价','Qwen2.5-7B 批量推理费用下调 25%','异步批处理扩大折扣范围，适合不需要即时返回的摘要和分类任务。','将离线任务合并提交，按成功条数对比实际开销。','model','qwen','A'],
 ['12.20','开源','Dify 工作流支持导出与共享','团队可通过导出配置复用应用流程，减少重复搭建。','分享前移除私有地址与密钥，导入后重新绑定模型提供商。','tool','dify','B'],
 ['12.18','新模型','Gemini Pro 长文本分析能力更新','超长文档支持跨章节内容引用，方便追溯信息来源。','将多份报告整理成带章节编号的文本，再让模型逐条给出依据。','model','gemini','B'],
 ['12.12','开源','Ollama 增加轻量模型部署选项','量化模型占用更小，方便个人设备离线运行。','从较小参数量开始，结合可用内存测试并发。','tool','ollama','A']
];
const PAGES={home:'首页',compare:'模型对比',model:'模型详情',news:'动态雷达',tools:'开源工具库',tool:'工具详情',perks:'福利专区',bundles:'省钱套装'};
const STYLES=['','黑白远峰','蓝晶实验室','小特周刊','灵感卡社','粒子观测站'];
const icons={
 arrow:'M3 12h18m-7-7 7 7-7 7',left:'M21 12H3m7 7-7-7 7-7',right:'m9 5 7 7-7 7',up:'M5 19 19 5M5 5h14v14',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2.2 5.3L21 21',
 check:'m4 12 5 5L20 6', menu:'M3 7h18M3 16h18',close:'m5 5 14 14M5 19 19 5',
 copy:'M9 9h12v12H9zM4 15H3V3h12v2',plus:'M4 12h16m-8-8v16',minus:'M4 12h16',
 download:'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',
 star:'m12 2 3.1 6.5 7.1 1-5.1 5 .9 7-6-3.3-6 3.3.9-7-5.1-5 7.1-1Z',
 github:'M9 21v-3c0-1 .2-1.5.6-2-3.1-.4-6.1-1.4-6.1-6.8 0-1.4.5-2.6 1.4-3.4-.3-.7-.6-2.2.2-3.7 0 0 1.2-.5 4.1 1.3a15 15 0 0 1 5.6 0C17.7 1.6 19 2 19 2c.7 1.6.4 3 .2 3.8.8.8 1.3 2 1.3 3.4 0 5.4-3 6.4-6.1 6.8.4.5.6 1.2.6 2v3M9 19c-6 2-4-3-7-3',
 gift:'M3 8h18v5H3zM5 13v8h14v-8M12 8v13m0-13C1 8 5-4 12 8c7-12 11 0 0 0Z',
 box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M8 5l8 5',bolt:'M14 2 4 14h7l-1 8 10-12h-7z',code:'m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
 clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6v6l4 2',
 shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',filter:'M3 6h18M6 12h12M9 18h6',
 bookmark:'M5 3h14v18l-7-5-7 5z',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q8 10 0 20-8-10 0-20',
 book:'M3 4q6-2 9 1 3-3 9-1v16q-6-2-9 1-3-3-9-1zM12 5v16',cpu:'M5 5h14v14H5ZM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',mail:'M3 4h18v16H3zM3 5l9 8 9-8',
 radar:'M12 2A10 10 0 1 0 22 12M12 7a5 5 0 1 0 5 5m-5 0L21 3',home:'m3 10 9-8 9 8v11h-6v-7H9v7H3Z',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 rss:'M4 4a16 16 0 0 1 16 16M4 11a9 9 0 0 1 9 9M4 18a1 1 0 1 1 0 2 1 1 0 1 1 0-2'
};
function icon(id,size=18){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[id]||icons.arrow}"/></svg>`}
function logo(id,size=32){return `<img class="model-logo mark-${id}" width="${size}" height="${size}" src="assets/${id==='gpt'?'openai':id+'-color'}.svg" alt="">`}
function brandMark(){
 const shapes=['','<path d="M0 28 13 6h6L6 28zm9 0L22 6h6L15 28zm9 0 9-15 9 15z"/>',
 Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30} 18 18)" d="M16 1h4l2 11h-4z"/>`).join(''),
 '<rect x="2" y="2" width="32" height="32"/><path d="M8 20h20M18 8v20M8 13h20M8 26l20-17" fill="none" stroke="var(--bg)" stroke-width="2"/>',
 '<path d="M18 1q6 0 6 8 10-2 11 6t-8 8q5 10-4 12-5 1-7-5-8 7-13 0-3-6 3-9-9-4-4-11 4-5 10-1 0-7 6-7Z"/><g fill="#fff"><ellipse cx="14" cy="16" rx="2" ry="4"/><ellipse cx="22" cy="16" rx="2" ry="4"/></g><path d="M12 23q6 6 12 0" fill="none" stroke="white" stroke-width="2"/>',
 '<path d="M16 1h4v9l7-6 4 4-6 7h10v6H25l6 7-4 4-7-6v9h-4v-9l-7 6-4-4 6-7H1v-6h10L5 8l4-4 7 6Z"/><circle cx="18" cy="18" r="4" fill="var(--bg)"/>' ];
 return `<svg width="34" height="34" fill="currentColor" viewBox="0 0 36 36" aria-hidden="true">${shapes[theme]}</svg>`
}
