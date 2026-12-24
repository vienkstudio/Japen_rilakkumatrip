/* 篩選、排序、分析與並排比較。
 * 依據：facets.json（市區、文化財級別、年代、免費／購票、開放時間、無障礙）＋stations.json（N02 車站）。
 * 評分依據 fame.json（維基百科瀏覽量、公認名單）與文化財級別，算法見「評分」一節。 */
(() => {
"use strict";
const C=window.ATLAS_CATALOG,$=id=>document.getElementById(id),KINDS=()=>window.ATLAS_KINDS;
const VER=8,url=n=>new URL("./assets/"+n+".json?v="+VER,document.baseURI);
const TIER=["","世界遺產","國寶・特別史跡","重要文化財","史跡・名勝","登錄文化財","縣市指定"];
const ERA=[["奈良・平安以前",1,1184],["鎌倉–戰國",1185,1602],["江戶",1603,1867],["明治–戰前",1868,1945],["戰後",1946,9999]];
const INDOOR=new Set(["museum","shopping","onsen","experience"]),KIDS=new Set(["zoo","themepark","park"]);
/* 一般旅客不能登岸或無法前往 */
const NO_ENTRY=/^(南鳥島|沖之鳥礁|沖之鳥島|硫磺島|硫黃島|竹島|尖閣諸島|魚釣島|釣魚臺|釣魚島|釣魚臺列嶼|摺鉢山|兄島|聟島|弟島|渡島大島|沖大東島)$/;
const SORTS={relevance:"推薦順序",mine:"我的評分高",popular:"名氣高",culture:"文化價值高",station:"離車站近",distance:"離地圖中心近",hidden:"冷門但值得去",oldest:"年代久遠",price:"費用低",name:"名稱"};
const WHY={relevance:"名氣與公認名單，再加上你看重的項目",mine:"你評過星等的排前面",popular:"依維基百科每日瀏覽量",culture:"依文化財級別，同級再比推薦分數",station:"依直線距離推估步行時間",distance:"依地圖目前的中心點",
 hidden:"日本人常查或有文化財，但外語查詢少",oldest:"依創建或開幕年，沒有年代的排後面",price:"免費在前，沒有票價資料的排後面",name:""};
let api=null,facets=null,fame={lists:[],r:{}},cells=null,synced=-1,open=false,more={};
const blank=()=>({kind:new Set(),city:new Set(),sta:new Set(),tier:new Set(),era:new Set(),walk:new Set(),fee:new Set(),fit:new Set(),has:new Set()});
let f=blank();
const esc=v=>api.esc(v),num=n=>Number(n).toLocaleString("zh-TW");
const km=(a,b)=>111.2*Math.hypot(a[0]-b[0],(a[1]-b[1])*Math.cos(a[0]*Math.PI/180));

/* ---------- 資料 ---------- */
const ready=Promise.all([
 fetch(url("facets")).then(r=>r.json()).then(j=>{facets=j;synced=-1;}),
 fetch(url("fame")).then(r=>r.ok?r.json():fame).then(j=>{fame=j;synced=-1;}),
 fetch(url("stations")).then(r=>r.json()).then(list=>{cells=new Map();for(const s of list){const k=Math.floor(s[1]*20)+","+Math.floor(s[2]*20);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);}})
]).then(()=>api?.renderList()).catch(e=>console.warn("篩選資料載入失敗：",e?.message||e));
/* 最近車站：10 公里內找不到就回傳 null */
function station(c){
 if(!cells||!c)return undefined;
 const y=Math.floor(c[0]*20),x=Math.floor(c[1]*20);let best=null,d=10;
 for(let ring=0;ring<=2;ring++){
  for(let a=y-ring;a<=y+ring;a++)for(let b=x-ring;b<=x+ring;b++){if(Math.max(Math.abs(a-y),Math.abs(b-x))!==ring)continue;for(const s of cells.get(a+","+b)||[]){const k=km(c,[s[1],s[2]]);if(k<d){d=k;best=s;}}}
  if(best&&d<ring*4.4)break;
 }
 return best?{name:best[0],lines:best[3],km:d,walk:Math.max(1,Math.round(d*1.3/.08))}:null;
}
/* 走路 10 分內的所有車站：轉運區同時有好幾個站名，不能只算最近那個 */
function around(c){
 if(!cells||!c)return [];const y=Math.floor(c[0]*20),x=Math.floor(c[1]*20),m=new Map();
 for(let a=y-1;a<=y+1;a++)for(let b=x-1;b<=x+1;b++)for(const s of cells.get(a+","+b)||[]){const w=Math.max(1,Math.round(km(c,[s[1],s[2]])*1.3/.08));if(w<=10&&w<(m.get(s[0])??99))m.set(s[0],w);}
 return [...m].map(([name,walk])=>({name,walk}));
}
const aroundOf=p=>{if(p.approx||!p.coords||!cells)return [];return p._sa||(p._sa=around(p.coords));};
const staOf=p=>{if(p.approx||!p.coords)return null;if(p._st===undefined)p._st=station(p.coords);return p._st||null;};
/* 併掉的重複地點 id 也指向留下的那筆，級別取較高者 */
function sync(){
 if(!facets||synced===C.places.length)return;
 for(const [id,r] of Object.entries(facets.r)){
  const p=C.placesById.get(id);if(!p||p._fid===id)continue;
  const o=p._fx||[0,0,0,0];
  p._fx=[o[0]||r[0]||0,o[1]|(r[1]||0),o[2]||r[2]||0,o[3]|(r[3]||0)];p._fid=id;
 }
 for(const [id,r] of Object.entries(fame.r)){
  const p=C.placesById.get(id);if(!p||p._fi===id)continue;
  if(!p._fm||r[0]+r[1]>p._fm[0]+p._fm[1])p._fm=p._fm?[r[0],r[1],...new Set([...r.slice(2),...p._fm.slice(2)])]:r;p._fi=id;
 }
 for(const id of fame.gone||[]){const p=C.placesById.get(id);if(p)p._gone=true;}
 synced=C.places.length;ranks=null;
}
const fx=p=>p._fx||[0,0,0,0];
/* 一個地點可同時是世界遺產與國寶；排序與計分取最高級 */
const tiers=p=>{const m=fx(p)[1];return m?[1,2,3,4,5,6].filter(n=>m>>(n-1)&1):[];},top=p=>{const m=fx(p)[1];return m?Math.log2(m&-m)+1:0;};
const city=p=>fx(p)[0]&&facets?facets.m[fx(p)[0]-1]:"";
/* 解析一次就記住；同行人數會影響體驗價格 */
function price(p){
 const k=(p.price||"")+"|"+(api?.state.party||1)+"|"+!!p._fx;if(p._pk!==k){p._pk=k;p._pv=readPrice(p);}
 return p._pv;
}
function openNow(p){const k=Math.floor(Date.now()/60000)+"|"+(p.hours||"");if(p._ok!==k){p._ok=k;p._ov=!!p.hours&&window.ATLAS_GENERAL_API?.openNow(p)===true;}return p._ov;}
function readPrice(p){
 if(p.restaurant){const a=p.restaurant.menu.map(m=>/盤/.test(m.priceBasis||"")?null:window.ATLAS_TASKS?.menuCost?.(m)).filter(n=>n!=null);return a.length?Math.min(...a):null;}
 if(p.experience)return window.CULTURE?.price?.(p.experience,api.state.party)??null;
 const t=String(p.price||"").normalize("NFKC").replace(/,(?=\d{3})/g,"");
 if(p.kind==="food"&&/皿|1個|1本|1貫/.test(t))return null;
 const m=t.match(/(?:大人|一般|個人|成人)[^\d]{0,12}(\d{2,6})\s*(?:円|圓|日圓)/)||t.match(/(\d{2,6})\s*(?:円|圓|日圓)/)||t.match(/[¥￥]\s*(\d{2,6})/);
 if(m)return +m[1];
 return fx(p)[3]&1?0:null;
}

/* ---------- 評分 ----------
 * 值得去 0–100：先看名氣（維基百科每日瀏覽量在全國與同類中的百分位），文化財級別與公認名單只加分、不因為沒有而扣分。
 * 交通、票價、資料多寡不算進「值不值得去」；使用者想看重哪一項，用「推薦順序看重」另外加權。
 * 頂端拉開差距（次方 0.6），否則熱門點全擠在 99–100。
 * 查不到任何依據的地點不給分。沒有遊客評論資料，畫面不得寫成遊客評分；使用者自己的星等分開顯示。 */
const TIER_R=[0,.92,.86,.6,.48,.22,.15];
const GRADE=[[85,"必去",5],[72,"很推薦",4],[55,"值得順路",3],[35,"有興趣再去",2],[0,"冷門",1]];
const CARE={sta:"離車站近",cheap:"便宜",culture:"文化價值",quiet:"外國人少",fame:"名氣"};
const CARE_KEY="japan-atlas-care-v1";let care=new Set();
try{care=new Set(JSON.parse(localStorage.getItem(CARE_KEY)||"[]").filter(k=>CARE[k]));}catch{}
let ranks=null,places=new Map();
const views=p=>p._fm?p._fm[0]+p._fm[1]:0;
/* 算名氣時中英文查詢算三倍：日本人天天查的商場、球場，不等於值得專程去 */
const pull=p=>p._fm?p._fm[0]+p._fm[1]*3:0;
/* 主題不是景點本身的條目（車站、辦公大樓、整座列島）名氣打折；一般人去不了的不推薦 */
function weight(p){
 const name=p.japanese||p.title;
 return NO_ENTRY.test(p.title)?.05:/(空港|機場|飛行場|駅|車站)$/.test(name)||p.kind==="transport"?.45:/(大廈|大樓|ビル|ビルディング|競技場|球場|スタジアム)$/.test(p.title+name)?.75:/(列島|本島|群島|諸島)$/.test(p.title)?.6:p.kind==="hotel"?.7:/永旺|イオン|AEON|ドーム|巨蛋|アリーナ/i.test(name+p.title)?.6:1;
}
const below=(a,v)=>{let l=0,h=a.length;while(l<h){const m=l+h>>1;a[m]<v?l=m+1:h=m;}return a.length>1?l/(a.length-1):0;};
function build(){
 const all=[],kind=new Map(),fo=[],rk=[];
 for(const p of C.places){if(p.temp)continue;const v=pull(p);if(p.rank)rk.push(p.rank);if(!v)continue;all.push(v);fo.push(p._fm[1]);if(!kind.has(p.kind))kind.set(p.kind,[]);kind.get(p.kind).push(v);}
 const up=(a,b)=>a-b;all.sort(up);fo.sort(up);rk.sort(up);for(const a of kind.values())a.sort(up);
 ranks={all,kind,fo,rk,n:synced};places=new Map();
}
const listsOf=p=>(p._fm?p._fm.slice(2):[]).map(i=>fame.lists[i]).filter(Boolean).sort((a,b)=>b[1]-a[1]);
function score(p){
 if(!ranks||ranks.n!==synced)build();
 if(p._sc&&p._sc.r===ranks)return p._sc;
 const v=pull(p),k=ranks.kind.get(p.kind)||[],t=top(p),ls=listsOf(p),stars=p.restaurant?.michelin?.stars||0;
 const nat=v?below(ranks.all,v):p.rank>1?below(ranks.rk,p.rank)*.92:null,same=v&&k.length>=20?below(k,v):nat;
 const F=nat==null?null:(nat*.6+same*.4)*weight(p);
 const R=1-[TIER_R[t],...ls.slice(0,2).map(l=>l[1]/100),stars?.6+stars*.1:0].reduce((a,r)=>a*(1-r),1);
 const base=p._gone||F==null&&!R?null:Math.max(5,Math.round(100*(1-Math.pow((1-(F??.15))*(1-R*.62),.6))));
 return p._sc={r:ranks,F,R,nat,base,foreign:v?below(ranks.fo,p._fm[1]):null};
}
/* 使用者看重的項目：0–1，不知道的給中間偏低 */
function care1(p,k){
 const s=score(p);
 if(k==="fame")return s.F??0;if(k==="culture")return s.R;
 if(k==="quiet")return s.foreign==null?.6:1-s.foreign;
 if(k==="sta"){const w=staOf(p)?.walk;return w==null?0:w<=5?1:w<=10?.85:w<=20?.55:w<=40?.2:0;}
 const n=price(p);return n==null?.35:n===0?1:n<=500?.8:n<=1000?.6:n<=2000?.35:.1;
}
function total(p){
 if(p._gone)return -50;
 const b=score(p).base??18;if(!care.size)return b;
 return b*.6+40*[...care].reduce((a,k)=>a+care1(p,k),0)/care.size;
}
const grade=n=>n==null?null:GRADE.find(g=>n>=g[0]);
const pct=x=>{const v=Math.max(1,Math.round((1-x)*100));return v<=50?"前 "+v+"%":"";};
const chip=p=>{if(p._gone)return '<i class="sc-chip gone">已關閉</i>';const s=facets&&!p.temp?score(p):null,g=grade(s?.base);return g?'<i class="sc-chip" data-g="'+g[2]+'">'+(g[2]>1?'<b>'+s.base+'</b>':"")+g[1]+'</i>':"";};
function place(p){
 const k=p.pref+"|"+p.kind;if(!places.has(k))places.set(k,C.places.filter(q=>!q.temp&&q.pref===p.pref&&q.kind===p.kind).map(q=>score(q).base??-1).sort((a,b)=>b-a));
 const a=places.get(k),b=score(p).base;return b==null||a.length<3?"":p.pref+" "+a.length+" 個"+(C.labels[p.kind]||"地點")+"中第 "+(a.indexOf(b)+1);
}
const mine=p=>Number(window.ATLAS_TRIP?.rating?.(p))||0;
const mineTag=p=>{const n=mine(p);return n?'<i class="my-tag">我 ★'+n+'</i>':"";};
function reasons(p,mode){
 const out=[],s=staOf(p),t=top(p),y=fx(p)[2],n=price(p),q=score(p);
 const add=(k,v)=>{if(v&&!out.some(o=>o[0]===k))out.push([k,v]);};
 if(mode==="popular")add("fame",views(p)?"每天 "+num(Math.round(views(p)))+" 人查":"");
 if(mode==="oldest")add("year",y?(y<500&&!/古墳|遺跡/.test(p.title)?"傳 ":"")+y+" 年":"");
 if(mode==="price")add("price",n===0?(/^(temple|castle|heritage)$/.test(p.kind)?"免費入內":"免費"):n?"¥"+num(n)+" 起":"");
 if(mode==="distance"&&p._km<9e4)add("km","離地圖中心 "+(p._km<1?Math.round(p._km*1000)+" m":p._km.toFixed(1)+" km"));
 if(t&&!p.more?.b?.length)add("tier",TIER[t]);
 add("list",listsOf(p)[0]?.[0]);
 if(q.nat>=.9)add("fame","全國名氣"+pct(q.nat));
 if(s&&s.walk<=40)add("sta",s.name+"站 走 "+s.walk+" 分");
 if(n===0)add("price",/^(temple|castle|heritage)$/.test(p.kind)?"免費入內":"免費");
 return out.slice(0,2);
}
const whyLine=(p,mode)=>{const r=reasons(p,mode),h=chip(p)+mineTag(p)+r.map(([k,v])=>'<i data-w="'+k+'">'+esc(v)+'</i>').join("");return h?'<span class="pcard-why">'+h+'</span>':"";};
const bar=(l,x,t)=>'<li><span>'+l+'</span><i><b style="width:'+Math.round((x||0)*100)+'%"></b></i><em>'+t+'</em></li>';
function bars(p){
 const s=score(p),f=p._fm,ls=[...tiers(p).slice(0,1).map(n=>TIER[n]),...listsOf(p).slice(0,3).map(l=>l[0])];if(p.restaurant?.michelin?.stars)ls.unshift("米其林 "+p.restaurant.michelin.stars+" 星");
 return '<ul class="sc-bars">'+
  bar("名氣",s.F,f&&views(p)?"日文每天 "+num(Math.round(f[0]))+" 人查・中英文 "+num(Math.round(f[1]))+" 人"+(pct(s.nat)?"（全國"+pct(s.nat)+"）":""):p.rank>1?"維基 "+p.rank+" 種語言介紹":"查不到資料")+
  bar("公認",s.R,ls.length?esc(ls.join("、")):"沒有指定或入選名單（不扣分）")+'</ul>';
}
/* 自己的星等：景點與店家都能評，存在這台裝置 */
function rateRow(p){
 const n=mine(p);
 return '<div class="my-rate" data-rate-row="'+esc(p.id)+'"><span>我的評分</span><div role="group" aria-label="我的評分">'+[1,2,3,4,5].map(i=>'<button type="button" data-rate="'+esc(p.id)+'" data-n="'+i+'" aria-pressed="'+(i<=n)+'" aria-label="'+i+' 星">'+(i<=n?"★":"☆")+'</button>').join("")+'</div>'+api.external(api.google(p.shop?p.title+" "+(p.address||p.pref):p.query||p.title),"遊客評論")+'</div>';
}
function scoreBlock(p){
 if(!facets||["dish","event","osm"].includes(p.kind))return "";
 const s=p.shop||p.kind==="custom"?null:score(p),g=grade(s?.base);
 if(!g)return '<section class="sc-card">'+(p.shop||p.kind==="custom"?"":'<p class="muted">'+(p._gone?'這裡已關閉或拆除，不建議專程前往。':'依據不足，本站不給分。')+'</p>')+rateRow(p)+'</section>';
 return '<section class="sc-card" data-g="'+g[2]+'"><div class="sc-top"><strong>'+s.base+'</strong><div><b>'+g[1]+'</b><small>'+esc(place(p))+'</small></div></div>'+bars(p)+rateRow(p)+
  '<details class="sc-how"><summary>怎麼算</summary><p>名氣是維基百科近 60 天每日瀏覽量，和全國、同類地點比；有文化財或入選名單再往上加，沒有不扣分。交通與票價不影響分數。這是本站計算，不是遊客評分。</p></details></section>';
}
/* ---------- 排序 ---------- */
function sort(items,{mode="relevance",text=null,center=null,mix=false,boost=null}={}){
 sync();
 if(mode==="name"){const t=new Map(items.map(p=>[p,String(p.title).replace(/^[^\p{L}\p{N}]+/u,"")]));return items.sort((a,b)=>t.get(a).localeCompare(t.get(b),"zh-Hant"));}
 const key=new Map();
 for(const p of items){
  const s=total(p)+(mine(p)?(mine(p)-3)*8:0);let k=[s];
  if(mode==="distance"){p._km=center&&p.coords?km(center,p.coords):9e4;k=[-p._km];}
  else if(mode==="popular")k=[views(p)||(p.rank||0)/1e3,s];
  else if(mode==="culture")k=[top(p)?7-top(p):0,s];
  else if(mode==="station"){const t=staOf(p);k=[t?-t.walk-(p.kind==="transport"||/(車站|站|駅)$/.test(p.title)?500:0):-9999,s];}
  else if(mode==="oldest")k=[fx(p)[2]?-fx(p)[2]:-9999,s];
  else if(mode==="price"){const n=price(p);k=[n==null?-1e9:-n,s];}
  else if(mode==="mine")k=[mine(p)||-1,s];
  else if(mode==="hidden"){const o=score(p),jp=p._fm&&p._fm[0]?below(ranks.all,p._fm[0])*weight(p):0;k=[p._gone?-9:jp*.55+o.R*.5-(o.foreign??0)*.7+(p.photo?.08:0)-(/^(hotel|transport)$/.test(p.kind)?.4:0)];}
  else if(text)k=[text(p)*10+s/10];
  else if(boost)k=[s+boost(p)];
  key.set(p,k);
 }
 items.sort((a,b)=>{const x=key.get(a),y=key.get(b);return y[0]-x[0]||(y[1]||0)-(x[1]||0);});
 /* 推薦順序前段穿插不同類型與縣市，避免整排都是同一種 */
 if(mix&&mode==="relevance"&&!text&&items.length>12){
  const rest=items.splice(0,160),out=[];
  while(rest.length&&out.length<80){
   const last=out.slice(-4);let bi=0,bs=-1e9;
   for(let i=0;i<Math.min(rest.length,30);i++){const p=rest[i],v=key.get(p)[0]-last.filter(q=>q.kind===p.kind).length*4-last.filter(q=>q.pref===p.pref).length*(api.state.pref?0:3);if(v>bs){bs=v;bi=i;}}
   out.push(rest.splice(bi,1)[0]);
  }
  items.unshift(...out,...rest);
 }
 return items;
}

/* ---------- 條件 ---------- */
const GROUPS={
 kind:p=>[p.kind],city:p=>[city(p)],
 sta:p=>api.state.pref||f.sta.size?aroundOf(p).map(s=>s.name):[],
 tier:tiers,
 era:p=>{const y=fx(p)[2];return y?[ERA.findIndex(e=>y>=e[1]&&y<=e[2])]:[];},
 walk:p=>{const s=staOf(p);return s?["5","10","20"].filter(n=>s.walk<=+n):[];},
 fee:p=>{const n=price(p);return n==null?(fx(p)[3]&2?["paid"]:[]):n===0?["free","1000","3000"]:n<=1000?["1000","3000","paid"]:n<=3000?["3000","paid"]:["paid"];},
 fit:p=>[INDOOR.has(p.kind)||/水族館|美術館|博物館/.test(p.title)?"indoor":"",KIDS.has(p.kind)?"kids":"",fx(p)[3]&8?"wheel":""],
 has:p=>[p.photo?"photo":"",p.hours||fx(p)[3]&4?"hours":"",p.coords&&!p.approx?"exact":"",(f.has.has("open")||open)&&openNow(p)?"open":""]
};
const AND=new Set(["has"]);
const LABEL={walk:{5:"走路 5 分內",10:"走路 10 分內",20:"走路 20 分內"},fee:{free:"免費",1000:"¥1,000 以下",3000:"¥3,000 以下",paid:"需購票"},fit:{indoor:"室內・雨天",kids:"親子",wheel:"輪椅可通行"},has:{open:"現在營業中",hours:"有開放時間",photo:"有照片",exact:"有精確位置"}};
const name=(g,v)=>g==="kind"?C.labels[v]||"其他":g==="tier"?TIER[v]:g==="era"?ERA[v]?.[0]:g==="sta"?v+"站":LABEL[g]?.[v]||v;
const hit=(g,vals)=>{const s=f[g];if(!s.size)return true;return AND.has(g)?[...s].every(v=>vals.includes(v)):vals.some(v=>s.has(v));};
const active=()=>Object.values(f).reduce((n,s)=>n+s.size,0);
const used=()=>Object.keys(f).filter(g=>f[g].size);
function ok(p){sync();for(const g of used())if(!hit(g,GROUPS[g](p)))return false;return true;}
/* 每組數量＝套用其他組條件後的結果，點下去就是這個數字 */
function tally(pool){
 const T={};for(const g of Object.keys(GROUPS))T[g]=new Map();T.pref=new Map();let total=0;
 for(const p of pool){
  let bad="",n=0;const v={};
  for(const g of Object.keys(GROUPS)){v[g]=GROUPS[g](p);if(!hit(g,v[g])){n++;bad=g;if(n>1)break;}}
  if(n>1)continue;
  if(!n){total++;T.pref.set(p.pref,(T.pref.get(p.pref)||0)+1);}
  for(const g of n?[bad]:Object.keys(GROUPS))for(const x of v[g])if(x)T[g].set(x,(T[g].get(x)||0)+1);else if(g==="era"&&x===0)T[g].set(0,(T[g].get(0)||0)+1);
 }
 return {T,total};
}

/* ---------- 面板 ---------- */
function barList(g,m,attr,limit=6){
 let a=[...m].sort((x,y)=>y[1]-x[1]);const all=a.length,on=v=>f[g]?.has(v);
 if(!more[g])a=[...a.filter(([v])=>on(v)),...a.filter(([v])=>!on(v))].slice(0,Math.max(limit,f[g]?.size||0));
 const max=Math.max(1,...[...m.values()]);
 return '<div class="fd-bars">'+a.map(([v,n])=>'<button type="button" '+attr(v)+' aria-pressed="'+!!on(v)+'"'+(g==="kind"?' style="--k:'+KINDS().color(v)+'"':"")+'><span>'+esc(g==="pref"?v||"未分區":name(g,v))+'</span><i><b style="width:'+Math.max(2,Math.round(n/max*100))+'%"></b></i><em>'+num(n)+'</em></button>').join("")+'</div>'+
  (all>limit?'<button type="button" class="fd-more" data-fd-more="'+g+'">'+(more[g]?"收合":"全部 "+all+" 項")+'</button>':"");
}
const pickAttr=g=>v=>'data-fd="'+g+'" data-v="'+esc(v)+'"';
const chips=(g,vals,m)=>'<div class="fd-chips">'+vals.map(v=>{const n=m.get(v)||0,on=f[g].has(v);return '<button type="button" class="pick" '+pickAttr(g)(v)+' aria-pressed="'+on+'"'+(!n&&!on?" disabled":"")+'>'+name(g,v)+'<small>'+num(n)+'</small></button>';}).join("")+'</div>';
const sec=(t,b,note)=>'<section><h3>'+t+(note?'<small>'+note+'</small>':"")+'</h3>'+b+'</section>';
function panel(){
 const el=$("finder");if(!el)return;
 el.hidden=!open;$("workspace").dataset.finder=open?"on":"off";$("filter-open").setAttribute("aria-expanded",open);
 if(!open){el.innerHTML="";return;}
 if(!facets||!cells){el.innerHTML='<p class="fd-wait">篩選資料載入中…</p>';return;}
 sync();const {T,total}=tally(api.pool()),y=el.querySelector(".fd-body")?.scrollTop||0,s=api.state;
 const region='<div class="fd-chips"><button type="button" class="pick" data-fd-region="" aria-pressed="'+!s.region+'">全日本</button>'+window.ATLAS.regions.map(r=>'<button type="button" class="pick" data-fd-region="'+r.key+'" aria-pressed="'+(s.region===r.key)+'">'+esc(r.name)+'</button>').join("")+'</div>';
 el.innerHTML='<div class="fd-body">'+
  sec("類型",barList("kind",T.kind,pickAttr("kind")),"可複選")+
  (s.pref?sec(esc(s.pref)+"的市區",T.city.size?barList("city",T.city,pickAttr("city"),8):'<p class="muted">沒有市區資料</p>',"可複選")+(T.sta.size?sec("車站周邊",barList("sta",T.sta,pickAttr("sta"),8),"走路 10 分內"):""):
   sec("地區",region+barList("pref",T.pref,v=>'data-fd-pref="'+esc(v)+'"',8),"點縣市看市區與車站"))+
  sec("推薦順序看重",'<div class="fd-chips">'+Object.entries(CARE).map(([k,l])=>'<button type="button" class="pick" data-care="'+k+'" aria-pressed="'+care.has(k)+'">'+l+'</button>').join("")+'</div>',"可複選，只影響排序")+
  sec("離車站",chips("walk",["5","10","20"],T.walk))+
  sec("文化財",chips("tier",[1,2,3,4,5,6],T.tier),"可複選")+
  sec("費用",chips("fee",["free","1000","3000","paid"],T.fee),"只算有資料的；寺社、城多半只有境內免費")+
  sec("適合",chips("fit",["indoor","kids","wheel"],T.fit))+
  sec("年代",chips("era",[0,1,2,3,4],T.era),"創建或開幕年")+
  sec("資料",chips("has",["open","hours","photo","exact"],T.has),"需同時符合")+
  '</div><div class="fd-foot"><button type="button" class="btn" data-fd-clear="1"'+(active()?"":" disabled")+'>清除條件</button><button type="button" class="btn primary" data-fd-close="1">看 '+num(total)+' 個地點</button></div>';
 el.querySelector(".fd-body").scrollTop=y;
}
function tokens(){
 const el=$("filter-tokens");if(!el)return;const n=active();
 $("filter-open").innerHTML=api.icon("sliders")+"<span>篩選</span>"+(n?"<b>"+n+"</b>":"");$("filter-open").classList.toggle("on",n>0);
 const show=n&&api.usable();el.hidden=!show;
 el.innerHTML=show?used().flatMap(g=>[...f[g]].map(v=>'<button type="button" '+pickAttr(g)(v)+' aria-label="移除條件 '+esc(name(g,v))+'">'+esc(name(g,v))+'<span aria-hidden="true">×</span></button>')).join("")+'<button type="button" class="fd-clear" data-fd-clear="1">全部清除</button>':"";
}
function render(){tokens();if(open&&!api.usable())open=false;panel();tray();}
function toggle(v,quiet){const was=open;open=v??!open;if(quiet)return;if(was!==open&&api?.state.pref)api.filterNow();else if(api)panel();}
function reset(){f=blank();more={};}
/* 換地區時，市區與車站條件失效 */
function dropArea(){f.city.clear();f.sta.clear();}

/* ---------- 並排比較 ---------- */
const MAX=4,cmp=[];
const picked=id=>cmp.includes(id);
const cmpBtn=p=>'<button type="button" class="icon-button cmp-btn" data-cmp="'+esc(p.id)+'" aria-pressed="'+picked(p.id)+'" aria-label="'+(picked(p.id)?"移出比較":"加入比較")+" "+esc(p.title)+'" title="加入比較">'+api.icon("compare")+'</button>';
function tray(){
 const el=$("cmp-tray");if(!el)return;const ps=cmp.map(id=>C.placesById.get(id)).filter(Boolean);
 el.hidden=!ps.length;$("workspace").dataset.cmp=ps.length?"on":"off";
 el.innerHTML=ps.length?'<div>'+ps.map(p=>'<button type="button" data-cmp="'+esc(p.id)+'" aria-label="移出比較 '+esc(p.title)+'">'+'<em>'+esc(p.title)+'</em><span aria-hidden="true">×</span></button>').join("")+'</div><button type="button" class="btn primary" data-cmp-open="1"'+(ps.length<2?" disabled":"")+'>'+(ps.length<2?"再選 1 個":"比較 "+ps.length+" 個")+'</button>':"";
}
function flip(id){
 const i=cmp.indexOf(id);if(i>=0)cmp.splice(i,1);else if(cmp.length>=MAX){api.notify("最多比較 "+MAX+" 個，請先移除一個");return;}else cmp.push(id);
 document.querySelectorAll('[data-cmp].cmp-btn').forEach(b=>b.setAttribute("aria-pressed",picked(b.dataset.cmp)));tray();
}
async function compare(){
 const ps=cmp.map(id=>C.placesById.get(id)).filter(Boolean);if(ps.length<2)return;
 await window.ATLAS_GENERAL_API?.ensureDetails?.(ps.map(p=>p.pref).filter(Boolean));sync();
 const shops=ps.every(p=>p.shop),P=window.ATLAS_PHOTOS||{};
 const best=(vals,dir)=>{const a=vals.filter(v=>v!=null&&v!=="");if(a.length<2)return -1;const b=dir>0?Math.max(...a):Math.min(...a);return a.filter(v=>v===b).length===a.length?-1:b;};
 const row=(label,cell,val,dir)=>{const v=val?ps.map(val):[],b=val?best(v,dir):-1,h=ps.map(cell);return h.every(x=>!x)?"":'<tr><th scope="row">'+label+'</th>'+ps.map((p,i)=>'<td'+(val&&b!==-1&&v[i]===b?' class="best"':"")+'>'+(h[i]||'<span class="muted">未收錄</span>')+'</td>').join("")+'</tr>';};
 const st=p=>p._st===undefined&&p.coords?(p._st=station(p.coords)||null):p._st;
 const photo=p=>{const ph=P[p.photo];return ph?'<img src="'+esc(ph.remote?(ph.small||ph.src):"./assets/"+ph.src)+'"'+(ph.alt?' data-alt="'+esc(ph.alt)+'"':"")+' alt="" loading="lazy">':"";};
 const html='<div class="cmp-scroll"><table class="cmp-table"><thead><tr><td></td>'+ps.map(p=>'<th scope="col">'+photo(p)+'<button type="button" data-place="'+esc(p.id)+'" data-cmp-go="1">'+esc(p.title)+'</button><small>'+esc([p.osmLabel||C.labels[p.kind],p.pref,city(p)||p.ward].filter(Boolean).join("・"))+'</small></th>').join("")+'</tr></thead><tbody>'+
  (shops?"":row("值得去",p=>{const g=p.shop?null:grade(score(p).base);return g?'<strong class="cmp-num">'+score(p).base+'</strong> '+g[1]+bars(p):"";},p=>p.shop?null:score(p).base,1))+
  row("我的評分",p=>mine(p)?"★".repeat(mine(p)):"",p=>mine(p)||null,1)+
  row("最近車站",p=>{const s=st(p);return s?esc(s.name)+"站<br>走路約 "+s.walk+" 分"+(p.approx?"（位置為估計）":""):p.coords?"10 公里內沒有車站":"";},p=>st(p)?.walk??null,-1)+
  (shops?row("店型",p=>p.chain?"連鎖":"獨立店")+row("300 m 內同類店",p=>p.dense!=null?p.dense+" 間":"")+row("店家頁",p=>p.web?api.external(p.href,/^tabelog/.test(p.web)?"食べログ":"官網"):"")+row("地址",p=>esc(p.address||""))+
   row("評論與價位",p=>api.external(api.google(p.title+" "+(p.address||p.pref)),"Google 評論")):
   row("文化財",p=>esc(tiers(p).map(n=>TIER[n]).join("、")||(p.more?.b||[])[0]||""),p=>top(p)?7-top(p):null,1)+row("創建・開幕",p=>fx(p)[2]?fx(p)[2]+" 年":"",p=>fx(p)[2]||null,-1)+
   row("開放時間",p=>esc(String(p.hours||"").slice(0,90)))+row("費用",p=>{const n=price(p);return n===0?"免費":n?"¥"+num(n)+" 起":esc(String(p.price||"").slice(0,60));},price,-1)+row("無障礙",p=>esc(p.more?.a11y||""))+
   row("簡介",p=>esc(String(p.summary||p.more?.i||p.more?.g||p.note||"").slice(0,80))))+
  row("離「"+esc(ps[0].title)+"」",p=>p===ps[0]?"–":p.coords&&ps[0].coords?km(ps[0].coords,p.coords).toFixed(1)+" km":"")+
  '<tr><th scope="row"></th>'+ps.map(p=>'<td><div class="cmp-act">'+api.button("trip-add",p.id,"加入行程","btn primary","plus")+api.external(api.direction(p.query),"路線","btn")+'</div></td>').join("")+'</tr></tbody></table></div><p class="credit">底色標示該列較有利的一項。「未收錄」不代表沒有。</p>';
 $("cmp-content").innerHTML=html;const d=$("cmp-dialog");if(!d.open)d.showModal();
}

function init(a){
 api=a;
 $("sort").innerHTML=Object.entries(SORTS).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join("");
 $("filter-open").addEventListener("click",()=>toggle());
 document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.care){care.has(d.care)?care.delete(d.care):care.add(d.care);try{localStorage.setItem(CARE_KEY,JSON.stringify([...care]));}catch{}api.state.sort="relevance";$("sort").value="relevance";api.filterNow();return;}
  if(d.rate){const p=C.placesById.get(d.rate);if(!p)return;const n=+d.n===mine(p)?0:+d.n;window.ATLAS_TRIP?.rate?.(p,n);const row=t.closest("[data-rate-row]");if(row)row.outerHTML=rateRow(p);const y=$("results").scrollTop;api.renderList();$("results").scrollTop=y;api.notify(n?"已評 "+n+" 星":"已取消評分");return;}
  if(d.fd){const n=["tier","era"].includes(d.fd)?+d.v:d.v,s=f[d.fd],one=d.fd==="walk"||d.fd==="fee";if(s.has(n))s.delete(n);else{if(one)s.clear();s.add(n);}api.filterNow();if((d.fd==="city"||d.fd==="sta")&&s.size)api.fitFiltered();}
  else if(d.fdMore){more[d.fdMore]=!more[d.fdMore];panel();}
  else if(d.fdPref!==undefined){api.setPlace("",d.fdPref);}
  else if(d.fdRegion!==undefined){api.setPlace(d.fdRegion,"");}
  else if(d.fdClear){reset();api.filterNow();}
  else if(d.fdClose)toggle(false);
  else if(d.cmp)flip(d.cmp);
  else if(d.cmpOpen)compare();
  else if(d.cmpClose||d.cmpGo)$("cmp-dialog").close();
 });
 $("cmp-dialog").addEventListener("click",e=>{if(e.target===$("cmp-dialog"))$("cmp-dialog").close();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&open&&!$("cmp-dialog").open){e.stopPropagation();toggle(false);}},true);
}
const snap=()=>Object.fromEntries(Object.entries(f).filter(([,s])=>s.size).map(([g,s])=>[g,[...s]]));
const load=o=>{f=blank();for(const g in o)if(f[g])f[g]=new Set(o[g]);};
window.ATLAS_FINDER={rateRow,mine,mineTag,snap,load,init,ok,active,reset,dropArea,render,toggle,sort,score,scoreBlock,whyLine,cmpBtn,station,around,city,price,SORTS,WHY,ready,usable:()=>api.usable(),get open(){return open;}};
})();
