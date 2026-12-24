/* 活動頁：類型／月份／地區／煙火尺寸篩選，並併入全國煙火大會資料（fireworks-data.js）。 */
(() => {
"use strict";
let api=null;
const f={type:"",month:"",size:"",work:"",status:"upcoming",sort:"",inTrip:"",limit:40};
let version=0,first="";
const isActive=()=>["type","month","size","work","inTrip"].some(k=>f[k])||f.status!=="upcoming";
const TYPES=[["","全部類型"],["fireworks","煙火大會"],["concert","演唱會"],["ip","動漫・角色"],["popup","快閃店"],["cafe","主題咖啡"],["exhibit","展覽・活動"],["parade","祭典・遊行"],["fan","見面會・檢定"],["stamp","集章・巡禮"]];
const SIZES=[["","不限尺寸"],["四尺玉","四尺玉"],["三尺玉","三尺玉以上"],["二尺玉","二尺玉以上"],["尺玉","尺玉以上"]];
const SIZE_RANK={"尺玉":1,"二尺玉":2,"三尺玉":3,"四尺玉":4};
const STATUS=[["","全部"],["upcoming","尚未結束"],["dated2027","2027 已公布日期"]];
const classify=e=>e.kind==="fireworks"?"fireworks":/咖啡|cafe|café|餐|浴池|供餐|串家/.test(e.title)?"cafe":/遊行|祭/.test(e.title)?"parade":/見面|檢定/.test(e.title)?"fan":/集章|巡禮/.test(e.title)?"stamp":"popup";
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo"}).format(new Date());
const esc=v=>api.esc(v);
const opt=(list,v)=>list.map(([k,l])=>'<option value="'+k+'"'+(v===k?" selected":"")+'>'+l+'</option>').join("");
/* 日期欄可能是陣列、單一字串或 "起/訖" 區間 */
const dateList=v=>(Array.isArray(v)?v:v?[v]:[]).flatMap(s=>String(s).split("/")).filter(s=>/^\d{4}-\d{2}-\d{2}$/.test(s));
function monthsBetween(a,b){const out=[];if(!a)return out;b=b||a;let y=+a.slice(0,4),m=+a.slice(5,7);const Y=+b.slice(0,4),M=+b.slice(5,7);while(y<Y||y===Y&&m<=M){out.push(m);m++;if(m>12){m=1;y++;}if(out.length>24)break;}return out;}
const chip=(k,v,l,n,off)=>'<button type="button" class="pick" data-ev-chip="'+k+'" data-v="'+v+'" aria-pressed="'+(f[k]===v)+'"'+(off?" disabled":"")+'>'+l+(n==null?"":'<small>'+n+'</small>')+'</button>';
/* 每個選項旁的數字＝套用其他條件後會剩幾筆 */
/* 這些類型沒有「作品」可選 */
const NO_WORK=["","fireworks","concert","parade"];
function countIf(rows,k,v){const keep=f[k],kt=f.type,kw=f.work;f[k]=v;if(k==="size"&&v)f.type="fireworks";if(k==="type"&&NO_WORK.includes(v))f.work="";const n=rows.filter(pass).length;f.type=kt;f.work=kw;f[k]=keep;return n;}
function filters(){
 const rows=allRows();
 const line=(label,body)=>'<div class="pick-line"><b>'+label+'</b><div class="pick-chips">'+body+'</div></div>';
 const sel=(k,label,list)=>'<label class="pill-select'+(f[k]&&!(k==="status"&&f[k]==="upcoming")?" on":"")+'"><span>'+label+'</span><select data-ev-filter="'+k+'">'+opt(list,f[k])+'</select></label>';
 const months=Array.from({length:12},(_,i)=>String(i+1)).map(m=>[m,countIf(rows,"month",m)]).filter(([m,n])=>n||f.month===m);
 return '<div class="ev-filters"><div class="pick-chips type-row">'+TYPES.map(([k,l])=>[k,l,countIf(rows,"type",k)]).filter(([k,,n])=>!k||n||f.type===k).map(([k,l,n])=>chip("type",k,l,n)).join("")+'</div><div class="pill-row">'+
  sel("month","月份",[["","全年"],...months.map(([m,n])=>[m,m+" 月（"+n+"）"])])+
  (NO_WORK.includes(f.type)?"":sel("work","作品",[["","全部作品"],...works(rows)]))+
  (f.type==="fireworks"?sel("size","煙火尺寸",SIZES.map(([k,l])=>[k,k?l+"（"+countIf(rows,"size",k)+"）":l])):"")+
  (api.state.tripStart&&api.state.tripEnd&&!api.state.day?sel("inTrip","旅行日期",[["","全年活動"],["1","只列旅程內"]]):"")+
  sel("status","狀態",STATUS)+(f.type==="fireworks"?sel("sort","排序",[["","日期近"],["shots","煙火發數多"],["shell","煙火尺寸大"]]):"")+'</div></div>';
}
/* 作品清單：照其他條件算筆數 */
function works(rows){const keep=f.work,m=new Map();f.work="";for(const r of rows)if(r.works?.length&&pass(r))for(const w of r.works)m.set(w,(m.get(w)||0)+1);f.work=keep;const x=[...m].sort((a,b)=>b[1]-a[1]);if(keep&&!m.has(keep))x.unshift([keep,0]);return x.map(([w,n])=>[esc(w),esc(w)+"（"+n+"）"]);}
const allRows=()=>[...fireworksRows(),...eventRows(),...liveRows()];
/* 演唱會與角色活動（feed.json，由 decide.js 載入後通知） */
let liveMemo=null,fwMemo=null;
function liveRows(){
 if(liveMemo?.v===version)return liveMemo.r;
 const r=(window.ATLAS_LIVES?.rows||[]).map((x,i)=>({id:"lv-"+i,src:{id:"lv-"+i,title:x.n,prefs:x.p.length?x.p:undefined,start:x.s,end:x.e||null,name_ja:[x.a,x.w,x.vj].filter(Boolean).join(" "),city:x.v},x,live:true,type:x.t,ip:!!x.ip,works:x.w?x.w.split(" × "):[],title:x.w||x.a||x.n,pref:x.p.join("、"),prefs:x.p,start:x.s,end:x.e||null,months:monthsBetween(x.s,x.e),dated2027:x.s.startsWith("2027")}));
 liveMemo={v:version,r};return r;
}
function fireworksRows(){const d=today();if(fwMemo?.d!==d)fwMemo={d,r:fireworksList()};return fwMemo.r;}
function fireworksList(){
 return (window.ATLAS_FIREWORKS||[]).map(x=>{
  const d27=dateList(x.date_2027),d26=dateList(x.date_2026),dates=d27.length?d27:d26;
  const sorted=dates.slice().sort(),all=[...d26,...d27].sort(),coming=all.filter(d=>d>=today());
  return {id:"fw-"+x.id,src:x,type:"fireworks",title:x.name_zh||x.name_ja,pref:x.pref,prefs:String(x.pref).split("・").map(v=>v==="広島"?"廣島":v==="静岡"?"靜岡":v),allDates:all,range:String(x.date_2026||"").includes("/"),start:coming[0]||null,end:coming[coming.length-1]||null,
   months:[...new Set(sorted.length>1&&String(x.date_2026||"").includes("/")?monthsBetween(sorted[0],sorted[sorted.length-1]):sorted.map(s=>+s.slice(5,7)))],maxShell:x.max_shell,dated2027:d27.length>0};
 });
}
function eventRows(){
 return window.ATLAS.events.filter(e=>e.kind!=="fireworks").map(e=>({id:e.id,src:e,type:classify(e),ip:classify(e)!=="parade",works:classify(e)==="parade"?[]:["拉拉熊"],prefs:e.prefs||[],title:e.title,pref:"",start:e.start,end:e.end,months:monthsBetween(e.start,e.end),dated2027:(e.start||"").startsWith("2027")}));
}
function pass(r){
 if(f.type&&(f.type==="ip"?!r.ip:r.type!==f.type))return false;
 if(f.work&&!r.works?.includes(f.work))return false;
 if(f.month&&!r.months.includes(Number(f.month)))return false;
 if(f.size&&(r.type!=="fireworks"||(SIZE_RANK[r.maxShell]||0)<SIZE_RANK[f.size]))return false;
 if(f.status==="upcoming"&&r.end&&r.end<today())return false;
 if(f.status==="dated2027"&&!r.dated2027)return false;
 const s=api.state;
 /* 旅行起訖只在使用者勾「只列旅程內」時才篩；檢視日一律生效 */
 const tripOff=!f.inTrip&&(s.tripStart||s.tripEnd),keep=[s.tripStart,s.tripEnd];
 if(r.type!=="fireworks"){if(tripOff){s.tripStart="";s.tripEnd="";}try{if(!api.eventVisible(r.src))return false;}finally{if(tripOff){s.tripStart=keep[0];s.tripEnd=keep[1];}}}
 else{
  if(s.pref&&!r.prefs.includes(s.pref))return false;
  if(s.region&&!r.prefs.some(p=>api.prefs.get(p)?.region===s.region))return false;
  /* 有設檢視日／旅行起訖：日期對得上，或該年日期未公布但往年同月份（卡片會標「未公布」） */
  const days=s.day?[s.day]:f.inTrip?window.ATLAS_PLANNER.days(s.tripStart,s.tripEnd):[];
  if(days.length&&!days.some(d=>r.range&&d>=r.allDates[0]&&d<=r.allDates[r.allDates.length-1]||r.allDates.includes(d)||!r.allDates.some(x=>x.slice(0,4)===d.slice(0,4))&&r.months.includes(+d.slice(5,7))))return false;
 }
 if(api.state.q&&!api.matches(api.state.q,[r.title,r.pref,r.src.name_ja||"",r.src.city||"",r.maxShell||"",r.type==="fireworks"?"煙火 花火 fireworks":r.type==="concert"?"演唱會 concert ライブ":r.ip?"動漫 角色 快閃 主題咖啡":""].join(" ")))return false;
 return true;
}
const num=n=>n==null?"未公布":Number(n).toLocaleString("ja-JP");
/* 資料備註中含欄位名（date_2026、paid_seats…）或「推定／推估」的內部說明不給旅客看 */
const publicNote=n=>String(n||"").split("；").filter(t=>t&&!/[a-z]+_[a-z0-9]+|\b(access|shots|crowd|note|date)\b|推定|推估|Walkerplus|速報|未查證/.test(t)).join("；");
/* 日期方塊：進行中／日期已公布／只知道往年月份 */
function dateBox(r){
 const t=today(),md=d=>[+d.slice(5,7),+d.slice(8,10)],box=(cls,top,big,sub)=>'<div class="ev-date '+cls+'"><span>'+top+'</span><b>'+big+'</b><small>'+sub+'</small></div>';
 const span=r.type!=="fireworks"||r.range;
 if(r.start===t&&r.end===t)return box("now","今天",md(t).join("/"),"只有今天");
 if(r.start&&r.start<=t&&span&&(!r.end||r.end>=t))return r.end?box("now","進行中",md(r.end).join("/"),"為止"):box("now","進行中","—","結束日未公布");
 if(r.start&&r.start>=t){const more=r.type==="fireworks"&&!r.range?r.allDates.filter(x=>x>r.start).length:0,[m,d]=md(r.start),w="日一二三四五六"[new Date(r.start+"T00:00:00Z").getUTCDay()];return box("",r.start.slice(0,4)+" 年 "+m+" 月",d,"週"+w+(more?"・另 "+more+" 場":r.end&&r.end!==r.start?"・至 "+md(r.end).join("/"):""));}
 const last=r.allDates?.length?r.allDates[r.allDates.length-1]:r.end;
 return box("tba",r.months[0]?"往年":"日期",r.months[0]?r.months[0]+"月":"未定",last?"上次 "+md(last).join("/"):"尚未公布");
}
function fwCard(r){
 const x=r.src,d26=dateList(x.date_2026),time=x.start_time?(x.start_time+(x.end_time?"–"+x.end_time:"")):"未公布";
 const d26t=String(x.date_2026||"").includes("/")?d26.join(" 至 "):d26.join("、");
 const d27=r.dated2027?dateList(x.date_2027).join("、"):"未公布"+(x.date_rule?"（往例："+x.date_rule+"）":"");
 const tag=(l,v)=>v?'<span>'+l+' <b>'+esc(v)+'</b></span>':"";
 return '<article class="ev-item">'+dateBox(r)+'<div class="ev-main"><p class="ev-kicker" style="--k:#c4407c"><i></i>煙火大會・'+esc(x.pref+(x.city?" "+x.city:""))+'</p><h2>'+esc(r.title)+'</h2>'+
  '<div class="ev-tags">'+tag("最大",x.max_shell)+tag("發數",x.shots?num(x.shots):"")+tag("人潮",x.crowd?num(x.crowd)+" 人":"")+tag("",x.paid_seats===true?"有收費席":x.paid_seats===false?"免費觀賞":"")+'</div>'+
  '<details class="ev-more"><summary>日期、交通與觀覽席</summary><dl class="buy-facts"><dt>2027</dt><dd>'+esc(d27)+'</dd><dt>2026</dt><dd>'+esc(d26t||"未舉辦／未公布")+'</dd><dt>時間</dt><dd>'+esc(time)+'</dd><dt>尺寸</dt><dd>'+esc((x.shell_sizes||[]).join("・")||"未公布")+'</dd><dt>觀覽席</dt><dd>'+esc(x.paid_seats===true?(x.seat_price_note||"有收費席"):x.paid_seats===false?"免費觀賞":"未公布")+'</dd><dt>交通</dt><dd>'+esc(x.access||"見官方")+'</dd><dt>日文名</dt><dd lang="ja">'+esc(x.name_ja||"")+'</dd></dl>'+
  (publicNote(x.note)?'<p class="muted">'+esc(publicNote(x.note))+'</p>':"")+'</details><div class="ev-actions">'+(x.lat&&x.lng?api.button("ev-map",r.id,"看會場","","map"):"")+(x.official_url?api.external(x.official_url,"官方網站",""):"")+api.external(api.google((x.venue||x.name_ja)+" "+(x.city||x.pref||"")),"Google 地圖","")+'</div></div></article>';
}
const EV_COLOR={concert:"#7a4fb0",exhibit:"#2f6fa8",popup:"#8a5a3b",cafe:"#d9772b",parade:"#c2412d",fan:"#7a4fb0",stamp:"#2f6fa8"};
const typeName=r=>(TYPES.find(t=>t[0]===r.type)||[])[1]||"";
function liveCard(r){
 const x=r.x,t=typeName(r),where=x.p.length>3?x.p.slice(0,3).join("、")+"等 "+x.p.length+" 縣市":x.p.join("、")||"多個地點，見公告";
 return '<article class="ev-item">'+dateBox(r)+'<div class="ev-main"><p class="ev-kicker" style="--k:'+EV_COLOR[r.type]+'"><i></i>'+esc(t+"・"+where)+'</p><h2>'+esc(r.title)+'</h2>'+(x.n!==r.title?'<p class="ev-note" lang="ja">'+esc(x.n)+'</p>':"")+'<p class="ev-venue">'+esc(x.v)+(x.d>1?"・共 "+x.d+" 天":"")+'</p><div class="ev-actions">'+
  (x.u?api.external(x.u,x.ip?"活動介紹":"公演資訊",""):"")+(x.p.length===1?api.external(api.google((x.vj||x.v)+" "+x.p[0]),"會場位置","")+api.button("ev-near",x.p[0],"順便玩"+x.p[0],"","compass"):"")+'</div></div></article>';
}
function evCard(r){
 if(r.live)return liveCard(r);
 const e=r.src,t=(TYPES.find(t=>t[0]===r.type)||[])[1],note=e.note||window.ATLAS.stories.find(s=>s.key===e.story)?.subtitle||"";
 return '<article class="ev-item">'+dateBox(r)+'<div class="ev-main"><p class="ev-kicker" style="--k:'+(EV_COLOR[r.type]||"#8a5a3b")+'"><i></i>'+esc(t)+(e.prefs?.length?'・'+esc(e.prefs.join("、")):"")+'</p><h2>'+esc(e.title)+'</h2>'+(e.venue?'<p class="ev-venue">'+esc(e.venue)+'</p>':"")+(note?'<p class="ev-note">'+esc(note)+'</p>':"")+'<div class="ev-actions">'+api.button("event",e.id,"場次與報名","","calendar")+(e.href?api.external(e.href,"官方公告",""):"")+'</div></div></article>';
}
/* 首頁用：煙火祭典、演唱會、角色活動輪流取；有選月份就只取那個月 */
function next(n,month){
 const t=today(),ok=allRows().filter(r=>r.start&&(r.end||r.start)>=t&&(!month||r.months.includes(month))),day=Math.floor(Date.now()/864e5),out=[],seen=new Set();
 const at=r=>r.start<t?t:r.start,groups=[r=>r.type==="fireworks"||r.type==="parade",r=>r.type==="concert",r=>r.ip&&r.works?.length].map(g=>ok.filter(g).sort((a,b)=>at(a).localeCompare(at(b))).slice(0,24)).map((x,i)=>i?x.map((r,j)=>x[(j+day)%x.length]):x);
 for(let i=0;out.length<n&&i<24;i++)for(const g of groups){const r=g[i];if(r&&out.length<n&&!seen.has(r.title)){seen.add(r.title);out.push(r);}}
 return out.map(r=>'<button type="button" class="ev-mini" '+(r.type==="fireworks"?'data-nav="calendar" data-ev-type="fireworks" data-ev-first="'+esc(r.id)+'"':r.live?'data-nav="calendar" data-ev-type="'+(r.ip?"ip":"concert")+'" data-ev-work="'+esc(r.ip?r.works[0]:"")+'" data-ev-first="'+esc(r.id)+'"':'data-event="'+esc(r.id)+'"')+'>'+dateBox(r)+'<span><small>'+esc([typeName(r),r.prefs?.length>2?r.prefs.slice(0,2).join("、")+"等":r.prefs?.join("、")].filter(Boolean).join("・"))+'</small><strong>'+esc(r.title)+'</strong></span></button>').join("");
}
/* 月份比較與目的地推薦用的筆數 */
const counted=new Map();
function count({month,type,prefs}){
 const k=version+"|"+month+"|"+type+"|"+(prefs||"");if(counted.has(k))return counted.get(k);
 const t=today(),n=allRows().filter(r=>(type==="ip"?r.ip:r.type===type)&&r.months.includes(month)&&(r.type==="fireworks"||(r.end||r.start||"9999")>=t)&&(!prefs||r.prefs?.some(p=>prefs.includes(p)))).length;
 counted.set(k,n);return n;
}
/* 全站搜尋帶出的演唱會與角色活動 */
function search(q){
 const x=liveRows().filter(r=>(r.end||"9999")>=today()&&(!api.state.pref||!r.prefs.length||r.prefs.includes(api.state.pref))&&api.matches(q,[r.title,r.x.n,r.x.a,r.pref,r.x.v,r.type==="concert"?"演唱會":"動漫 角色 快閃店 主題咖啡"].join(" ")));
 return {count:x.length,html:x.length?'<h3 class="list-subhead">演唱會與角色活動・'+x.length+' 筆</h3><div class="ev-grid">'+x.slice(0,8).map(liveCard).join("")+'</div>':""};
}
function render(){
 const now=today(),from=r=>!r.start?"9999":r.start<now?now:r.start;
 const rows=allRows().filter(pass).sort((a,b)=>(b.id===first)-(a.id===first)||from(a).localeCompare(from(b))||(b.works?.length?1:0)-(a.works?.length?1:0)||(a.end||"9999").localeCompare(b.end||"9999")||(SIZE_RANK[b.maxShell]||0)-(SIZE_RANK[a.maxShell]||0)||Math.min(...(a.months.length?a.months:[13]))-Math.min(...(b.months.length?b.months:[13])));
 if(f.sort)rows.sort((a,b)=>f.sort==="shots"?(b.src.shots||0)-(a.src.shots||0):(SIZE_RANK[b.maxShell]||0)-(SIZE_RANK[a.maxShell]||0)||(b.src.shots||0)-(a.src.shots||0));
 const fw=rows.filter(r=>r.type==="fireworks").length;
 const html=rows.slice(0,f.limit).map(r=>r.type==="fireworks"?fwCard(r):evCard(r)).join("");
 const guides=isActive()||api.state.day?[]:window.ATLAS.stories.filter(x=>api.storyVisible(x)&&(!api.state.q||api.matches(api.state.q,[x.title,x.region,x.subtitle,x.period].join(" "))));
 const guideHtml=guides.length?'<h3 class="ev-sub">拉拉熊專題</h3><div class="ev-guides">'+guides.map(x=>'<button type="button" class="ev-guide" data-story="'+esc(x.key)+'"><small>'+esc(x.region)+'</small><strong>'+esc(x.title)+'</strong><span>'+esc(x.period||"")+'</span></button>').join("")+'</div>':"";
 return {count:rows.length+guides.length,label:rows.length+" 個活動"+(fw?"（煙火 "+fw+"）":"")+(f.status==="upcoming"?"・不含已結束":"")+(f.inTrip?"・只列旅程內":"")+(api.state.day?"・只列 "+api.state.day.slice(5).replace("-","/"):"")+(guides.length?" · "+guides.length+" 篇專題":""),html:(f.type==="fireworks"&&fw?'<p class="task-notice">2027 年多數煙火主辦尚未公布日期：卡片並列 2026 日期與往例規則；發數、尺寸為最近一屆公布值，出發前請看官方。</p>':"")+(html?'<div class="ev-grid">'+html+'</div>'+(rows.length>f.limit?'<div class="more">'+api.button("ev-more","1","再看 40 個（還有 "+(rows.length-f.limit)+"）","btn")+'</div>':""):'<div class="empty"><strong>沒有符合的活動</strong>換個月份或類型試試。</div>')+guideHtml+(rows.some(r=>r.live)?'<p class="credit">演唱會來自東京巨蛋、京瓷巨蛋、日本武道館、大阪城音樂廳、有明體育館、東京花園劇院、橫濱體育館、幕張展覽館的公開行事曆；角色活動整理自 '+api.external("https://collabo-cafe.com/","コラボカフェ","")+'。'+esc(String(window.ATLAS_LIVES?.checked||"").slice(0,10))+' 查，抽選、預約與停辦以主辦公告為準。</p>':"")};
}
function redraw(){const box=document.getElementById("task-filters"),x=[...box.querySelectorAll(".pick-chips")].map(c=>c.scrollLeft);box.innerHTML=filters();box.querySelectorAll(".pick-chips").forEach((c,i)=>c.scrollLeft=x[i]||0);api.renderList();document.getElementById("results").scrollTop=0;}
function init(a){
 api=a;
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-type]");if(t){Object.assign(f,{type:t.dataset.evType,month:"",size:"",sort:"",work:t.dataset.evWork||"",limit:40});first=t.dataset.evFirst||"";}},true);
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-more],[data-ev-near]");if(!t)return;if(t.dataset.evMore){f.limit+=40;const s=document.getElementById("results"),y=s.scrollTop;api.renderList();s.scrollTop=y;return;}api.state.pref=t.dataset.evNear;api.state.region="";api.refreshPref();api.switchNav("explore");});
 document.addEventListener("change",e=>{const k=e.target.dataset.evFilter;if(!k)return;f[k]=e.target.value;f.limit=40;first="";if(k==="size"&&f.size)f.type="fireworks";redraw();});
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-chip]");if(!t)return;const k=t.dataset.evChip,v=t.dataset.v;f[k]=f[k]===v?"":v;f.limit=40;first="";if(k==="type"&&NO_WORK.includes(f.type))f.work="";if(k==="type"&&f.type!=="fireworks")f.sort="";if(k==="size"&&f.size)f.type="fireworks";if(k==="type"&&f.type&&f.type!=="fireworks")f.size="";redraw();});
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-map]");if(!t)return;const r=fireworksRows().find(r=>r.id===t.dataset.evMap);if(!r||!a.geo)return;const w=document.getElementById("workspace");w.dataset.map="on";a.setMode("map");requestAnimationFrame(()=>{a.geo.resize();a.geo.map.setView([r.src.lat,r.src.lng],14,{animate:false});L.popup().setLatLng([r.src.lat,r.src.lng]).setContent("<strong>"+esc(r.title)+"</strong>").openOn(a.geo.map);});});
}
window.ATLAS_EVENTS={snap:()=>({...f}),load:o=>Object.assign(f,o),init,next,count,search,filters,render,active:isActive,get version(){return version;},
 changed(){version++;counted.clear();if(api?.state.nav==="calendar")document.getElementById("task-filters").innerHTML=filters();},
 reset(){first="";Object.assign(f,{type:"",month:"",size:"",work:"",status:"upcoming",sort:"",inTrip:"",limit:40});}};
})();
