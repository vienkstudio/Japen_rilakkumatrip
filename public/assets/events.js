/* 活動頁：類型／月份／地區／煙火尺寸篩選，並併入全國煙火大會資料（fireworks-data.js）。 */
(() => {
"use strict";
let api=null;
const f={type:"",month:"",size:"",status:""};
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
function filters(){
 return '<div class="task-filter-grid ev-filters"><label>類型<select data-ev-filter="type">'+opt(TYPES,f.type)+'</select></label><label>月份<select data-ev-filter="month">'+opt([["","全部月份"],...Array.from({length:12},(_,i)=>[String(i+1),(i+1)+" 月"])],f.month)+'</select></label>'+
  '<label>煙火尺寸<select data-ev-filter="size">'+opt(SIZES,f.size)+'</select></label><label>狀態<select data-ev-filter="status">'+opt(STATUS,f.status)+'</select></label></div>';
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
 if(r.type!=="fireworks"){if(!api.eventVisible(r.src))return false;}
 else{
  if(s.pref&&!r.prefs.includes(s.pref))return false;
  if(s.region&&!r.prefs.some(p=>api.prefs.get(p)?.region===s.region))return false;
  /* 有設檢視日／旅行起訖：日期對得上，或該年日期未公布但往年同月份（卡片會標「未公布」） */
  const days=s.day?[s.day]:window.ATLAS_PLANNER.days(s.tripStart,s.tripEnd);
  if(days.length&&!days.some(d=>r.range&&d>=r.allDates[0]&&d<=r.allDates[r.allDates.length-1]||r.allDates.includes(d)||!r.allDates.some(x=>x.slice(0,4)===d.slice(0,4))&&r.months.includes(+d.slice(5,7))))return false;
 }
 if(api.state.q&&!api.matches(api.state.q,[r.title,r.pref,r.src.name_ja||"",r.src.city||"",r.maxShell||"",r.type==="fireworks"?"煙火 花火 fireworks":""].join(" ")))return false;
 return true;
}
const num=n=>n==null?"未公布":Number(n).toLocaleString("ja-JP");
function fwCard(r){
 const x=r.src,d26=dateList(x.date_2026),time=x.start_time?(x.start_time+(x.end_time?"–"+x.end_time:"")):"未公布";
 const d26t=String(x.date_2026||"").includes("/")?d26.join(" 至 "):d26.join("、");
 const d27=r.dated2027?dateList(x.date_2027).join("、"):"未公布"+(x.date_rule?"（往例："+x.date_rule+"）":"");
 return '<article class="task-card ev-card"><div class="task-card-meta">'+esc(x.pref+(x.city?"・"+x.city:""))+'・煙火大會'+(x.max_shell?' <span class="badge">'+esc(x.max_shell)+'</span>':"")+'</div><h2>'+esc(r.title)+'</h2><p lang="ja" class="muted">'+esc(x.name_ja||"")+'</p>'+
  '<dl class="buy-facts"><dt>2027</dt><dd>'+esc(d27)+'</dd><dt>2026</dt><dd>'+esc(d26t||"未舉辦／未公布")+'</dd><dt>時間</dt><dd>'+esc(time)+'</dd><dt>發數</dt><dd>'+esc(num(x.shots))+(x.shots&&x.shots_year?"（"+x.shots_year+"）":"")+'</dd><dt>尺寸</dt><dd>'+esc((x.shell_sizes||[]).join("・")||"未公布")+'</dd><dt>觀覽席</dt><dd>'+esc(x.paid_seats===true?(x.seat_price_note||"有收費席"):x.paid_seats===false?"免費觀賞":"未公布")+'</dd><dt>人潮</dt><dd>'+esc(x.crowd?"約 "+num(x.crowd)+" 人":"未公布")+'</dd><dt>交通</dt><dd>'+esc(x.access||"見官方")+'</dd></dl>'+
  (x.note?'<p class="task-notice">'+esc(x.note)+'</p>':"")+'<div class="detail-actions">'+(x.official_url?api.external(x.official_url,"官方網站","btn primary"):"")+api.external(api.google((x.venue||x.name_ja)+" "+(x.city||x.pref||"")),"會場 Google Maps","btn")+(x.lat&&x.lng?api.button("ev-map",r.id,"地圖上看會場","btn","map"):"")+'</div></article>';
}
function evCard(r){
 const e=r.src,t=(TYPES.find(t=>t[0]===r.type)||[])[1];
 return '<article class="task-card ev-card"><div class="task-card-meta">'+esc(t)+'・'+esc(e.when||"")+'</div><h2>'+esc(e.title)+'</h2><p>'+esc(window.ATLAS_PLANNER?.eventSummary?.(e)||"")+'</p><div class="detail-actions">'+api.button("event",e.id,"日期、場次與報名","btn primary")+'</div></article>';
}
function render(){
 const rows=[...fireworksRows(),...eventRows()].filter(pass).sort((a,b)=>(a.start||"9999").localeCompare(b.start||"9999")||(SIZE_RANK[b.maxShell]||0)-(SIZE_RANK[a.maxShell]||0)||Math.min(...(a.months.length?a.months:[13]))-Math.min(...(b.months.length?b.months:[13])));
 const fw=rows.filter(r=>r.type==="fireworks").length;
 const html=rows.map(r=>r.type==="fireworks"?fwCard(r):evCard(r)).join("");
 const guides=Object.values(f).some(Boolean)||api.state.day?[]:window.ATLAS.stories.filter(x=>api.storyVisible(x)&&(!api.state.q||api.matches(api.state.q,[x.title,x.region,x.subtitle,x.period].join(" "))));
 const guideHtml=guides.length?'<h3 class="list-subhead">專題・'+guides.length+' 篇</h3>'+guides.map(x=>'<article class="task-card ev-card"><div class="task-card-meta">'+esc(x.region)+'・'+esc(x.period||"")+'</div><h2>'+esc(x.title)+'</h2><div class="detail-actions">'+api.button("story",x.key,"看專題","btn")+'</div></article>').join(""):"";
 return {count:rows.length+guides.length,label:rows.length+" 個活動"+(fw?"（煙火 "+fw+"）":"")+(guides.length?" · "+guides.length+" 篇專題":""),html:(fw?'<p class="task-notice">2027 年多數煙火主辦尚未公布日期：卡片並列 2026 日期與往例規則；發數、尺寸為最近一屆公布值，出發前請看官方。</p>':"")+(html||'<div class="empty"><strong>沒有符合的活動</strong>換個月份或類型試試。</div>')+guideHtml};
}
function init(a){
 api=a;
 document.addEventListener("change",e=>{const k=e.target.dataset.evFilter;if(!k)return;f[k]=e.target.value;if(k==="size"&&f.size)f.type="fireworks";a.renderList();document.querySelectorAll("[data-ev-filter]").forEach(s=>s.value=f[s.dataset.evFilter]);});
 document.addEventListener("click",e=>{const t=e.target.closest("[data-ev-map]");if(!t)return;const r=fireworksRows().find(r=>r.id===t.dataset.evMap);if(!r||!a.geo)return;const w=document.getElementById("workspace");w.dataset.map="on";a.setMode("map");requestAnimationFrame(()=>{a.geo.resize();a.geo.map.setView([r.src.lat,r.src.lng],14,{animate:false});L.popup().setLatLng([r.src.lat,r.src.lng]).setContent("<strong>"+esc(r.title)+"</strong>").openOn(a.geo.map);});});
}
window.ATLAS_EVENTS={init,filters,render,active:()=>Object.values(f).some(Boolean),reset:()=>Object.assign(f,{type:"",month:"",size:"",status:""})};
})();
