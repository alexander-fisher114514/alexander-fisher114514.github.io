/* Model explorer. All prices and dimensions read from the same snapshot as Home. */
const mcAxes = ['逻辑推理', '代码工具', '语言指令', '多模态', '有效上下文', '可靠性', '响应速度', '性价比'];
const mcProfiles = {
  deepseek: ['DeepSeek', '复杂推理', '数学推导、算法验证和复杂问题拆解', '纯文本推理任务。处理图片时，先使用视觉模型提取关键信息。'],
  claude: ['Anthropic', '代码开发', '代码重构、长文编辑和多步工具调用', '批量处理前可先用短样本确认输出长度，控制长文生成费用。'],
  gpt: ['OpenAI', '多模态', '图文理解、交互问答和实时助手', '图片输入也会产生用量。高分辨率识别前，建议裁去无关区域。'],
  gemini: ['Google', '长文档', '跨文档问答、长上下文检索和图像分析', '超长输入可能触发分段定价，批量导入前请核对上下文和额度。'],
  qwen: ['通义千问', '轻量部署', '中文摘要、信息提取和轻量本地服务', '本地速度与硬件和量化方案有关，多轮任务需要留出足够的显存。']
};
const mcState = {
  picks: ['deepseek', 'claude', 'gpt'], mode: 'radar', filter: 'all',
  monthly: 1000, query: '', focus: '', priceView: 'request', task: '均衡'
};
// Task scores are illustrative weighted averages, separate from the published overall score.
const mcWeights = {
  '编程': [25,45,10,0,5,10,5,0],
  '写作': [10,0,50,0,15,15,5,5],
  '长文档': [10,0,15,0,50,20,0,5]
};
function mcTaskScore(m) {
  const weights=mcWeights[mcState.task];
  return weights ? weights.reduce((sum,weight,i)=>sum+weight*m.dims[i]/100,0) : m.score;
}
const mcThemes = {
  light: ['#2461db', '#d34a20', '#00805e', '#913cce', '#926500'],
  dark: ['#8bb9ff', '#ff926b', '#50e0bd', '#d0a3ff', '#ffda71']
};
function mcRestore() {
  const p = new URLSearchParams(location.search);
  if (!p.has('models')) return;
  const ids = [...new Set(p.get('models').split(','))].filter(id => MODELS.some(m => m.id === id));
  if (ids.length) mcState.picks = ids.slice(0,4);
  if (['score','value'].includes(p.get('sort'))) mcState.mode = p.get('sort');
  if (Object.hasOwn(mcWeights,p.get('task'))) mcState.task=p.get('task');
}
function mcColor(m) {
  const i = MODELS.indexOf(m);
  if (theme === 5) return ['#67ffd2','#9f9cff','#ffb969','#ff8ecf','#67caff'][i] || m.color;
  return mcThemes[theme === 1 ? 'dark' : 'light'][i] || m.color;
}
function mcPicks() {
  return mcState.picks.map(id => MODELS.find(m => id === m.id)).filter(Boolean);
}
function mcPrice(p) { return '$' + Number(p).toFixed(4); }
function mcNumber(n) { return Number(n).toLocaleString('en-US'); }
function mcEscape(text) {
  return String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function mcRepaint() {
  const previous=document.activeElement;
  const preserve=previous?.matches('.mc-area button:focus-visible');
  const index=preserve ? Array.from(document.querySelectorAll('.mc-area button')).indexOf(previous) : -1;
  repaint();
  if (index>=0) document.querySelectorAll('.mc-area button')[index]?.focus({preventScroll:true});
}
function mcChange(prop, value) {
  mcState[prop] = value;
  if (prop === 'mode') mcState.query = '';
  mcRepaint();
}
function mcChoose(id) {
  const i = mcState.picks.indexOf(id);
  if (i !== -1) {
    if (mcState.picks.length === 1) return toast('至少保留一款模型');
    mcState.picks.splice(i,1);
    if (mcState.focus === id) mcState.focus = '';
  } else {
    if (mcState.picks.length === 4) return toast('最多同时对比 4 款模型，请先取消一款');
    mcState.picks.push(id);
  }
  mcRepaint();
}
function mcCompare(id) {
  if (!mcState.picks.includes(id)) mcState.picks = [id, ...mcState.picks.slice(0,3)];
  if (mcState.picks.length === 1) mcState.picks.push(MODELS.find(m => m.id !== id).id);
  Object.assign(mcState, { mode: 'radar', query: '', filter: 'all', focus: id });
  go('compare');
}
function mcFilterText(q) {
  mcState.query = q;
  const results = document.querySelector('.mc-picklist');
  if (results) results.innerHTML = mcPickRows();
}
function mcList() {
  return MODELS.filter(m => mcState.filter === 'all' ||
    (mcState.filter === 'open' && m.open) ||
    (mcState.filter === 'multi' && m.dims[3] > 0) ||
    (mcState.filter === 'domestic' && ['deepseek','qwen'].includes(m.id)));
}
function mcPickRows() {
  const query = mcState.query.toLowerCase().trim();
  const shown = mcList().filter(m => (m.name + ' ' + mcProfiles[m.id].join(' ')).toLowerCase().includes(query));
  if (!shown.length) return '<div class="mc-empty">没有匹配的模型<button onclick="mcClear()">清除筛选</button></div>';
  return shown.map(m => {
    const isOn = mcState.picks.includes(m.id);
    return `<button class="mc-pick" aria-pressed="${isOn}" style="--mc-color:${mcColor(m)}" onclick="mcChoose('${m.id}')">
      ${logo(m.id,29)}<span>${m.name}<small>${mcProfiles[m.id][1]}</small></span>
      <i>${isOn ? icon('check',14) : ''}</i>
    </button>`;
  }).join('');
}
function mcClear() { Object.assign(mcState, {filter:'all', query:''}); repaint(); }
function mcHead(num,title,end='') {
  return `<div class="mc-head" style="--mc-index:'${num}'"><h2><span aria-hidden="true"></span>${title}</h2>${end}</div>`;
}
function mcPicker() {
  return `<section class="panel mc-picker">
    ${mcHead('01','对比模型',`<b class="mc-counter">${mcState.picks.length} / 4</b>`)}
    <label class="mc-search">${icon('search',16)}
      <input type="search" placeholder="搜索模型或厂商" aria-label="搜索模型或厂商" value="${mcEscape(mcState.query)}" oninput="mcFilterText(this.value)">
    </label>
    <div class="mc-picklist">${mcPickRows()}</div>
  </section>`;
}
function mcPoint(i,r) {
  const a = i * Math.PI / 4;
  return [210 + Math.sin(a)*r, 170 - Math.cos(a)*r].map(n=>Number(n.toFixed(2)));
}
function mcRadar(models, focus='') {
  const dark = [1,5].includes(theme);
  const axis = dark ? '#d4dedf' : theme === 3 ? '#38322b' : '#394255';
  const grid = dark ? '#849ca9' : '#738195';
  const round = [2,5].includes(theme);
  const points = r => mcAxes.map((_,i) => mcPoint(i,r).join(',')).join(' ');
  const ring = (r, style) => round ? `<circle cx="210" cy="170" r="${r}" ${style}/>` : `<polygon points="${points(r)}" ${style}/>`;
  const coordinates = m => mcAxes.map((_,i) => m.dims[i] ? mcPoint(i, Math.min(m.dims[i],100)*1.33) : null);
  const labels = [[210,13],[327,58],[378,170],[327,282],[210,327],[93,282],[42,170],[93,58]];
  const chart = [...models].sort((a,b) => Number(a.id === focus)-Number(b.id === focus));
  return `<svg class="mc-chart" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${models.map(m=>m.name).join('、')} 八维能力对比" viewBox="0 0 420 340" font-family="Arial, Microsoft YaHei, sans-serif">
    <g stroke="${grid}" fill="none" stroke-width=".8">
      ${[1,2,3,4,5].map(i=>ring((i*26.6).toFixed(1), `stroke-opacity="${i===5 ? .62 : .39}" ${theme===1 && i!==5 ? 'stroke-dasharray="2 3"' : ''}`)).join('')}
      ${mcAxes.map((_,i)=>`<path d="M210 170 L${mcPoint(i,133)}" stroke-opacity=".4"/>`).join('')}
      ${round ? Array.from({length:80},(_,i)=>`<path d="M${mcPoint(i/10,136)} L${mcPoint(i/10,i%5 ? 138 : 141)}" stroke-opacity=".6"/>`).join('') : ''}
    </g>
    <g fill="${axis}" text-anchor="middle" font-size="13.5" font-weight="500">
      ${mcAxes.map((a,i)=>`<text x="${labels[i][0]}" y="${labels[i][1]+4.5}">${a}</text>`).join('')}
    </g>
    ${chart.map(m => {
      const color=mcColor(m), coords=coordinates(m), focused=m.id===focus;
      return `<g data-model="${m.id}" opacity="${!focus || focused ? 1 : .24}">
        <polygon points="${coords.filter(Boolean).join(' ')}" fill="${color}" fill-opacity="${models.length===1 || focused ? .21 : .07}"/>
        ${coords.map((pt,i)=>{
          if (!pt) return '';
          const next=coords[(i+1)%8], end=next||coords[(i+2)%8];
          return `<path d="M${pt}L${end}" stroke="${color}" stroke-width="${focused || models.length===1 ? 2.6 : 2}" ${!next?'stroke-dasharray="2 4"':(m.id==='gpt' && models.length>1 ? 'stroke-dasharray="5 3"':'')}/>`;
        }).join('')}
        ${coords.map((pt,i)=>pt?`<circle cx="${pt[0]}" cy="${pt[1]}" r="3.1" fill="${color}" stroke="${dark?'#101217':'white'}" stroke-width="1"><title>${m.name} · ${mcAxes[i]} ${m.dims[i]}</title></circle>`:'').join('')}
      </g>`;
    }).join('')}
    <g font-size="9" fill="${axis}" opacity=".75" font-family="Consolas, monospace">
      ${[20,40,60,80].map(v=>`<text x="215" y="${173-1.33*v}">${v}</text>`).join('')}
    </g>
  </svg>`;
}
function mcStage(models) {
  return `<section class="panel mc-stage">
    ${mcHead('02', '八维能力画像', `<div class="mc-actions">
      <button onclick="mcSave()" title="导出对比图" aria-label="导出对比图">${icon('download',17)}</button>
      <button onclick="mcCopy()" title="复制对比链接" aria-label="复制对比链接">${icon('copy',16)}</button>
    </div>`)}
    <div class="mc-plot">${mcRadar(models,mcState.focus)}</div>
    <div class="mc-key" onpointerleave="mcHighlight('')">${models.map(m=>`<button onpointerenter="mcHighlight('${m.id}')" onclick="mcChange('focus','${m.id===mcState.focus ? '' : m.id}')" aria-pressed="${m.id===mcState.focus}" style="--mc-color:${mcColor(m)}"><i></i>${m.name}</button>`).join('')}</div>
    <div class="mc-task">
      <small>选型权重</small>
      ${mcChoices('task',['均衡',...Object.keys(mcWeights)].map(task=>[task,task]),'mc-filters')}
    </div>
  </section>`;
}
function mcHighlight(id) {
  document.querySelectorAll('.mc-chart [data-model]').forEach(group => {
    group.style.opacity=id ? (group.dataset.model===id ? '1' : '.2') : '';
  });
}
function mcShareURL() {
  const u = new URL(location.href);
  u.searchParams.set('models',mcState.picks.join(','));
  u.searchParams.set('sort',mcState.mode);
  if (mcState.task==='均衡') u.searchParams.delete('task');
  else u.searchParams.set('task',mcState.task);
  return u.href;
}
async function mcCopy() {
  try {
    await navigator.clipboard.writeText(mcShareURL());
  } catch {
    const input=document.createElement('textarea');
    input.value=mcShareURL();
    document.body.appendChild(input);
    input.select();
    const copied=document.execCommand('copy');
    input.remove();
    if (!copied) { window.prompt('复制对比链接',mcShareURL()); return; }
  }
  toast('已复制对比链接');
}
function mcSave() {
  const models=mcPicks(), dark=[1,5].includes(theme);
  const svg=mcRadar(models).replace('viewBox=', 'width="840" height="680" viewBox=');
  const img=new Image();
  const src=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
  img.onload=()=>{
    const c=document.createElement('canvas');
    c.width=960; c.height=910;
    const ctx=c.getContext('2d');
    ctx.fillStyle=dark?'#11151c':'#ffffff';
    ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle=getComputedStyle(document.querySelector('.mc-stage')).backgroundColor;
    ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle=dark?'#ffffff':'#12151c'; ctx.textAlign='center';
    ctx.font='bold 28px "Microsoft YaHei", sans-serif';
    ctx.fillText('小特效率库   /   八维能力画像',480,58);
    ctx.drawImage(img,60,96);
    ctx.font='bold 21px Arial, sans-serif';
    models.forEach((m,i)=>{
      ctx.fillStyle=mcColor(m);
      ctx.fillText(m.name,480+(i-(models.length-1)/2)*218,842,210);
    });
    const a=document.createElement('a');
    a.download='小特效率库-模型对比.png'; a.href=c.toDataURL('image/png'); a.click();
    URL.revokeObjectURL(src);
  };
  img.onerror=()=>{URL.revokeObjectURL(src);toast('无法生成图片，请重试');};
  img.src=src;
}
function mcBudgetText() {
  const sorted=mcPicks().sort((a,b)=>a.price-b.price);
  const cheapest=sorted[0], count=mcState.monthly;
  const delta=(sorted.at(-1).price-cheapest.price)*count;
  return `<div class="mc-quote"><span>${cheapest.name} 预计月费</span><strong>$${(cheapest.price*count).toFixed(2)}</strong></div>
    <p>${delta>0 ? '与所选最高价相比，每月可省 <b>$'+delta.toFixed(2)+'</b>' : '按每次参考价估算，实际费用取决于用量。'}</p>`;
}
function mcBudgetUpdate(value) {
  mcState.monthly=Number(value);
  document.getElementById('mc-frequency').textContent=mcNumber(value)+' 次';
  document.querySelector('.mc-estimate').innerHTML=mcBudgetText();
}
function mcBudget() {
  return `<section class="panel mc-budget">
    <div class="mc-budget-title"><h2>月成本测算</h2><output for="mc-monthly" id="mc-frequency">${mcNumber(mcState.monthly)} 次</output></div>
    <input id="mc-monthly" type="range" aria-label="月请求次数" min="100" max="10000" step="100" value="${mcState.monthly}" oninput="mcBudgetUpdate(this.value)">
    <div class="mc-estimate">${mcBudgetText()}</div>
    <button class="btn primary" onclick="go('bundles')">查看省钱套装 ${icon('arrow',16)}</button>
  </section>`;
}
function mcSummary(models) {
  const weighted=mcState.task!=='均衡' && mcState.mode==='radar';
  const sorted=weighted ? models.slice().sort((a,b)=>mcTaskScore(b)-mcTaskScore(a)) : models;
  return `<section class="panel mc-summary">
    ${mcHead(mcState.mode==='radar'?'03':'02','选型摘要', '<small>每次估价</small>')}
    ${sorted.map(m=>`<button style="--mc-color:${mcColor(m)}" onclick="go('model','${m.id}')"><span><i></i>${m.name}<b>${mcPrice(m.price)}</b></span>
     <small>${mcProfiles[m.id][1]} · ${weighted?mcState.task+'分 '+mcTaskScore(m).toFixed(1):'综合分 '+m.score.toFixed(1)} ${icon('up',14)}</small></button>`).join('')}
  </section>`;
}
function mcRanking() {
  const field = mcState.mode === 'value' ? 'value':'score';
  const weighted=mcState.task!=='均衡' && mcState.mode==='radar';
  const score=m=>weighted ? mcTaskScore(m) : m.score;
  const ordered = mcList().sort((a,b)=>field==='value' ? b.value-a.value : score(b)-score(a));
  return `<section class="panel mc-ranking">
    ${mcHead(mcState.mode === 'radar' ? '04' : '01',weighted ? mcState.task+'排行' : (field === 'value' ? '性价比排行' : '综合排行'), `<small>${ordered.length} 款模型</small>`)}
    ${weighted ? '<p class="mc-formula">权重占比　'+mcWeights[mcState.task].map((w,i)=>w?mcAxes[i]+' '+w+'%':'').filter(Boolean).join(' · ')+'</p>':''}
    <div class="mc-rline mc-column"><span>排名</span><span>模型</span><span ${field==='value'?'class="mc-hide"':''}>${weighted?'加权分':'综合分'}</span><span ${field==='score'?'class="mc-hide"':''}>性价比</span><span>首字延迟</span><span>吞吐速度</span><span>每次估价</span><span></span></div>
    ${ordered.map((m,i)=>`<button class="mc-rline" style="--mc-color:${mcColor(m)}" onclick="go('model','${m.id}')">
      <span class="mc-no">${String(i+1).padStart(2,'0')}</span><span class="mc-listname">${logo(m.id,27)}<b>${m.name}</b></span>
      <span class="mc-benchmark ${field==='score'?'mc-leading':''}">${score(m).toFixed(1)}<i style="--bar:${score(m)}%"></i></span>
      <span class="mc-benchmark ${field==='value'?'mc-leading':''}">${Number(m.value).toFixed(1)}<i style="--bar:${m.value}%"></i></span>
      <span>${m.latency} ms</span><span>${m.speed} TPS</span>
      <span class="mc-rprice">${mcPrice(m.price)}</span><span>${icon('right',16)}</span>
    </button>`).join('')}
  </section>`;
}
function mcChoices(prop,options,cls='tabs') {
  return `<div class="${cls}">${options.map(([v,label])=>`<button onclick="mcChange('${prop}','${v}')" aria-pressed="${mcState[prop]===v}" class="${mcState[prop]===v ? 'active':''}">${label}</button>`).join('')}</div>`;
}
function modelsPage() {
  const picks=mcPicks();
  return `${pageTitle('MODEL INDEX','模型库与多维对比','从能力、速度和调用成本出发，挑选适合你的 AI 模型。')}
    <div class="mc-area">
      <div class="mc-controls">
        ${mcChoices('mode',[['radar','雷达对比'],['score','综合排行'],['value','性价比']])}
        ${mcChoices('filter',[['all','全部'],['open','开源'],['multi','多模态'],['domestic','国内直连']],'mc-filters')}
      </div>
      ${mcState.mode==='radar' ?
        `<div class="mc-dashboard">
          ${mcPicker()}${mcStage(picks)}
          <div class="mc-sidebar">${mcSummary(picks)}${mcBudget()}</div>
        </div>` : ''}
      ${mcRanking()}
      ${mcState.mode!=='radar'? `<div class="mc-row">${mcSummary(picks)}${mcBudget()}</div>`:''}
    </div>`;
}
function mcReport(m) {
  const descriptions = [
    `适用于${mcProfiles[m.id][2]}。`,
    '考察代码生成、问题修复与多步工具调用。',
    '考察中文表达、格式约束与复杂指令遵循。',
    m.dims[3] ? '考察图像理解、图表提取和跨模态问答。' : '未纳入视觉实测，雷达图以虚线跳过此项。',
    `上下文窗口 ${m.context}，长文问答建议保留输出空间。`,
    '考察事实一致性，重要结论仍应核对原文。',
    `首字延迟 ${m.latency} ms，生成速度约 ${m.speed} TPS。`,
    `每次参考价 ${mcPrice(m.price)}，按相同任务规模估算。`
  ];
  return `<section class="panel mc-report">
    ${mcHead('02','能力解析','<small>满分 100</small>')}
    ${mcAxes.map((axis,i)=>`<div class="mc-axis">
      <b>${axis}</b>
      <span class="mc-benchmark">${m.dims[i]||'—'}<i style="--bar:${m.dims[i]||0}%"></i></span>
      <p>${descriptions[i]}</p>
    </div>`).join('')}
  </section>`;
}
function mcPrices(m) {
  const monthly = mcState.priceView==='monthly';
  return `<section class="panel mc-prices">
    <div class="mc-price-title">
      ${mcHead('03','调用与成本')}
      ${mcChoices('priceView', [['request','单次估价'],['monthly','每月千次']],'mc-filters')}
    </div>
    <div class="mc-route">
      <div><b>官方 API</b><p>根据输入、输出长度与缓存命中量计费</p></div>
      <strong>${monthly ? '$'+(m.price*1000).toFixed(2) : mcPrice(m.price)}</strong>
      <a href="${m.url}" target="_blank" rel="noopener noreferrer" class="btn">访问官网 ${icon('up',15)}</a>
    </div>
    <div class="mc-route">
      <div><b>API 组合方案</b><p>按场景搭配调用渠道和工具，控制月度预算</p></div>
      <strong>按用量</strong>
      <button class="btn" onclick="go('bundles')">查看套装 ${icon('arrow',15)}</button>
    </div>
    ${m.open ? `<div class="mc-route">
      <div><b>本地部署</b><p>按实际硬件与运行时长计算，需考虑显存占用</p></div>
      <strong>硬件成本</strong>
      <button class="btn" onclick="go('tool','ollama')">部署工具 ${icon('arrow',15)}</button>
    </div>`:''}
  </section>`;
}
function modelPage(id) {
  const m=MODELS.find(m=>m.id===id) || MODELS[0];
  const profile=mcProfiles[m.id];
  return `<div class="mc-area mc-detail" style="--mc-color:${mcColor(m)}">
    <button class="mc-return" onclick="go('compare')">${icon('arrow',16)} 返回模型库</button>
    <section class="panel mc-profile">
      <div class="mc-name">
        <div class="mc-brand">${logo(m.id,66)}</div>
        <div><div class="mc-labels">${profile[0]}<i></i>${m.open?'开放权重':'商业闭源'}<i></i>${profile[1]}</div>
          <h1>${m.name}</h1><p>${m.desc}</p></div>
      </div>
      <div class="mc-stats">
        ${[['综合分',m.score.toFixed(1)],['性价比',m.value.toFixed(1)],['速度',m.speed,'TPS'],['上下文',m.context]].map(([label,value,unit])=>`<div><small>${label}</small><strong>${value}<em>${unit||''}</em></strong></div>`).join('')}
      </div>
      <div class="mc-promo">
        <small>每次参考价</small><strong>${mcPrice(m.price)}</strong>
        <button class="btn primary" onclick="mcCompare('${m.id}')">加入对比 ${icon('arrow',16)}</button>
        <a class="btn" href="${m.url}" target="_blank" rel="noopener noreferrer">访问官网 ${icon('up',16)}</a>
      </div>
    </section>
    <div class="mc-details">
      <section class="panel mc-stage">
        ${mcHead('01','八维能力画像')}
        <div class="mc-plot">${mcRadar([m])}</div>
        <div class="mc-advice"><b>选型建议</b><p>${profile[3]}</p></div>
      </section>
      ${mcReport(m)}
    </div>
    ${mcPrices(m)}
  </div>`;
}
if (typeof MODELS !== 'undefined') mcRestore();
