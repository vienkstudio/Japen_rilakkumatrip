/* 返回：把每一個畫面（分頁、縣市、搜尋、詳情、地圖、視窗）記成一步。
 * 瀏覽器返回、手機返回鍵與畫面上的「返回」走同一條路，回去時捲動位置、篩選與地圖都還在。
 * 規則：
 *  - 新畫面＝多一步；關掉詳情或視窗、切回看過的畫面＝退回那一步，不會越積越長
 *  - 逐字輸入、篩選、拖地圖只更新目前這一步
 *  - 直接開啟某個地點或縣市時，底下墊一層首頁，返回不會離開網站 */
(() => {
"use strict";
const A=window.ATLAS_APP,$=id=>document.getElementById(id),KEY="atlas-back-v2",MAX=60;
if(!A?.snapView)return;
const HOME={k:{nav:"explore",pref:"",region:"",category:"all",q:"",all:false,mode:"list",finder:false,layer:false,detail:null,dialog:"",reel:"",mod:{}},x:{},name:"首頁"};
let stack=[],at=0,busy=false,moving=false,timer=0,hand=0,saveTimer=0;
const id=k=>JSON.stringify(k);
const same=(a,b,skip)=>{const strip=k=>{const o={...k};for(const s of skip)delete o[s];return id(o);};return strip(a)===strip(b);};
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{sessionStorage.setItem(KEY,JSON.stringify({stack,at}));}catch{}},150);}
const link=k=>{
 const p=new URLSearchParams();
 if(k.detail?.type==="place"&&!/^(custom|osm|shop|ov)/.test(k.detail.id))p.set("place",k.detail.id);
 else if(k.nav!=="explore")p.set("tab",k.nav);
 return location.pathname+(p.size?"?"+p:"");
};
const mark=(i,push,url)=>history[push?"pushState":"replaceState"]({atlas:i},"",url);
/* 往前找最近一個相同畫面 */
const seen=k=>{for(let j=at-1;j>=0;j--)if(id(stack[j].k)===id(k))return j;return -1;};
function sync(){
 clearTimeout(timer);timer=0;const was=manual;manual=false;if(busy||moving)return;
 const v=A.snapView(),cur=stack[at],p=cur.k,k=v.k;
 if(id(p)===id(k)){cur.x=v.x;cur.name=v.name;save();return;}
 const j=seen(k),byHand=was;
 const swap=p.dialog&&k.dialog;      /* 視窗換視窗算同一步 */
 const typing=p.q&&k.q&&same(p,k,["q","pref","region","mod"]);
 const drag=!byHand&&p.pref&&k.pref&&same(p,k,["pref","region"]);
 const chip=p.category!=="all"&&k.category!=="all"&&same(p,k,["category"]);
 const inPanel=(p.finder||p.layer)&&(k.finder===p.finder&&k.layer===p.layer&&!k.detail||same(p,k,["finder","layer","pref","region"]));
 const shut=p.dialog&&!k.dialog||p.finder&&!k.finder&&!k.detail&&p.nav===k.nav;
 if(swap||typing||drag||chip||inPanel&&!(j>=0&&!k.finder&&!k.layer)||shut&&j<0){Object.assign(cur,v);mark(at,false,link(k));}
 else if(j>=0){moving=true;const n=j-at;setTimeout(()=>{moving=false;},700);history.go(n);save();return;}
 else{
  stack.length=at+1;stack.push(v);at++;
  if(stack.length>MAX){stack.splice(1,1);at--;mark(at,true,link(k));}else mark(at,true,link(k));
 }
 draw();save();
}
/* 任何畫面更新後都會呼叫；等這一輪事件跑完再比對 */
let manual=false;      /* 排定當下就判斷是不是手動，畫面重畫再久也不會誤判 */
function touch(){if(busy)return;if(Date.now()-hand<1200)manual=true;if(!timer)timer=setTimeout(sync,0);}
async function show(i){
 at=i;const e=stack[i];
 if(id(A.snapView().k)!==id(e.k)){
  busy=true;clearTimeout(timer);timer=0;
  try{await A.showView(e);}catch(err){console.warn("返回失敗：",err?.message||err);}
  busy=false;
  /* 有些畫面不能重開（例如已關的視窗），以實際畫面為準 */
  e.k=A.snapView().k;
 }
 draw();save();
}
addEventListener("popstate",e=>{
 moving=false;const i=e.state?.atlas;
 if(i===undefined||!stack[i]){mark(at,false);return;}
 show(i);
});
const go=()=>{if(at>0)history.back();else if(id(stack[0].k)!==id(HOME.k)){stack.unshift({...HOME});show(0);mark(0,false,link(HOME.k));}};
/* 返回要去的那一步；同一詳情層的視窗不算 */
function draw(){
 const prev=stack[at-1],k=stack[at].k,name=prev?prev.name:"首頁",home=id(k)===id(HOME.k);
 const inDetail=!!k.detail;
 for(const b of document.querySelectorAll("[data-back]")){
  const main=b.id==="back-main",hide=home||!prev||main&&inDetail&&!matchMedia("(max-width:820px)").matches;
  b.hidden=hide;b.querySelector("span:last-child").textContent="返回 "+name;b.setAttribute("aria-label","返回"+name);b.title="返回"+name;
 }
}
/* 按下去之前先記住目前的捲動與地圖位置 */
const note=()=>{if(busy||moving)return;const v=A.snapView();if(id(v.k)===id(stack[at].k))stack[at].x=v.x;};
document.addEventListener("click",e=>{note();hand=e.target.closest?.("#map")?0:Date.now();},true);
document.addEventListener("click",e=>{
 if(e.target.closest("[data-back]")){e.preventDefault();go();return;}
 touch();
});
document.addEventListener("change",()=>{hand=Date.now();touch();});
document.addEventListener("input",()=>{hand=Date.now();touch();});
document.addEventListener("keydown",e=>{
 hand=Date.now();
 if(e.altKey||e.key!=="Backspace"||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||document.activeElement?.isContentEditable||!at)return;
 e.preventDefault();go();
});
/* 捲動與地圖位置：停下來才記 */
let still=0;const rest=()=>{clearTimeout(still);still=setTimeout(touch,140);};
$("results").addEventListener("scroll",rest,{passive:true});$("detail-content").addEventListener("scroll",rest,{passive:true});
A.geo?.map.on("moveend",rest);
new MutationObserver(list=>{if(list.some(m=>m.target.tagName==="DIALOG")){hand=Date.now();touch();}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
/* 手機詳情往下拉收起，與返回相同 */
{const head=document.querySelector(".detail-head");let y0=null;
 head.addEventListener("touchstart",e=>{y0=e.touches[0].clientY;},{passive:true});
 head.addEventListener("touchend",e=>{if(y0!==null&&e.changedTouches[0].clientY-y0>70)A.closeDetail();y0=null;},{passive:true});}

window.ATLAS_BACK={touch,go,get depth(){return at;},get stack(){return stack.map(s=>s.name);}};
/* 開場：重新整理回到原畫面；否則墊首頁 */
let old=null;try{old=JSON.parse(sessionStorage.getItem(KEY)||"null");}catch{}
const i=history.state?.atlas;
if(i!==undefined&&old?.stack?.[i]){stack=old.stack;show(i);}
else{
 const v=A.snapView();
 if(id(v.k)===id(HOME.k)){stack=[v];mark(0,false);}
 else{const url=location.href;stack=[{...HOME},v];at=1;mark(0,false,location.pathname);mark(1,true,url);}
 draw();save();
}
})();
