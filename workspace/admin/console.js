const $ = id => document.getElementById(id);
const labels = {overview:'运营总览',models:'模型用量',cost:'成本分析',users:'用户分析',usage:'创作行为',
  logs:'调用明细',settings:'模型设置',skills:'Agent Skills'};
const roles = {vision:'看图识别',text:'文字生成',image:'风格生图'};
const modes = {api:'API',local:'本机模型',system:'快速推荐',off:'停用'};
const actions = {editor_open:'打开工作台',home_choice:'选择起稿入口',poster_shown:'展示画稿',words:'编辑文字',
  edit:'修改画稿',image_copy_apply:'写入看图文案',export:'导出',share:'分享',save:'保存',
  photo:'上传底图',export_svg:'矢量导出',export_video:'视频导出',split:'拆分文案',ai_copy:'生成文案',
  zh:'中文',en:'英文',both:'中英双语',home:'首页上传',editor:'当前底图',background:'自动换底图',upload:'先挑文案再换图',style:'风格样稿',
  design:'设计校样','from-image':'看图写文案',refine:'文字润色',selection:'选区改写',copy:'生成文案',variant:'换文案',test:'管理员测试',
  image:'生图模型','style-image':'生成风格图',vision:'识图模型',text:'文字模型',skill:'文案技能',budget:'月预算'};
const icons = {overview:'layout-dashboard',models:'cpu',cost:'currency-yen',users:'users',usage:'chart-pie',
  logs:'list-details',settings:'settings',skills:'book-2'};
const colors = ['#3667dc','#11a58b','#e4a029','#8c69d3','#d4586e','#449fbf','#6d829e'];
const esc = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = key => '<i aria-hidden="true" data-icon="'+key+'"></i>';
const num = n => Number(n||0).toLocaleString('zh-CN');
const cash = n => n == null ? '—' : '¥' + Number(n).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:6});
const percent = (x,y) => y ? (100*(x||0)/y).toFixed(1)+'%' : '—';
const duration = ms => ms==null?'—':ms<1000?Math.round(ms)+' ms':(ms/1000).toFixed(2)+' 秒';
const date = t => new Date(t*1000).toLocaleString('zh-CN',{hour12:false});
const cost = s => s.calls && (s.unknown||0)<s.calls ? cash(s.cost||0) : '—';
const success = t => percent(t.calls-(t.failures||0),t.calls);
const platform = m=>m.platform||modes[m.provider];
const groupName = m=>m.name+' · '+roles[m.role]+' / '+platform(m);
const metric = key => data.series.map(item=>item[key]||0);
const view = $('view');
let data, usageStale=false, days=30, current='overview', charts=[], sequence=0, timer, dirty=false;
const section = () => Object.hasOwn(labels,location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
function iconsIn(root) {
  root.querySelectorAll('[data-icon]').forEach(el=>el.style.setProperty('--img','url("/admin/icons/'+el.dataset.icon+'.svg")'));
}
$('nav').innerHTML = Object.entries(labels).map(([key,name]) =>
  (key==='overview'?'<small>运营分析</small>':key==='logs'?'<small>系统管理</small>':'')+
  '<a href="#'+key+'">'+icon(icons[key])+name+'</a>').join('');
function notify(message,error=false) {
  $('message').hidden = false;
  $('message').classList.toggle('error',error);
  $('message').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(()=>$('message').hidden=true,5000);
}
function logout() {
  data = null;
  sequence++;
  dirty = false;
  document.title='ArtNow';
  document.body.replaceChildren();
  location.replace('/workspace/');
}
let entryExpired=false;
function showExpiredEntry() {
  entryExpired=true;
  $('login').hidden=false;
  $('entry-note').hidden=true;
  $('secret').value=$('confirmation').value='';
  for(const field of $('login-form').elements) field.disabled=true;
  $('login-error').textContent='登录入口已失效。请重新双击「打开 ArtNow 后台.command」，在新页面完成验证。';
}
async function api(path,body) {
  const res=await fetch('/ops/'+path,{method:body?'POST':'GET',
    headers:{'X-ArtNow-Admin':'1','Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined});
  if(res.status===404 && (path==='login' || (path==='access' && !data))) {
    showExpiredEntry();
    throw Error($('login-error').textContent);
  }
  const value = await res.json();
  if (!res.ok) {
    if ((res.status===401 || res.status===404) && path!=='login') logout();
    throw Error(value.message||'请求失败，请重试。');
  }
  return value;
}
async function load() {
  const version=++sequence;
  $('reload').disabled=true;
  try {
    const response = await api('overview?days='+days);
    if(version!==sequence) return;
    data=response;
    usageStale=false;
    $('login').hidden=true;
    $('console').hidden=false;
    render();
  } catch(err) {
    if(!data) {$('login').hidden=false;$('login-error').textContent=err.message;}
    else notify(err.message,true);
  } finally { $('reload').disabled=false; }
}
async function start() {
  const access=await api('access');
  $('identity-email').textContent=access.email;
  if (access.active) return load();
  $('login').hidden=false;
  $('email').value=access.email;
  $('remember').checked=access.remembered;
  if (access.setup) {
    $('login-title').textContent='设置超级管理员密码';
    $('confirm-block').hidden=false;
    $('confirmation').required=true;
    $('secret').autocomplete='new-password';
    $('secret').minLength=10;
    $('login-form').querySelector('button').textContent='设置密码并登录';
  }
  // Read-only checks never extend the server's entry lifetime.
  const checkEntry=async()=>{
    if(entryExpired || document.hidden || $('login').hidden || $('login-form').querySelector('button').disabled) return;
    try {
      const current=await api('access');
      if(current.active) location.reload();
      else if(current.setup!==access.setup) showExpiredEntry();
    } catch { /* A transient network error can be retried on submit. */ }
  };
  const expiryCheck=setInterval(()=>{
    if(entryExpired || $('login').hidden) {
      clearInterval(expiryCheck);
      document.removeEventListener('visibilitychange',checkEntry);
    } else checkEntry();
  },60000);
  document.addEventListener('visibilitychange',checkEntry);
  $('login-form').onsubmit=async e=>{
    e.preventDefault();
    const button=e.target.querySelector('button');
    if(entryExpired || button.disabled) return;
    button.disabled=true;
    $('login-error').textContent='';
    try {
      const current=await api('access');
      if(current.active) return location.reload();
      if(current.setup!==access.setup) return showExpiredEntry();
      const {user}=await api('login',{email:$('email').value,password:$('secret').value,
        confirmation:$('confirmation').value,setup:access.setup,remember:$('remember').checked});
      $('secret').value=$('confirmation').value='';
      new BroadcastChannel('artnow-account').postMessage(user.email);
      await load();
    } catch(err){$('login-error').textContent=err.message;}
    finally{button.disabled=entryExpired;}
  };
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
// A workspace sign-out in another tab also ends operator access.
document.addEventListener('visibilitychange',async()=>{
  if (document.hidden || !data) return;
  try {
    const access=await api('access');
    if (!access.active) logout();
  } catch { if (data) logout(); }
});
$('logout').onclick=async()=>{try{await api('logout',{});logout();}catch(e){notify(e.message,true);}};
const canLeave = ()=>!dirty || confirm('有尚未保存的设置。放弃修改？');
$('reload').onclick=()=>{if(canLeave()) load();};
$('range').onclick=e=>{
  if(!e.target.dataset.days) return;
  if(!canLeave())return;
  days=Number(e.target.dataset.days);
  load();
};
function openNav(value) {
  $('sidebar').classList.toggle('shown',value);
  $('mask').hidden=!value;
}
$('menu').onclick=()=>openNav(true);
$('mask').onclick=()=>openNav(false);
$('nav').onclick=e=>{
  const link=e.target.closest('a');
  if (!link || link.hash==='#'+current) return;
  if (!canLeave()) {e.preventDefault();return;}
  dirty=false;
  openNav(false);
};
window.addEventListener('hashchange',()=>{
  if(!data) return;
  $('message').hidden=true;
  if(!canLeave()){history.replaceState(null,'','#'+current);return;}
  if(usageStale) load(); else render();
  window.scrollTo(0,0);
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
function theme(value) {
  document.documentElement.dataset.bsTheme=value;
  localStorage.setItem('artnow-console-theme',value);
  $('theme').innerHTML=icon(value==='dark'?'sun':'moon');
  iconsIn(document);
  if(data && !dirty) render();
}
$('theme').onclick=()=>theme(document.documentElement.dataset.bsTheme==='dark'?'light':'dark');
theme(localStorage.getItem('artnow-console-theme')==='dark'?'dark':'light');

function stats(items) {
  return '<div class="nums">'+items.map(([name,value,detail,key],i)=>`
    <article class="card stat"><span class="name">${name}</span>
    <span class="mark-icon" style="color:${colors[i]}">${icon(key)}</span>
    <strong>${esc(value)}</strong><span class="meta">${esc(detail)}</span></article>`).join('')+'</div>';
}
function card(title,body,span='',aside='',foot='') {
  return `<article class="card ${span}"><div class="card-header"><h2 class="card-title">${title}</h2><div class="meta">${aside}</div></div>
    <div class="card-body">${body}</div>${foot?'<div class="card-footer">'+foot+'</div>':''}</article>`;
}
function table(title,headers,rows,note='',controls='') {
  return `<article class="card"><div class="card-header"><h2 class="card-title">${title}</h2>${controls}</div>
    <div class="table-responsive"><table class="table table-vcenter"><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
    <tbody>${rows.map(cells=>'<tr>'+cells.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')||
    '<tr><td class="text-center text-secondary p-4" colspan="'+headers.length+'">所选时段暂无记录</td></tr>'}</tbody></table></div>
    ${note?'<div class="card-footer">'+note+'</div>':''}</article>`;
}
function bars(values,empty='暂无记录') {
  const max = Math.max(1,...values.map(row=>row[1]||0));
  return !values.length ? '<div class="meta">'+empty+'</div>' :
    '<div class="list-rows">'+values.map(([name,n,display],i)=>`<div>
    <div class="barline"><span>${esc(name)}</span><b>${esc(display??num(n))}</b></div>
    <div class="progress"><div class="progress-bar" style="width:${(n||0)*100/max}%;background:${colors[i%colors.length]}"></div></div>
    </div>`).join('')+'</div>';
}
function breakdown(values) {
  return Object.entries(values).sort((a,b)=>b[1]-a[1]).map(([key,value])=>[actions[key]||key,value]);
}
let queue=[];
function chart(series,{type='line',unit='',stack=false,empty='该时段暂无数据',dates=data.days.map(d=>d.slice(5).replace('-','/'))}={}) {
  const id='plot-'+queue.length;
  const donut=type==='doughnut';
  if(!series.length || !series.some(([,points])=>points.some(n=>n>0))) {
    return '<div class="chart empty">'+icon('chart-histogram')+esc(empty)+'</div>';
  }
  queue.push(()=>{
    const dark=document.documentElement.dataset.bsTheme==='dark';
    const grid=dark?'#ffffff18':'#16376712',ink=dark?'#b1c2dd':'#617189';
    const datasets=series.map(([label,points],i)=>({
      label,data:points,borderColor:donut?'transparent':colors[i%7],backgroundColor:donut?colors:
        type==='line'?colors[i%7]+'17':colors[i%7],
      borderWidth:donut?2:type==='line'?2.2:0,borderRadius:type==='bar'?3:0,
      pointRadius:points.length>32?0:2,pointHoverRadius:5,fill:type==='line',tension:.18,maxBarThickness:40
    }));
    charts.push(new Chart($(id),{type,data:{labels:dates,datasets},options:{
      maintainAspectRatio:false,responsive:true,animation:false,locale:'zh-CN',
      interaction:{mode:donut?'nearest':'index',intersect:false},cutout:donut?'70%':undefined,
      plugins:{legend:{display:!donut,position:'bottom',align:'start',labels:{color:ink,usePointStyle:true,pointStyle:'circle',
        boxWidth:7,boxHeight:7,padding:16,font:{size:12}}},
        tooltip:{callbacks:{label:ctx=>' '+(donut?ctx.label:ctx.dataset.label)+'  '+(unit==='¥'?cash(ctx.raw):num(ctx.raw)+unit)}}},
      scales:donut?{}:{x:{stacked:stack,grid:{display:false},border:{display:false},ticks:{color:ink,maxTicksLimit:8,maxRotation:0}},
        y:{stacked:stack,beginAtZero:true,grid:{color:grid},border:{display:false},ticks:{color:ink,maxTicksLimit:5,precision:unit==='¥'?8:0,
        callback:n=>unit==='¥'?cash(n):num(n)}}}
    }}));
  });
  return '<div class="chart '+(donut?'donut':'')+'"><canvas aria-label="'+esc(series.map(row=>row[0]).join('、'))+'" id="'+id+'"></canvas></div>';
}
function ring(values,unit='',empty) {
  const rows=values.filter(row=>row[1]>0);
  return chart([['分布',rows.map(x=>x[1])]],{type:'doughnut',dates:rows.map(x=>x[0]),unit,empty})+
    '<ul class="ops-legend">'+rows.map(([name,n],i)=>`<li><i class="swatch" style="background:${colors[i%7]}"></i><span>${esc(name)}</span><b>${unit==='¥'?cash(n):num(n)}</b></li>`).join('')+'</ul>';
}
const modelSeries = key=>data.models.map(m=>[groupName(m),m.series.map(d=>d[key]||0)]);
const items = (obj,fields)=>Object.entries(fields).map(([key,label])=>[label,obj[key]||0]);
function modelTable() {
  return table('各模型运行情况',['模型 / 来源','用途','调用','成功率','输入 Token','输出 Token','P95 耗时','已计费用','未计价'],
    data.models.map(m=>{const t=m.stats;return [
      esc(m.name)+'<small>'+esc(platform(m))+'</small>',roles[m.role],num(t.calls),success(t),
      t.missingTokens===t.calls?'—':num(t.tokensIn),t.missingTokens===t.calls?'—':num(t.tokensOut),
      duration(m.p95),cost(t),num(t.unknown)];}),
    '调用按实际请求计，包括重试、备用识别和管理员测试。Token 仅累计有记录的部分。P95 表示 95% 的请求在该时间内完成。');
}
function budget() {
  const t=data.totals, cap=data.config.budget;
  return card('本月预算',`<div class="mb-3"><strong class="h1">${cash(t.monthCost)}</strong> <span class="meta">已计费用</span></div>
    ${cap && t.monthCost!=null?'<div class="progress mb-2"><div class="progress-bar '+(t.monthCost>=cap?'bg-danger':'')+'" style="width:'+Math.min(100,100*t.monthCost/cap)+'%"></div></div>'+
      '<div class="barline"><span>月预算 '+cash(cap)+'</span><b>'+percent(t.monthCost,cap)+'</b></div>':cap?'月预算 '+cash(cap):'<a href="#settings">设置月预算 →</a>'}
    <p class="meta mb-0 mt-3">本月另有 ${num(t.monthUnknown)} 次未计价。预算只用于提醒，不会中断创作。</p>`,'narrow','自然月');
}
function overview(t) {
  return stats([['活跃用户',num(t.active),'新增 '+num(t.new)+' 人 · 累计 '+num(t.accounts)+' 人','users'],
    ['模型调用',num(t.calls),'识图 '+num(t.vision)+' 次 · 文字 '+num(t.text)+' 次 · 生图 '+num(t.image)+' 次','cpu'],
    ['已计模型费用',cost(t),num(t.unknown)+' 次调用未计价','currency-yen'],
    ['新增作品',num(t.created),num(t.makers)+' 人保存过作品','stack']])+
    card('用户活跃趋势',chart([['活跃用户',metric('active')],['新增用户',metric('new')]]),'wide','按账号去重')+
    card('创作行为分布',ring(breakdown(data.features)),'narrow','事件次数')+
    card('模型调用趋势',chart([['看图识别',metric('vision')],['文字生成',metric('text')],['风格生图',metric('image')]],{type:'bar',stack:true,empty:'开始使用模型后，这里会显示每日调用量'}),'wide','<a href="#models">查看模型 →</a>')+
    budget()+modelTable();
}
function models(t) {
  return stats([['模型调用',num(t.calls),num(t.aiUsers)+' 人使用 · 测试 '+num(t.tests)+' 次 · 另有 '+num(t.quickSuggestions)+' 次快速推荐','cpu'],
    ['成功率',success(t),num(t.failures)+' 次失败','activity'],
    ['已记录 Token',t.calls>t.missingTokens?num(t.tokensIn+t.tokensOut):'—',num(t.missingTokens)+' 次返回不完整','text-size'],
    ['P95 耗时',duration(t.p95),'含失败与重试','chart-histogram']])+
    card('每日模型调用',chart(modelSeries('calls'),{type:'bar',stack:true}),'wide','按模型分组')+
    card('请求构成',ring(data.models.map(m=>[groupName(m),m.stats.calls])),'narrow')+
    card('Token 趋势',chart([['输入',metric('tokensIn')],['输出',metric('tokensOut')]],{type:'bar',stack:true,empty:'暂未采集到 Token 数'}),'half')+
    card('异常调用',chart(modelSeries('failures'),{type:'bar',stack:true,empty:'所选时段没有失败记录'}),'half')+modelTable();
}
function costs(t) {
  const priced=(t.calls||0)-(t.unknown||0);
  return stats([['已计费用',cost(t),'人民币 · 按调用时费率估算','currency-yen'],
    ['已计价调用',num(priced),'覆盖率 '+percent(priced,t.calls),'receipt'],
    ['平均单次费用',priced?cash(t.cost/priced):'—','只统计已计价请求','chart-histogram'],
    ['未计价调用',num(t.unknown),'缺费率或缺用量','list-details']])+
    card('各模型每日成本',chart(modelSeries('cost'),{type:'bar',stack:true,unit:'¥',empty:priced?'该时段已计费用为零':'暂无已计价调用，请先配置费率'}),'wide','按调用时单价估算')+
    budget()+
    card('费用占比',ring(data.models.map(m=>[groupName(m),m.stats.cost]),'¥','暂无可分摊费用'),'half')+
    card('各模型未计价次数',bars(data.models.map(m=>[groupName(m),m.stats.unknown])),'half','<a href="#settings">配置费率 →</a>')+
    table('费用按用途拆分',['用途','调用次数','失败','输入 Token','输出 Token','已计费用','占已计费用','未计价'],
      Object.entries(data.tasks).sort((a,b)=>b[1].cost-a[1].cost).map(([task,s])=>[
        esc(actions[task]||task),num(s.calls),num(s.failures),s.calls===s.missingTokens?'—':num(s.tokensIn),
        s.calls===s.missingTokens?'—':num(s.tokensOut),cost(s),s.calls===s.unknown?'—':percent(s.cost,t.cost),num(s.unknown)]),
      '管理员测试计入总费用。快速推荐单独记录，未计入模型调用和费用。')+modelTable();
}
function users(t) {
  return stats([['累计用户',num(t.accounts),'当前本机账号','users'],['新增用户',num(t.new),'首次创建账号','arrow-up-right'],
    ['多日活跃',num(t.returning),'占活跃用户 '+percent(t.returning,t.active),'activity'],
    ['模型用户',num(t.aiUsers),'占活跃用户 '+percent(t.aiUsers,t.active),'cpu']])+
    table('创作与交付',['设备 / 入口','起稿','进入画布','到达率','选用','重排次数','尝试导出','生成','发起下载','失败','满 24h','首日确认','首日确认率'],
      (data.flow?.groups||[]).map(r=>[esc(r.name),num(r.starts),num(r.canvas),percent(r.canvas,r.starts),
        num(r.adopt),num(r.draws),num(r.export_request),num(r.generated),num(r.download),num(r.failed),num(r.mature||0),num(r.confirmed||0),
        r.mature?percent(r.confirmed||0,r.mature):'—']),
      '按起稿时间和作品去重，重排按次数。首日确认率以全部满 24 小时的起稿为分母，含中途退出。浏览器需用户确认收件。示例、工程下载与管理员不计。小程序本机统计另存。')+
    table('最后采用的风格',['风格','作品'],Object.entries(data.flow?.choices||{}).map(([key,n])=>[esc(key),num(n)]))+
    card('用户增长与活跃',chart([['活跃用户',metric('active')],['新增用户',metric('new')]]),'wide')+
    card('功能覆盖人数',bars(items(t,{active:'活跃',uploaders:'上传底图',aiUsers:'使用模型',appliedUsers:'写入看图文案',makers:'保存作品'})),'narrow','独立用户','各项独立统计，不代表严格先后顺序。')+
    table('新用户留存',['注册后','可统计用户','当日回访','留存率','回访占比'],
      data.retention.map(r=>['第 '+r.lag+' 天',num(r.eligible),num(r.returned),percent(r.returned,r.eligible),
        r.eligible?'<div class="progress" style="min-width:96px"><div class="progress-bar" style="width:'+percent(r.returned,r.eligible)+'"></div></div>':'—']),
      '统计所选时段内注册，并已过完整观察日的账号。按注册后的第 N 个自然日是否活跃计算，不含今天。')+
    table('用户活跃明细',['匿名账号','活跃天数','上传','调用','写入文案','已保存作品','已计费用','最近活动'],
      data.users.map(u=>[esc(u.name),num(u.days),num(u.photo_upload),num(u.uses),num(u.event_image_copy_apply),num(u.saved),cost({...u,calls:u.uses}),date(u.last)]),
      '按最近活动展示最多 500 名账号。活跃指新建账号、打开工作台、创作、保存、扣分或调用模型。',
      '<input class="form-control form-control-sm" id="find" placeholder="搜索匿名账号" aria-label="搜索匿名账号">');
}
function usage(t) {
  return stats([['底图上传',num(t.photo_upload),'按上传记录统计','photo'],
    ['写入看图文案',num(t.event_image_copy_apply),'自动 '+num(t.autoApplied)+' 次 · 手选 '+num((t.event_image_copy_apply||0)-(t.autoApplied||0))+' 次','sparkles'],
    ['更新或保存',num(t.saved),'按保留作品的末次保存日','stack'],
    ['消耗积分',num(t.credits),'已剔除退款 · 非模型费用','receipt']])+
    card('创作趋势',chart([['上传',metric('photo_upload')],['展示画稿',metric('event_poster_shown')],['保存作品',metric('saved')]]),'wide')+
    card('功能使用次数',bars(breakdown(data.features)),'narrow')+
    card('文案语言分布',ring(breakdown(data.languages)),'half')+
    card('文案写入入口',bars(breakdown(data.contexts)),'half')+
    card('积分消耗',chart([['积分',metric('credits')]],{type:'bar'}),'wide')+
    card('积分用途',bars(breakdown(data.credits)),'narrow');
}
function logs() {
  return table('最近调用',['时间','模型 / 用途','来源','账号','输入 / 输出 Token','耗时','费用','状态'],
    data.logs.map(r=>[date(r.at),esc(r.model)+'<small>'+roles[r.role]+' · '+esc(actions[r.task]||r.task)+'</small>',
      esc(platform(r)),esc(r.owner),[r.input_tokens,r.output_tokens].map(v=>v==null?'—':num(v)).join(' / '),
      duration(r.duration),cash(r.cost),r.ok?'<span class="text-success">成功</span>':'<span class="text-danger">'+esc(r.error)+'</span>']),
    '显示最近 200 次调用。未计价显示为 —。此处不记录提示词、图片或生成内容。',
    '<div class="d-flex gap-2"><input class="form-control form-control-sm" id="find" placeholder="模型、用户或状态" aria-label="搜索调用"><button class="btn btn-sm" id="csv">下载 CSV</button></div>');
}
function amount(name,label,value) {
  return '<label>'+label+'<input name="'+name+'" class="form-control" type="number" min="0" max="1000000000" step="any" placeholder="未设置" value="'+esc(value)+'"></label>';
}
function toggle(name,label) {
  return '<label class="form-check form-switch"><input name="'+name+'" class="form-check-input" type="checkbox" '+(data.config[name]?'checked':'')+'>'+label+'</label>';
}
function saveRow() {
  return '<div class="save-row full"><span class="meta">保存后仅影响新请求，历史账单不变。</span><button type="button" id="reset" class="btn">还原</button><button class="btn btn-primary" type="submit">保存设置</button></div>';
}
function providerInfo(value) {
  try {
    const {hostname,host,origin,pathname}=new URL(value);
    if(origin==='https://api.atlascloud.ai') return {label:'Atlas Cloud',protocol:'atlas'};
    if(hostname==='api.openai.com') return {label:'OpenAI',protocol:'openai'};
    if(hostname==='generativelanguage.googleapis.com') return {label:'Google Gemini',protocol:'gemini'};
    if(/^ark\.[a-z0-9-]+\.volces\.com$/.test(hostname)) return {label:'火山方舟',protocol:'seedream'};
    return {label:host,protocol:pathname.endsWith(':generateContent')?'gemini':null};
  } catch {return {};}
}
function serviceFields(role,prefix,conf) {
  const isPhoto=role==='vision', isImage=role==='image', name=roles[role];
  return `<div class="card-body">
    <div class="remote" id="${prefix}-remote">
      <label>接口地址<input type="url" class="form-control" name="${prefix}.url" maxlength="500" autocomplete="off" list="${prefix}-addresses" value="${conf.mode==='api'?esc(conf.url):''}" placeholder="粘贴平台提供的 API 地址"></label>
      <datalist id="${prefix}-addresses">
        <option value="https://api.atlascloud.ai/api/v1">Atlas Cloud</option>
        <option value="https://api.openai.com/v1">OpenAI</option>
        ${isImage?'<option value="https://ark.cn-beijing.volces.com/api/v3">火山方舟</option><option value="https://generativelanguage.googleapis.com/v1beta">Google Gemini</option>':''}
      </datalist>
      <div class="model-entry">
        <div class="model-head"><label for="${prefix}-key">API 密钥</label>
          <button hidden type="button" class="btn btn-link btn-sm" data-verify="${prefix}" title="只读验证，不生成内容">验证密钥</button>
        </div>
        <input id="${prefix}-key" autocomplete="new-password" type="password" class="form-control" name="${prefix}.key" maxlength="2048">
        <div role="status" class="feedback-line" id="${prefix}-verification"></div>
      </div>
      <div class="model-entry">
        <div class="model-head"><label for="${prefix}-model">模型</label>
          <button class="btn btn-link btn-sm" type="button" data-sync="${prefix}">${icon('refresh')}同步最新模型</button>
        </div>
        <div class="model-picker">
          <input class="form-control" id="${prefix}-model" name="${prefix}.model" maxlength="128" autocomplete="off" value="${conf.mode==='api'?esc(conf.model):''}" placeholder="同步后选择，或填写模型 ID">
          <button hidden type="button" class="btn btn-icon" data-pick aria-expanded="false" aria-controls="${prefix}-choices" aria-label="展开或收起模型列表">⌄</button>
        </div>
        <div class="model-choices" id="${prefix}-choices" hidden>
          <input type="search" id="${prefix}-filter" class="form-control form-control-sm" placeholder="搜索模型" aria-label="搜索${name}模型">
          <select id="${prefix}-list" class="form-select" aria-label="选择${name}模型"></select>
        </div>
        <div id="${prefix}-result" role="status" class="meta feedback-line"></div>
      </div>
    </div>
    <div id="${prefix}-probe" class="probe">
      <button type="button" data-test="${prefix}" class="btn btn-sm btn-outline-primary">测试连接</button>
      <span class="meta" id="${prefix}-notice"></span>
      <div role="status" class="feedback-line" id="${prefix}-test"></div>
    </div>
    <details class="model-advanced" id="${prefix}-advanced">
      <summary>高级设置</summary>
      <div class="advanced-body">
        <label>服务方式<select name="${prefix}.mode" class="form-select">
          ${isImage?'':'<option value="local">使用本机模型</option>'}
          <option value="api">使用 API</option>
          <option value="off">${isImage?'关闭生图':isPhoto?'仅快速推荐':'关闭文字模型'}</option>
        </select></label>
        <div id="${prefix}-options" class="advanced-body">
          <label>平台别名<input class="form-control" name="${prefix}.name" maxlength="60" value="${esc(conf.name)}" placeholder="选填，默认根据地址识别"></label>
          ${isImage?`<label>接口格式<select name="${prefix}.protocol" class="form-select">
            <option value="openai">GPT Image · OpenAI Images Edits</option>
            <option value="seedream">Seedream · 火山方舟</option>
            <option value="gemini">Nano Banana · Gemini</option>
            <option value="atlas">Atlas Cloud · 参考图编辑</option>
          </select></label><div class="meta" id="${prefix}-format"></div>`:''}
          ${conf.hasKey?'<label class="form-check"><input type="checkbox" class="form-check-input" name="'+prefix+'.clearKey">清除已保存的密钥</label>':''}
          <div class="meta">更换地址或协议需重填密钥。停用或切回本机并保存后会清除密钥。</div>
        </div>
        <div class="pair" id="${prefix}-rates">
          ${amount(prefix+'.input','输入 · 元 / 百万 Token',conf.rates.input)}
          ${amount(prefix+'.output','输出 · 元 / 百万 Token',conf.rates.output)}
          ${amount(prefix+'.call','固定费用 · 元 / 次',conf.rates.call)}
          ${isPhoto||isImage?amount(prefix+'.image','图像费用 · 元 / 张',conf.rates.image):''}
          <span class="meta full">各项费率相加，留空为未计价，免费填 0。按 Token 计费时避免重复填写图片费。</span>
        </div>
      </div>
    </details>
  </div>`;
}
function settings() {
  const fields=Object.entries(roles).map(([role,name])=>
    `<article class="card service-card" id="${role}-card">
      <div class="card-header"><h2 class="card-title">${icon(role==='text'?'text-size':'photo-scan')}　${name}</h2>
        <button type="button" class="btn btn-sm btn-outline-primary" data-add="${role}">＋ 接入 API</button>
      </div>
      <div class="profile-list" aria-label="${name}配置"></div>
      <div class="profile-actions">
        <button type="button" data-default class="btn btn-sm btn-primary">设为默认</button>
        <button type="button" data-clone class="btn btn-sm">同平台新增</button>
        <button type="button" data-remove class="btn btn-sm btn-ghost-danger">移除</button>
      </div>
      <div class="profiles"></div>
    </article>`).join('');
  return `<form class="settings model-settings" id="config" novalidate>
    <div class="help full">每类可接入多个平台。设为默认并保存后，工作台才会使用该模型。</div>
    ${fields}
    <div class="model-extras full">
    ${card('费用提醒',amount('budget','月预算 · 元',data.config.budget)+'<span class="meta">总览和成本分析中显示本月已计费用与预算进度。</span>')}
    ${card('最近设置变更',data.audit.slice(0,4).map(row=>'<div class="barline"><span>'+date(row.at)+'</span><span>'+esc(row.details.split(',').map(s=>actions[s]||s).join('、')||'保存配置')+'</span></div>').join('')||'<span class="meta">暂无变更</span>')}
    </div>${saveRow()}</form>`;
}
function skills(t) {
  return `<form class="settings" id="config">
    ${card(esc(data.skill.name)+'　<span class="badge bg-blue-lt">v'+esc(data.skill.version)+'</span>',
      toggle('skill','启用商业文案与海报创作技能')+
      '<div class="meta">运行时读取 SKILL.md 和 references/formats.md 的海报规则。用于图文起稿、模型改写和可选的二次润色。本机快速推荐使用预写文案。</div>'+
      toggle('refine','识图后调用文字模型润色')+
      '<div class="meta">额外发起一次文字请求，传递画面描述和三组初稿，不传原图。润色失败时保留初稿。</div>')}
    ${card('生成流程',`<div class="list-rows">
      <div><b>01　读图</b><div class="meta">提取主体、动作和色彩，观察结果单独展示。</div></div>
      <div><b>02　海报文案</b><div class="meta">中文与英文分别成句，三组不同构思，避免虚构品牌、功效或价格。</div></div>
      <div><b>03　选稿与排版</b><div class="meta">用户选择语言、调整文字。应用后回到原排版工作台。</div></div>
    </div>`)}
    ${card('设计校样 · 按需使用', '<div class="meta">在视觉风格中选一项校样。规则校样离线运行，主动复核仅使用本机识图模型，独立于文案开关。</div>'+
      data.designSkills.map(s=>'<div class="barline">'+esc(s.name)+'</div>').join(''),'wide')}
    ${saveRow()}</form>
    ${card('技能调用趋势',chart([['带技能的模型请求',metric('skillCalls')]],{type:'bar'}),'wide')}
    ${card('调用覆盖',bars([['使用技能',t.skillCalls],['所有模型请求',t.calls]]),'narrow')}`;
}
// Each profile keeps its own form, test result and model list while editing.
function bindProfiles(form,role,input,number) {
  const card=$(role+'-card'), find=selector=>card.querySelector(selector);
  const list=find('.profile-list'), panes=find('.profiles');
  const makeDefault=find('[data-default]'), clone=find('[data-clone]'), remove=find('[data-remove]');
  let primary, selected, counter=0;
  const entries=[];
  function refresh() {
    for(const item of entries) {
      item.pane.hidden=item!==selected;
      item.button.setAttribute('aria-pressed',String(item===selected));
      item.badge.hidden=entries.length<2||item!==primary;
    }
    makeDefault.hidden=remove.hidden=selected===primary;
    clone.hidden=selected.field('mode').value!=='api'||!selected.field('url').value||!selected.field('model').value;
    find('.profile-actions').hidden=makeDefault.hidden && clone.hidden;
    find('[data-add]').textContent=entries.some(e=>e.field('mode').value==='api')?'＋ 新增':'＋ 接入 API';
  }
  function add(conf,copyFrom,typedKey,available) {
    const prefix=counter===0?role:role+'-'+counter;
    counter++;
    const field=k=>input(prefix+'.'+k);
    const pane=document.createElement('section');
    pane.innerHTML=serviceFields(role,prefix,conf);
    panes.append(pane);
    iconsIn(pane);
    const button=document.createElement('button');
    button.type='button';
    button.dataset.profile=prefix;
    button.innerHTML='<span><b></b><small></small></span><span class="profile-state"><span class="badge bg-blue-lt">默认</span><small></small></span>';
    const badge=button.querySelector('.badge');
    list.append(button);
    function draft() {
      const item={id:conf.id,copyFrom,rates:{}};
      for(const key of ['name','mode','model','url','key']) item[key]=field(key).value.trim();
      item.clearKey=!!field('clearKey')?.checked;
      if(role==='image') item.protocol=field('protocol').value;
      for(const k of ['input','output','call','image']) item.rates[k]=number(prefix+'.'+k);
      return item;
    }
    const entry={conf,field,pane,button,badge,draft};
    entries.push(entry);
    if(!primary) primary=selected=entry;
    button.onclick=()=>{selected=entry;refresh();};
    if(typedKey) field('key').value=typedKey;
    entry.catalog=bindService(form,role,prefix,conf,input,draft,pane,
                              button.querySelector('.profile-state small'),available);
    function label() {
      const mode=field('mode').value;
      const platform=providerInfo(field('url').value);
      const remote=mode==='api';
      const title=remote?field('name').value.trim()||platform.label||'新模型':mode==='local'?'本机模型':role==='vision'?'快速推荐':'未启用';
      const subtitle=remote?field('model').value.trim()||'待选择':mode==='local'?(role==='vision'?'从底图提取画面内容':'为画稿撰写和改写文案'):role==='vision'?'根据画面色彩推荐文案':'接入后可根据底图生成风格图';
      button.querySelector('b').textContent=title;
      button.querySelector('small').textContent=subtitle;
      button.title=title+' · '+subtitle;
      if(selected===entry) refresh();
    }
    pane.addEventListener('input',label);
    pane.addEventListener('change',label);
    label();
    return entry;
  }
  for(const conf of [data.config[role],...data.config.alternates[role]]) add(conf);
  function create(same) {
    const conf={id:crypto.randomUUID(),mode:'api',protocol:'openai',rates:{}};
    let source,typedKey;
    if(same) {
      const row=selected.draft();
      Object.assign(conf,{name:row.name,url:row.url,protocol:row.protocol});
      if(!row.clearKey) {
        typedKey=row.key;
        if(selected.conf.hasKey && selected.conf.url===row.url.replace(/\/+$/,'') && selected.conf.protocol===row.protocol) {
          source=row.copyFrom||row.id;
          conf.hasKey=true;
          conf.url=selected.conf.url;
        }
      }
    }
    dirty=true;
    selected=add(conf,source,typedKey,same?selected.catalog():null);
    refresh();
    list.scrollTop=list.scrollHeight;
    selected.field(same?'model':'url').focus();
  }
  find('[data-add]').onclick=()=>create(false);
  clone.onclick=()=>create(true);
  makeDefault.onclick=()=>{dirty=true;primary=selected;refresh();};
  remove.onclick=()=>{
    if(selected===primary || !confirm('移除当前模型配置？保存设置后生效，历史调用记录会保留。')) return;
    dirty=true;
    entries.splice(entries.indexOf(selected),1);
    selected.pane.remove();
    selected.button.remove();
    selected=primary;
    refresh();
  };
  refresh();
  return {
    save(payload) {
      payload[role]=primary.draft();
      payload.alternates[role]=entries.filter(item=>item!==primary).map(item=>item.draft());
    },
    reveal(field) {entries.find(entry=>entry.pane.contains(field))?.button.click();}
  };
}

function bindForm() {
  const form=$('config');
  if (!form) return;
  const input=name=>form.elements.namedItem(name);
  const number=name=>input(name)?.value?Number(input(name).value):null;
  const settingsPage=current==='settings';
  const groups=settingsPage?Object.keys(roles).map(role=>bindProfiles(form,role,input,number)):[];
  form.oninput=e=>{if(e.target.name) dirty=true;};
  $('reset').onclick=()=>{dirty=false;render();};
  form.onsubmit=async e=>{
    e.preventDefault();
    const payload=structuredClone(data.config);
    if (settingsPage) {
      payload.budget=number('budget');
      const invalid=form.querySelector(':invalid');
      if(invalid) {
        groups.forEach(group=>group.reveal(invalid));
        const details=invalid.closest('details');
        if(details) details.open=true;
        invalid.reportValidity();
        return;
      }
      groups.forEach(group=>group.save(payload));
    } else {
      for(const key of ['skill','refine']) payload[key]=input(key).checked;
    }
    const save=form.querySelector('[type=submit]');
    save.disabled=true;
    form.inert=true;
    try {
      await api('config',payload);
      dirty=false;
      await load();
      notify('已保存，新请求将使用更新后的设置。');
    } catch(err){notify(err.message,true);}
    finally{save.disabled=false;form.inert=false;}
  };
}

function bindService(form,role,prefix,conf,input,draft,pane,status,available) {
  const el=key=>pane.querySelector('#'+prefix+'-'+key), field=key=>input(prefix+'.'+key);
  const revision=data.config.revision;
  const mode=field('mode'), url=field('url'), key=field('key'), model=field('model');
  const sync=pane.querySelector('[data-sync]'), test=pane.querySelector('[data-test]');
  const list=el('list'), filter=el('filter'), choices=el('choices');
  const result=el('result'), sample=el('test');
  const verify=pane.querySelector('[data-verify]'), verification=el('verification');
  const atlasURL=()=>providerInfo(url.value).protocol==='atlas';
  const pick=pane.querySelector('[data-pick]');
  function setList(open) {
    choices.hidden=!open;
    pick.setAttribute('aria-expanded',String(open));
    if(open) {
      filter.value='';
      showMatches();
    }
  }
  pick.onclick=()=>setList(choices.hidden);
  choices.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();setList(false);model.focus();}
  };
  const protocol=field('protocol'), clear=field('clearKey');
  let ids=[], syncedAt, epoch=0, testEpoch=0, pending=false;
  const message=(node,text,state='')=>{node.textContent=text;node.dataset.state=state;};
  function testMessage(text,state='') {
    message(sample,text,state);
    message(status,state==='ok'?'已连通':state==='error'?'测试失败':text?'测试中':'',state);
    status.title=text;
  }
  const last=conf.lastTest;
  if(last) testMessage('上次测试'+(last.ok?'已连通':'失败')+' · '+date(last.at)+' · '+duration(last.ms),last.ok?'ok':'error');
  function invalidate(listToo) {
    testEpoch++;
    testMessage('');
    if(!listToo) return;
    epoch++;
    message(verification,'');
    ids=[];
    setList(false);pick.hidden=true;
    list.replaceChildren();
    filter.value='';
    message(result,'');
  }
  function controls() {
    const remote=mode.value==='api', off=mode.value==='off';
    const atlas=remote&&atlasURL();
    verify.hidden=!atlas;
    verify.disabled=pending;
    el('options').hidden=!remote;
    el('notice').textContent=remote?(role==='image'?'试生成 1 张，可能收费':role==='vision'?'识别示例图，可能收费':'试写短句，可能收费'):'仅在本机测试';
    const same=conf.hasKey && url.value.trim().replace(/\/+$/,'')===conf.url && (!protocol || protocol.value===conf.protocol);
    el('remote').hidden=!remote;
    el('rates').hidden=el('probe').hidden=off;
    url.disabled=model.disabled=!remote;
    for(const rate of el('rates').querySelectorAll('input')) rate.disabled=off;
    url.required=model.required=remote;
    if(clear) {
      clear.closest('label').hidden=!same;
      if(!same) clear.checked=false;
    }
    key.disabled=!!clear?.checked;
    key.placeholder=clear?.checked?'保存后清除':same?'已保存，留空保留':atlas?'填写 Atlas Cloud 模型密钥':'粘贴 API 密钥';
    test.disabled=off||pending;
    sync.disabled=!remote||pending;
  }
  function showMatches() {
    const q=filter.value.trim().toLowerCase();
    const matches=ids.filter(id=>id.toLowerCase().includes(q));
    list.replaceChildren(new Option(matches.length?'选择模型（'+matches.length+'）':'没有匹配的模型',''),
      ...matches.map(id=>new Option(id,id)));
    list.disabled=!matches.length;
    if(matches.includes(model.value)) list.value=model.value;
  }
  function showCatalog(response) {
    ids=response.models;
    syncedAt=response.at;
    pick.hidden=false;
    filter.hidden=ids.length<=8;
    setList(true);
    message(result,'已同步 '+ids.length+' 个'+(atlasURL()?'公开':'')+'模型','ok');
    result.title=date(syncedAt)+(response.ms==null?'':' · '+duration(response.ms));
  }
  if(available) showCatalog(available);
  filter.oninput=showMatches;
  filter.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.focus();}};
  list.onchange=()=>{
    if(!list.value) return;
    model.value=list.value;
    model.dispatchEvent(new Event('input',{bubbles:true}));
    setList(false);
  };
  function describe() {
    const [base,hint]={
      openai:['https://api.openai.com/v1','/images/edits · Bearer'],
      seedream:['https://ark.cn-beijing.volces.com/api/v3','/images/generations · Bearer'],
      gemini:['https://generativelanguage.googleapis.com/v1beta','/models/{模型 ID}:generateContent · x-goog-api-key'],
      atlas:['https://api.atlascloud.ai/api/v1','/model/generateImage · Bearer']
    }[protocol.value];
    url.placeholder=base;
    el('format').textContent=protocol.value==='atlas'?'自动上传参考图并等待单张编辑结果。':'填写基础地址，自动补齐 '+hint;
  }
  function detectFormat() {
    if(!protocol) return;
    const detected=providerInfo(url.value).protocol;
    if(detected || protocol.value==='atlas') protocol.value=detected||'openai';
    describe();
  }
  if(protocol) {
    protocol.value=conf.protocol;
    protocol.onchange=()=>{
      const detected=providerInfo(url.value).protocol;
      if((detected && detected!==protocol.value)||protocol.value==='atlas') url.value='';
      if(protocol.value==='atlas') url.value='https://api.atlascloud.ai/api/v1';
      key.value='';
      describe();invalidate(true);controls();
    };
    detectFormat();
  }
  mode.value=conf.mode;
  mode.onchange=()=>{
    for(const k of ['input','output','call','image']) if(field(k)) field(k).value='';
    invalidate(true);controls();
  };
  for(const control of [url,key,clear]) if(control) control.oninput=()=>{
    if(control===url || clear?.checked) key.value='';
    if(control===url) {
      if(protocol && !providerInfo(url.value).protocol && providerInfo(conf.url).protocol) protocol.value='openai';
      detectFormat();
    }
    if(control!==url && atlasURL()) {
      message(verification,'');
      epoch++;
      invalidate(false);
      if(!ids.length) message(result,'');
    } else invalidate(true);
    controls();
  };
  model.oninput=()=>{
    invalidate(false);setList(false);
    list.value=ids.includes(model.value)?model.value:'';
  };
  controls();
  async function probe(listing) {
    if(pending || mode.value==='off') return;
    if(mode.value==='api' && (!url.reportValidity() || (!listing && !model.reportValidity()))) return;
    if(!listing && role==='image' && !confirm('将内置山景图发往当前填写的服务，实际生成 1 张图片，可能产生费用。继续测试？')) return;
    const feedback=listing?(text,state)=>message(result,text,state):testMessage;
    const version=listing?epoch:testEpoch;
    const valid=()=>pane.isConnected && version===(listing?epoch:testEpoch);
    pending=true;
    controls();
    feedback(listing?'正在同步模型列表…':'正在测试连接…');
    try {
      const response=await api(listing?'models':'test',{
        role,revision,draft:listing && atlasURL()?{...draft(),key:'',clearKey:true}:draft(),confirmed:!listing && role==='image'
      });
      if(!valid()) return;
      if(listing) {
        showCatalog(response);
      } else {
        feedback('已连通 · '+duration(response.ms)+' · '+response.sample,'ok');
      }
    } catch(err) {
      if(valid()) feedback((err instanceof TypeError?'连接中断，请检查工作台服务。':err.message)+
        (listing && ids.length?' 仍显示上次同步的列表。':''),'error');
    } finally {
      if(!listing) usageStale=true;
      pending=false;
      if(pane.isConnected) controls();
    }
  }
  verify.onclick=async()=>{
    if(pending || !atlasURL() || !url.reportValidity()) return;
    const version=epoch;
    pending=true;
    controls();
    message(verification,'正在验证密钥…');
    try {
      await api('verify',{role,revision,draft:draft()});
      if(version===epoch) message(verification,'密钥有效','ok');
    } catch(err) {
      if(version===epoch) message(verification,err.message,'error');
    } finally {
      pending=false;
      if(pane.isConnected) controls();
    }
  };
  sync.onclick=()=>probe(true);
  test.onclick=()=>probe(false);
  return ()=>ids.length?{models:ids,at:syncedAt}:null;
}
function render() {
  current=section();
  dirty=false;
  for(const c of charts) c.destroy();
  charts=[];queue=[];
  $('page-title').textContent=labels[current];
  document.title=labels[current]+' · ArtNow';
  document.querySelectorAll('#nav a').forEach(a=>{
    if (a.hash==='#'+current) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('range').hidden=current==='settings';
  $('range').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.days===days)));
  $('period').innerHTML='<span>'+(current==='settings'?'管理默认模型与费用':data.days[0]+' 至 '+data.days.at(-1))+'</span><span>更新于 '+date(data.generated)+'</span>';
  view.innerHTML={overview,models,cost:costs,usage,users,logs,settings,skills}[current](data.totals);
  iconsIn(view);
  queue.forEach(draw=>draw());
  bindForm();
  if($('find')) $('find').oninput=e=>{
    const q=e.target.value.trim().toLowerCase();
    view.querySelectorAll('tbody tr').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(q));
  };
  if($('csv')) $('csv').onclick=()=>{
    const lines=[...view.querySelectorAll('tr:not([hidden])')].map(row=>[...row.cells].map(c=>
      '"'+c.innerText.replace(/^[\s]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"').join(','));
    const url=URL.createObjectURL(new Blob(['\ufeff',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download='ArtNow-模型调用-'+data.days.at(-1)+'.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
}
start().catch(()=>{if(!entryExpired) logout();});
