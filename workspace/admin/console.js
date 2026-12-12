const $ = id => document.getElementById(id);
const labels = {overview:'运营总览',models:'模型用量',cost:'成本分析',users:'用户分析',usage:'创作行为',
  logs:'调用明细',settings:'模型设置',skills:'Agent Skills'};
const roles = {vision:'看图识别',text:'文字生成',image:'风格生图'};
const modes = {api:'API',local:'本机模型',system:'快速推荐',off:'停用'};
const actions = {editor_open:'打开工作台',home_choice:'选择起稿入口',poster_shown:'展示画稿',words:'编辑文字',
  edit:'修改画稿',image_copy_apply:'写入看图文案',export:'导出',share:'分享',save:'保存',
  photo:'上传底图',export_svg:'矢量导出',export_video:'视频导出',split:'拆分文案',ai_copy:'生成文案',
  zh:'中文',en:'英文',both:'中英双语',home:'首页上传',editor:'当前底图',background:'自动换底图',upload:'先挑文案再换图',style:'风格样稿',
  'from-image':'看图写文案',refine:'文字润色',selection:'选区改写',copy:'生成文案',variant:'换文案',test:'管理员测试',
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
const groupName = m=>m.name+' · '+roles[m.role]+' / '+modes[m.provider];
const metric = key => data.series.map(item=>item[key]||0);
const view = $('view');
let data, days=30, current='overview', charts=[], sequence=0, timer, dirty=false;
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
async function api(path,body) {
  const res=await fetch('/ops/'+path,{method:body?'POST':'GET',
    headers:{'X-ArtNow-Admin':'1','Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined});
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
  if (access.setup) {
    $('login-title').textContent='设置超级管理员密码';
    $('confirm-block').hidden=false;
    $('confirmation').required=true;
    $('secret').autocomplete='new-password';
    $('secret').minLength=10;
    $('login-form').querySelector('button').textContent='设置密码并登录';
  }
  $('login-form').onsubmit=async e=>{
    e.preventDefault();
    const button=e.target.querySelector('button');
    button.disabled=true;
    try {
      await api('login',{email:$('email').value,password:$('secret').value,
        confirmation:$('confirmation').value,setup:access.setup});
      $('secret').value=$('confirmation').value='';
      await load();
    } catch(err){$('login-error').textContent=err.message;}
    finally{button.disabled=false;}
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
  render();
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
      esc(m.name)+'<small>'+esc(modes[m.provider])+'</small>',roles[m.role],num(t.calls),success(t),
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
      modes[r.provider],esc(r.owner),[r.input_tokens,r.output_tokens].map(v=>v==null?'—':num(v)).join(' / '),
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
function settings() {
  const fields = Object.entries(roles).map(([role,name])=>{
    const conf=data.config[role];
    const isPhoto=role==='vision', isImage=role==='image';
    return `<article class="card">
      <div class="card-header"><h2 class="card-title">${icon(isPhoto||isImage?'photo-scan':'text-size')}　${name}</h2>
      <button type="button" data-test="${role}" class="btn btn-sm">测试已保存配置</button></div>
      <div class="card-body">
        <div class="meta">${isImage?'仅在用户确认后发送参考图与提示词。支持官方服务和兼容中转。':isPhoto?'读取缩小的图片并给出画面描述、标题与短句。':'用于改写、换文案及可选的识图后润色。'}</div>
        <label>运行方式<select name="${role}.mode" class="form-select">
          ${isImage?'':'<option value="local">本机 · '+(isPhoto?'Qwen3-VL-2B':'本地文字服务')+'</option>'}
          <option value="api">${isImage?'官方或中转接口':'OpenAI 兼容接口'}</option>
          <option value="off">${isImage?'关闭生图':isPhoto?'仅快速推荐':'关闭文字模型'}</option>
        </select></label>
        <div class="remote" id="${role}-remote">
          ${isImage?`<label>接口格式<select name="image.protocol" class="form-select">
            <option value="openai">GPT Image · OpenAI Images Edits</option>
            <option value="seedream">Seedream · 火山方舟</option>
            <option value="gemini">Nano Banana · Gemini</option>
          </select></label><div class="meta" id="image-format"></div>`:''}
          <label>模型 ID<input class="form-control" name="${role}.model" maxlength="128" value="${conf.mode==='api'?esc(conf.model):''}" placeholder="服务商提供的模型 ID"></label>
          <label>接口地址<input type="url" class="form-control" name="${role}.url" value="${conf.mode==='api'?esc(conf.url):''}" placeholder="https://example.com/v1"></label>
          <label>API 密钥<input autocomplete="new-password" type="password" class="form-control" name="${role}.key" placeholder="${conf.hasKey?'已配置 · 留空保留':'允许本机免密服务留空'}"></label>
          ${conf.hasKey?'<label class="form-check"><input type="checkbox" class="form-check-input" name="'+role+'.clearKey">清除已保存的密钥</label>':''}
          <div class="meta">更换地址或接口格式须重新填密钥。切回本机或关闭会移除该接口配置。</div>
        </div>
        <div id="${role}-local" class="meta"></div>
        <div class="pair" id="${role}-rates">
          ${amount(role+'.input','输入 · 元 / 百万 Token',conf.rates.input)}
          ${amount(role+'.output','输出 · 元 / 百万 Token',conf.rates.output)}
          ${amount(role+'.call','固定费用 · 元 / 次',conf.rates.call)}
          ${isPhoto||isImage?amount(role+'.image','图像费用 · 元 / 张',conf.rates.image):''}
        </div>
      </div><div class="card-footer" id="${role}-test">测试会发起实际请求并计入用量。${isImage?'用内置山景图生成 1 张，可能产生费用。':isPhoto?'使用内置山景图。':'使用内置英文短句。'}</div></article>`;
  }).join('');
  return `<form class="settings" id="config">
    <div class="help full">按人民币填入真实费率。各项相加，图像已按 Token 计费时请勿重复填单图费。全部留空为未计价，明确免费可填 0。配置外部接口后，相应内容会发送至所选服务。</div>
    ${fields}
    ${card('费用提醒',amount('budget','月预算 · 元',data.config.budget)+'<span class="meta">总览和成本分析中显示本月已计费用与预算进度。</span>')}
    ${card('最近设置变更',data.audit.slice(0,4).map(row=>'<div class="barline"><span>'+date(row.at)+'</span><span>'+esc(row.details.split(',').map(s=>actions[s]||s).join('、')||'保存配置')+'</span></div>').join('')||'<span class="meta">暂无变更</span>')}
    ${saveRow()}</form>`;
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
    ${saveRow()}</form>
    ${card('技能调用趋势',chart([['带技能的模型请求',metric('skillCalls')]],{type:'bar'}),'wide')}
    ${card('调用覆盖',bars([['使用技能',t.skillCalls],['所有模型请求',t.calls]]),'narrow')}`;
}
function bindForm() {
  const form=$('config');
  if (!form) return;
  const input=name=>form.elements.namedItem(name);
  const number=name=>input(name)?.value?Number(input(name).value):null;
  const settingsPage=current==='settings';
  if (settingsPage) for (const role of Object.keys(roles)) {
    const select=input(role+'.mode');
    const conf=data.config[role];
    function update() {
      const remote=select.value==='api';
      $(role+'-remote').hidden=!remote;
      $(role+'-rates').hidden=select.value==='off';
      for(const field of ['url','model']) {
        const control=input(role+'.'+field);
        control.disabled=!remote;
        control.required=remote;
      }
      $(role+'-local').hidden=remote;
      $(role+'-local').textContent=select.value==='off'?'该模型不发起调用。':conf.mode==='local'?
        [conf.model,conf.url].filter(Boolean).join(' · '):'保存后使用本机默认配置。';
    }
    if(role==='image'){
      const protocol=input('image.protocol');
      protocol.value=conf.protocol;
      const describe=()=>{
        const [base,hint]={
          openai:['https://api.openai.com/v1','/images/edits · multipart · Bearer · 返回 b64_json'],
          seedream:['https://ark.cn-beijing.volces.com/api/v3','/images/generations · 2K · Bearer · 返回 b64_json'],
          gemini:['https://generativelanguage.googleapis.com/v1beta','/models/{模型 ID}:generateContent · x-goog-api-key · 返回 inlineData']
        }[protocol.value];
        input('image.url').placeholder=base;
        $('image-format').textContent='填写基础地址，自动补齐 '+hint;
      };
      protocol.onchange=()=>{
        describe();
        for(const k of ['model','url','key','input','output','call','image']) input('image.'+k).value='';
      };
      describe();
    }
    select.value=conf.mode;
    select.onchange=()=>{
      for(const key of ['input','output','call','image']) if(input(role+'.'+key)) input(role+'.'+key).value='';
      update();
    };
    update();
  }
  form.oninput=()=>{dirty=true;};
  $('reset').onclick=()=>{dirty=false;render();};
  form.onsubmit=async e=>{
    e.preventDefault();
    const payload=structuredClone(data.config);
    if (settingsPage) {
      payload.budget=number('budget');
      payload.image.protocol=input('image.protocol').value;
      for(const role of Object.keys(roles)) {
        const item=payload[role];
        for(const key of ['mode','model','url','key']) item[key]=input(role+'.'+key).value;
        item.clearKey=input(role+'.clearKey')?.checked||false;
        for(const k of ['input','output','call','image']) item.rates[k]=number(role+'.'+k);
      }
    } else {
      for(const key of ['skill','refine']) payload[key]=input(key).checked;
    }
    const save=form.querySelector('[type=submit]');
    save.disabled=true;
    try {
      await api('config',payload);
      dirty=false;
      await load();
      notify('已保存，新请求将使用更新后的设置。');
    } catch(err){notify(err.message,true);}
    finally{save.disabled=false;}
  };
  form.querySelectorAll('[data-test]').forEach(b=>b.onclick=async()=>{
    if (dirty) return notify('请先保存设置，再测试新配置。',true);
    if(b.dataset.test==='image'&&!confirm('测试会将内置山景图发送至已保存的服务并生成 1 张图片，可能产生费用。继续吗？')) return;
    b.disabled=true;
    const role=b.dataset.test, msg=$(role+'-test');
    msg.textContent='正在发送测试请求…';
    try {
      const r=await api('test',{role,confirmed:role==='image',revision:data.config.revision});
      msg.textContent='已连通 · '+duration(r.ms)+' · '+r.sample;
    } catch(e){msg.textContent=e.message;}
    finally {b.disabled=false;}
  });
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
  $('period').innerHTML='<span>'+(current==='settings'?'配置识图、文字服务与成本核算':data.days[0]+' 至 '+data.days.at(-1))+'</span><span>更新于 '+date(data.generated)+'</span>';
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
start().catch(logout);
