let theme=1, page='home', item='', popTimer, newsMode=0, newsCat='全部';
const shell=document.getElementById('shell'), dlg=document.getElementById('dialog');
const routes=[['home','首页','home'],['compare','模型库','layers'],['news','动态雷达','radar'],['tools','工具库','box'],['perks','福利专区','gift']];
function go(p,id=''){
 dlg.close();
 const h=`#${theme}/${p}${id?'/'+id:''}`;
 if(location.hash!==h)location.hash=h;else route();
}
function route(){
 let [t,p,id]=location.hash.slice(1).split('/');
 theme=[1,2,3,4,5].includes(+t)?+t:1;
 page=Object.hasOwn(PAGES,p)?p:'home';
 item=page==='model'?(MODELS.find(m=>m.id===id)||MODELS[0]).id:page==='tool'?(TOOLS.find(m=>m.id===id)||TOOLS[0]).id:'';
 dlg.close();
 document.title=PAGES[page]+' · 小特效率库 / '+STYLES[theme];
 document.body.className=`t${theme} is-${page}`;
 document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.body).getPropertyValue('--bg').trim();
 repaint();window.scrollTo(0,0);
 if(parent!==window)parent.postMessage({kind:'xt:page',theme,page,item},'*');
}
function repaint(){
 stopMotion();
 const views={home:homePage,compare:modelsPage,model:modelPage,tools:toolsPage,tool:toolPage,perks:perksPage,bundles:bundlesPage,news:newsPage};
 shell.innerHTML=header()+`<main class="container">${views[page](item)}</main>`+footer();
 if(page==='home')startMotion();
}
function activePage(){return ({tool:'tools',model:'compare',bundles:'perks'})[page]||page}
function nav(){
 return routes.map(([k,t,ic],i)=>`<button class="${k===activePage()?'nav-on':''}" onclick="go('${k}')" ${k===activePage()?'aria-current="page"':''}>${icon(ic,18)}<span>${t}</span></button>`).join('');
}
function header(){
 return `<header class="sitehead">
 <div class="head-in container">
 ${theme===3?'<div class="folio">VOL. 52 <i></i> 2026 年 12 月 29 日</div>':''}
 <button class="brand" onclick="go('home')">${brandMark()}小特效率库</button>
 <nav aria-label="主导航">${nav()}</nav>
 <div class="head-actions"><button class="find" onclick="searchOpen()" aria-label="搜索">${icon('search',19)}<span>搜索</span><kbd>⌘ K</kbd></button>
 <button class="join btn primary" onclick="subscribe()">${icon(theme===3?'rss':'mail',16)}订阅</button>
 <button class="hamb" onclick="menuOpen()" aria-label="打开菜单">${icon('menu',22)}</button></div>
 ${theme===5?'<div class="term-index"><span class="lit"></span> XT / AI INDEX <br> SNAPSHOT 26.12.29</div>':''}
 </div></header>
 ${theme===5||theme===2?`<nav class="phone-nav" aria-label="手机导航">${nav()}</nav>`:''}`
}
function pageTitle(kicker,title,description){
 return `<div class="page-title"><div class="kicker">${kicker}</div><h1>${title}</h1><p>${description}</p></div>`
}
function footer(){
 return `<footer class="container sitefoot"><button onclick="go('home')">${brandMark()} 小特效率库</button><div>2026.12.29 &nbsp; / &nbsp; 设计原型 · 示例数据</div><span></span><button onclick="about()">数据说明</button><button onclick="subscribe()">订阅简报 ${icon('up',14)}</button><a href="index.html#${theme}/${page}/${item}" target="_top">五套设计 ${icon('grid',15)}</a></footer>`
}
function toast(message){
 const t=document.getElementById('toast');t.innerText=message;t.classList.add('on');
 clearTimeout(popTimer);popTimer=setTimeout(()=>t.classList.remove('on'),2400);
}
function modal(title,html){
 dlg.innerHTML=`<div class="modalhead"><h2>${title}</h2><button aria-label="关闭" onclick="dlg.close()">${icon('close',20)}</button></div>${html}`;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function about(){
 modal('数据说明',`<div class="explain"><p>本次设计使用 2026 年 12 月 29 日的截图内容及补充示例，展示模型对比、开源工具、行业动态和福利的浏览方式。</p><p>评分、价格、优惠期限和仓库数据仅供界面演示，未连接实时数据源。模型单次费用为同一任务下的估算，实际花费取决于输入、输出和缓存命中情况。</p><p>外部链接指向第三方站点。领取条件、费用及授权以官网为准。</p></div>`)
}
function menuOpen(){
 modal('浏览',`<div class="menulist">${[...routes,['bundles','省钱套装','bolt']].map(([k,t,ic])=>`<button onclick="go('${k}')">${icon(ic)}${t}${icon('right',16)}</button>`).join('')}<button onclick="subscribe()">${icon('mail')}订阅简报${icon('right',16)}</button></div>`)
}
function subscribe(){
 const has=localGet('xt-sub');
 modal('订阅动态简报',`<div class="explain"><p>每周汇总模型降价、接口调整和开源工具更新。</p><form class="joinform" onsubmit="saveSub(event)">
 <label>接收邮箱<input name="email" type="email" placeholder="name@example.com" autocomplete="email" required></label>
 <label>关注内容<select name="scope"><option>每周全部精选</option><option>模型价格与版本</option><option>开源工具与福利</option></select></label>
 <p>原型体验仅在此浏览器保存偏好，不会发送邮件。</p>
 <button class="btn primary">${has?'更新':'保存'}订阅偏好 ${icon('arrow',16)}</button>
 ${has?'<button type="button" class="btn" onclick="clearSub()">删除本地偏好</button>':''}</form></div>`)
 if(has){const data=JSON.parse(has);dlg.querySelector('input').value=data.email;dlg.querySelector('select').value=data.scope}
}
const memory={};
function localGet(k){try{return localStorage.getItem(k)}catch{return memory[k]}}
function localSet(k,v){try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch{memory[k]=v}}
function clearSub(){localSet('xt-sub',null);dlg.close();toast('已删除本地订阅偏好')}
function saveSub(e){e.preventDefault();localSet('xt-sub',JSON.stringify(Object.fromEntries(new FormData(e.target))));dlg.close();toast('订阅偏好已保存到本机')}
function searchOpen(){
 modal('全站搜索',`<div class="search-field">${icon('search',19)}<input autofocus aria-label="搜索内容" placeholder="搜索模型、开源工具、API 额度或动态" oninput="searchList(this.value)" onkeydown="resultKey(event)"></div><div id="results"></div>`);
 searchList('');dlg.querySelector('input').focus();
}
function resultKey(e){
 if(!['ArrowDown','ArrowUp','Enter'].includes(e.key)||e.isComposing)return;
 const rows=[...dlg.querySelectorAll('#results button')];if(!rows.length)return;e.preventDefault();
 let n=rows.findIndex(x=>x.classList.contains('chosen'));
 if(e.key==='Enter')return rows[n]?.click();
 n=(n+rows.length+(e.key==='ArrowUp'?-1:1))%rows.length;
 rows.forEach((b,i)=>b.classList.toggle('chosen',i===n));rows[n].scrollIntoView({block:'nearest'});
}
function searchList(q){
 const items=[
 ...MODELS.map(m=>[m.name,'模型',m.desc,`go('model','${m.id}')`,logo(m.id,22)]),
 ...TOOLS.map(t=>[t.name,'工具',t.desc,`go('tool','${t.id}')`,toolLogo(t.id,22)]),
 ...PERKS.map(t=>[t.name,'福利',t.desc,`openPerk('${t.id}')`,icon(t.symbol)]),
 ...NEWS.map((r,i)=>[r[2],'动态',r[1]+r[3],`openNews(${i})`,icon('radar')]),
 ...Object.entries(PAGES).map(([k,t])=>[t,'栏目','',`go('${k}')`,icon('grid')])];
 const filtered=q.trim()?items.filter(a=>a.slice(0,3).join('').toLowerCase().includes(q.trim().toLowerCase())):[items[0],items[2],items[5],items[6],items[17],items.at(-1)];
 document.getElementById('results').innerHTML=`<small>${q?'匹配到 '+filtered.length+' 条结果':'常用入口'}</small>${filtered.map(([n,c,d,action,g],i)=>`<button class="${i?'':'chosen'}" onclick="${action}">${g}<span>${n}</span><small>${c}</small>${icon('up',15)}</button>`).join('')||'<p>未找到结果，试试「推理」或「开源」。</p>'}`
}
function openNews(i){
 const [d,typ,title,content,advice,p,id,level]=NEWS[i];
 modal('动态速报',`<article class="explain"><div class="kicker">2026.${d} &nbsp; / &nbsp; ${level} 级 · ${typ}</div><h2>${title}</h2><p>${content}</p><h3>如何应对</h3><p>${advice}</p><button class="btn primary" onclick="go('${p}','${id}')">查看${PAGES[p]} ${icon('arrow',16)}</button></article>`)
}
function newsPage(){
 const all=NEWS.map((r,i)=>[...r,i]).filter((r,i)=>newsMode===2?i>=7:newsMode===1?r[5]==='model'||i===1||i===2:i<7);
 const tags=['全部',...new Set(all.map(r=>r[1]))];
 return pageTitle('SIGNAL / 02','AI 动态雷达','追踪模型价格、版本和开源进展，了解每次变化对你的影响。')+
 `<div class="news-top"><div class="tabs">${['近 10 天要闻','模型异动','历史归档'].map((t,i)=>`<button class="${newsMode===i?'active':''}" onclick="newsMode=${i};newsCat='全部';repaint()">${t}</button>`).join('')}</div><button class="btn" onclick="subscribe()">${icon('mail',16)} 订阅简报</button></div>
 <div class="feed"><section class="panel">
 <div class="feedtags">${tags.map(x=>`<button class="${x===newsCat?'sel':''}" onclick="newsCat='${x}';repaint()">${x}</button>`).join('')}</div>
 ${all.filter(r=>newsCat==='全部'||r[1]===newsCat).map(([d,typ,title,content,advice,p,id,l,i])=>`<button class="story" onclick="openNews(${i})"><time>${d}</time><div><small>${l} 级 &nbsp; / &nbsp; ${typ}</small><h3>${title}</h3><p>${content}</p><div class="advice">${advice}</div></div>${icon('up',19)}</button>`).join('')}</section>
 <aside><section class="panel"><div class="kicker">TREND / 10 DAYS</div><h2>模型异动速览</h2>${[[0,'−50%','缓存输入价格'],[5,'−25%','批量推理成本'],[1,'70B','新模型开放权重']].map(([i,n,t])=>`<button onclick="openNews(${i})"><b>${n}</b>${t} ${icon('up',15)}</button>`).join('')}</section>
 <section class="panel"><h2>精选工具</h2>${TOOLS.slice(0,3).map(t=>`<button onclick="go('tool','${t.id}')">${toolLogo(t.id,30)}${t.name} ${icon('arrow',16)}</button>`).join('')}</section></aside></div>`
}
dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
window.addEventListener('hashchange',route);
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchOpen()}});
window.addEventListener('message',e=>{
 if(parent===window||e.source!==parent||e.data?.kind!=='xt:go')return;
 let {page:p,item:id,theme:t}=e.data;
 if(!Object.hasOwn(PAGES,p)||![1,2,3,4,5].includes(t)||!/^[a-z0-9]*$/.test(id))return;
 location.replace('#'+t+'/'+p+(id?'/'+id:''));
});
route();
