let peak=0,station=0,carousel=0,frame=0,abortMotion;
const slides=[
 ['AI 模型','能力与成本','对比主流模型的推理、速度与单次费用，选出适合你的 AI。','进入模型对比','compare','探索开源工具','tools','INTELLIGENCE'],
 ['开源工具','从部署到应用','从本地推理到团队知识库，按任务和部署方式筛选项目。','打开工具库','tools','看看省钱套装','bundles','OPEN SOURCE'],
 ['模型动态','追踪每次变化','关注价格下调、接口迁移和新模型发布，及时调整工具组合。','查看动态','news','查看限时福利','perks','AI SIGNALS']
];
function action(label,p,cls='primary',ic='arrow'){
 return `<button class="btn ${cls}" onclick="go('${p}')">${label} ${ic?icon(ic,17):''}</button>`
}
function sectionLabel(name,k,t,call='查看全部'){
 return `<div class="s-label"><h2>${name}</h2><small>${k}</small>${t?`<button onclick="go('${t}')">${call} ${icon('arrow',16)}</button>`:''}</div>`
}
function openCompare(sort){mcState.mode=sort;go('compare')}
function rotatePeak(dir){peak=(peak+dir+3)%3;const el=document.querySelector('.born');if(el)el.innerHTML=peakHtml()}
function peakHtml(){
 let [x,y,desc,cta,p,cta2,p2,sub]=slides[peak];
 return `<div class="scenery" style="background-image:url(assets/peak${peak}.webp)"></div>
 <div class="bordertext"><b>+</b> <span>MODEL</span><span>BENCHMARK</span><span>INFERENCE</span><span>PRICING</span><b>+</b></div>
 <div class="mount-words"><span>LATENCY</span><span>CONTEXT</span><span>REASONING</span><span>THROUGHPUT</span></div>
 <div class="hero-content">
 <div class="kicker"><i></i> XT INDEX &nbsp; / &nbsp; ${sub} <i></i></div>
 <h1>${x}<span>${y}</span></h1><p>${desc}</p>
 <div class="hero-buttons">${action(cta,p)}${action(cta2,p2,'alt','up')}</div></div>
 <div class="mount-base"><div class="pager"><button aria-label="上一张" onclick="rotatePeak(-1)">${icon('left',19)}</button>0${peak+1}<i>/ 03</i><button aria-label="下一张" onclick="rotatePeak(1)">${icon('arrow',19)}</button></div>
 <div class="wave">${Array.from({length:43},(_,i)=>`<b style="--n:${i};height:${3+Math.abs(Math.cos(i*.43)*Math.sin(i*.7)*21)}px"></b>`).join('')}</div>
 <span>SNAPSHOT &nbsp; 2026.12.29</span></div>`
}
function monoHome(){
 return `<section class="born">${peakHtml()}</section>
 <section class="spotlight">${sectionLabel('今日模型速览','01 / MODEL INDEX','compare','全部模型')}
 <div class="focus-cards">${[0,1,2].map((j,i)=>{
 const m=MODELS[j];return `<button class="f-card panel" onclick="go('model','${m.id}')">
 <div>${logo(m.id,33)}<h3>${m.name}</h3>${icon('up',17)}</div>
 <div class="meter-line"><span>综合评分</span><strong>${m.score}</strong><small> / 100</small><em>$${m.price.toFixed(4)} / 次</em></div>
 ${meter(m.score)}<p>${m.desc}</p></button>`}).join('')}</div></section>`
}
function meter(n){return `<div class="seg-meter"><span style="width:${n}%"></span></div>`}
function blueHome(){
 return `<section class="blue-lead"><div class="gridpaper"></div><div class="hero-content">
 <div class="kicker"><span class="lit"></span> AI MODEL INDEX &nbsp; / &nbsp; 2026.12.29</div>
 <h1>看懂模型能力<br>算清 <em>AI 成本</em></h1>
 <p>从八维能力、响应速度和调用价格，找到适合你的模型。</p>
 <button class="omni" onclick="searchOpen()">${icon('search',20)}<span>搜索模型、工具或免费额度</span><kbd>⌘ K</kbd></button>
 <div class="quick-links"><span>热门</span>${[0,1,2].map(i=>`<button onclick="go('model','${MODELS[i].id}')">${logo(MODELS[i].id,17)} ${MODELS[i].name}</button>`).join('')}</div>
 </div><div class="sculpture"><div class="orbit-ring"></div><img src="assets/orbit.webp" alt="钴蓝色三维环结" fetchpriority="high"><span class="figure">FIG 01 &nbsp; / &nbsp; MODEL SPACE</span></div></section>
 <div class="portal-tiles">${[['layers','模型对比','8 个维度','compare'],['radar','动态雷达','近 10 天更新','news'],['box','开源工具','12 个项目','tools'],['gift','福利专区','8 项权益','perks']].map(([ic,n,d,p])=>`<button class="panel" onclick="go('${p}')"><i>${icon(ic,24)}</i><span><b>${n}</b>${d}</span>${icon('up')}</button>`).join('')}</div>
 <div class="ranking">${sectionLabel('模型排行榜','MODEL RANKING','compare','对比模型')}${rankList()}</div>`
}
function rankList(count=5){
 return `<div class="ranklist">${MODELS.slice(0,count).map((m,i)=>`<button onclick="go('model','${m.id}')">
 <small>0${i+1}</small>${logo(m.id,28)}<strong>${m.name}</strong><span class="rankbar"><i style="width:${m.score}%"></i></span><b>${m.score}</b><span class="tps">${m.speed} TPS</span><span>$${m.price.toFixed(4)} / 次</span>${icon('up',16)}</button>`).join('')}</div>`
}
function paperHome(){
 return `<section class="feature">
 <div class="hero-content"><div class="kicker"><span>头版观察</span> THE AI WEEKLY &nbsp; Nº 52</div>
 <h1>DeepSeek-R1<br>缓存输入降价 <em>50%</em></h1>
 <p>多轮对话与长文档的开销会降多少？我们对照命中缓存和常规输入两种计费方式，拆开看一次调用的成本。</p>
 <div class="hero-buttons"><button class="btn primary" onclick="openNews(0)">阅读速报 ${icon('arrow',17)}</button>${action('模型档案','model','alt','up')}</div>
 </div><figure><img src="assets/press.svg" alt="红日与黑色网格天体的几何版画"><figcaption>图 01 &nbsp; / &nbsp; 推理与缓存 <span>XT RESEARCH &nbsp; © 2026</span></figcaption></figure>
 </section>
 <div class="bulletin"><b>本期速览</b>${NEWS.slice(1,4).map(([d,t,n],i)=>`<button onclick="openNews(${i+1})"><i>${d}</i> <span>${n}</span></button>`).join('')}</div>
 <div class="paper-cols"><div>${sectionLabel('模型榜单','01 / INDEX','compare','全部对比')}${rankList()}</div>
 <div>${sectionLabel('编辑选用','02 / TOOLS','tools','工具库')}${toolRows()}</div></div>`
}
const deck=[
 ['模型对比','8 维能力雷达','compare','layers','#b1efcf'],
 ['开源工具','本地部署指南','tools','box','#ffb699'],
 ['精选福利','查看免费额度','perks','gift','#ffe572'],
 ['省钱套装','3 种场景搭配','bundles','bolt','#b3d9ff']
];
function popCards(){
 return deck.map((d,i)=>{
 const [title,desc,p,ic,bg]=deck[(i+carousel)%4];
 return `<button class="popcard panel" onclick="go('${p}')" style="background:${bg}">
 <div><i>${icon(ic,26)}</i>${icon('up',23)}</div><h3>${title}</h3><p>${desc}</p></button>`}).join('')
}
function flipDeck(step){carousel=(carousel+step+4)%4;document.querySelector('.pop-grid').innerHTML=popCards()}
function popHome(){
 return `<section class="pop-hero panel">
 <div class="hero-content"><div class="sticker">${icon('star',15)} 小特精选 &nbsp; 12/29</div>
 <h1>选好 <em>AI</em>，<br>把钱花在刀刃上。</h1>
 <p>比模型、挑工具、领福利，一站配齐你的 AI 工具箱。</p>
 <div class="hero-buttons">${action('开始对比','compare')}<button class="btn alt" onclick="searchOpen()">${icon('search')} 搜一搜</button></div></div>
 <div class="mascot"><img src="assets/mascot.svg" alt="戴橙色耳机的小电脑吉祥物"></div></section>
 <div class="pop-jump"><h2>从这里开始</h2><span>QUICK START</span><div><button aria-label="前一组" onclick="flipDeck(-1)">${icon('left')}</button><button aria-label="后一组" onclick="flipDeck(1)">${icon('arrow')}</button></div></div>
 <div class="pop-grid">${popCards()}</div>
 <div class="ranking">${sectionLabel('热门模型','MODEL PICKS','compare','全部对比')}${rankList(3)}</div>`
}
function focusStation(i){
 station=i;
 document.querySelector('.telemetry').innerHTML=stationStats();
 document.querySelectorAll('.signal-button').forEach((b,k)=>b.classList.toggle('selected',k===i))
}
function stationStats(){
 const m=MODELS[station];
 return `<div class="kicker">MODEL 0${station+1} &nbsp; / &nbsp; ${m.open?'OPEN':'CLOSED'}</div>
 <h1>${logo(m.id,40)} ${m.name}</h1>
 <p>${m.desc}</p>
 <div class="meters">${[['综合分',m.score],['性价比',m.value],['速度',m.speed+' TPS'],['单次费用','$'+m.price.toFixed(4)]].map(([t,n])=>`<div><small>${t}</small><strong>${n}</strong></div>`).join('')}</div>
 <div class="hero-buttons"><button class="btn primary" onclick="go('model','${m.id}')">查看模型档案 ${icon('up',16)}</button>
 <button class="btn" onclick="mcCompare('${m.id}')">加入对比 ${icon('plus',16)}</button></div>`
}
function consoleHome(){
 return `<div class="station-line"><h2>模型观测站</h2><div class="kicker">AI OBSERVATORY</div><span><i class="lit"></i> 2026.12.29 &nbsp; / &nbsp; 05 MODELS</span></div>
 <section class="console panel"><div class="telemetry">${stationStats()}</div>
 <div class="orb-frame"><canvas id="orb" width="1000" height="800" aria-label="可拖动旋转的三维粒子球"></canvas>
 <b>+</b><b>+</b><b>+</b><b>+</b><span>NEURAL FIELD &nbsp; / &nbsp; 3D</span></div></section>
 <div class="signal-rail">${MODELS.map((m,i)=>`<button class="signal-button panel ${i===station?'selected':''}" onclick="focusStation(${i})">${logo(m.id,24)}<span>${m.name}</span><small>${m.score}</small></button>`).join('')}</div>`
}
function toolRows(){
 return `<div class="short-tools">${TOOLS.slice(0,4).map(t=>`<button onclick="go('tool','${t.id}')">${toolLogo(t.id,32)}<strong>${t.name}</strong><span>${icon('star',13)} ${t.stars}k</span> ${icon('up',15)}</button>`).join('')}</div>`
}
function lowerHome(){
 return `<div class="below"><section class="panel brief">${sectionLabel('动态雷达','SIGNALS','news')}
 <div>${NEWS.slice(0,5).map(([d,t,n],i)=>`<button onclick="openNews(${i})"><time>${d}</time><small>${t}</small><span>${n}</span>${icon('up',15)}</button>`).join('')}</div></section>
 <section class="panel resources">${theme===3||theme===4?sectionLabel('精选福利','BENEFITS','perks')+`<div class="short-tools">${PERKS.slice(0,4).map(p=>`<button onclick="openPerk('${p.id}')">${icon(p.symbol,20)}<strong>${p.name}</strong><span>${p.offer}</span> ${icon('up',14)}</button>`).join('')}</div>`:sectionLabel('开源工具','TOOLS','tools')+toolRows()}</section></div>
 <div class="more-picks"><button class="panel" onclick="go('bundles')">${icon('layers',30)}<div><small>STARTER PACKS</small><h3>场景省钱套装</h3><p>零显卡入门、独立开发、内容创作</p></div>${icon('up',22)}</button>
 <button class="panel" onclick="go('perks')">${icon('gift',30)}<div><small>BENEFITS</small><h3>福利专区</h3><p>免费 API 额度、云算力和开发者权益</p></div>${icon('up',22)}</button></div>`
}
function homePage(){return [null,monoHome,blueHome,paperHome,popHome,consoleHome][theme]()+lowerHome()}
function stopMotion(){cancelAnimationFrame(frame);abortMotion?.abort()}
function startMotion(){
 abortMotion=new AbortController();
 const opt={signal:abortMotion.signal};
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const target=document.querySelector('.born,.pop-grid');
 if(target){
  let start=0;
  target.addEventListener('touchstart',e=>start=e.touches[0].clientX,opt);
  target.addEventListener('touchend',e=>{
   const delta=start-e.changedTouches[0].clientX;
   if(Math.abs(delta)>55)(theme===1?rotatePeak:flipDeck)(Math.sign(delta));
  },opt)
 }
 const zone=document.querySelector('.blue-lead,.pop-hero,.born');
 if(zone&&!still){
  zone.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse')return;
   const b=zone.getBoundingClientRect();
   zone.style.setProperty('--px',((e.clientX-b.left)/b.width-.5)*18+'px');
   zone.style.setProperty('--py',((e.clientY-b.top)/b.height-.5)*14+'px');
  },opt)
 }
 if(theme===5)makeOrb(opt,still)
}
// Spherical particle field with a periodically deformed shell. Only render when visible.
function makeOrb(options,still){
 const canvas=document.getElementById('orb'),ctx=canvas.getContext('2d');
 let offset=0,tilt=.15,drag=0,tick=0;
 canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)},options);
 canvas.addEventListener('pointermove',e=>{if(drag){offset+=(e.clientX-drag)*.013;drag=e.clientX;tilt+=(e.movementY||0)*.007;if(still)paint(0)}},options);
 canvas.addEventListener('pointerup',()=>drag=0,options);
 canvas.addEventListener('pointercancel',()=>drag=0,options);
 const {cos,sin,PI}=Math;
 const points=[];
 for(let j=1;j<102;j++){
  let lat=PI*j/102;
  for(let k=0;k<158;k++){
   let u=k*2*PI/158;
   points.push([sin(lat),cos(lat),u,sin(5*u+lat*6),cos(lat*8-u*3),j%6===0])
  }
 }
 let last=0;
 function paint(now){
  if(!still)frame=requestAnimationFrame(paint);
  if(!still&&now-last<40&&last)return;
  last=now;
  if(canvas.getBoundingClientRect().bottom<0||document.hidden)return;
  const s=tick*.00042, t=offset+s*.55+station*.8;
  if(!drag)tick+=40;
  ctx.clearRect(0,0,1000,800);
  const ct=cos(tilt+.28*sin(s)),st=sin(tilt+.28*sin(s));
  const tone=['#61ffd0','#a79afe','#ffae7d','#72c6ff','#f0a5e7'][station];
  ctx.strokeStyle=tone;ctx.lineWidth=1;ctx.globalAlpha=.45;
  for(let i=0;i<140;i++){
   let a=i*Math.PI/70;let r=i%5===0?376:367;
   ctx.beginPath();ctx.moveTo(500+cos(a)*362,400+sin(a)*362);ctx.lineTo(500+cos(a)*r,400+sin(a)*r);ctx.stroke();
  }
  ctx.globalCompositeOperation='lighter';
  for(const [sn,cs,u,b,c,bright] of points){
   const r=275+sn*(34*b+28*c+19*cos(6*u+s*2+cs*8))+8*sin(cs*19+s*3);
   const x=sn*cos(u+t)*r,y=cs*r,z=sn*sin(u+t)*r;
   const y2=y*ct-z*st,z2=z*ct+y*st,scale=1080/(1080-z2);
   const w=(bright?3.2:2.1)*scale;
   ctx.fillStyle=bright?'#e1ffff':tone;ctx.globalAlpha=Math.min(.97,Math.max(.1,.47+z2/850+(bright?.17:0)+b*.09));
   ctx.fillRect(500+(x*.92+y2*.391)*scale,400+(y2*.92-x*.391)*scale,w,w);
  }
  ctx.globalCompositeOperation='source-over';
 }
 paint(0)
}
