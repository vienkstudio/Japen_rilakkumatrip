
(() => {
"use strict";
const A=window.ATLAS, C=window.ATLAS_CATALOG, P=window.ATLAS_PHOTOS || {}, T=window.ATLAS_TASKS;
const $=id=>document.getElementById(id);
if(!A||!C){$("results").textContent="旅遊目錄載入失敗。請重新整理頁面。";return;}
const paths={
 compass:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM15.8 8.2l-2.4 5.2-5.2 2.4 2.4-5.2z",
 search:"M21 21l-4.2-4.2M18.5 10.5a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
 map:"m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15",
 route:"M5 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm14 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 6h9a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h9",
 calendar:"M4 6h16a2 2 0 0 1 2 2v12H2V8a2 2 0 0 1 2-2Zm3-3v6m10-6v6M2 11h20",
 image:"M4 4h16v16H4zM7 16l4-4 3 3 2-2 4 4M10 8a1.2 1.2 0 1 0 0 .01",
 heart:"M20 12.5 12 20l-8-7.5C-2 6 7 1 12 8c5-7 14-2 8 4.5Z",
 info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-12v7m0-10h.01",
 pin:"M20 10c0 5.5-8 11-8 11S4 15.5 4 10a8 8 0 0 1 16 0Zm-8 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
 layers:"m2 7 10-5 10 5-10 5-10-5Zm0 5 10 5 10-5M2 17l10 5 10-5",
 close:"m6 6 12 12M18 6 6 18",
 list:"M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01",
 shop:"M3 9h18l-2-5H5L3 9Zm2 0v11h14V9m-10 11v-6h6v6",
 landmark:"m3 8 9-5 9 5H3Zm1.5 11h15M3 22h18M7 9v8m5-8v8m5-8v8",
 craft:"m4 13 8-9 8 8-9 8H4zm0 7 5-5m6-7 2 2",
 spark:"M12 2v4m0 12v4m10-10h-4M2 12h4m-.6-6.6 2.8 2.8m7.6 7.6 2.8 2.8m0-13.2-2.8 2.8m-7.6 7.6-2.8 2.8",
 food:"M4 3v6a3 3 0 0 0 6 0V3M7 3v18m13-18c-3 2-5 6-5 10h5m0-10v18",
 arrow:"M4 12h15m-6-6 6 6-6 6", link:"M14 4h6v6m0-6-9 9m5-1v8H4V8h8",
 share:"M12 16V3m-5 5 5-5 5 5M5 13v8h14v-8",
 torii:"M3 5c6 1.3 12 1.3 18 0M5 9h14M7 6v15M17 6v15M4 13h16",
 castle:"M4 21V11l3-2V5h2v2h2V5h2v2h2V5h2v4l3 2v10H4Zm6 0v-5h4v5",
 mountain:"m2 20 7-12 4 6 3-4 6 10H2Zm7-12 2 3",
 tree:"M12 22v-6m0 0c-4 0-7-2.5-7-6a7 7 0 0 1 14 0c0 3.5-3 6-7 6Z",
 museum:"M3 9 12 4l9 5H3Zm1 12h16M6 10v8m4-8v8m4-8v8m4-8v8",
 paw:"M8 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm8 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4.5 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm15 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 12c-3 0-6 4-6 6.5 0 2 2 2.5 3 2.5s2-.6 3-.6 2 .6 3 .6 3-.5 3-2.5C18 16 15 12 12 12Z",
 bed:"M3 18V6m0 9h18v3m0-3v-2a4 4 0 0 0-4-4h-7v6M6.5 12.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5",
 onsen:"M4 15c0 3.5 3.6 6 8 6s8-2.5 8-6M7 11c-1-1.5 1-2.5 0-4m5 4c-1-1.5 1-2.5 0-4m5 4c-1-1.5 1-2.5 0-4",
 train:"M6 3h12a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2Zm-2 9h16M8 18l-2 3m10-3 2 3M8 15h.01M16 15h.01",
 clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2",
 plus:"M12 5v14M5 12h14",
 check:"M5 12.5l4.5 4.5L19 7",
 note:"M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6",
 grip:"M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01",
 sliders:"M4 7h9m5 0h2M4 17h3m5 0h8M15.500 4.500v5M9.500 14.500v5",
 compare:"M4 4h6v16H4zM14 4h6v16h-6z",
 walk:"M13 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-3 18 2-7 3 3v5m-5-12 3-2 3 3 3 1m-9 0-2 5",
 car:"M5 17h14v-5l-2-5H7l-2 5v5Zm0 0v3m14-3v3M5 12h14M8 15h.01M16 15h.01",
 download:"M12 3v13m-5-5 5 5 5-5M5 21h14",
 upload:"M12 16V3m-5 5 5-5 5 5M5 21h14",
 print:"M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z",
 cloud:"M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7Z",
 sort:"M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3",
 ticket:"M3 7h18v3.5a1.8 1.8 0 0 0 0 3V17H3v-3.500a1.8 1.8 0 0 0 0-3V7Zm11 0v10",
 star:"m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"
};
const icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[name]||paths.pin)+'"/></svg>';
document.querySelectorAll("[data-icon]").forEach(node=>{node.innerHTML=icon(node.dataset.icon);});
const esc=v=>String(v??"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
const option=(v,n)=>'<option value="'+esc(v)+'">'+esc(n)+'</option>';
const external=(url,label,style="")=>'<a class="'+esc(style)+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(String(label).replace(/\s*↗$/u,""))+'</a>';
const google=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
const direction=(dest,origin,mode="transit")=>"https://www.google.com/maps/dir/?api=1&travelmode="+mode+"&destination="+encodeURIComponent(dest)+(origin?"&origin="+encodeURIComponent(origin):"");
const button=(name,id,label,style="btn",symbol="")=>'<button type="button" class="'+style+'" data-'+name+'="'+esc(id)+'">'+(symbol?icon(symbol):"")+esc(label)+'</button>';
const symbol=new Proxy({},{get:(_,k)=>window.ATLAS_KINDS?window.ATLAS_KINDS.icon(k):({official:"shop",rilanowa:"shop",theme:"shop",retail:"shop",heritage:"landmark",craft:"craft",food:"food",fireworks:"spark",event:"calendar"})[k]});
const FD=window.ATLAS_FINDER;const G=window.ATLAS_GENERAL_API;G?.lateFixes?.();
const prefs=new Map(A.prefs.map(x=>[x.name,x])), regions=new Map(A.regions.map(x=>[x.key,x]));
const byView=new Map(A.views.map(x=>[x.id,x])), routes=new Map(A.routes.map(x=>[x.id,x]));
const stories=new Map(A.stories.map(x=>[x.key,x])), events=new Map(A.events.map(x=>[x.id,x]));
const sectionNames={shopping:"買物・商品與比價",food:"想吃什麼？",anime:"動漫作品與踩點",collections:"主題收集與進度",experiences:"在地體驗",explore:"探索地點",routes:"行程規劃",calendar:"活動與限定商品",photos:"照片與圖繪",saved:"我的收藏"};
const savedKey="japan-atlas-favorites-v1";
let saved=new Set();
try { const x=JSON.parse(localStorage.getItem(savedKey)||"[]");if(Array.isArray(x))saved=new Set(x.map(id=>C.placesById.get(id)?.id||(/^(o[ce]|nt)-/.test(id)?id:null)).filter(Boolean));} catch {}
const experienceDefaults={theme:"all",mode:"",booking:"",language:"",duration:"",budget:""};
const experienceFilter={...experienceDefaults};
let experienceDay="";
const state={nav:"explore",region:"",pref:"",category:"all",q:"",view:"",party:1,areaBounds:null,areaDirty:false,mode:"list",inArea:false,limit:26,day:"",tripStart:"",tripEnd:"",detail:null,token:0,sort:"relevance",autoArea:true,osm:null};
try{state.autoArea=localStorage.getItem("japan-atlas-autoarea")!=="off";}catch{}
try{const scope=JSON.parse(localStorage.getItem("japan-atlas-scope-v1")||"{}");state.pref=prefs.has(scope.pref)?scope.pref:"";state.day=CULTURE.checkedDay(scope.day);state.tripStart=CULTURE.checkedDay(scope.tripStart);state.tripEnd=CULTURE.checkedDay(scope.tripEnd);state.party=Math.max(1,Math.min(20,Number(scope.party)||1));}catch{}
const viewMemory=new Map();
const persistScope=()=>{try{localStorage.setItem("japan-atlas-scope-v1",JSON.stringify({pref:state.pref,day:state.day,party:state.party,tripStart:state.tripStart,tripEnd:state.tripEnd}));}catch{}};
let geo=null,currentResults=[],displayStations=[],flashTimer,fromButton=null,mapContext=null;
const standardize=value=>String(value??"").normalize("NFKC").toLowerCase().replace(/臺/g,"台").replace(/車站|駅|驛/g,"站").replace(/東京都|東京都/g,"東京").replace(/浅/g,"淺").replace(/静/g,"靜").replace(/広/g,"廣").replace(/国/g,"國").replace(/県/g,"縣").replace(/鎌倉/g,"鐮倉").replace(/新泻/g,"新潟").replace(/[\/／・｜_–-]+/g," ");
const tokens=q=>standardize(q).trim().split(/\s+/).filter(Boolean);
const matches=(q,v)=>{
 const text=standardize(v);
 return tokens(q).every(token=>text.includes(token));
};
const compact=value=>standardize(value).replace(/[^\p{L}\p{N}]+/gu,"");
function searchableFields(p){
 return [p.title,p.japanese,p.aliases,p.query,p.address,p.floor,p.hours,p.pref,p.note,p.summary,C.labels[p.kind],
  ...(p.stations||[]).map(s=>s.name+" "+s.query+" "+s.line),
  ...(p.experience?CULTURE.searchFields(p.experience):[])].filter(Boolean);
}
const sourceLinks=list=>list?.length?'<div class="sources">'+list.map(([t,url])=>external(url,t+" ↗")).join("")+"</div>":"";
function checkSaved(){
 $("saved-count").textContent=saved.size||"";
 try{localStorage.setItem(savedKey,JSON.stringify([...saved]));}catch{}
}
function notify(text){
 clearTimeout(flashTimer);$("toast").hidden=false;$("toast").textContent=text;
 flashTimer=setTimeout(()=>$("toast").hidden=true,2400);
}
function mapStatus(text){
 $("map-status").textContent=text;$("map-status").hidden=!text;
}
function mapArea(q){
 const g=regions.get(q);
 return g?g.name:q;
}
const expandToken=t=>G?.synIndex.get(t)||[t];
function textMatch(q,text){
 const s=standardize(text),c=compact(text);
 /* 英文同義詞要整字比對：避免 sushi 命中 Tsushima／Matsushiro */
 return tokens(q).every(t=>expandToken(t).some(a=>{const x=standardize(a);if(/^[a-z0-9 ]+$/.test(x)&&x!==standardize(t))return new RegExp("(^|[^a-z])"+x.replace(/\s+/g,"\\s*")+"($|[^a-z])").test(s);return s.includes(x)||(x.length>1&&c.includes(compact(a)));}));
}
function primaryText(p){return [p.title,p.japanese,p.aliases,p.query,p.pref,C.labels[p.kind],G?.KIND_WORDS?.[p.kind],p.address,p.osmLabel,p.theme==="rilakkuma"?"拉拉熊 リラックマ rilakkuma":"",p.experience?.category].filter(Boolean).join(" ");}
function categoryOk(p){
 if(state.category==="all")return true;
 const ks=C.categoryKinds?.[state.category];
 if(state.category==="bear")return p.theme==="rilakkuma"||p.tags?.includes("bear")||ks?.includes(p.kind);
 return ks?ks.includes(p.kind):p.kind===state.category;
}
/* 選了縣市又在篩選時，條件看整個縣，不受地圖畫面限制 */
const useArea=()=>!state.q&&state.inArea&&state.nav!=="saved"&&!(state.pref&&(FD.active()||FD.open));
function baseMatches(p,{ignorePref=false,ignoreArea=false,ignoreFilter=false}={}){
 if(p.temp)return false;
 if(!state.q&&state.nav==="experiences"&&(!p.experience||!CULTURE.matches(p.experience,experienceFilter)))return false;
 if(!state.q&&state.nav==="food"&&!T.foodMatches(p))return false;
 if(!state.q&&state.nav==="saved"&&!saved.has(p.id)&&!window.ATLAS_TRIP?.wanted(p.id))return false;
 if(!ignorePref&&state.pref&&p.pref!==state.pref)return false;
 if(!ignorePref&&state.region&&prefs.get(p.pref)?.region!==state.region)return false;
 if(!ignoreArea&&useArea()&&(!state.areaBounds||!p.coords||!state.areaBounds.contains(p.coords)))return false;
 if(!state.q&&!categoryOk(p))return false;
 if(!ignoreFilter&&FD.active()&&!FD.ok(p))return false;

 return true;
}
function placeMatches(p){return baseMatches(p)&&(!state.q||textMatch(state.q,primaryText(p)));}
/* 機場、車站是交通設施，不該排在景點前面 */
const placeRank=p=>Math.log10((p.rank||2)+1)*(/(空港|機場|飛行場|駅|車站)$/.test(p.japanese||p.title)?.35:1);
/* 搜尋時先看名稱吻合程度，再用推薦分數分先後 */
function textScore(p){
 const q=compact(state.q),t=compact(p.title),j=compact(p.japanese);
 return Number(t===q||j===q)*12+Number(t.includes(q)||j.includes(q))*6+Number(compact(p.aliases).includes(q))*4+Number(compact(p.query).includes(q))*2+Number(!!p.coords)+Number(p.kind==="custom")*3;
}
function sortPlaces(items){
 const bear=G?.theme==="rilakkuma",c=geo?.map._loaded?geo.map.getCenter():null;
 return FD.sort(items,{mode:state.sort,text:compact(state.q)?textScore:null,center:c?[c.lat,c.lng]:null,mix:state.category==="all"&&["explore","saved"].includes(state.nav),
  boost:p=>Number(p.kind==="custom")*60+(state.view&&p.area===state.view?40:0)+(bear?(p.theme==="rilakkuma"?35:0)+(C.featured.includes(p.id)?20:0):0)+Number(p.restaurant?.michelin?.stars||0)*8});
}
function similar(q,limit=5){
 const grams=s=>{const t=compact(s),g=new Set();for(let i=0;i<t.length-1;i++)g.add(t.slice(i,i+2));if(t.length===1)g.add(t);return g;};
 const a=grams(q);if(!a.size)return [];
 return C.places.filter(p=>!p.temp).map(p=>{const b=grams(p.title+" "+(p.japanese||"")+" "+(p.aliases||""));let n=0;for(const x of a)if(b.has(x))n++;return [p,n/a.size];}).filter(([,s])=>s>=.34).sort((x,y)=>y[1]-x[1]).slice(0,limit).map(([p])=>p);
}
function summary(p){
 return p.summary||[p.floor,p.hours,p.address].filter(Boolean).join(" · ")||p.note;
}
const fmtDistance=km=>km<1?Math.round(km*1000)+" m":km.toFixed(1)+" 公里";
function photoCredit(name){
 const ph=P[name];if(!ph)return "";
 return '<div class="credit">'+external(ph.source,ph.author)+" · "+(ph.licenseUrl?external(ph.licenseUrl,ph.license):esc(ph.license))+" · 調整尺寸，頁面可能裁切顯示</div>";
}
function thumb(name,alt,loading="lazy"){
 const ph=P[name];
 const src=ph?(ph.remote?(loading==="eager"?ph.src:ph.small||ph.src):"./assets/"+ph.src):"";
 return ph?'<img src="'+esc(src)+'"'+(ph.alt?' data-alt="'+esc(ph.alt)+'"':"")+' alt="'+esc(alt||ph.label)+'" loading="'+loading+'" decoding="async">':"";
}
function photoType(name,nearby){
 const ph=P[name];
 return ph?.type||(nearby?"區域照":"實景照");
}
function resultCard({id,title,subtitle,note,photo,kind,attr,active=false,favorite=false,nearbyPhoto=false,experience=null}){
 const hasPhoto=!!P[photo], p=saved.has(id);
 const inT=favorite&&!!window.ATLAS_TRIP?.inTripIds?.().has(id);
 const key=esc(attr)+"=\""+esc(id)+"\"";
 const photoAlt=P[photo]?.label;
 return '<article class="result '+(experience?'experience-result ':'')+(hasPhoto?"":"no-photo ")+(active?"active":"")+'"><button type="button" class="result-visual" data-'+key+' aria-label="查看 '+esc(title)+'">'+
 (hasPhoto?thumb(photo,photoAlt)+'<span class="thumb-label">'+esc(photoType(photo,nearbyPhoto))+'</span>':icon(symbol[kind]||"route"))+'</button><button type="button" class="result-content" data-'+key+'><p class="result-meta">'+
 esc(subtitle)+'</p><h2>'+esc(title)+'</h2><p class="result-note">'+esc(note)+'</p>'+
 (experience?'<p class="experience-participation">'+esc(experience.participation)+'</p>'+
 '<p class="experience-card-facts">'+esc(experience.time_short)+' · '+esc(experience.booking_short)+'</p>'+
 '<p class="experience-card-price">'+esc(CULTURE.price(experience,state.party)===null?"費用／單位待確認":CULTURE.price(experience,state.party)===0?"入場免費（依現行交通頁）":"每人 ¥"+CULTURE.price(experience,state.party).toLocaleString("ja-JP")+" 起 · "+state.party+" 人")+'</p>'+
 (experienceDay?'<p class="experience-card-date">'+esc(CULTURE.dateStatus(experience,experienceDay).text)+'</p>':""):"")+'</button>'+
 (favorite?'<div class="result-tools"><button type="button" class="icon-button" data-fav="'+esc(id)+'" aria-pressed="'+p+'" aria-label="'+(p?"移除收藏":"收藏")+" "+esc(title)+'">'+icon("heart")+'</button><button type="button" class="icon-button plan-add'+(inT?" in-trip-btn":"")+'" data-trip-add="'+esc(id)+'" aria-label="'+(inT?"已在行程，再加入一次":"加入行程")+" "+esc(title)+'" title="'+(inT?"已在行程（可再加入）":"加入行程")+'">'+icon(inT?"check":"plus")+"</button></div>":"<i></i>")+"</article>";
}
const eventPrefs={"date-0":["東京","大阪"],"date-1":["東京"],"date-2":["北海道"],"date-3":["東京"],"date-4":["大阪"],"date-6":["北海道","京都","廣島"],"date-7":["岡山"],"kitakami-book":["岩手"],"exam-event":["東京"],"katakai-event":["新潟"],"konosu-event":["埼玉"]};
const eventExclusions={"date-3":[["2026-12-27","2027-01-07"]]};
function eventVisible(e){
 /* 沒有縣市＝跨區或線上活動，任何縣市都列出 */
 const at=e.prefs?.length?e.prefs:eventPrefs[e.id];
 if(at&&state.pref&&!at.includes(state.pref))return false;
 if(at&&state.region&&!at.some(p=>prefs.get(p)?.region===state.region))return false;
 const ds=state.day?[state.day]:window.ATLAS_PLANNER.days(state.tripStart,state.tripEnd);
 if(!ds.length)return true;
 return ds.some(d=>(e.start||e.end)&&(!e.start||e.start<=d)&&(!e.end||d<=e.end)&&!(eventExclusions[e.id]||[]).some(([a,b])=>a<=d&&d<=b));
}
function storyVisible(x){return !state.pref||[x.title,x.region,x.subtitle,...x.blocks.flat()].join(" ").replace(/東京都/g,"東京").includes(state.pref)||x.region==="全國";}
function precisionTag(p){return p.kind==="dish"||p.kind==="craft"&&p.national?"":!p.coords?(p.national&&p.kind==="heritage"?" · 無固定地點":" · 未定位"):p.approx?" · 附近位置":"";}
/* 地點所在市區：官方資料取地址，其他取詳細資料的行政區 */
function locality(p){
 if(p.city)return p.city;
 const m=String(p.address||"").replace(/^〒?\s*[\d-]+\s*/,"").replace(/^(北海道|東京都|京都府|大阪府|.{2,3}県|.{2,3}縣)/,"").match(/^\s*([^\d\s,]{1,6}?市(?:[^\d\s,市]{1,4}?区)?|[^\d\s,]{1,5}?区|(?:[^\d\s,]{1,5}?郡)?[^\d\s,]{1,5}?[町村])/);
 return m?m[1]:"";
}
const hoursShort=h=>{h=String(h||"").replace(/\s+/g," ").trim();return !h||h==="-"?"":h.length>30?h.slice(0,29)+"…":h;};
const cleanFact=v=>{v=String(v||"").trim();return v==="-"||v==="－"?"":v;};
function intro(p){
 const note=p.heritage?"":p.note||"";
 /* 說明還是日文時，優先用整理過的中文一句話 */
 return p.more?.i||p.summary||(p.more?.g&&/[\u3040-\u30ff]/.test(note)?p.more.g:note)||p.more?.g||"";
}
function placeCard(p){
 if(p.experience||p.restaurant)return resultCard({id:p.id,title:p.title,subtitle:(p.pref?p.pref+" · ":"")+(p.experience?p.experience.category:C.labels[p.kind]||"地點")+precisionTag(p),
    note:p.restaurant?T.foodCaption(p):p.experience.local_character,experience:p.experience,photo:p.photo,kind:p.kind,attr:"place",active:state.detail?.type==="place"&&state.detail.id===p.id,favorite:true,nearbyPhoto:p.nearbyPhoto});
 const on=state.detail?.type==="place"&&state.detail.id===p.id,fav=saved.has(p.id),inT=!!window.ATLAS_TRIP?.inTripIds?.().has(p.id),K=window.ATLAS_KINDS,has=!!P[p.photo];
 const h=hoursShort(cleanFact(p.hours)),f=hoursShort(cleanFact(p.price)),badge=p.more?.b?.[0];
 return '<article class="pcard'+(on?" active":"")+'" data-hover="'+esc(p.id)+'" style="--k:'+K.color(p.kind)+'"><button type="button" class="pcard-main" data-place="'+esc(p.id)+'">'+
  '<span class="pcard-img'+(has?"":" none")+'">'+(has?thumb(p.photo,p.title):icon(K.icon(p.kind)))+'</span>'+
  '<span class="pcard-body"><strong>'+esc(p.title)+'</strong><span class="pcard-meta"><i></i>'+esc([p.osmLabel||C.labels[p.kind]||"地點",state.pref&&locality(p)?locality(p):p.pref+(locality(p)?" "+locality(p):"")].filter(Boolean).join("・"))+precisionTag(p)+(badge?'<em>'+esc(badge)+'</em>':"")+'</span>'+
  (intro(p)?'<span class="pcard-note">'+esc(intro(p))+'</span>':"")+
  FD.whyLine(p,state.sort)+(h||f?'<span class="pcard-facts">'+(h?'<span>'+icon("clock")+esc(h)+'</span>':"")+(f?'<span>'+icon("ticket")+esc(f)+'</span>':"")+'</span>':"")+'</span></button>'+
  '<span class="pcard-tools"><button type="button" class="icon-button" data-fav="'+esc(p.id)+'" aria-pressed="'+fav+'" aria-label="'+(fav?"移除收藏":"收藏")+" "+esc(p.title)+'">'+icon("heart")+'</button><button type="button" class="icon-button plan-add'+(inT?" in-trip-btn":"")+'" data-trip-add="'+esc(p.id)+'" aria-label="'+(inT?"已在行程，再加入一次":"加入行程")+" "+esc(p.title)+'" title="'+(inT?"已在行程（可再加入）":"加入行程")+'">'+icon(inT?"check":"plus")+'</button>'+FD.cmpBtn(p)+'</span></article>';
}
function placeCountLabel(items){
 /* 鄉土料理本來就沒有單一位置，不算進缺位置 */
 const no=items.filter(p=>!p.coords&&p.kind!=="dish").length;
 return items.length.toLocaleString("zh-TW")+" 個地點"+(no?"（"+no.toLocaleString("zh-TW")+" 個無固定地點）":"");
}
function prefHint(q){
 const words=[q,...(G?.synIndex.get(standardize(q))||G?.synIndex.get(q)||[])].map(x=>String(x).replace(/[都府県縣市]$/,""));
 const hit=A.prefs.find(p=>words.some(w=>w&&(p.name===w||p.name.replace(/[都府県縣]$/,"")===w)));
 return hit&&state.pref!==hit.name?'<div class="pref-hint">'+icon("pin")+'<span>要找「'+esc(hit.name)+'」這個地區？</span>'+button("set-pref",hit.name,"只看"+hit.name+"的地點","btn primary")+"</div>":"";
}
/* 首頁：先選城市或想做的事，不直接倒出全部地點 */
const CITY_TILES=[["東京","tokyo"],["大阪","osaka"],["京都","arashiyama"],["北海道","sapporo"],["福岡","fukuoka"],["神奈川","yokohama"],["愛知","nagoya"],["廣島","miyajima"],["石川","kanazawa"],["兵庫","himeji-castle"],["奈良","todaiji-daibutsuden"],["山梨","fuji"]];
const atHome=()=>state.nav==="explore"&&!state.q&&!state.pref&&!state.region&&state.category==="all"&&!state.inArea&&!state.showAll&&!FD.active();
/* 首頁：整頁寬，大圖搜尋＋熱門景點照片列；選了地區或類型才切到「清單＋地圖」 */
const MUST_SEE=["wd-Q221716","wd-Q39231","wd-Q714828","wd-Q188754","wd-Q615183","wd-Q191763","wd-Q270983","wd-Q321242","wd-Q460367","wd-Q57965","wd-Q739612","wd-Q613355","wd-Q1048234","wd-Q183536"];
const HOME_ROWS=[["fun","樂園・水族館","適合親子與雨天",["themepark","zoo"]],["nature","山海與自然","步道、瀑布、島嶼",["nature","park"]],["castle","城郭與古蹟","天守、老街、文化財",["castle"]],["temple","寺院與神社","參拜、御朱印、庭園",["temple"]]];
const doTile=(attrs,ic,title,sub,c)=>'<button type="button" class="do-tile" style="--k:'+c+'" '+attrs+'>'+icon(ic)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span></button>';
function spotCard(p){
 const ph=P[p.photo],src=ph.remote?(ph.small||ph.src).replace("/250px-","/500px-"):"./assets/"+ph.src,K=window.ATLAS_KINDS;
 return '<button type="button" class="spot" data-place="'+esc(p.id)+'" style="--k:'+K.color(p.kind)+'"><span class="spot-img"><img src="'+esc(src)+'"'+(ph.alt?' data-alt="'+esc(ph.alt)+'"':"")+' alt="" loading="lazy" decoding="async"></span><strong>'+esc(p.title)+'</strong><small><i></i>'+esc((C.labels[p.kind]||"景點")+"・"+p.pref)+'</small></button>';
}
const homeRow=(title,sub,more,body)=>'<section class="home-row"><div class="home-row-head"><div><h2>'+title+'</h2><p>'+sub+'</p></div>'+more+'</div><div class="home-scroll">'+body+'</div></section>';
function homeView(total){
 const shops=window.ATLAS_SHOPS?.total||0,fw=(window.ATLAS_FIREWORKS||[]).length,used=new Set(MUST_SEE);
 const must=MUST_SEE.map(id=>C.placesById.get(id)).filter(p=>p&&P[p.photo]);
 /* 每列最多同縣市兩個，免得整排都是同一區；標題還是假名的先不上首頁 */
 const pick=kinds=>{const n=new Map(),out=[];for(const p of C.places.filter(p=>kinds.includes(p.kind)&&P[p.photo]&&p.coords&&!used.has(p.id)&&!/[\u3040-\u30ff]/.test(p.title)&&!/(列島|本島|鳥島)$/.test(p.title)).sort((a,b)=>placeRank(b)-placeRank(a))){const k=n.get(p.pref)||0;if(k>=2)continue;n.set(p.pref,k+1);used.add(p.id);out.push(p);if(out.length>=12)break;}return out;};
 const ev=window.ATLAS_EVENTS?.next?.(8)||"",eat=window.ATLAS_SHOPS?.homeGenres?.()||"";
 return '<div class="home">'+(window.ATLAS_TRIP?.homeStrip?.()||"")+'<div class="do-grid">'+
  doTile('data-show-all="map"',"map","看地圖",total.toLocaleString("zh-TW")+" 個地點","#2f6fa8")+
  doTile('data-nav="food"',"food","找餐廳",shops?"全日本 "+Math.round(shops/1e4)+" 萬間":"依地區與料理","#d9772b")+
  doTile('data-nav="calendar"',"spark","煙火・活動",fw+" 場煙火","#c4407c")+
  doTile('data-nav="shopping"',"shop","拉拉熊買物","哪裡買・多少錢","#8a5a3b")+
  doTile('data-nav="experiences"',"craft","在地體驗","染布・製器・藝能","#7a4fb0")+
  doTile('data-nav="routes"',"route","排行程","每日路線與交通","#1f6b4a")+'</div>'+
  homeRow("第一次去日本，先看這些","各地最具代表性的景點",button("home-cat","sight","看全部","home-all"),must.map(spotCard).join(""))+
  '<section class="home-row"><div class="home-row-head"><div><h2>想去哪裡？</h2><p>選一個地區，直接看景點與地圖</p></div></div><div class="city-grid">'+CITY_TILES.map(([n,k])=>'<button type="button" class="city-tile" data-set-pref="'+n+'">'+thumb(k,"")+'<span>'+n+'</span></button>').join("")+'</div></section>'+
  (eat?homeRow("今天想吃什麼？","選料理，再選城市",button("nav","food","全部料理","home-all"),eat):"")+
  (ev?homeRow("近期活動","聯名、快閃與煙火大會",button("nav","calendar","全部活動","home-all"),ev):"")+
  HOME_ROWS.map(([c,t,d,k])=>{const x=pick(k);return x.length>3?homeRow(t,d,button("home-cat",c,"看全部","home-all"),x.map(spotCard).join("")):"";}).join("")+
  '<p class="credit">照片作者與授權見各地點詳情；頁首照片：姬路城，作者與授權見該景點。</p></div>';
}
function renderList(){
 let content="",count=0,items=[],label="",shopView=null;
 const SH=window.ATLAS_SHOPS;
 if(SH&&(state.q?SH.handles(state.q):state.nav==="food"&&SH.finding))shopView=SH.view(state.q);
 const custom=!state.q?T.render(state.nav):null;
 if(shopView&&!state.q){count=shopView.count;label=shopView.label;content=shopView.html;currentResults=[];}
 else if(custom){count=custom.count;label=count+" 筆";content=custom.html;currentResults=[];}
 else if(state.q||["explore","experiences","saved","food"].includes(state.nav)){
  items=C.places.filter(placeMatches);
  let fullText=false;
  if(state.q&&!items.length){items=C.places.filter(p=>baseMatches(p)&&textMatch(state.q,searchableFields(p).join(" ")));fullText=items.length>0;}
  sortPlaces(items);
  const osmItems=state.osm?.items||[];
  currentResults=items;
  count=items.length; label=(useArea()?"地圖範圍內 ":"")+placeCountLabel(items);
  content=(fullText?'<p class="task-notice">名稱沒有符合「'+esc(state.q)+'」，以下是介紹內文提到的地點。</p>':"")+items.slice(0,state.limit).map(placeCard).join("");
  if(osmItems.length||state.osm?.loading||state.osm?.error){
   content='<section class="osm-results"><div class="osm-head"><strong>'+esc(state.osm.label)+(state.osm.loading?" 搜尋中…":" · "+osmItems.length+" 間（地圖範圍內）")+'</strong>'+button("osm-clear","1","關閉","btn")+'</div>'+
    (state.osm.error?'<p class="plan-warning">'+esc(state.osm.error)+'</p>':"")+osmItems.slice(0,40).map(placeCard).join("")+'<p class="credit">資料：© OpenStreetMap 貢獻者（ODbL）。社群資料可能過時，營業請以店家為準。</p></section>'+content;
  }
  if(state.q&&/煙火|花火|hanabi|firework|[二三四]尺玉/i.test(state.q)&&!["calendar"].includes(state.nav)){
   const fw=(window.ATLAS_FIREWORKS||[]).length;
   content='<div class="callout"><strong>全國煙火大會 '+fw+' 場</strong><br>可依尺寸（四尺玉、三尺玉以上…）、月份、發數篩選。 <button type="button" class="btn primary" data-nav="calendar" data-ev-type="fireworks">'+icon("spark")+'看全部煙火</button></div>'+content;
  }
  if(state.q){
   const cat=G?.osmCategory(state.q);
   const tools='<div class="search-tools">'+(cat?button("osm-search",cat.key,"在地圖範圍找「"+cat.label+"」","btn primary","search"):"")+button("geo-search",state.q,"用地址或地名找「"+state.q+"」並新增地點","btn","pin")+'</div>';
   if(state.pref){
    const others=C.places.filter(p=>p.pref!==state.pref&&baseMatches(p,{ignorePref:true})&&textMatch(state.q,primaryText(p)));sortPlaces(others);
    if(others.length)content+='<section class="cross-pref"><h3>其他地區也符合 · '+others.length+' 筆</h3>'+others.slice(0,6).map(placeCard).join("")+(others.length>6?button("clear-pref","1","移除地區限制看全部","btn"):"")+'</section>';
   }
   const gp=shopView?"":window.ATLAS_GPLACES?.block(state.q)||"";
   const curatedHead=gp&&items.length?'<h3 class="list-subhead">本站收錄・'+items.length+' 筆</h3>':"";
   if(shopView){
    const first=!shopView.x.words.length,rest=items.length?'<h3 class="list-subhead">本站其他相關資料・'+items.length+' 筆</h3>'+content:"";
    content=first?shopView.html+rest:rest+shopView.html;
   }else if(!items.length){
    const near=similar(state.q);
    content=gp+content+(gp?tools:'<div class="empty"><strong>找不到「'+esc(state.q)+'」</strong>'+(near.length?'<p>你是不是要找：</p><div class="suggest">'+near.map(p=>button("place",p.id,p.title+"（"+p.pref+"）","btn")).join("")+'</div>':'<p>可以換個寫法（中文、日文或英文），或移除地區與類別篩選。</p>')+tools+'</div>');
   }else content=gp+prefHint(state.q)+tools+curatedHead+content;
  }
  if (state.nav==="explore" && !state.q) {
    const strip=window.ATLAS_TRIP?.homeStrip?.()||"";
    const promo=G?.theme==="rilakkuma"&&!state.pref&&!state.inArea&&state.category==="all"?'<div class="experience-entry"><strong>把地方文化排進旅程</strong><p>染布、織布、紡紗、賽馬與傳統藝能</p>'+button("nav","experiences","找在地體驗","btn primary","craft")+'</div><div class="callout"><strong>新潟片貝 2027/9/10–11</strong><br>四尺玉、古蹟與東京拉拉熊。 '+button("route","katakai-6","看 6 天安排")+"</div>":"";
    content=atHome()?homeView(items.length):strip+content;
    if(promo&&!atHome()){const at=content.split('</article>');content=at.length>5?at.slice(0,4).join('</article>')+'</article>'+promo+at.slice(4).join('</article>'):content+promo;}
  }
 }else if(state.nav==="routes"){
  items=A.routes.filter(r=>(!state.pref||r.pref===state.pref)&&(!state.region||prefs.get(r.pref)?.region===state.region)&&matches(state.q,[r.title,r.region,r.subtitle,r.period,...r.steps.map(s=>s.title+" "+s.note)].join(" ")));
  count=items.length; label=count+" 條行程";
  content=items.slice(0,state.limit).map(r=>resultCard({id:r.id,title:r.title,subtitle:r.region+" · "+r.steps.length+" 站",
  note:r.period,photo:C.routesPhotos[r.id],kind:"event",attr:"route",active:state.detail?.type==="route"&&state.detail.id===r.id})).join("");
 }else if(state.nav==="calendar"&&window.ATLAS_EVENTS){
  const r=window.ATLAS_EVENTS.render();count=r.count;label=r.label;content=r.html;
 }else if(state.nav==="calendar"){
  const day=state.day;
  const valid=e=>eventVisible(e);
  items=A.events.filter(e=>valid(e)&&matches(state.q,[e.title,e.when].join(" ")));
  const guides=day?[]:A.stories.filter(x=>storyVisible(x)&&matches(state.q,[x.title,x.region,x.subtitle,x.period,...x.blocks.flat()].join(" ")));
  count=items.length+guides.length;label=items.length+" 個活動"+(guides.length?" · "+guides.length+" 篇專題":"");
  content=items.map(e=>resultCard({id:e.id,title:e.title,subtitle:e.when,note:window.ATLAS_PLANNER.eventSummary(e),
    kind:e.kind,photo:C.photoAreas[e.map],attr:"event",active:state.detail?.id===e.id})).join("");
  content+=guides.slice(0,Math.max(0,state.limit-items.length)).map(x=>resultCard({id:x.key,title:x.title,subtitle:x.region,note:x.period,attr:"story",kind:"event"})).join("");
 }else{
  items=C.gallery.filter(k=>matches(state.q,P[k].label+" "+P[k].author));
  count=items.length;label=count+" 張影像";
  content='<div class="photo-grid">'+items.map(k=>'<button class="photo-tile" data-photo="'+esc(k)+'" type="button">'+thumb(k)+'<span>'+esc(P[k].label)+'</span></button>').join("")+"</div>";
 }
 if(state.q){
  const extra=T.global(state.q);count+=extra.count;content+=extra.html;
  const es=A.events.filter(e=>eventVisible(e)&&matches(state.q,[e.title,e.when].join(" ")));
  const ss=A.stories.filter(x=>storyVisible(x)&&matches(state.q,[x.title,x.subtitle,x.period,...x.blocks.flat()].join(" ")));
  count+=es.length+ss.length;content+=es.map(e=>resultCard({id:e.id,title:e.title,subtitle:e.when,note:"核對當期入場與官方來源",kind:e.kind,photo:C.photoAreas[e.map],attr:"event"})).join("")+ss.map(x=>resultCard({id:x.key,title:x.title,subtitle:x.region,note:x.period,attr:"story",kind:"event"})).join("");
  label=shopView?.label||"找到 "+count+" 筆";
 }
 if(!state.q&&state.nav==="experiences")label=count+" 個體驗場館 · "+new Set(items.map(p=>p.experience.theme)).size+" 種主題";
 
 if(G?.cityPending?.()&&(state.q||state.nav==="explore"))label+="・載入更多中…";
 const home=atHome();if(home){label="";count=0;}
 if(state.nav==="explore")$("workspace-title").textContent=home?"今天想去哪裡？":sectionNames.explore;
 const wasHome=$("workspace").dataset.home==="on";$("workspace").dataset.home=home?"on":"off";
 /* 首頁沒有地圖；離開首頁時地圖才有尺寸，要重新量並回到全日本 */
 if(wasHome&&!home&&!state.pref&&!state.detail&&geo){skipAreaUntil=Date.now()+1200;requestAnimationFrame(()=>{geo.resize();state.mode==="map"&&mapContext?geo.focus(mapContext):geo.visit(null);});}$("workspace").dataset.shops=shopView?"on":"off";
 $("count").textContent=label;
 $("experience-selected-day").hidden=!experienceDay||state.nav!=="experiences";
 $("experience-selected-day").textContent=experienceDay+" · 日期狀態見卡片，餘額請查官方";
 if(!count&&!custom&&!state.q&&!shopView&&!home){
  content='<div class="empty"><strong>'+(state.nav==="saved"&&!state.q?"還沒有符合的收藏":state.nav==="food"&&state.pref?state.pref+"沒有符合的精選餐廳":"找不到符合的資料")+'</strong>'+
  (state.nav==="saved"?"到探索清單按愛心即可收藏，也可清除目前的搜尋。":useArea()?"清單目前只列出地圖畫面內的地點，畫面內沒有符合的。":"試試地名、日文店名，或移除一個篩選條件。")+
  (state.nav==="food"?'<div class="search-tools"><button type="button" class="btn primary" data-shop-tab="find">改看全部店家</button></div>':"")+
  (useArea()&&state.nav!=="saved"?'<div class="search-tools">'+button("zoom-out","1","把地圖拉遠一點","btn primary","map")+button("area-off","1","改成不跟地圖，看全部","btn")+'</div>':"")+'</div>';
 }
 $("results").innerHTML='<div class="results-list">'+content+'</div>'+(!shopView&&count>state.limit&&state.nav!=="photos"?'<div class="more">'+button("more","yes","載入更多結果")+"</div>":"");
 if(currentResults.length&&!home){const job=G?.ensureDetails?.(currentResults.slice(0,state.limit).map(p=>p.pref));if(job)job.then(()=>{const y=$("results").scrollTop;renderList();$("results").scrollTop=y;});}
 $("reset").hidden=FD.active()&&!state.q||!(state.nav==="calendar"&&window.ATLAS_EVENTS?.active())&&!state.q&&!state.showAll&&!(state.nav==="food"&&window.ATLAS_SHOPS?.active())&&!state.region&&!state.pref&&state.category==="all"&&!state.inArea&&!state.day&&!experienceDay&&Object.keys(experienceDefaults).every(k=>experienceFilter[k]===experienceDefaults[k]);
 $("clear-search").hidden=!state.q;
 $("scope-label").textContent=state.pref||mapArea(state.region)||(state.inArea?"地圖範圍":"日本全區");
 const activePlace=state.detail?.type==="place"?C.placesById.get(state.detail.id):null;
 if(shopView){if(shopView.status==="done")SH.moveMap(shopView.x);geo?.visible(SH.mapItems(shopView),activePlace);}
 else if(state.q||["explore","experiences","saved","food"].includes(state.nav))geo?.visible([...(state.osm?.items||[]),...items],activePlace);
 else if(state.nav==="shopping")geo?.visible(C.places.filter(p=>p.theme==="rilakkuma"&&["official","rilanowa","retail"].includes(p.kind)&&p.coords),activePlace);
 else geo?.visible(state.nav==="routes"?T.tripItems():[],activePlace);
 $("map-summary").textContent=shopView?shopView.label||"選地區與料理後，店家會標在地圖上":(state.q||["explore","experiences","saved","food"].includes(state.nav))?placeCountLabel(items)+(state.inArea&&!state.q?"・清單跟著地圖範圍":""):state.nav==="shopping"?"拉拉熊商品可購門市（品項依門市公告）":state.nav==="routes"?"行程站點與路線":"放大看街道與車站；可從詳情加入行程";
 if(state.nav!=="routes")window.ATLAS_TRIP?.drawMap?.("");
 document.querySelectorAll("[data-explore-theme]").forEach(b=>{const on=b.dataset.exploreTheme===state.category;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);});
 $("this-area").hidden=!!(state.pref&&!state.q&&(FD.active()||FD.open)&&FD.usable());FD.render();
 persistScope();
}
function refreshPref(){
 $("pref").innerHTML=option("","全日本")+A.prefs.filter(p=>!state.region||p.region===state.region).map(p=>option(p.name,p.name)).join("");
 $("pref").value=state.pref;
}
function renderChips(){
 /* 類型鈕的顏色＝地圖圖釘的顏色，不另放圖例 */
 const face={sight:"sight",temple:"temple",castle:"castle",nature:"nature",museum:"museum",fun:"themepark",shopping:"shopping",food:"food",onsen:"onsen",stay:"hotel",culture:"experience",event:"event",bear:"official",mine:"custom"},K=window.ATLAS_KINDS;
 $("chips").innerHTML=C.categories.map(([k,l])=>'<button type="button" class="chip" data-category="'+k+'" aria-pressed="'+(k===state.category)+'"'+(face[k]?' style="--k:'+K.color(face[k])+'">'+icon(K.icon(face[k])):">")+l+'</button>').join("")+
  '<button type="button" class="chip" data-nav="experiences">'+icon("craft")+'體驗預約</button><button type="button" class="chip" data-task="anime">'+icon("pin")+'動漫踩點</button>';
}
function switchNav(nav){
 if(!sectionNames[nav])return;
 viewMemory.set(state.nav,{q:state.q,category:state.category,scroll:$("results").scrollTop});
 closeDetail(false);geo?.clearFocus();mapContext=null;state.view="";clearFocusedOption();$("view").value="";$("map-card").innerHTML="";
 if(nav!==state.nav){FD.reset();FD.toggle(false);}
 state.nav=nav;Object.assign(state,{q:"",category:"all",limit:26},viewMemory.get(nav)||{});
 $("workspace").dataset.section=nav;
 $("workspace").dataset.map=["calendar","anime","collections"].includes(nav)?"off":"on";state.osm=null;
 $("toggle-map").setAttribute("aria-pressed",$("workspace").dataset.map==="on");
 $("search").value=state.q;$("workspace-title").textContent=sectionNames[nav];
 $("search").placeholder="例：大阪 壽司、清水寺、煙火";
 $("explore-filters").hidden=!["explore","saved"].includes(nav);
 $("chips").hidden=false;$("experience-filters").hidden=nav!=="experiences";
 $("task-filters").innerHTML=T.filters(nav);
 document.querySelectorAll("[data-nav]").forEach(b=>b.setAttribute("aria-current",b.dataset.nav===nav||nav==="experiences"&&b.dataset.nav==="explore"?"page":"false"));
 experienceDay=state.day;refreshPref();renderChips();renderList();setMode("list");
 /* 換分頁時地圖跟著該頁：有縣市就飛到縣市；買物沒選縣市時看全日本門市（審查 N08） */
 if(state.pref)syncMapPref(state.pref);else if(nav==="shopping"&&geo)requestAnimationFrame(()=>{geo.resize();geo.visit(null);});
 $("results").scrollTop=viewMemory.get(nav)?.scroll||0;
}

function setMode(mode){
 state.mode=mode;$("workspace").dataset.mobile=mode;if(mode==="map"){$("workspace").dataset.map="on";$("toggle-map").setAttribute("aria-pressed","true");}
 document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.mode===mode));
 requestAnimationFrame(()=>geo?.resize());
}
/* 選了縣市：地圖飛過去，左上地區標籤同步（審查 N07） */
function syncMapPref(name){
 if(state.view&&!name)return;
 clearFocusedOption();state.view="";
 const sel=$("view"),val=name?"pref:"+name:"";
 if(!val||sel.querySelector('option[value="'+val+'"]'))sel.value=val;
 const p=prefs.get(name);if(p&&geo)requestAnimationFrame(()=>{geo.resize();geo.center(p.center);});
}
function clearFocusedOption(){
 $("view").querySelector('option[value="__focus"]')?.remove();
}
function markFocusedPlace(p){
 clearFocusedOption();
 if(byView.has(p.area)){
  state.view=p.area;
  $("view").value=p.area;
 }else{
  state.view="";
  $("view").insertAdjacentHTML("afterbegin",option("__focus",p.pref+"・"+p.title));
  $("view").value="__focus";
 }
}
function goView(id,showMap=false){
 if(id==="__focus")return;
 if(String(id).startsWith("pref:")){const p=prefs.get(id.slice(5));if(p){if(showMap)setMode("map");requestAnimationFrame(()=>{geo?.resize();geo?.center(p.center);});}return;}
 clearFocusedOption();
 mapContext=null;
 state.view=byView.has(id)?id:"";$("view").value=state.view;
 if(showMap)setMode("map");
 requestAnimationFrame(()=>{geo?.resize();geo?.visit(byView.get(state.view));});
 if(!state.q&&!state.inArea)renderList();
}
let areaTimer=0;
let skipAreaUntil=0;
function refreshMapArea(){
 if(Date.now()<skipAreaUntil)return;
 if(!state.autoArea||!geo||!["explore","experiences","saved","food"].includes(state.nav))return;
 clearTimeout(areaTimer);
 areaTimer=setTimeout(()=>{
  /* 手機清單模式地圖藏著（寬 0），範圍無意義：不跟地圖，避免清單變空 */
  if(!$("map").offsetWidth){if(state.inArea){state.inArea=false;state.areaBounds=null;if(!state.q)renderList();}return;}
  const SH=window.ATLAS_SHOPS;
  if(SH&&(state.q?SH.handles(state.q):state.nav==="food"&&SH.finding)){state.inArea=false;state.areaBounds=null;renderList();return;}
  const wide=geo.zoom<7;
  if(wide&&!state.inArea)return;
  state.inArea=!wide;state.areaBounds=wide?null:geo.bounds();state.areaDirty=false;
  if(!state.q&&!(state.pref&&(FD.active()||FD.open))){state.limit=26;renderList();}
 },260);
}
function syncAreaButton(){$("this-area").setAttribute("aria-pressed",state.autoArea);$("this-area").textContent=state.autoArea?"清單跟著地圖":"清單不跟地圖";}
function labelP(p){return (p.pref||"日本")+" · "+(p.experience?p.experience.category:C.labels[p.kind]||"地點");}
function mapCard(){
 const active=state.detail?.type==="place"&&C.placesById.get(state.detail.id);
 const id=({asakusa:"official-6",tokyo:"official-4",katakai:"poi-katakai-0",ojiya:"poi-ojiya-0",settaya:"poi-settaya-0",konosu:"poi-konosu-0",kawagoe:"poi-kawagoe-0",arashiyama:"arashi-tea",kyoto:"official-13",osaka:"poi-osaka-3"})[state.view];
 const photoPlace=active?.coords?active:mapContext||(!active&&id?C.placesById.get(id):null);
 $("map-card").innerHTML=photoPlace?'<button class="map-preview" data-place="'+esc(photoPlace.id)+'" type="button">'+thumb(photoPlace.photo)+
 '<div><span class="card-kind">'+esc(labelP(photoPlace))+'</span><h3>'+esc(photoPlace.title)+'</h3><p>'+esc(photoPlace.floor||"查看照片、車站與路線")+"</p></div></button>":"";
}
function cover(name,nearby=false){
 return P[name]?'<button class="cover-photo '+(nearby?"nearby":"")+'" type="button" data-photo="'+esc(name)+'">'+thumb(name,"","eager")+
 "<span>"+esc(photoType(name,nearby))+" · "+esc(P[name].label)+" · 放大</span></button>"+photoCredit(name):"";
}
function openPanel(type,id,label,body){
 state.detail={type,id};
 $("detail-label").textContent=label;$("detail-content").innerHTML=body;
 $("detail").hidden=false;$("workspace").classList.add("has-detail");$("detail-content").scrollTop=0;
 requestAnimationFrame(()=>geo?.resize());
 mapCard();
 if(type!=="place")renderList();
 requestAnimationFrame(()=>$("close-detail").focus({preventScroll:true}));
}
function closeDetail(restore=true){
 if($("detail").hidden)return;
 state.detail=null;state.token++;
 $("detail").hidden=true;$("workspace").classList.remove("has-detail");
 requestAnimationFrame(()=>geo?.resize());renderList();mapCard();
 if(restore)(fromButton?.isConnected?fromButton:$("search")).focus({preventScroll:true});
}
function factValue(value){
 if(Array.isArray(value))return value.map(factValue).filter(Boolean).join("；");
 if(value&&typeof value==="object"){
  const labels={perBookingMaximum:"單次預約上限",totalVenue:"全場容量",individualSession:"一般場上限",group:"團體場上限",minimum:"至少",maximum:"最多",amountJPY:"日圓",rate:"比率"};
  const rows=Object.entries(value).filter(([k,v])=>labels[k]&&v!==null&&v!==undefined).map(([k,v])=>labels[k]+"："+factValue(v));return rows.length?rows.join("；")+"（非剩餘名額）":"資料待核對，請查看官方來源";
 }
 return value==null?"":String(value);
}
function facts(entries){
 const present=entries.filter(([,value])=>value);
 return present.length?'<dl class="fact-list">'+present.map(([key,value])=>"<dt>"+esc(key)+"</dt><dd>"+esc(factValue(value))+"</dd>").join("")+"</dl>":"";
}
function floorGuide(p){
 if(!p.floors)return "";
 return '<div class="visit-floors">'+p.floors.map(f=>
  '<section class="visit-floor"><h3>'+esc(f.title)+'</h3>'+
  facts([["3/6–12/5",f.standard],["12/6–3/5",f.winter]])+
  '<p>'+esc(f.note)+'</p><div class="detail-actions">'+
  (f.tabelog&&p.tabelog?external(p.tabelog,"食べログ 餐廳頁 ↗","btn primary"):"")+
  (f.links||[]).map(([label,url])=>external(url,label+" ↗","btn")).join("")+
  '</div></section>').join("")+'</div>';
}
function eventTravelGuide(p){
 if(!p.guide)return "";
 const choice=(key,label,selected)=>'<button type="button" data-travel-phase="'+key+'" aria-pressed="'+selected+'" aria-controls="travel-'+key+'">'+label+'</button>';
 const leg=(key,label)=>'<div id="travel-'+key+'" aria-label="'+label+'"'+(key==="departure"?" hidden":"")+'>'+
  p.guide[key].map(r=>'<article class="visit-leg"><h4>'+esc(r.title)+'</h4><ol>'+
   r.stops.map(step=>'<li>'+esc(step)+'</li>').join("")+'</ol><p>'+esc(r.note)+'</p><div class="detail-actions">'+
   r.links.map(([label,url])=>external(url,label+" ↗","btn")).join("")+'</div></article>').join("")+'</div>';
 return '<section class="visit-transport" aria-labelledby="visit-transport-title"><h3 id="visit-transport-title">活動進出場</h3>'+
  '<p class="history-notice">'+esc(p.guide.notice)+'</p><div class="travel-choices" role="group" aria-label="選擇進出場">'+
  choice("arrival","進場",true)+choice("departure","散場",false)+'</div>'+leg("arrival","進場動線")+leg("departure","散場動線")+'</section>';
}
function stationPlan(p){
 if(!p.stations)return "";
 return '<h3>選擇車站</h3><p>'+esc(p.access)+'</p>'+
  p.stations.map((s,i)=>'<div class="station-row"><strong>'+esc(s.name)+'</strong><div>'+esc(s.line)+
   '</div><div class="detail-actions">'+button("planned-station",i,"地圖上看站","btn","pin")+" "+
   external(direction(p.query,s.query,"walking"),"步行路線 ↗","btn")+"</div></div>").join("");
}
const actBtn=(attrs,ic,label,cls="")=>'<button type="button" class="act '+cls+'" '+attrs+'>'+icon(ic)+'<span>'+label+'</span></button>';
const infoRow=(ic,label,html)=>html?'<li>'+icon(ic)+'<div><span>'+label+'</span>'+html+'</div></li>':"";
function placeBody(p){
 if(p.shop)return window.ATLAS_SHOPS.body(p);
 if(p.experience)return CULTURE.body(p,{esc,external,button,facts,stationPlan,saved,planner:window.ATLAS_PLANNER,placeTools:T.placeExtra},experienceDay);
 const m=p.more||{},K=window.ATLAS_KINDS,txt=v=>{v=cleanFact(v);return v?'<p>'+esc(v)+'</p>':"";};
 const text=intro(p),ja=!m.i&&m.j?m.j:"",wiki=m.w?external("https://"+m.w[0]+".wikipedia.org/wiki/"+encodeURIComponent(m.w[1].replace(/ /g,"_")),"維基百科"):"";
 const badges=[...(m.b||[])];
 const head=cover(p.photo,p.nearbyPhoto)+'<h2>'+esc(p.title)+'</h2>'+(p.japanese&&p.japanese!==p.title?'<p lang="ja" class="japanese-name">'+esc(p.japanese)+'</p>':"")+
  '<p class="place-kind" style="--k:'+K.color(p.kind)+'"><i></i>'+esc([C.labels[p.kind]||"地點",p.pref,locality(p)].filter(Boolean).join("・"))+badges.map(b=>'<em>'+esc(b)+'</em>').join("")+'</p>';
 const inT=!!window.ATLAS_TRIP?.inTripIds?.().has(p.id);
 const acts='<div class="act-row"><a class="act main" href="'+esc(direction(p.query))+'" target="_blank" rel="noopener">'+icon("route")+'<span>路線</span></a>'+
  actBtn('data-trip-add="'+esc(p.id)+'"',inT?"check":"plus",inT?"已在行程":"加入行程")+actBtn('data-fav="'+esc(p.id)+'" aria-pressed="'+saved.has(p.id)+'"',"heart",saved.has(p.id)?"已收藏":"收藏")+
  (p.coords?actBtn('data-show-map="'+esc(p.id)+'"',"map","看地圖","only-mobile"):"")+actBtn('data-share="'+esc(p.id)+'"',"share","分享")+'</div>';
 const about=(text?'<div class="intro"><p>'+esc(text)+'</p></div>':"")+
  (ja?'<details class="intro-ja"'+(text?"":" open")+'><summary>日文介紹</summary><p lang="ja">'+esc(ja)+'</p></details>':"")+
  (m.w&&(m.i||m.j)?'<p class="credit">介紹摘自 '+wiki+'（有刪節）'+"，"+external("https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant","CC BY-SA 4.0")+'</p>':"");
 const ask=t=>'<p class="unknown">未收錄，'+external(google(p.query),t)+'</p>',visitable=!["dish","craft"].includes(p.kind)||p.coords;
 const site=p.site||(p.href&&!/wikidata\.org/.test(p.href)?p.href:"");
 const info='<ul class="info-list">'+
  infoRow("calendar","活動期間",p.kind==="event"?txt(p.dateText||[p.eventStart,p.eventEnd].filter(Boolean).join(" – ")):"")+
  (visitable?infoRow("clock","開放時間",txt(p.hours)||ask("到 Google 地圖看營業時間")):"")+
  infoRow("calendar","休息日",cleanFact(p.closed)!==cleanFact(p.hours)?txt(p.closed):"")+
  (visitable?infoRow("ticket","費用",txt(p.price)||(["temple","museum","castle","themepark","zoo","onsen"].includes(p.kind)?ask("到 Google 地圖查門票"):"")):"")+
  infoRow("pin","地址",txt(p.address)||(p.coords?txt([p.pref,locality(p)].filter(Boolean).join(" ")):""))+
  infoRow("shop","樓層",txt(p.floor))+infoRow("train","交通",txt(p.access)+(p.coords&&!p.stations&&!p.guide?'<div id="near-stations"><p class="muted">讀取附近車站…</p></div>':""))+
  infoRow("info","電話",p.tel?'<p><a href="tel:'+esc(String(p.tel).replace(/[^+\d]/g,""))+'">'+esc(p.tel)+'</a></p>':"")+
  infoRow("compass","網站",site?'<p>'+external(site,site.replace(/^https?:\/\/(www\.)?/,"").replace(/\/.*$/,""))+'</p>':"")+
  infoRow("check","無障礙",txt(m.a11y))+'</ul>'+
  '<p class="credit">'+(p.official?"資料："+(p.href?external(p.href,"官方頁面"):"官方開放資料")+"（擷取 "+esc(p.checked||"")+"）":p.hoursFrom==="osm"?"開放時間來自 OpenStreetMap 社群":"地點資料："+esc(p.source||"本站整理"))+"。出發前請再確認。</p>";
 const bg=(m.x||[]).length?'<h3>背景</h3><dl class="fact-list">'+m.x.map(([k,v])=>"<dt>"+esc(k)+"</dt><dd>"+esc(v)+"</dd>").join("")+"</dl>":"";
 const related=(p.related||[]).map(id=>C.placesById.get(id)).filter(Boolean);
 const links=(p.sources||[]).filter(([,u])=>u&&u!==site);
 return head+acts+(p.heritage?'<p class="muted">參訪前請核對各票區與開放公告。</p>':"")+about+(p.guide?eventTravelGuide(p):"")+info+FD.scoreBlock(p)+floorGuide(p)+stationPlan(p)+bg+
  (p.tabelog&&!p.floors?'<p>'+external(p.tabelog,"食べログ 店家頁","btn")+'</p>':"")+T.placeExtra(p)+
  (related.length?'<h3>同區可安排</h3>'+related.map(x=>nearCard(x)).join(""):"")+'<div id="near-links"></div>'+
  (p.story&&stories.has(p.story)?'<div class="detail-actions">'+button("story",p.story,"看相關商品與活動")+"</div>":"")+
  '<h3>更多</h3><div class="sources">'+external(google(p.query),"Google 地圖評論與照片")+links.map(([t,u])=>external(u,t)).join("")+(wiki&&!(m.i||m.j)?wiki:"")+'</div>';
}
function nearCard(x,d){
 const K=window.ATLAS_KINDS,has=!!P[x.photo];
 return '<button type="button" class="near-card" data-place="'+esc(x.id)+'" style="--k:'+K.color(x.kind)+'"><span class="pcard-img'+(has?"":" none")+'">'+(has?thumb(x.photo,x.title):icon(K.icon(x.kind)))+'</span><span><strong>'+esc(x.title)+'</strong><small>'+esc(C.labels[x.kind]||"地點")+(typeof d==="number"&&d<100?"・"+fmtDistance(d):"")+'</small></span></button>';
}
async function openPlace(id,makeFocus=true){
 const p=C.placesById.get(id);if(!p)return;
 const seq=++state.token;
 if(!p.more&&!p.shop&&!p.temp){G?.ensureDetails?.([p.pref]);G?.detailsReady?.(p.pref).then(()=>{if(p.more&&seq===state.token&&state.detail?.id===p.id)openPlace(p.id,false);});}
 if(p.coords&&makeFocus){markFocusedPlace(p);mapContext=p;}
 openPanel("place",p.id,labelP(p),placeBody(p));
 renderList();mapCard();
 if(p.coords&&makeFocus){skipAreaUntil=Date.now()+1500;requestAnimationFrame(()=>{geo?.resize();geo?.focus(p);});}
 if(!p.coords)return;
 if($("near-stations")) try {
  const stations=await window.ATLAS_MAP.localStations(p,5,4);
  if(seq!==state.token||state.detail?.id!==p.id)return;
  displayStations=stations;
  const small=p.approx?"距離根據區域圖釘估計。":"以下為直線距離，步行路線與出口可用 Google Maps 確認。";
  $("near-stations").innerHTML=stations.length?stations.slice(0,3).map((s,i)=>'<button type="button" class="sta" data-station="'+i+'"><strong>'+esc(s.name)+'駅</strong> '+(s.km<2.5?"走路約 "+Math.max(1,Math.round(s.km*1.3/.08))+" 分":fmtDistance(s.km))+'<small>'+esc(s.lines.join("、"))+'</small></button>').join("")+'<p class="credit">'+(p.approx?"位置為附近估計，":"")+"步行時間由直線距離推估。</p>":
   '<p class="muted">5 公里內沒有鐵路站，請查巴士或開車路線。</p>';
 }catch{
   if(seq===state.token&&$("near-stations"))$("near-stations").textContent="車站資料暫未載入，請使用 Google Maps 查看交通。";
 }
 if(seq!==state.token||!$("near-links"))return;
 const around=C.places.filter(x=>x.id!==p.id&&!p.related?.includes(x.id)&&x.coords&&x.kind!== "event").map(x=>[x,window.ATLAS_MAP.km(p.coords,x.coords)])
   .filter(([x,d])=>d>0.05&&d<2.5&&!x.temp).sort((a,b)=>(a[1]+.15)/(1+placeRank(a[0])*2+(a[0].photo?.6:0))-(b[1]+.15)/(1+placeRank(b[0])*2+(b[0].photo?.6:0))).slice(0,6);
 if(around.length)$("near-links").innerHTML="<h3>走路可到的附近景點</h3>"+around.map(([x,d])=>nearCard(x,d)).join("");
}
function openRoute(id){
 const r=routes.get(id);if(!r)return;
 const html=r.steps.map((s,i)=>'<article class="step"><small>'+esc(s.when)+'</small><h3>'+esc(s.title)+'</h3><p>'+esc(s.note)+'</p><div class="detail-actions">'+
 (s.place?button("place",s.place,"查看體驗與預約","btn","info"):"")+
 (s.map?button("view",s.map,"定位到地圖","btn","map"):"")+
 (s.query?external(google(s.query),"查看站點 ↗","btn"):"")+
 (s.query&&r.steps[i-1]?.query?external(direction(s.query,r.steps[i-1].query),"上一站到這裡 ↗","btn"):"")+"</div></article>").join("");
 openPanel("route",r.id,"旅行路線",cover(C.routesPhotos[r.id],true)+"<h2>"+esc(r.title)+"</h2><p>"+esc(r.subtitle)+
  "</p><p><strong>"+esc(r.period)+"</strong></p>"+html+r.notes.map(([h,b])=>"<h3>"+esc(h)+"</h3><p>"+esc(b)+"</p>").join("")+sourceLinks(r.links)+
  (r.story&&stories.has(r.story)?button("story",r.story,"餐點、商品與活動詳情"):""));
}
function openStory(id){
 const s=stories.get(id);if(!s)return;
 const photo=({odaiba:"odaiba",tokyo:"tokyo",kyoto:"bear-kyoto",hiroshima:"miyajima",hokkaido:"sapporo",osaka:"osaka",fuji:"fuji",
 "fuji-food":"fuji","tokyo-shop":"bear-tokyo","chiyoda-walk":"tokyo","localplush":"bear-kyoto"})[id];
 openPanel("story",id,"旅遊專題",cover(photo,true)+"<h2>"+esc(s.title)+"</h2><p>"+esc(s.period)+"</p>"+
 s.blocks.map(([h,b])=>"<h3>"+esc(h)+"</h3><p>"+esc(b)+"</p>").join("")+
 (s.photoRefs?.length?'<h3>官方圖片與商品原頁</h3><p>'+esc(s.photoRefs.slice(0,6).map(x=>x.caption).join("、"))+"</p>":"")+sourceLinks(s.links));
}
function openEvent(id){
 const e=events.get(id);if(!e)return;
 const fireworks=e.kind==="fireworks"&&({"katakai":"poi-katakai-0","konosu":"poi-konosu-0"})[e.map];
 if(fireworks){openPlace(fireworks);return;}
 openPanel("event",id,"日期・場次與報名","<h2>"+esc(e.title)+"</h2><p>"+esc(e.when)+"</p>"+T.eventExtra(e)+window.ATLAS_PLANNER.eventPicker(e)+sourceLinks(e.href?[["官方公告",e.href]]:[])+(e.story?button("story",e.story,"完整餐點與商品專題"):""));return;
 const v=byView.get(e.map);
 openPanel("event",id,"活動詳情",cover(C.photoAreas[e.map],false)+"<h2>"+esc(e.title)+"</h2><p>"+esc(e.when)+"</p>"+
   (v?'<p>'+esc(v.period)+'</p><div class="detail-actions">'+button("view",v.id,"看會場與車站","btn primary","map")+"</div>":"")+
   sourceLinks(e.href?[["活動官方公告",e.href]]:[]));
}
function openPhoto(id){
 const ph=P[id];if(!ph)return;
 $("photo-title").textContent=ph.label;$("photo-content").innerHTML=thumb(id,"","eager")+photoCredit(id);
 if(!$("photo-dialog").open)$("photo-dialog").showModal();
}
function filterNow({resetScroll=true}={}){
 state.limit=26;if(resetScroll)window.ATLAS_SHOPS?.resetLimit();renderList();if(resetScroll)$("results").scrollTop=0;
}
function wipe(){
 window.ATLAS_EVENTS?.reset();
 window.ATLAS_SHOPS?.reset();state.showAll=false;if(state.nav==="explore"){state.pref="";state.region="";$("region").value="";refreshPref();geo?.visit(null);skipAreaUntil=Date.now()+600;}
 resetExperienceFilters();T.reset();$("task-filters").innerHTML=T.filters(state.nav);state.q="";state.category="all";state.inArea=false;state.areaBounds=null;state.areaDirty=false;
 FD.reset();$("search").value="";state.osm=null;
 experienceDay=state.day;renderChips();filterNow();
}

function renderExperienceThemes(){
 $("experience-themes").innerHTML='<label>體驗主題<select id="experience-theme">'+CULTURE.themes.map(([key,label])=>option(key,label)).join("")+'</select></label>';
 $("experience-theme").value=experienceFilter.theme;
}

function renderExperienceDate(){
 const info=$("experience-date-info"),p=C.placesById.get(state.detail?.id);
 if(info&&p?.experience){
  const status=CULTURE.dateStatus(p.experience,experienceDay);
  info.className="experience-date-status "+status.tone;
  info.textContent=status.text;
  const input=$("detail-content").querySelector("[data-culture-day]");
  if(input)input.value=experienceDay;
 }
}
function resetExperienceFilters(){
 Object.assign(experienceFilter,experienceDefaults);experienceDay="";
 for(const key of ["mode","booking","language","duration","budget","day"])$("experience-"+key).value="";
 $("experience-options").open=false;
 renderExperienceThemes();
}
renderExperienceThemes();
for(const key of ["mode","booking","language","duration","budget"]){
 $("experience-"+key).addEventListener("change",e=>{experienceFilter[key]=e.target.value;filterNow();});
}
$("experience-day").addEventListener("change",e=>{
 experienceDay=CULTURE.checkedDay(e.target.value);
 renderExperienceDate();filterNow();
});

$("region").innerHTML=option("","所有地區")+A.regions.map(r=>option(r.key,r.name)).join("");
$("view").innerHTML=option("","全日本")+'<optgroup label="精選區域">'+Object.entries(C.viewShort).map(([id,label])=>option(id,label)).join("")+'</optgroup><optgroup label="都道府縣">'+A.prefs.map(p=>option("pref:"+p.name,p.name)).join("")+"</optgroup>";
refreshPref();renderChips();checkSaved();
geo=window.ATLAS_MAP.init({icon,esc,option,external,google,onPref:p=>{
 if(!["explore","experiences","saved"].includes(state.nav))switchNav("explore");
 state.region=p.region;state.pref=p.name;$("region").value=state.region;refreshPref();filterNow();geo?.center(p.center);
},onPlace:openPlace,onFailure:mapStatus,onAreaMove:refreshMapArea});
/* 已選大阪卻搜「京都 寺」：以搜尋字裡的縣市為準 */
function prefFromQuery(q){
 const named=q.trim().split(/\s+/).map(t=>A.prefs.find(p=>p.name===t||p.name+"都"===t||p.name+"府"===t||p.name+"縣"===t||p.name+"県"===t)?.name).find(Boolean);
 if(!named||!state.pref||named===state.pref)return;
 if(![...$("pref").options].some(o=>o.value===named)){state.region="";$("region").value="";refreshPref();}
 $("pref").value=named;$("pref").dispatchEvent(new Event("change",{bubbles:true}));
}
$("search").addEventListener("input",e=>{state.q=e.target.value;prefFromQuery(state.q);if(matchMedia("(max-width:820px)").matches)document.querySelectorAll(".browse-head details[open]").forEach(x=>x.open=false);filterNow();});
$("clear-search").addEventListener("click",()=>{$("search").value="";state.q="";filterNow();$("search").focus();});
$("region").addEventListener("change",e=>{state.region=e.target.value;state.pref="";refreshPref();filterNow();});
$("pref").addEventListener("change",e=>{state.pref=e.target.value;FD.dropArea();window.ATLAS_SHOPS?.resetScope();if(state.nav==="food"||state.nav==="calendar")$("task-filters").innerHTML=T.filters(state.nav);if(!state.pref&&state.nav==="explore"){state.inArea=false;state.areaBounds=null;geo?.visit(null);}filterNow();syncMapPref(state.pref);});
function renderTripScope(){
 const ds=window.ATLAS_PLANNER.days(state.tripStart,state.tripEnd),range=ds.length?state.tripStart+" 至 "+state.tripEnd+"・"+ds.length+" 天":"尚未設定完整旅行起訖";
 $("trip-summary").textContent=range+"・"+state.party+" 人";$("trip-length").textContent=range+"・"+(state.day?"目前看 "+state.day:"全程總覽");
 $("day").min=state.tripStart;$("day").max=state.tripEnd;$("trip-end").min=state.tripStart;persistScope();
}
function setActiveDay(value){
 const d=CULTURE.checkedDay(value);if(d&&state.tripStart&&state.tripEnd&&(d<state.tripStart||d>state.tripEnd)){notify("檢視日不在旅行範圍，請先調整起訖");$("day").value=state.day;return false;}
 state.day=d;experienceDay=d;$("day").value=d;renderTripScope();renderExperienceDate();filterNow();return true;
}
function setTripRange(start,end,party=state.party){
 if(!CULTURE.checkedDay(start)||!CULTURE.checkedDay(end)||end<start){notify("請設定有效的旅行起訖，結束不得早於開始");return false;}
 state.tripStart=start;state.tripEnd=end;state.party=Math.max(1,Math.min(20,Number(party)||1));state.day="";experienceDay="";$("trip-start").value=start;$("trip-end").value=end;$("party").value=state.party;$("day").value="";renderTripScope();filterNow();return true;
}
for(const id of ["trip-start","trip-end"]){$(id).addEventListener("change",()=>{const start=$("trip-start").value,end=$("trip-end").value;if(start&&end){setTripRange(start,end);}else{state.tripStart=start;state.tripEnd=end;renderTripScope();filterNow();}});}
$("trip-scope-details").open=false;$("sheet-backdrop").addEventListener("click",()=>closeDetail());
new ResizeObserver(()=>document.documentElement.style.setProperty("--scope-height",Math.ceil($("trip-scope").getBoundingClientRect().height)+"px")).observe($("trip-scope"));
$("day").value=state.day;$("party").value=state.party;$("trip-start").value=state.tripStart;$("trip-end").value=state.tripEnd;experienceDay=state.day;
$("day").addEventListener("change",e=>{setActiveDay(e.target.value);});
$("party").addEventListener("change",e=>{state.party=Math.max(1,Math.min(20,Math.floor(Number(e.target.value)||1)));e.target.value=state.party;renderTripScope();filterNow();if(state.detail?.type==="place")openPlace(state.detail.id,false);});
$("clear-scope").addEventListener("click",()=>{state.pref="";state.region="";state.day="";state.tripStart="";state.tripEnd="";state.party=1;experienceDay="";$("trip-start").value="";$("trip-end").value="";renderTripScope();$("day").value="";$("party").value=1;$("region").value="";refreshPref();wipe();});

$("toggle-map").addEventListener("click",()=>{const w=$("workspace");const on=w.dataset.map!=="on";w.dataset.map=on?"on":"off";$("toggle-map").setAttribute("aria-pressed",on);if(on&&matchMedia("(max-width:820px)").matches)setMode("map");geo?.resize();});
$("close-layers").addEventListener("click",()=>{$("layer-box").hidden=true;$("layers-button").setAttribute("aria-expanded","false");});
$("view").addEventListener("change",e=>{goView(e.target.value);mapCard();});
$("reset").addEventListener("click",wipe);
$("this-area").addEventListener("click",()=>{
 if(!geo)return;
 state.autoArea=!state.autoArea;try{localStorage.setItem("japan-atlas-autoarea",state.autoArea?"on":"off");}catch{}
 syncAreaButton();
 if(state.autoArea){if(!["explore","experiences","saved","food"].includes(state.nav))switchNav("explore");refreshMapArea();notify("清單會跟著地圖範圍更新");}
 else{state.inArea=false;state.areaBounds=null;filterNow();notify("清單改為顯示全部符合條件的地點");}
});
syncAreaButton();
$("sort").addEventListener("change",e=>{state.sort=e.target.value;filterNow();});


$("layers-button").addEventListener("click",()=>{
 $("layer-box").hidden=!$("layer-box").hidden;if(!$("layer-box").hidden&&matchMedia("(max-width:820px)").matches)geo?.map.panBy([0,120],{animate:false});$("layers-button").setAttribute("aria-expanded",!$("layer-box").hidden);
});
$("close-detail").addEventListener("click",()=>closeDetail());
$("close-photo").addEventListener("click",()=>$("photo-dialog").close());
$("photo-dialog").addEventListener("click",e=>{if(e.target===$("photo-dialog"))$("photo-dialog").close();});
$("about").addEventListener("click",()=>openPanel("about","about","資料來源",'<h2>資料與照片出處</h2><p>門市、活動與營業資料以官方公告為準。實景照片附作者與授權。區域實景用來辨認周邊，不代表店內或商品照片。</p><p>鐵路及站點來自國土交通省 N02。預設底圖為 OpenFreeMap（OpenStreetMap 資料），可在圖層切換地理院。景點介紹摘自維基百科（CC BY-SA 4.0），結構化資料來自 Wikidata（CC0），部分開放時間來自 OpenStreetMap（ODbL）。地點詳情有 Google Maps 導航，餐廳附可查核的食べログ店頁。</p>'+sourceLinks([
 ["San-X 拉拉熊官方店",A.sources["官方店完整資料"]],["RilaNowa 認證門市",A.sources["認證店官方名錄"]],
 ["實景照片", "https://commons.wikimedia.org/"],["日本國土地理院圖磚", "https://maps.gsi.go.jp/development/ichiran.html"],
 ["國土交通省 N02", "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html"],["縣界資料","https://github.com/dataofjapan/land"],
 ["OpenStreetMap", "https://www.openstreetmap.org/copyright"]
])));
document.addEventListener("click",e=>{
 const t=e.target.closest("button");if(!t)return;
 const d=t.dataset;
 if(d.travelPhase){
  $("detail-content").querySelectorAll("[data-travel-phase]").forEach(choice=>{
   const on=choice===t;
   choice.setAttribute("aria-pressed",on);
   $(choice.getAttribute("aria-controls")).hidden=!on;
  });
  return;
 }
 if(d.plannedStation!==undefined){
  const p=state.detail?.type==="place"&&C.placesById.get(state.detail.id);
  const s=p?.stations?.[Number(d.plannedStation)];if(!s)return;
  mapContext=p;
  if(matchMedia("(max-width:820px)").matches)closeDetail(false);
  setMode("map");requestAnimationFrame(()=>{geo?.resize();geo?.showStation(s);});return;
 }
 if(d.experienceTheme){experienceFilter.theme=d.experienceTheme;renderExperienceThemes();filterNow();return;}
 if(d.reviewFilter){
  $("detail-content").querySelectorAll("[data-review-group]").forEach(section=>{section.hidden=d.reviewFilter!=="all"&&section.dataset.reviewGroup!==d.reviewFilter;});
  $("detail-content").querySelectorAll("[data-review-filter]").forEach(b=>b.setAttribute("aria-pressed",b===t));return;
 }
 if(d.nav){switchNav(d.nav);return;}
 if(d.quickQ){state.q=d.quickQ;$("search").value=d.quickQ;filterNow();return;}
 if(d.showAll){if(d.showAll==="map"){mapContext=null;geo?.clearFocus();$("map-card").innerHTML="";}state.showAll=true;filterNow();if(d.showAll==="map")setMode("map");return;}
 if(d.homeCat){state.category=d.homeCat;renderChips();filterNow();return;}
 if(d.osmClear){state.osm=null;renderList();return;}
 if(d.setPref){FD.dropArea();state.pref=d.setPref;state.region="";refreshPref();filterNow();syncMapPref(d.setPref);return;}
 if(d.zoomOut){geo?.map.zoomOut(2);return;}
 if(d.areaOff){if(state.autoArea)$("this-area").click();return;}
 if(d.clearPref){FD.dropArea();state.pref="";state.region="";$("region").value="";refreshPref();filterNow();return;}
 if(d.osmSearch){runOsm(d.osmSearch);return;}
 if(d.geoSearch!==undefined){window.ATLAS_TRIP?.pickLocation({query:d.geoSearch,purpose:"place"});return;}
 if(d.mode){setMode(d.mode);return;}
 if(d.exploreTheme){state.category=state.category===d.exploreTheme?"all":d.exploreTheme;renderChips();filterNow();return;}
 if(d.category){state.category=d.category;renderChips();filterNow();return;}
 if(d.more){const scroll=$("results").scrollTop;state.limit+=24;renderList();$("results").scrollTop=scroll;return;}
 if(d.place){fromButton=t;openPlace(d.place);return;}
 if(d.route){fromButton=t;openRoute(d.route);return;}
 if(d.story){fromButton=t;openStory(d.story);return;}
 if(d.event){fromButton=t;openEvent(d.event);return;}
 if(d.photo){openPhoto(d.photo);return;}
 if(d.view){if(matchMedia("(max-width:820px)").matches)closeDetail(false);goView(d.view,true);mapCard();return;}
 if(d.showMap){const p=C.placesById.get(d.showMap);if(p){markFocusedPlace(p);mapContext=p;}if(matchMedia("(max-width:820px)").matches)closeDetail(false);setMode("map");requestAnimationFrame(()=>{geo?.resize();geo?.focus(p);});return;}
 if(d.station!==undefined){const s=displayStations[Number(d.station)];mapContext=C.placesById.get(state.detail?.id)||null;if(matchMedia("(max-width:820px)").matches)closeDetail(false);setMode("map");requestAnimationFrame(()=>{geo?.resize();geo?.showStation(s);});return;}
 if(d.fav){
  let id=d.fav;const tp=C.placesById.get(id);
  if(tp?.temp&&G){const c=G.addCustom({title:tp.title,coords:tp.coords,address:tp.address,pref:tp.pref,note:tp.note,source:tp.source||"OpenStreetMap",japanese:tp.japanese});c.hours=tp.hours;c.href=tp.href;G.saveCustom();id=c.id;}
  const added=!saved.has(id);if(added)saved.add(id);else saved.delete(id);
  checkSaved();renderList();if(t.closest(".detail-content")){t.innerHTML=icon("heart")+"<span>"+(added?"已收藏":"收藏")+"</span>";t.setAttribute("aria-pressed",added);}
  notify(added?"已加入收藏":"已移除收藏");return;
 }
 if(d.share){
  const url=new URL(location.pathname,location.origin);url.searchParams.set("place",d.share);
  navigator.clipboard.writeText(url.href).then(()=>notify("已複製地點連結")).catch(()=>notify("瀏覽器未允許複製連結"));return;
 }
});
document.addEventListener("change",e=>{
 if(e.target.id==="experience-theme"){experienceFilter.theme=e.target.value;filterNow();return;}
 if(!e.target.matches("[data-culture-day]"))return;
 experienceDay=CULTURE.checkedDay(e.target.value);
 setActiveDay(experienceDay);experienceDay=state.day;$("experience-day").value=experienceDay;
 renderExperienceDate();renderList();
});
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!$("photo-dialog").open)closeDetail();
 if(e.key==="/"&&!["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName)){e.preventDefault();setMode("list");$("search").focus();}
});
new ResizeObserver(()=>geo?.resize()).observe($("map-pane"));
T.init({state,clearSearch:()=>{state.q="";$("search").value="";},esc,button,external,matches,openPanel,openPlace,openEvent,facts,notify,direction,switchNav,setDay:setActiveDay,setTripRange,refresh:()=>{$("task-filters").innerHTML=T.filters(state.nav);renderList();},showTrip:items=>{geo?.clearFocus();mapContext=null;$("map-card").innerHTML="";setMode("map");$("workspace").dataset.map="on";requestAnimationFrame(()=>{geo?.resize();geo?.showTrip(items);});}});
async function runOsm(key){
 const cat=G?.OSM_CATS.find(c=>c.key===key);if(!cat||!geo)return;
 if(geo.zoom<12.5){notify("請先把地圖放大到街區（約 1–3 公里範圍）再搜尋");setMode("map");if(state.pref&&prefs.get(state.pref))geo.center(prefs.get(state.pref).center);return;}
 const b=geo.bounds();state.osm={label:"地圖範圍內的"+cat.label,items:[],loading:true};renderList();
 try{const items=await G.osmSearch(cat,[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()]);G.registerTemp(items);state.osm={label:"地圖範圍內的"+cat.label,items};}
 catch{state.osm={label:cat.label,items:[],error:"OpenStreetMap 搜尋暫時無法使用，請稍後再試或改用 Google Maps。"};}
 renderList();
}
window.ATLAS_APP={state,renderList,filterNow,openPlace,openPanel,facts,matches,eventVisible,storyVisible,closeDetail,notify,esc,button,icon,external,direction,google,switchNav,setMode,setTripRange,setActiveDay,refreshPref,get geo(){return geo;},prefs,saved,checkSaved};
Object.assign(window.ATLAS_APP,{google,
 usable:()=>$("workspace").dataset.shops!=="on"&&$("workspace").dataset.home!=="on"&&(!!state.q||["explore","experiences","saved","food"].includes(state.nav)),
 pool:()=>C.places.filter(p=>baseMatches(p,{ignoreFilter:true})&&(!state.q||textMatch(state.q,primaryText(p)))),
 setPlace:(region,pref)=>{FD.dropArea();state.region=region;state.pref=pref;refreshPref();$("region").value=region;if(!pref){state.inArea=false;state.areaBounds=null;state.showAll=true;skipAreaUntil=Date.now()+900;geo?.visit(null);}filterNow();if(pref)syncMapPref(pref);}});
/* 選了市區或車站：地圖移到符合的地點 */
window.ATLAS_APP.fitFiltered=()=>{const c=C.places.filter(p=>baseMatches(p,{ignoreArea:true})&&p.coords&&!p.approx).map(p=>p.coords);if(c.length&&geo?.map._loaded){skipAreaUntil=Date.now()+900;geo.map.fitBounds(c,{maxZoom:15,padding:[50,50],animate:false});}};
FD.init(window.ATLAS_APP);
window.ATLAS_GPLACES?.init(window.ATLAS_APP);
window.ATLAS_EVENTS?.init(window.ATLAS_APP);
Object.assign(window.ATLAS_APP,{placeCard,setPref:n=>{state.pref=n;state.region="";refreshPref();persistScope();syncMapPref(n);},refreshShops:reset=>{if(state.nav==="food"){const open=$("task-filters").querySelector("details")?.open&&!reset;$("task-filters").innerHTML=T.filters("food");if(open)$("task-filters").querySelector("details")?.setAttribute("open","");}renderList();if(reset)$("results").scrollTop=0;}});
window.ATLAS_SHOPS?.init(window.ATLAS_APP);
const requested=new URLSearchParams(location.search);
goView(requested.get("view")||"");
if(state.pref&&!requested.get("view")&&!requested.get("place"))syncMapPref(state.pref);
$("chips-more").addEventListener("click",()=>{const on=$("kind-bar").classList.toggle("open");$("chips-more").setAttribute("aria-expanded",on);$("chips-more").textContent=on?"收合":"更多";});
$("results").addEventListener("mouseover",e=>geo?.hover(e.target.closest("[data-hover]")?.dataset.hover));
$("results").addEventListener("mouseleave",()=>geo?.hover(null));
document.addEventListener("error",e=>{const t=e.target;if(t.tagName==="IMG"&&t.dataset.alt){t.src=t.dataset.alt;delete t.dataset.alt;}},true);

if(sectionNames[requested.get("tab")])switchNav(requested.get("tab"));
if(requested.get("product"))T.product(requested.get("product"));
renderTripScope();renderList();mapCard();
/* 四市官方點位延遲載入：首頁畫好、瀏覽器閒置時才分市抓取，載完重畫清單 */
const wantPlace=requested.get("place")||"",needCity=/^(o[ce]|nt)-/.test(wantPlace)&&!C.placesById.has(wantPlace);
function cityReady(n){if(n){renderList();checkSaved();}}
if(needCity)G?.loadCity().then(n=>{cityReady(n);openPlace(wantPlace);});
else{if(requested.has("place"))openPlace(wantPlace);if(G?.loadCity)(window.requestIdleCallback||(f=>setTimeout(f,300)))(()=>G.loadCity().then(cityReady),{timeout:3000});}
})();



