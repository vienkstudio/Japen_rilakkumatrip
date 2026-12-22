/* 活動頁：類型／月份／地區／煙火尺寸篩選，並併入全國煙火大會資料（fireworks-data.js）。 */
(() => {
"use strict";
let api=null;
const f={type:"",month:"",size:"",status:"upcoming",sort:"",inTrip:""};
const isActive=()=>["type","month","size","inTrip"].some(k=>f[k])||f.status!=="upcoming";
const TYPES=[["","全部類型"],["fireworks","煙火大會"],["popup","快閃・聯名店"],["cafe","聯名咖啡・餐飲"],["parade","祭典・遊行"],["fan","見面會・檢定"],["stamp","集章・巡禮"]];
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
function countIf(rows,k,v){const keep=f[k],kt=f.type;f[k]=v;if(k==="size"&&v)f.type="fireworks";const n=rows.filter(pass).length;f[k]=keep;f.type=kt;return n;}
function filters(){
 const rows=[...fireworksRows(),...eventRows()];
 const line=(label,body)=>'<div class="pick-line"><b>'+label+'</b><div class="pick-chips">'+body+'</div></div>';
 const sel=(k,label,list)=>'<label class="pill-select'+(f[k]&&!(k==="status"&&f[k]==="upcoming")?" on":"")+'"><span>'+label+'</span><select data-ev-filter="'+k+'">'+opt(list,f[k])+'</select></label>';
 const months=Array.from({length:12},(_,i)=>String(i+1)).map(m=>[m,countIf(rows,"month",m)]).filter(([m,n])=>n||f.month===m);
 return '<div class="ev-filters"><div class="pick-chips type-row">'+TYPES.map(([k,l])=>[k,l,countIf(rows,"type",k)]).filter(([k,,n])=>!k||n||f.type===k).map(([k,l,n])=>chip("type",k,l,n)).join("")+'</div><div class="pill-row">'+
  sel("month","月份",[["","全年"],...months.map(([m,n])=>[m,m+" 月（"+n+"）"])])+
  (!f.type||f.type==="fireworks"?sel("size","煙火尺寸",SIZES.map(([k,l])=>[k,k?l+"（"+countIf(rows,"size",k)+"）":l])):"")+
  (api.state.tripStart&&api.state.tripEnd&&!api.state.day?sel("inTrip","旅行日期",[["","全年活動"],["1","只列旅程內"]]):"")+
  sel("status","狀態",STATUS)+sel("sort","排序",[["","日期近"],["shots","煙火發數多"],["shell","煙火尺寸大"]])+'</div></div>';
}
function fireworksRows(){
 return (window.ATLAS_FIREWORKS||[]).map(x=>{
  const d27=dateList(x.date_2027),d26=dateList(x.date_2026),dates=d27.length?d27:d26;
  const sorted=dates.slice().sort(),all=[...d26,...d27].sort(),coming=all.filter(d=>d>=today());
  return {id:"fw-"+x.id,src:x,type:"fireworks",title:x.name_zh||x.name_ja,pref:x.pref,prefs:String(x.pref).split("・").map(v=>v==="広島"?"廣島":v==="静岡"?"靜岡":v),allDates:all,range:String(x.date_2026||"").includes("/"),start:coming[0]||null,end:coming[coming.length-1]||null,
   months:[...new Set(sorted.length>1&&String(x.date_2026||"").includes("/")?monthsBetween(sorted[0],sorted[sorted.length-1]):sorted.map(s=>+s.slice(5,7)))],maxShell:x.max_shell,dated2027:d27.length>0};
 });
}
function eventRows(){
 return window.ATLAS.events.filter(e=>e.kind!=="fireworks").map(e=>({id:e.id,src:e,type:classify(e),title:e.title,pref:"",start:e.start,end:e.end,months:monthsBetween(e.start,e.end),dated2027:(e.start||"").startsWith("2027")}));
}
function pass(r){
 if(f.type&&r.type!==f.type)return false;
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
 if(api.state.q&&!api.matches(api.state.q,[r.title,r.pref,r.src.name_ja||"",r.src.city||"",r.maxShell||"",r.type==="fireworks"?"煙火 花火 fireworks":""].join(" ")))return false;
 return true;
}
const num=n=>n==null?"未公布":Number(n).toLocaleString("ja-JP");
/* 資料備註中含欄位名（date_2026、paid_seats…）或「推定／推估」的內部說明不給旅客看 */
const publicNote=n=>String(n||"").split("；").filter(t=>t&&!/[a-z]+_[a-z0-9]+|\b(access|shots|crowd|note|date)\b|推定|推估|Walkerplus|速報|未查證/.test(t)).join("；");
/* 日期方塊：進行中／日期已公布／只知道往年月份 */
function dateBox(r){
 const t=today(),md=d=>[+d.slice(5,7),+d.slice(8,10)],box=(cls,top,big,sub)=>'<div class="ev-date '+cls+'"><span>'+top+'</span><b>'+big+'</b><small>'+sub+'</small></div>';
 const span=r.type!=="fireworks"||r.range;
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
const EV_COLOR={popup:"#8a5a3b",cafe:"#d9772b",parade:"#c2412d",fan:"#7a4fb0",stamp:"#2f6fa8"};
function evCard(r){
 const e=r.src,t=(TYPES.find(t=>t[0]===r.type)||[])[1],note=e.note||window.ATLAS.stories.find(s=>s.key===e.story)?.subtitle||"";
 return '<article class="ev-item">'+dateBox(r)+'<div class="ev-main"><p class="ev-kicker" style="--k:'+(EV_COLOR[r.type]||"#8a5a3b")+'"><i></i>'+esc(t)+(e.prefs?.length?'・'+esc(e.prefs.join("、")):"")+'</p><h2>'+esc(e.title)+'</h2>'+(e.venue?'<p class="ev-venue">'+esc(e.venue)+'</p>':"")+(note?'<p class="ev-note">'+esc(note)+'</p>':"")+'<div class="ev-actions">'+api.button("event",e.id,"場次與報名","","calendar")+(e.href?api.external(e.href,"官方公告",""):"")+'</div></div></article>';
}
/* 首頁用：接下來的活動，煙火與聯名各取一些 */
function next(n){
 const t=today(),live=[...fireworksRows(),...eventRows()].filter(r=>r.start&&(r.end||r.start)>=t).sort((a,b)=>(a.end||"9999").localeCompare(b.end||"9999"));
 return live.slice(0,n).map(r=>'<button type="button" class="ev-mini" '+(r.type==="fireworks"?'data-nav="calendar" data-ev-type="fireworks"':'data-event="'+esc(r.id)+'"')+'>'+dateBox(r)+'<span><small>'+esc((TYPES.find(t=>t[0]===r.type)||[])[1])+'</small><strong>'+esc(r.title)+'</strong></span></button>').join("");
}
function render(){
 const rows=[...fireworksRows(),...eventRows()].filter(pass).sort((a,b)=>(a.start||"9999").localeCompare(b.start||"9999")||(SIZE_RANK[b.maxShell]||0)-(SIZE_RANK[a.maxShell]||0)||Math.min(...(a.months.length?a.months:[13]))-Math.min(...(b.months.length?b.months:[13])));
 if(f.sort)rows.sort((a,b)=>f.sort==="shots"?(b.src.shots||0)-(a.src.shots||0):(SIZE_RANK[b.maxShell]||0)-(SIZE_RANK[a.maxShell]||0)||(b.src.shots||0)-(a.src.shots||0));
 const fw=rows.filter(r=>r.type==="fireworks").length;
 const html=rows.map(r=>r.type==="fireworks"?fwCard(r):evCard(r)).join("");
 const guides=isActive()||api.state.day?[]:window.ATLAS.stories.filter(x=>api.storyVisible(x)&&(!api.state.q||api.matches(api.state.q,[x.title,x.region,x.subtitle,x.period].join(" "))));
 const guideHtml=guides.length?'<h3 class="ev-sub">拉拉熊專題</h3><div class="ev-guides">'+guides.map(x=>'<button type="button" class="ev-guide" data-story="'+esc(x.key)+'"><small>'+esc(x.region)+'</small><strong>'+esc(x.title)+'</strong><span>'+esc(x.period||"")+'</span></button>').join("")+'</div>':"";
 return {count:rows.length+guides.length,label:rows.length+" 個活動"+(fw?"（煙火 "+fw+"）":"")+(f.status==="upcoming"?"・不含已結束":"")+(f.inTrip?"・只列旅程內":"")+(api.state.day?"・只列 "+api.state.day.slice(5).replace("-","/"):"")+(guides.length?" · "+guides.length+" 篇專題":""),html:(fw?'<p class="task-notice">2027 年多數煙火主辦尚未公布日期：卡片並列 2026 日期與往例規則；發數、尺寸為最近一屆公布值，出發前請看官方。</p>':"")+(html?'<div class="ev-grid">'+html+'</div>':'<div class="empty"><strong>沒有符合的活動</strong>換個月份或類型試試。</div>')+guideHtml};
}
function redraw(){const box=document.getElementById("task-filters"),x=[...box.querySelectorAll(".pick-chips")].map(c=>c.scrollLeft);box.innerHTML=filters();box.querySelectorAll(".pick-chips").forEach((c,i)=>c.scrollLeft=x[i]||0);api.renderList();document.getElementById("results").scrollTop=0;}
function init(a){
 api=a;
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-type]");if(t)Object.assign(f,{type:t.dataset.evType,month:"",size:""});},true);
 document.addEventListener("change",e=>{const k=e.target.dataset.evFilter;if(!k)return;f[k]=e.target.value;if(k==="size"&&f.size)f.type="fireworks";redraw();});
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-chip]");if(!t)return;const k=t.dataset.evChip,v=t.dataset.v;f[k]=f[k]===v?"":v;if(k==="size"&&f.size)f.type="fireworks";if(k==="type"&&f.type&&f.type!=="fireworks")f.size="";redraw();});
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-map]");if(!t)return;const r=fireworksRows().find(r=>r.id===t.dataset.evMap);if(!r||!a.geo)return;const w=document.getElementById("workspace");w.dataset.map="on";a.setMode("map");requestAnimationFrame(()=>{a.geo.resize();a.geo.map.setView([r.src.lat,r.src.lng],14,{animate:false});L.popup().setLatLng([r.src.lat,r.src.lng]).setContent("<strong>"+esc(r.title)+"</strong>").openOn(a.geo.map);});});
}
window.ATLAS_EVENTS={init,next,filters,render,active:isActive,reset:()=>Object.assign(f,{type:"",month:"",size:"",status:"upcoming",sort:"",inTrip:""})};
})();
