/* Google 評分推薦：Places API (New) 的 Maps JavaScript 版。
 * - 金鑰：assets/config.js 的 ATLAS_CONFIG.googleMapsKey（請在 Google Cloud 設 HTTP referrer 限制），或使用者在「設定金鑰」自填（只存在此瀏覽器）。
 * - 結果只在記憶體，不寫入 localStorage（Google 條款限制快取）。
 * - Google 資料只列在清單與詳情（附 Google 嵌入地圖），不畫到 Leaflet 底圖上（Places 政策：上地圖須為 Google 地圖）。
 * - 雷達圖：以 Google 回傳的最多 5 則評論做關鍵字面向分析，屬參考值。
 */
(() => {
"use strict";
const KEY_STORE = "japan-atlas-gmaps-key";
const FOOD_WORDS = /壽司|寿司|鮨|すし|sushi|拉麵|拉面|ラーメン|ramen|燒肉|焼肉|yakiniku|烤肉|天婦羅|天ぷら|天丼|tempura|豬排|豚カツ|とんかつ|炸豬排|tonkatsu|烏龍麵|うどん|udon|蕎麥|そば|soba|居酒屋|izakaya|咖啡|カフェ|喫茶|cafe|coffee|甜點|スイーツ|鰻|うなぎ|和牛|牛排|ステーキ|章魚燒|たこ焼|大阪燒|お好み焼|串炸|串カツ|串揚|燒鳥|焼き鳥|焼鳥|海鮮|丼|蟹|かに|河豚|ふぐ|涮涮鍋|しゃぶ|壽喜燒|すき焼|咖哩|カレー|餃子|定食|懷石|会席|懐石|割烹|料亭|餐廳|美食|restaurant|ramen|bakery|麵包|パン/i;
const PRICE_LEVEL = {FREE:["免費",0],INEXPENSIVE:["¥",1],MODERATE:["¥¥",2],EXPENSIVE:["¥¥¥",3],VERY_EXPENSIVE:["¥¥¥¥",4]};
const LIST_FIELDS = ["id","displayName","location","rating","userRatingCount","priceLevel","priceRange","photos","formattedAddress","googleMapsURI","primaryType","primaryTypeDisplayName","businessStatus"];
const DETAIL_FIELDS = ["reviews","editorialSummary","regularOpeningHours","nationalPhoneNumber","websiteURI"];
/* 面向詞庫：中文（Google 翻譯後文字）、日文、英文。命中正向 +，負向 −。 */
const ASPECTS = [
 {key:"taste",label:"美味",pos:/好吃|美味|新鮮|鮮甜|入口即化|驚艷|讚|おいし|美味し|うまい|旨い|新鮮|絶品|delicious|tasty|fresh|amazing food|excellent food/i,neg:/難吃|不新鮮|普通的味|味道普通|太鹹|腥|まずい|微妙|生臭|bland|not fresh|tasteless|mediocre/i,mention:/味|好吃|難吃|口味|新鮮|鮮|おいし|まずい|味|taste|flavou?r|fresh|delicious/i},
 {key:"service",label:"服務",pos:/親切|熱情|服務好|服務很好|貼心|友善|禮貌|親切|丁寧|感じが良|おもてなし|friendly|kind|attentive|great service|welcoming/i,neg:/態度差|服務差|不耐煩|冷淡|無禮|不友善|態度が悪|無愛想|不親切|rude|unfriendly|slow service|bad service|impolite/i,mention:/服務|店員|師傅|老闆|態度|接待|店員|大将|接客|サービス|service|staff|chef|waiter/i},
 {key:"portion",label:"份量",pos:/份量多|份量足|很飽|大份|吃飽|ボリューム|大盛|満腹|たっぷり|generous|large portion|filling|big portion/i,neg:/份量少|太少|吃不飽|量少|少なめ|量が少|物足り|small portion|tiny|not enough/i,mention:/份量|分量|量|飽|ボリューム|量|portion|filling/i},
 {key:"value",label:"CP值",pos:/便宜|划算|CP值高|性價比高|物超所值|超值|コスパ|安い|お得|リーズナブル|cheap|good value|reasonable|affordable|worth/i,neg:/太貴|偏貴|不值|CP值低|盤子|高い|割高|overpriced|expensive|not worth/i,mention:/價|CP|貴|便宜|値段|価格|コスパ|price|value|expensive|cheap/i},
 {key:"ambience",label:"環境",pos:/乾淨|舒服|氣氛好|環境好|漂亮|雰囲気|清潔|落ち着|綺麗|きれい|cozy|clean|nice atmosphere|beautiful|ambien/i,neg:/髒|擁擠|吵|狹窄|很擠|汚い|狭い|うるさい|dirty|noisy|crowded|cramped/i,mention:/環境|氣氛|裝潢|座位|乾淨|雰囲気|店内|席|atmosphere|ambien|decor|clean|seat/i},
 {key:"wait",label:"等候",pos:/不用等|馬上入座|很快|上菜快|すぐ入|待たず|提供が早|no wait|quick|fast|seated immediately/i,neg:/排很久|等很久|排隊|上菜慢|久等|行列|待たされ|並ん|long wait|queue|waited|slow/i,mention:/等|排隊|上菜|入座|待|行列|並|wait|queue|line|fast|slow/i}
];
const U=window.ATLAS_GUSAGE;
let api=null,loading=null,lib=null,authError="";
const state={q:"",status:"idle",error:"",items:[],sort:"score",areaLabel:"",byId:new Map(),compare:[]};

const esc=v=>api.esc(v);
const getKey=()=>{try{return localStorage.getItem(KEY_STORE)||window.ATLAS_CONFIG?.googleMapsKey||"";}catch{return window.ATLAS_CONFIG?.googleMapsKey||"";}};
const isFood=q=>FOOD_WORDS.test(String(q||""));
window.gm_authFailure=()=>{authError="Google 拒絕這把金鑰：請確認已啟用「Places API (New)」與「Maps JavaScript API」，且 HTTP referrer 限制包含目前網址（"+location.origin+"/*）。";state.status="error";state.error=authError;api?.renderList();};

function load(){
 const key=getKey();if(!key)return Promise.reject(Error("nokey"));
 if(lib)return Promise.resolve(lib);
 if(!loading)loading=new Promise((resolve,reject)=>{
  window.__atlasGmapsReady=()=>resolve();
  const s=document.createElement("script");
  s.src="https://maps.googleapis.com/maps/api/js?key="+encodeURIComponent(key)+"&v=weekly&language=zh-TW&region=JP&loading=async&callback=__atlasGmapsReady";
  s.async=true;s.onerror=()=>{loading=null;reject(Error("Google Maps 程式庫載入失敗（網路或擴充功能阻擋）"));};
  document.head.append(s);
 }).then(()=>google.maps.importLibrary("places")).then(l=>(lib=l));
 return loading;
}
const price=p=>{
 const r=p.priceRange,s=r?.startPrice?.units,e=r?.endPrice?.units;
 if(s!=null||e!=null)return {text:"¥"+Number(s||0).toLocaleString("ja-JP")+(e?"–¥"+Number(e).toLocaleString("ja-JP"):" 起"),low:Number(s||e||0),level:null};
 const lv=PRICE_LEVEL[p.priceLevel];return lv?{text:lv[0],low:null,level:lv[1]}:{text:"價位未提供",low:null,level:null};
};
/* 貝氏加權：評論數少的高分店不會輕易排到第一 */
function weighted(list){
 const rated=list.filter(x=>x.rating);const C=rated.length?Math.min(3.8,rated.reduce((a,x)=>a+x.rating,0)/rated.length):3.8,m=200;
 for(const x of list)x.score=x.rating?(x.count/(x.count+m))*x.rating+(m/(x.count+m))*C:0;
}
function plain(p,origin){
 const loc=p.location?[p.location.lat(),p.location.lng()]:null;
 const paused=!!p.photos?.length&&!U.allow("photo"),photo=paused?null:p.photos?.[0];
 return {id:p.id,name:p.displayName||"",rating:p.rating||0,count:p.userRatingCount||0,price:price(p),address:p.formattedAddress||"",url:p.googleMapsURI||"https://www.google.com/maps/search/?api=1&query_place_id="+encodeURIComponent(p.id)+"&query="+encodeURIComponent(p.displayName||""),
  type:p.primaryType||"",typeLabel:p.primaryTypeDisplayName||"",closed:p.businessStatus&&p.businessStatus!=="OPERATIONAL",coords:loc,noPhoto:paused?"照片已暫停":"無照片",
  km:loc&&origin?window.ATLAS_MAP.km(origin,loc):null,
  photo:photo?{src:photo.getURI({maxWidth:480,maxHeight:360}),by:(photo.authorAttributions||[]).map(a=>({name:a.displayName,uri:a.uri}))}:null,place:p};
}
function areaRequest(){
 const g=api.geo;if(!g)return {};
 const b=g.bounds(),zoom=g.zoom;
 const box={north:b.getNorth(),south:b.getSouth(),east:b.getEast(),west:b.getWest()};
 const c=g.map.getCenter();
 return zoom>=11?{locationRestriction:box,label:"目前地圖範圍",origin:[c.lat,c.lng]}:{locationBias:box,label:(api.state.pref||"地圖附近")+"（地圖拉遠，以附近為優先）",origin:[c.lat,c.lng]};
}
const failText=(e,head)=>{const m=String(e?.message||e);return m==="gu-limit"?"本月免費額度已到上限，這項查詢已暫停。":/RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|quota/i.test(m)?"已達 Google Cloud 設定的用量上限，請明天再試。":head+m;};
async function search(q){
 state.q=q;state.status="loading";state.error="";state.items=[];state.compare=[];api.renderList();
 try{
  U.need("search");const L=await load();const area=areaRequest();
  const {places}=await L.Place.searchByText({textQuery:q+(api.state.pref&&!q.includes(api.state.pref)?" "+api.state.pref:""),fields:LIST_FIELDS,maxResultCount:20,language:"zh-TW",region:"jp",...(area.locationRestriction?{locationRestriction:area.locationRestriction}:{}),...(area.locationBias?{locationBias:area.locationBias}:{})});
  U.add("search");
  state.items=(places||[]).map(p=>plain(p,area.origin));weighted(state.items);state.areaLabel=area.label;
  state.items.forEach(x=>state.byId.set(x.id,x));
  state.status=state.items.length?"done":"empty";
 }catch(e){
  state.status="error";
  state.error=e.message==="nokey"?"尚未設定 Google 金鑰。":authError||failText(e,"Google 搜尋失敗：");
 }
 api.renderList();
}
const sorters={score:(a,b)=>b.score-a.score,rating:(a,b)=>b.rating-a.rating||b.count-a.count,count:(a,b)=>b.count-a.count,price:(a,b)=>(a.price.low??(a.price.level??9)*3000)-(b.price.low??(b.price.level??9)*3000),distance:(a,b)=>(a.km??99)-(b.km??99)};
const stars=r=>r?'<span class="gp-stars" aria-label="Google 評分 '+r.toFixed(1)+'">★ '+r.toFixed(1)+'</span>':'<span class="gp-stars none">尚無評分</span>';
const fmtKm=k=>k==null?"":k<1?Math.round(k*1000)+" m":k.toFixed(1)+" km";
const credit=by=>by?.length?'<span class="gp-credit">照片：'+by.map(a=>a.uri?api.external(a.uri,a.name):esc(a.name)).join("、")+'</span>':"";
function why(x,list){
 const rank=list.slice().sort(sorters.rating).indexOf(x)+1,cnt=list.slice().sort(sorters.count).indexOf(x)+1;
 return "加權分數第 1（星等 "+x.rating.toFixed(1)+"・"+x.count.toLocaleString()+" 則評論；星等排第 "+rank+"、評論數排第 "+cnt+"）";
}
function card(x,i){
 return '<article class="gp-card'+(x.closed?" gp-closed":"")+'"><button type="button" class="gp-thumb" data-gp-open="'+esc(x.id)+'" aria-label="看 '+esc(x.name)+' 詳情">'+(x.photo?'<img data-gp-photo src="'+esc(x.photo.src)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span>'+x.noPhoto+'</span>')+'<b>'+(i+1)+'</b></button>'+
  '<button type="button" class="gp-body" data-gp-open="'+esc(x.id)+'"><h3>'+esc(x.name)+'</h3><p class="gp-line">'+stars(x.rating)+'<span>'+x.count.toLocaleString()+' 則</span><span class="gp-price">'+esc(x.price.text)+'</span>'+(x.km!=null?'<span>'+fmtKm(x.km)+'</span>':"")+'</p><p class="gp-sub">'+esc(x.typeLabel||"")+(x.closed?"・暫停或已歇業":"")+'</p></button></article>';
}
function keyForm(inGuide){
 return '<div class="gp-key"><strong>啟用 Google 評分推薦</strong><p>需要你自己的 Google 金鑰，只存在這個瀏覽器。</p><label>金鑰<input class="gp-key-input" type="password" autocomplete="off" placeholder="AIza…"></label><div class="detail-actions">'+api.button("gp-save-key","1","儲存並使用","btn primary")+(inGuide?"":api.button("gp-guide","1","怎麼申請金鑰","btn"))+'</div><p class="gp-msg" role="status" hidden></p></div>';
}
/* 給 app.js renderList 插入清單最上方 */
function block(q){
 if(!q||!isFood(q))return "";
 const head='<section class="gp-block" aria-label="Google 評分推薦"><div class="gp-head"><strong>Google 評分推薦</strong><span class="gp-attr">資料來源：Google Maps</span>'+(getKey()?U.chip():"")+'</div>';
 if(!getKey())return head+keyForm()+'</section>';
 if(state.q!==q||state.status==="idle")return head+'<p class="gp-hint">依星等與評論數加權，從'+(api.geo&&api.geo.zoom>=11?"目前地圖範圍":"地圖附近")+'找出最推薦的「'+esc(q)+'」，並附照片、價位、雷達圖與鄰近同類店比較。</p><div class="detail-actions">'+api.button("gp-search",q,"用 Google 找評分最高的「"+q+"」","btn primary","star")+'</div></section>';
 if(state.status==="loading")return head+'<p class="gp-hint">Google 搜尋中…</p></section>';
 if(state.status==="error")return head+'<p class="plan-warning">'+esc(state.error)+'</p>'+(getKey()?'<div class="detail-actions">'+api.button("gp-search",q,"再試一次","btn")+api.button("gp-reset-key","1","更換金鑰","btn")+'</div>':keyForm())+'</section>';
 if(state.status==="empty")return head+'<p class="gp-hint">這個範圍 Google 沒有找到「'+esc(q)+'」，把地圖拉遠或移動後再搜尋。</p>'+api.button("gp-search",q,"在新範圍重新搜尋","btn")+'</section>';
 const list=state.items.slice().sort(sorters[state.sort]);const best=state.items.slice().sort(sorters.score)[0];
 const sortBar='<label class="gp-sort">排序<select id="gp-sort">'+[["score","綜合推薦（星等×評論數）"],["rating","星等高"],["count","評論多"],["price","價位低"],["distance","離地圖中心近"]].map(([v,l])=>'<option value="'+v+'"'+(state.sort===v?" selected":"")+'>'+l+'</option>').join("")+'</select></label>';
 return head+'<article class="gp-best"><div class="gp-best-tag">最佳推薦</div><button type="button" class="gp-best-main" data-gp-open="'+esc(best.id)+'">'+(best.photo?'<img data-gp-photo src="'+esc(best.photo.src)+'" alt="" referrerpolicy="no-referrer">':"")+'<div><h3>'+esc(best.name)+'</h3><p class="gp-line">'+stars(best.rating)+'<span>'+best.count.toLocaleString()+' 則評論</span><span class="gp-price">'+esc(best.price.text)+'</span></p><p class="gp-why">'+esc(why(best,state.items))+'</p></div></button>'+credit(best.photo?.by)+'<div class="detail-actions">'+api.button("gp-open",best.id,"看評論雷達與鄰近比較","btn primary")+api.external(best.url,"在 Google Maps 開啟","btn")+'</div></article>'+
  '<div class="gp-toolbar"><span>'+esc(state.areaLabel)+'・'+state.items.length+' 間（Google 每次最多 20 間）</span>'+sortBar+'</div><div class="gp-list">'+list.map(card).join("")+'</div><div class="detail-actions">'+api.button("gp-search",q,"移動地圖後重新搜尋","btn")+'</div></section>';
}

/* ---------- 雷達圖 ---------- */
function analyse(x){
 const reviews=x.reviews||[];
 return ASPECTS.map(a=>{
  let sum=0,n=0;
  for(const r of reviews){
   const t=(r.text||"")+" "+(r.originalText||"");
   if(!a.mention.test(t))continue;
   let s=r.rating||x.rating||3;
   if(a.pos.test(t))s+=.6;if(a.neg.test(t))s-=1.2;
   sum+=Math.max(1,Math.min(5,s));n++;
  }
  return {key:a.key,label:a.label,score:n?sum/n:(x.rating||0),n,guess:!n};
 });
}
function radar(series){
 const W=300,H=270,cx=150,cy=140,R=95,N=ASPECTS.length,pt=(i,v)=>{const ang=-Math.PI/2+i*2*Math.PI/N;return [cx+Math.cos(ang)*R*v/5,cy+Math.sin(ang)*R*v/5];};
 const colors=["#245343","#b0603a","#5a6fb0","#8f599e"];
 let svg='<svg class="gp-radar" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="評論面向雷達圖">';
 for(const lv of [1,2,3,4,5])svg+='<polygon points="'+ASPECTS.map((_,i)=>pt(i,lv).join(",")).join(" ")+'" fill="none" stroke="#d5ddd6" stroke-width="1"/>';
 ASPECTS.forEach((a,i)=>{const [x,y]=pt(i,5),[lx,ly]=pt(i,6.1);svg+='<line x1="'+cx+'" y1="'+cy+'" x2="'+x+'" y2="'+y+'" stroke="#d5ddd6"/><text x="'+lx+'" y="'+(ly+4)+'" text-anchor="middle" font-size="12" fill="#33463c">'+a.label+'</text>';});
 series.forEach((s,k)=>{const c=colors[k%colors.length];svg+='<polygon points="'+s.values.map((v,i)=>pt(i,v.score).join(",")).join(" ")+'" fill="'+c+'" fill-opacity="'+(k?0.08:0.22)+'" stroke="'+c+'" stroke-width="2"'+(k?' stroke-dasharray="5 4"':"")+'/>';
  if(!k)s.values.forEach((v,i)=>{const [x,y]=pt(i,v.score);svg+='<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="'+(v.guess?"#fff":c)+'" stroke="'+c+'" stroke-width="1.5"/>';});});
 svg+='</svg>';
 const legend=series.length>1?'<p class="gp-legend">'+series.map((s,k)=>'<span><i style="background:'+colors[k%colors.length]+'"></i>'+esc(s.name)+'</span>').join("")+'</p>':"";
 return svg+legend;
}
function aspectTable(values){
 return '<table class="gp-aspects"><thead><tr><th>面向</th><th>分數</th><th>依據</th></tr></thead><tbody>'+values.map(v=>'<tr><th>'+v.label+'</th><td>'+v.score.toFixed(1)+'</td><td>'+(v.guess?"評論未提及，以總星等代入":v.n+" 則評論提及")+'</td></tr>').join("")+'</tbody></table>';
}

/* ---------- 詳情 ---------- */
async function ensureDetail(x){
 if(x.reviews)return x;
 U.need("detail");
 await x.place.fetchFields({fields:DETAIL_FIELDS});U.add("detail");
 const p=x.place;
 x.reviews=(p.reviews||[]).map(r=>({rating:r.rating,text:r.text||"",originalText:r.originalText||"",when:r.relativePublishTimeDescription||"",author:r.authorAttribution?.displayName||"",authorUri:r.authorAttribution?.uri||""}));
 x.summary=p.editorialSummary||"";x.hours=p.regularOpeningHours?.weekdayDescriptions||[];x.phone=p.nationalPhoneNumber||"";x.site=p.websiteURI||"";
 x.photosPaused=!!p.photos?.length&&!U.allow("photo");x.photos=(x.photosPaused?[]:p.photos||[]).slice(0,6).map(ph=>({src:ph.getURI({maxWidth:640,maxHeight:480}),by:(ph.authorAttributions||[]).map(a=>({name:a.displayName,uri:a.uri}))}));
 return x;
}
async function nearby(x){
 if(x.near)return x.near;
 U.need("nearby");const L=await load();
 const type=/restaurant|cafe|bar|bakery|shop|food/.test(x.type)?x.type:"restaurant";
 const {places}=await L.Place.searchNearby({fields:LIST_FIELDS,locationRestriction:{center:{lat:x.coords[0],lng:x.coords[1]},radius:800},includedPrimaryTypes:[type],maxResultCount:10,rankPreference:L.SearchNearbyRankPreference.POPULARITY,language:"zh-TW",region:"jp"});
 U.add("nearby");
 const list=(places||[]).map(p=>plain(p,x.coords));if(!list.some(y=>y.id===x.id))list.push({...x,km:0});
 weighted(list);list.forEach(y=>{if(!state.byId.has(y.id))state.byId.set(y.id,y);});
 x.near=list.sort(sorters.score);return x.near;
}
function compareTable(x,list){
 return '<div class="table-scroll"><table class="gp-compare"><caption>800 m 內同類店（'+esc(x.typeLabel||"餐廳")+'）・依綜合推薦排序</caption><thead><tr><th>#</th><th>店名</th><th>星等</th><th>評論</th><th>價位</th><th>距離</th><th></th></tr></thead><tbody>'+
  list.map((y,i)=>'<tr'+(y.id===x.id?' class="gp-self"':"")+'><td>'+(i+1)+'</td><td>'+(y.id===x.id?esc(y.name)+'（本店）':api.button("gp-open",y.id,y.name,"linkish"))+'</td><td>'+(y.rating?y.rating.toFixed(1):"–")+'</td><td>'+y.count.toLocaleString()+'</td><td>'+esc(y.price.text)+'</td><td>'+fmtKm(y.km)+'</td><td>'+(y.id===x.id?"":'<label class="gp-pick"><input type="checkbox" data-gp-compare="'+esc(y.id)+'"'+(state.compare.includes(y.id)?" checked":"")+'>疊圖</label>')+'</td></tr>').join("")+'</tbody></table></div>';
}
function embed(x){
 return '<iframe class="gp-map" title="'+esc(x.name)+' Google 地圖" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps/embed/v1/place?key='+encodeURIComponent(getKey())+'&q=place_id:'+encodeURIComponent(x.id)+'&language=zh-TW"></iframe>';
}
let openSeq=0;
async function open(id){
 const x=state.byId.get(id);if(!x)return;
 const seq=++openSeq;
 api.openPanel("gplace",id,"Google 評分・"+(x.typeLabel||"餐廳"),'<h2>'+esc(x.name)+'</h2><p class="gp-line">'+stars(x.rating)+'<span>'+x.count.toLocaleString()+' 則評論</span><span class="gp-price">'+esc(x.price.text)+'</span></p><p class="gp-hint">讀取評論、照片與鄰近店家…</p>');
 try{await ensureDetail(x);}catch(e){if(seq===openSeq)document.getElementById("detail-content").insertAdjacentHTML("beforeend",'<p class="plan-warning">'+esc(failText(e,"詳情讀取失敗："))+'</p>');return;}
 if(seq!==openSeq)return;
 x.aspects=analyse(x);
 render(x);
 try{await nearby(x);}catch(e){x.nearError=failText(e,"鄰近店家讀取失敗：");}
 if(seq===openSeq)render(x);
}
async function render(x){
 const series=[{name:x.name,values:x.aspects}];
 for(const id of state.compare){const y=state.byId.get(id);if(y?.aspects)series.push({name:y.name,values:y.aspects});}
 const gallery=x.photos?.length?'<div class="gp-gallery">'+x.photos.map(ph=>'<figure><img data-gp-photo src="'+esc(ph.src)+'" alt="" loading="lazy" referrerpolicy="no-referrer"><figcaption>'+credit(ph.by)+'</figcaption></figure>').join("")+'</div>':'<p class="gp-hint">'+(x.photosPaused?"本月照片額度已到上限，照片已暫停。":"Google 沒有提供這家店的照片。")+'</p>';
 const reviews=x.reviews.length?x.reviews.map(r=>'<article class="gp-review"><p class="gp-line">'+stars(r.rating)+'<span>'+esc(r.when)+'</span><span>'+(r.authorUri?api.external(r.authorUri,r.author):esc(r.author))+'</span></p><p>'+esc(r.text||r.originalText)+'</p></article>').join(""):'<p class="gp-hint">Google 沒有回傳評論。</p>';
 const html='<h2>'+esc(x.name)+'</h2><p class="gp-line">'+stars(x.rating)+'<span>'+x.count.toLocaleString()+' 則評論</span><span class="gp-price">'+esc(x.price.text)+'</span>'+(x.closed?'<span class="plan-warning">暫停或已歇業</span>':"")+'</p>'+(x.summary?'<p>'+esc(x.summary)+'</p>':"")+gallery+
  '<section class="task-section"><h3>評論面向雷達圖</h3>'+radar(series)+aspectTable(x.aspects)+'<p class="gp-hint">依 Google 回傳的最多 5 則評論做關鍵字分析，樣本少，僅供參考；空心點表示評論未提及該面向。勾選下方比較表可疊上其他店。</p></section>'+
  '<section class="task-section"><h3>鄰近同類店比較</h3>'+(x.near?compareTable(x,x.near):x.nearError?'<p class="plan-warning">'+esc(x.nearError)+'</p>':'<p class="gp-hint">讀取中…</p>')+'</section>'+
  '<section class="task-section"><h3>位置</h3>'+embed(x)+api.facts([["地址",x.address],["電話",x.phone],["營業時間",x.hours.join("；")]])+'<div class="detail-actions">'+api.external(x.url,"在 Google Maps 開啟","btn primary")+api.external(api.direction(x.name+" "+x.address),"Google Maps 路線","btn")+(x.site?api.external(x.site,"店家網站","btn"):"")+api.external("https://tabelog.com/rstLst/?sw="+encodeURIComponent(x.name),"到食べログ查","btn")+'</div></section>'+
  '<section class="task-section"><h3>Google 評論（最多 5 則）</h3>'+reviews+'</section><p class="gp-attr">資料來源：Google Maps。評分與評論即時讀取，不在本站保存。</p>';
 if(state.detailId!==x.id)state.detailId=x.id;
 const box=document.getElementById("detail-content");if(api.state.detail?.id===x.id)box.innerHTML=html;
}
async function toggleCompare(id,on){
 const base=state.byId.get(api.state.detail?.id);
 state.compare=on?[...new Set([...state.compare,id])].slice(-3):state.compare.filter(x=>x!==id);
 const y=state.byId.get(id);
 if(on&&y&&!y.aspects){try{await ensureDetail(y);y.aspects=analyse(y);}catch{api.notify("讀不到該店評論，無法疊圖");state.compare=state.compare.filter(x=>x!==id);}}
 if(base)render(base);
}

function init(a){
 api=a;U.init(a);
 document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.gpSearch!==undefined){search(d.gpSearch);return;}
  if(d.gpOpen){open(d.gpOpen);return;}
  if(d.gpLookup){const p=window.ATLAS_CATALOG.placesById.get(d.gpLookup);if(p)lookup(p);return;}
  if(d.gpSaveKey!==undefined){const box=t.closest(".gp-key"),v=box?.querySelector("input")?.value.trim();if(!/^AIza[\w-]{20,}$/.test(v||"")){const m=box?.querySelector(".gp-msg");if(m){m.hidden=false;m.textContent="金鑰格式不像 Google API key：應為 AIza 開頭，請確認有複製完整。";}return;}try{localStorage.setItem(KEY_STORE,v);}catch{}lib=null;loading=null;authError="";state.status="idle";api.notify("已儲存金鑰（只在此瀏覽器）");api.renderList();U.refresh();return;}
  if(d.gpResetKey!==undefined){try{localStorage.removeItem(KEY_STORE);}catch{}state.status="idle";authError="";api.notify("已清除此瀏覽器的金鑰；重新整理頁面後生效");api.renderList();U.refresh();return;}
 });
 document.addEventListener("change",e=>{
  if(e.target.id==="gp-sort"){state.sort=e.target.value;api.renderList();return;}
  if(e.target.dataset.gpCompare){toggleCompare(e.target.dataset.gpCompare,e.target.checked);}
 });
}
/* 由店家庫的店名＋座標找到 Google 上的同一家店，開啟評分詳情 */
async function lookup(p){
 api.notify("Google 查詢中…");
 try{
  U.need("search");const L=await load();
  const {places}=await L.Place.searchByText({textQuery:p.title+" "+(p.address||p.pref),fields:LIST_FIELDS,maxResultCount:1,language:"zh-TW",region:"jp",locationBias:{center:{lat:p.coords[0],lng:p.coords[1]},radius:800}});
  U.add("search");
  if(!places?.length){api.notify("Google 找不到這家店");return;}
  const x=plain(places[0],p.coords);weighted([x]);state.byId.set(x.id,x);open(x.id);
 }catch(e){if(e.message!=="gu-limit")api.notify(authError||failText(e,"Google 查詢失敗："));}
}
window.ATLAS_GPLACES={init,block,isFood,search,open,keyForm,lookup,hasKey:()=>!!getKey()};
})();
