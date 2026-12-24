/* 全日本店家庫：依「地區＋料理」找店。資料在 assets/shops/<縣>/<類型>.json，選到才下載。
 * 來源 Overture Maps Places（CDLA-Permissive-2.0，含 Foursquare Apache-2.0）。資料沒有星等與價位，畫面不得自行推估。 */
(() => {
"use strict";
const GENRES=[
 ["sushi","壽司","寿司|鮨|すし|スシ|sushi|壽司"],["ramen","拉麵","ラーメン|らーめん|拉面|ramen|拉麵|沾麵|つけ麺"],["yakiniku","燒肉","焼肉|燒肉|烤肉|yakiniku|ホルモン|和牛"],["izakaya","居酒屋","居酒屋|izakaya|酒場"],
 ["okonomi","大阪燒","お好み焼き|お好み焼|大阪燒|廣島燒|広島焼|文字燒|もんじゃ|鐵板燒|okonomiyaki"],["takoyaki","章魚燒","たこ焼き|たこ焼|章魚燒|章魚小丸子|takoyaki"],["kushikatsu","炸串","串カツ|串かつ|串揚げ|串揚|炸串|串炸|kushikatsu"],["yakitori","燒鳥","焼き鳥|焼鳥|燒鳥|やきとり|雞肉串|yakitori"],
 ["tempura","天婦羅","天ぷら|天丼|天婦羅|tempura"],["tonkatsu","豬排","とんかつ|豚カツ|炸豬排|豬排|tonkatsu"],["unagi","鰻魚","うなぎ|鰻魚飯|鰻魚|鰻|unagi"],["udon","烏龍麵","うどん|烏龍麵|烏冬|udon"],["soba","蕎麥麵","蕎麦|蕎麥麵|蕎麥|そば|soba"],
 ["nabe","鍋物・壽喜燒","しゃぶしゃぶ|すき焼き|すき焼|涮涮鍋|壽喜燒|火鍋|もつ鍋|內臟鍋|河豚|shabu|sukiyaki"],["don","丼飯","海鮮丼|牛丼|丼飯|丼|donburi"],["seafood","海鮮","海鮮料理|海鮮|seafood"],["crab","螃蟹","かに|螃蟹|蟹|crab"],["kaiseki","懷石・割烹","懐石|會席|会席|懷石|割烹|料亭|kaiseki"],
 ["washoku","日本料理","日本料理|和食|定食|washoku"],["curry","咖哩","カレー|咖哩|curry"],["gyoza","餃子","餃子|gyoza"],["chinese","中華料理","中華料理|中華|中国料理|chinese"],["korean","韓式","韓国料理|韓式|韓國料理|korean"],["asian","東南亞","泰式|越南|東南亞|thai|vietnamese"],
 ["italian","義式・披薩","イタリアン|義大利麵|義大利|義式|披薩|pizza|italian"],["french","法式","フレンチ|法式|法國料理|french"],["western","西式・牛排","ステーキ|牛排|洋食|西餐|steak"],["burger","漢堡・速食","ハンバーガー|漢堡|速食|burger"],
 ["cafe","咖啡廳","カフェ|咖啡廳|咖啡館|咖啡|喫茶店|喫茶|cafe|coffee"],["sweets","甜點","スイーツ|甜點|甜品|冰淇淋|蛋糕|sweets|dessert"],["bakery","麵包","ベーカリー|麵包店|麵包|パン屋|bakery"]
].map(([key,label,words])=>({key,label,words:words.split("|").sort((a,b)=>b.length-a.length)}));
const byKey=new Map(GENRES.map(g=>[g.key,g]));
const EMOJI={sushi:"🍣",ramen:"🍜",yakiniku:"🥩",izakaya:"🏮",okonomi:"🥞",takoyaki:"🐙",kushikatsu:"🍢",yakitori:"🍗",tempura:"🍤",tonkatsu:"🐖",unagi:"🐟",udon:"🍲",soba:"🥢",nabe:"🫕",don:"🍚",seafood:"🦐",crab:"🦀",kaiseki:"🍱",washoku:"🍱",curry:"🍛",gyoza:"🥟",chinese:"🥡",korean:"🌶️",asian:"🌿",italian:"🍕",french:"🥖",western:"🍽️",burger:"🍔",cafe:"☕",sweets:"🍰",bakery:"🥐"};
const emo=k=>'<i class="emo" aria-hidden="true">'+(EMOJI[k]||"🍴")+'</i>';
/* 常用地名：沒寫縣市也能定位（中心點供距離排序） */
const AREAS=[["難波","大阪",34.6657,135.5013,"なんば|namba"],["梅田","大阪",34.7025,135.4959,"umeda"],["心斎橋","大阪",34.6751,135.5006,"心齋橋|shinsaibashi"],["道頓堀","大阪",34.6687,135.5013,"dotonbori"],["天王寺","大阪",34.6472,135.5139,"阿倍野|tennoji"],["新世界","大阪",34.6525,135.5063,"通天閣"],["新大阪","大阪",34.7335,135.5002,""],["日本橋","大阪",34.6668,135.5066,""],["北新地","大阪",34.6995,135.4975,""],["黒門市場","大阪",34.6654,135.5064,"黑門市場"],
["新宿","東京",35.6896,139.7006,"shinjuku"],["渋谷","東京",35.658,139.7016,"澀谷|shibuya"],["銀座","東京",35.6717,139.765,"ginza"],["浅草","東京",35.7119,139.7967,"淺草|asakusa"],["上野","東京",35.7138,139.777,"ueno"],["池袋","東京",35.7295,139.7109,"ikebukuro"],["秋葉原","東京",35.6984,139.7731,"akihabara"],["築地","東京",35.6655,139.7707,"tsukiji"],["豊洲","東京",35.6546,139.7963,"豐洲"],["六本木","東京",35.6628,139.7315,"roppongi"],["原宿","東京",35.6702,139.7027,"表參道|表参道|harajuku"],["東京駅","東京",35.6812,139.7671,"東京車站|丸之內|丸の内"],["恵比寿","東京",35.6467,139.7101,"惠比壽"],["吉祥寺","東京",35.7031,139.5798,""],["中目黒","東京",35.6443,139.6989,"中目黑"],["品川","東京",35.6285,139.7388,""],["新橋","東京",35.6663,139.7583,""],["下北沢","東京",35.6615,139.6669,"下北澤"],
["祇園","京都",35.0037,135.7751,"gion"],["河原町","京都",35.0036,135.7689,"四條|四条"],["京都駅","京都",34.9858,135.7588,"京都車站"],["嵐山","京都",35.0094,135.6668,"arashiyama"],["錦市場","京都",35.005,135.7649,""],["伏見稲荷","京都",34.9671,135.7727,"伏見稻荷"],["三宮","兵庫",34.6949,135.1955,"三ノ宮"],["神戸","兵庫",34.69,135.1956,"神戶|kobe"],["姫路","兵庫",34.8276,134.6906,"姬路"],["有馬温泉","兵庫",34.7975,135.2478,"有馬溫泉"],
["横浜","神奈川",35.4658,139.6223,"橫濱|yokohama"],["中華街","神奈川",35.4427,139.6457,""],["鎌倉","神奈川",35.3192,139.5467,"鐮倉|kamakura"],["箱根","神奈川",35.2324,139.1069,"hakone"],["名古屋","愛知",35.1709,136.8815,"nagoya"],["栄","愛知",35.1697,136.9086,"榮町"],["博多","福岡",33.5902,130.4207,"hakata"],["天神","福岡",33.5914,130.3989,"tenjin"],["中洲","福岡",33.5925,130.4069,""],["札幌","北海道",43.0621,141.3544,"sapporo"],["すすきの","北海道",43.0556,141.353,"薄野|susukino"],["小樽","北海道",43.1907,140.9947,"otaru"],["函館","北海道",41.7687,140.7288,"hakodate"],["旭川","北海道",43.7707,142.365,""],
["仙台","宮城",38.2601,140.8822,"sendai"],["金沢","石川",36.5613,136.6562,"金澤|kanazawa"],["高山","岐阜",36.1408,137.2512,""],["軽井沢","長野",36.3427,138.6351,"輕井澤"],["松本","長野",36.231,137.9645,""],["日光","栃木",36.748,139.6193,""],["宇都宮","栃木",36.559,139.898,""],["那覇","沖繩",26.2145,127.6792,"那霸|國際通|国際通り|naha"],["石垣","沖繩",24.3448,124.1572,""],["宮島","廣島",34.2959,132.3199,""],["倉敷","岡山",34.6019,133.7658,""],["別府","大分",33.2795,131.5008,""],["由布院","大分",33.2634,131.3552,"湯布院"],["川越","埼玉",35.9077,139.4824,""],["熱海","靜岡",35.1038,139.0777,""]
].map(([name,pref,lat,lng,w])=>({name,pref,coords:[lat,lng],words:[name,...w.split("|").filter(Boolean)]}));
/* 繁→日字形，兩邊都折成同一種再比對 */
const FOLD={};"齋斎斉斎濱浜廣広澤沢區区國国學学櫻桜邊辺龍竜鐵鉄寶宝圓円澀渋淺浅藏蔵黑黒鹽塩壽寿燒焼雞鶏德徳澪澪戶戸靜静縣県惠恵榮栄豐豊瀧滝藝芸佛仏總総應応當当會会內内賣売澁渋單単彌弥萬万姬姫稻稲溫温關関繩縄餅餅麵麺驛駅裏裡氣気櫪櫪濵浜鷗鴎".replace(/(.)(.)/gu,(_,a,b)=>{FOLD[a]=b;return "";});
const fold=s=>[...String(s??"").normalize("NFKC").toLowerCase()].map(c=>FOLD[c]||c).join("");
const num=n=>Number(n).toLocaleString("zh-TW");
let api=null,index=null,indexError=false;
const cache=new Map(),f={genre:"",ward:"",sta:"",walk:"",sort:"pick",noChain:false,hasLink:false,limit:30};
let here=null,tab="local",lastScope="";
const G=()=>window.ATLAS_GENERAL_API,C=()=>window.ATLAS_CATALOG;
const prefOf=name=>window.ATLAS.prefs.find(p=>p.name===name);
/* 來源網址只留店家自己的頁面（影片、短網址、只有網域根的社群頁不算）；地址混羅馬字或尾端孤立號碼時截到日文行政區 */
function cleanWeb(w){w=(w||"").replace(/^https?:\/\//,"");return /^(www\.|m\.)?(youtube\.com|youtu\.be|bit\.ly|t\.co|lin\.ee|linktr\.ee|(?:[a-z.]+\.)?wikipedia\.org|(?:[a-z.]+\.)?mercari\.com|(?:[a-z.]+\.)?amazon\.[a-z.]+|foursquare\.com|tripadvisor\.[a-z.]+|google\.[a-z.]+|goo\.gl)(\/|$)/i.test(w)||/^(www\.)?(facebook|instagram|twitter|x)\.com\/?$/i.test(w)?"":w;}
function cleanAddr(a){a=(a||"").trim();if(/[A-Za-z]/.test(a))a=(a.match(/^[^A-Za-z,]*?(?:[^A-Za-z\d,]{1,7}[市区町村])+/)||[""])[0];return a.replace(/([区市町村])\d{1,3}$/,"$1");}
fetch("./assets/shops/index.json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(j=>{index=j;api?.refreshShops();}).catch(()=>{indexError=true;api?.refreshShops();});
function load(pid,genre){
 const k=pid+"/"+genre;let e=cache.get(k);
 if(!e){
  e={status:"loading",items:[]};cache.set(k,e);
  fetch("./assets/shops/"+k+".json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(rows=>{
   const pref=window.ATLAS.prefs.find(p=>p.id===pid).name,label=byKey.get(genre).label;
   e.items=rows.map(([n,la,lo,ad,web,chain],i)=>(ad=cleanAddr(ad),web=cleanWeb(web),{id:"shop-"+pid+"-"+genre+"-"+i,title:n,japanese:n,kind:"food",shop:true,temp:true,genre,osmLabel:label,coords:[la,lo],precision:"poi",address:ad,pref,chain:!!chain,web,href:web?"https://"+web:"",query:n+" "+(ad||pref),note:label+(ad?"・"+ad:""),key:fold(n+" "+ad),ward:(fold(ad).match(/^(?:[^\d市]{1,6}市[^\d市町村]{1,5}区|[^\d区]{1,5}区|[^\d市]{1,7}市|.{0,6}?郡?[^\d町村]{1,6}[町村])/)||[""])[0],source:"Overture Maps"}));
   e.status="done";api.refreshShops();
  }).catch(()=>{cache.delete(k);e.status="error";e.items=[];cache.set(k,e);api.refreshShops();});
 }
 return e;
}
/* 有自己名字的料理：先整個詞比對，再從店名挑，不能拆成「湯」＋「咖哩」（審查 N15） */
const DISH=[["curry","湯咖哩","湯咖哩|湯咖喱|スープカレー|soup curry","スープカレ|スープカリ|soup ?curry"],["ramen","沾麵","沾麵|つけ麺|つけめん|tsukemen","つけ麺|つけめん|つけ麵"],["ramen","味噌拉麵","味噌拉麵|味噌ラーメン","味噌|みそ"],["ramen","豚骨拉麵","豚骨拉麵|豚骨ラーメン|とんこつ","豚骨|とんこつ"],["ramen","油拌麵","油拌麵|油そば|まぜそば|拌麵","油そば|まぜそば"],
 ["yakiniku","成吉思汗烤羊肉","成吉思汗|ジンギスカン|烤羊肉","ジンギスカン|成吉思汗|羊"],["yakiniku","內臟燒肉","內臟燒|ホルモン","ホルモン"],["izakaya","牛舌","牛舌|牛たん|牛タン","牛たん|牛タン|牛舌"],["okonomi","文字燒","文字燒|もんじゃ","もんじゃ"],["okonomi","廣島燒","廣島燒|広島焼|広島風","広島"],
 ["nabe","壽喜燒","壽喜燒|すき焼き|すき焼|sukiyaki","すき焼|すきやき"],["nabe","涮涮鍋","涮涮鍋|しゃぶしゃぶ|shabu","しゃぶ"],["nabe","內臟鍋","內臟鍋|もつ鍋","もつ"],["nabe","河豚","河豚|ふぐ","ふぐ|河豚|とらふぐ"],["don","海鮮丼","海鮮丼","海鮮|丼"],["don","牛丼","牛丼","牛丼|吉野家|松屋|すき家"],
 ["unagi","鰻魚飯","鰻魚飯|うな重|ひつまぶし|鰻魚三吃","鰻|うなぎ|ひつまぶし"],["udon","讚岐烏龍麵","讚岐烏龍|讃岐うどん|さぬきうどん","讃岐|さぬき"]].map(([genre,label,words,pick])=>({genre,label,words:words.split("|"),pick:new RegExp(pick,"i")}));
/* 「大阪 壽司」「心齋橋拉麵」→ 料理、地區、其餘關鍵字 */
function parse(q){
 let rest=" "+fold(q)+" ",genre="",area=null,pref="",dish=null;
 const cut=w=>{const x=fold(w);if(!x||!rest.includes(x))return false;if(/^[a-z]+$/.test(x)&&!new RegExp("(^|[^a-z])"+x+"($|[^a-z])").test(rest))return false;rest=rest.replace(x," ");return true;};
 for(const d of DISH)if(d.words.some(cut)){dish=d;genre=d.genre;break;}
 if(!genre)for(const g of GENRES)if(g.words.some(cut)){genre=g.key;break;}
 for(const a of AREAS)if(a.words.some(cut)){area=a;pref=a.pref;break;}
 for(const p of window.ATLAS.prefs)if([p.name,p.jp].filter(Boolean).some(w=>cut(w+"市")||cut(w+"府")||cut(w+"県")||cut(w+"都")||cut(w))){pref=pref||p.name;break;}
 if(!pref){const en={tokyo:"東京",osaka:"大阪",kyoto:"京都",hokkaido:"北海道",okinawa:"沖繩",fukuoka:"福岡",nara:"奈良",hiroshima:"廣島"};for(const [k,v] of Object.entries(en))if(cut(k)){pref=v;break;}}
 rest=rest.replace(/料理|餐廳|美食|餐厅|推薦|好吃|附近|レストラン|restaurant/g," ").trim();
 return {genre,dish,area,pref,words:rest.split(/\s+/).filter(Boolean)};
}
function mapReady(){const g=api.geo;return g&&g.map._loaded&&g.map.getSize().x>0;}
function scope(q){
 const s=api.state,x=q?parse(q):{genre:f.genre,area:null,pref:"",words:[]};
 let pref=x.pref||s.pref;
 if(!pref&&here)pref=nearestPref(here);
 /* 只有「清單跟著地圖」開啟時才用地圖中心推縣市，避免裸搜被隱藏的地圖位置帶走（審查 N08） */
 if(!pref&&s.inArea&&mapReady()&&api.geo.zoom>=9){const c=api.geo.map.getCenter();pref=nearestPref([c.lat,c.lng]);}
 return {...x,pref,wide:!x.area&&!here};
}
let shapes=null;
fetch("./assets/prefectures.json").then(r=>r.json()).then(j=>{shapes=j.features.map(x=>({name:window.ATLAS.prefs.find(p=>p.id===x.properties.id)?.name,polys:x.geometry.type==="Polygon"?[x.geometry.coordinates]:x.geometry.coordinates}));}).catch(()=>{});
const inRing=(c,r)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [x1,y1]=r[i],[x2,y2]=r[j];if((y1>c[0])!==(y2>c[0])&&c[1]<(x2-x1)*(c[0]-y1)/(y2-y1)+x1)k=!k;}return k;};
function nearestPref(c){const hit=shapes?.find(s=>s.polys.some(p=>inRing(c,p[0])));if(hit?.name)return hit.name;return window.ATLAS.prefs.map(p=>[window.ATLAS_MAP.km(c,p.center),p.name]).sort((a,b)=>a[0]-b[0])[0][1];}
const handles=q=>{if(!q||!index)return false;const x=parse(q);return !!x.genre;};
function origin(x){
 if(x.area)return x.area.coords;if(here)return here;
 if(mapReady()&&api.geo.zoom>=10){const c=api.geo.map.getCenter();return [c.lat,c.lng];}
 return null;
}
/* 每間店算一次：最近車站、300 m 內同類店數、推薦分數。車站資料晚到時會再補算 */
function analyse(e,words){
 const FD=window.ATLAS_FINDER;if(!FD||e.done===2)return;
 const first=!e.done,ready=e.items.length&&FD.station(e.items[0].coords)!==undefined;if(!first&&!ready)return;
 if(first){
  const cell=new Map(),k=(a,b)=>a+","+b;for(const r of e.items){const c=k(Math.floor(r.coords[0]*300),Math.floor(r.coords[1]*300));if(!cell.has(c))cell.set(c,[]);cell.get(c).push(r);}
  for(const r of e.items){const y=Math.floor(r.coords[0]*300),x=Math.floor(r.coords[1]*300);let n=0;for(let a=y-1;a<=y+1;a++)for(let b=x-1;b<=x+1;b++)for(const o of cell.get(k(a,b))||[])if(o!==r&&window.ATLAS_MAP.km(r.coords,o.coords)<=.3)n++;r.dense=n;r.named=words.some(w=>fold(r.title).includes(w));}
 }
 for(const r of e.items){
  if(ready){r.st=FD.station(r.coords);r._st=r.st;r.sts=FD.around(r.coords);}
  const w=r.st?r.st.walk:99;r.pick=(r.named?40:0)+(r.web?20:0)+(w<=3?25:w<=5?20:w<=10?12:w<=15?6:0)+(r.chain?0:15);
 }
 e.done=ready?2:1;
}
function compute(q){
 const x=scope(q),o={x,status:"",all:[],items:[],total:0};
 if(!index){o.status=indexError?"error":"loading";return o;}
 if(!x.pref){o.status="need-pref";return o;}
 const p=prefOf(x.pref),counts=index.prefs[p.id]||{};o.counts=counts;
 if(!x.genre){o.status="need-genre";return o;}
 if(!counts[x.genre]){o.status="none";return o;}
 const e=load(p.id,x.genre);o.status=e.status;if(e.status!=="done")return o;
 const c=origin(x);let list=e.items;o.total=list.length;
 if(x.words.length)list=list.filter(r=>x.words.every(w=>r.key.includes(w)));
 if(x.area)list=list.filter(r=>window.ATLAS_MAP.km(x.area.coords,r.coords)<=(x.area.radius||1.5)||x.area.words.some(w=>r.key.includes(fold(w))));
 if(x.dish){const hit=list.filter(r=>x.dish.pick.test(r.title));if(hit.length)list=hit;else o.noDish=true;}
 const words=(GENRES.find(v=>v.key===x.genre)?.words||[]).map(fold);
 analyse(e,words);
 o.all=list;
 /* 指定車站時，步行時間一律改從那個站算 */
 if(f.sta)list=list.filter(r=>r.sts?.some(s=>s.name===f.sta));
 for(const r of list)r.sel=f.sta?r.sts.find(s=>s.name===f.sta):r.st;
 if(f.walk)list=list.filter(r=>r.sel&&r.sel.walk<=+f.walk);
 if(f.ward)list=list.filter(r=>r.ward===f.ward);
 if(f.noChain)list=list.filter(r=>!r.chain);
 if(f.hasLink)list=list.filter(r=>r.web);
 for(const r of list)r.km=c?window.ATLAS_MAP.km(c,r.coords):null;
 /* 地圖拉到街區時，清單只列畫面內的店 */
 o.inMap=false;
 if(!x.area&&!f.ward&&!f.sta&&api.state.autoArea&&mapReady()&&api.geo.zoom>=12){const b=api.geo.bounds(),inside=list.filter(r=>b.contains(r.coords));if(inside.length){list=inside;o.inMap=true;}}
 /* 沒有遊客評分：排序＝店名寫明該料理 40＋有店家頁 20＋離車站近 25＋獨立店 15；自己評過星等的再加減 */
 const byName=(a,b)=>a.title.localeCompare(b.title,"ja"),byKm=c?(a,b)=>a.km-b.km:byName,walk=r=>r.sel?r.sel.walk:999;
 const mine=p=>window.ATLAS_FINDER.mine(p),own=p=>mine(p)?(mine(p)-3)*30:0;
 const by={name:byName,distance:byKm,station:(a,b)=>walk(a)-walk(b)||b.pick-a.pick,dense:(a,b)=>b.dense-a.dense||b.pick-a.pick,pick:(a,b)=>b.pick+own(b)-a.pick-own(a)||byKm(a,b),mine:(a,b)=>mine(b)-mine(a)||b.pick-a.pick};
 list=list.slice().sort(by[f.sort]||by.pick);
 o.items=list;o.center=c;return o;
}
/* 店家連結是哪一種：社群與訂位網不能叫官網（審查 N09） */
const webKind=w=>/^(www\.)?tabelog\./.test(w)?"食べログ頁":/gnavi|hotpepper|retty|tablecheck|ozmall|ikyu/.test(w)?"訂位網頁":/instagram|twitter|(^|\.)x\.com|facebook|fb\.com|tiktok|line\.me|ameblo|ameba|blog|note\.com/.test(w)?"社群頁":"官網";
const esc=v=>api.esc(v),fmt=k=>k==null?"":k<1?Math.round(k*1000/10)*10+" m":k.toFixed(1)+" km";
const reviewUrl=p=>api.google(p.title+" "+(p.address||p.pref));
const tabelogUrl=p=>api.tabelogOf(p);
/* 收藏店家時會另存成「我的地點」，這裡找回那一筆，愛心才會亮、也才能取消 */
const keptOf=p=>api.saved.has(p.id)?p.id:C().places.find(c=>c.kind==="custom"&&c.title===p.title&&api.saved.has(c.id))?.id||"";
function card(p,i){
 const kept=keptOf(p),on=!!kept,active=api.state.detail?.id===p.id;
 return '<article class="shop-card'+(active?" active":"")+'"><button type="button" class="shop-main" data-place="'+esc(p.id)+'">'+emo(p.genre)+'<span><h2>'+esc(p.title)+window.ATLAS_FINDER.mineTag(p)+'</h2><p>'+(p.km!=null?'<b>'+fmt(p.km)+'</b>・':"")+esc(p.address||p.pref)+'</p><p class="shop-tags">'+((p.sel||p.st)?.walk<=30?'<em class="near">'+esc((p.sel||p.st).name)+'站 走 '+(p.sel||p.st).walk+' 分</em>':"")+(p.chain?'<em>連鎖</em>':'<em class="ok">獨立店</em>')+(p.web?'<em class="ok">'+webKind(p.web)+'</em>':"")+(f.sort==="dense"?'<em>300 m 內同類 '+p.dense+' 間</em>':"")+'</p></span></button><span class="pcard-tools"><button type="button" class="icon-button" data-fav="'+esc(kept||p.id)+'" aria-pressed="'+on+'" aria-label="收藏 '+esc(p.title)+'">'+api.icon("heart")+'</button><button type="button" class="icon-button" data-trip-add="'+esc(p.id)+'" aria-label="加入行程 '+esc(p.title)+'">'+api.icon("plus")+'</button>'+window.ATLAS_FINDER.cmpBtn(p)+'</span>'+
 '<div class="shop-links">'+api.reviewLinks(p)+api.button("place",p.id,"比較附近","shop-link")+'</div></article>';
}
function genreChips(cur,counts){
 return '<div class="genre-grid" role="group" aria-label="料理類型">'+GENRES.filter(g=>!counts||counts[g.key]).map(g=>'<button type="button" class="genre-tile" data-shop-genre="'+g.key+'" aria-pressed="'+(cur===g.key)+'">'+emo(g.key)+'<strong>'+g.label+'</strong>'+(counts?'<small>'+num(counts[g.key])+' 間</small>':"")+'</button>').join("")+'</div>';
}
const homeGenres=()=>GENRES.filter(g=>!["washoku","western","asian","korean","chinese","french"].includes(g.key)).slice(0,18).map(g=>'<button type="button" class="genre-tile" data-shop-genre="'+g.key+'">'+emo(g.key)+'<strong>'+g.label+'</strong></button>').join("");
/* 熱門 12 個直接列；其餘依大區域收在摺疊裡，47 都道府縣都點得到 */
const HOT=["東京","大阪","京都","北海道","福岡","沖繩","愛知","兵庫","神奈川","奈良","廣島","石川"];
const prefBtn=n=>'<button type="button" class="pick" data-shop-pref="'+n+'">'+n+'</button>';
const HOT_PHOTO={東京:"tokyo",大阪:"osaka",京都:"kyoto",北海道:"sapporo",福岡:"fukuoka",愛知:"nagoya",兵庫:"himeji-castle",神奈川:"yokohama",奈良:"todaiji-daibutsuden",廣島:"miyajima",石川:"kanazawa"};
const hotTile=n=>{const P=window.ATLAS_PHOTOS||{},ph=P[HOT_PHOTO[n]]||P[C().places.filter(p=>p.pref===n&&P[p.photo]).sort((a,b)=>(b.rank||0)-(a.rank||0))[0]?.photo];return '<button type="button" class="city-tile" data-shop-pref="'+n+'">'+(ph?'<img src="'+esc(ph.remote?(ph.small||ph.src):"./assets/"+ph.src)+'" alt="" loading="lazy" decoding="async">':"")+'<span>'+n+'</span></button>';};
const cityPick=()=>'<div class="city-grid">'+HOT.map(hotTile).join("")+'</div><details class="pick-more"><summary>其他縣市</summary>'+
 window.ATLAS.regions.map(r=>{const ns=r.ids.map(i=>window.ATLAS.prefs.find(p=>p.id===i)?.name).filter(n=>n&&!HOT.includes(n));return ns.length?'<div class="pick-region"><span>'+r.name+'</span><div class="pick-chips">'+ns.map(prefBtn).join("")+'</div></div>':"";}).join("")+'</details>';
function curated(x){
 const g=byKey.get(x.genre);if(!g)return [];
 return C().places.filter(p=>p.restaurant&&p.pref===x.pref&&p.restaurant.cuisine.some(c=>g.words.some(w=>fold(c).includes(fold(w)))||fold(c).includes(fold(g.label)))).sort((a,b)=>(b.restaurant.michelin.stars||0)-(a.restaurant.michelin.stars||0));
}
function view(q){
 const r=compute(q),x=r.x,g=byKey.get(x.genre);let html="",count=0;
 const dishName=x.dish&&!r.noDish?x.dish.label:g?.label||"";
 const where=(x.area?x.area.name+"（1.5 km 內）":x.pref)+(x.words.length?"「"+x.words.join(" ")+"」":"");
 if(r.status==="error")html='<div class="empty"><strong>店家資料載入失敗</strong>請重新整理頁面。</div>';
 else if(r.status==="loading")html='<div class="empty"><strong>店家載入中…</strong></div>';
 else if(r.status==="need-pref")html='<section class="pick-block"><h3>要在哪裡吃'+(g?g.label:"")+'？</h3>'+cityPick()+'</section>';
 else if(r.status==="need-genre")html='<div class="empty"><strong>'+esc(x.pref)+'有 '+num(Object.values(r.counts).reduce((a,b)=>a+b,0))+' 間店</strong>想吃哪一種？</div>'+genreChips("",r.counts);
 else if(r.status==="none")html='<div class="empty"><strong>'+esc(x.pref)+'沒有收錄'+esc(g.label)+'</strong></div>';
 else{
  count=r.items.length;G().registerTemp(r.all.length>6000?r.items.slice(0,6000):r.all);
  const wards=new Map();r.all.forEach(p=>{if(p.ward)wards.set(p.ward,(wards.get(p.ward)||0)+1);});
  const wl=[...wards].sort((a,b)=>b[1]-a[1]).slice(0,60);if(f.ward&&!wards.has(f.ward))wl.unshift([f.ward,0]);
  const ss=new Map();r.all.forEach(p=>{if(!f.ward||p.ward===f.ward)for(const s of p.sts||[])ss.set(s.name,(ss.get(s.name)||0)+1);});
  const sl=[...ss].sort((a,b)=>b[1]-a[1]).slice(0,50);if(f.sta&&!ss.has(f.sta))sl.unshift([f.sta,0]);
  html='<div class="shop-tools"><label>排序<select data-shop-set="sort">'+[["pick","好找好去"],["mine","我的評分高"],["station","離車站近"],["distance",r.center?"距離近":"距離近（先選地點）"],["dense","同類店密集區"],["name","店名"]].map(([v,l])=>'<option value="'+v+'"'+(f.sort===v?" selected":"")+(v==="distance"&&!r.center?" disabled":"")+'>'+l+'</option>').join("")+'</select></label><label>區域<select data-shop-set="ward"><option value="">全部區域</option>'+wl.map(([w,n])=>'<option value="'+esc(w)+'"'+(f.ward===w?" selected":"")+'>'+esc(w)+'（'+n+'）</option>').join("")+'</select></label><label>車站<select data-shop-set="sta"><option value="">不限</option>'+sl.map(([w,n])=>'<option value="'+esc(w)+'"'+(f.sta===w?" selected":"")+'>'+esc(w)+'站（'+n+'）</option>').join("")+'</select></label><label>離車站<select data-shop-set="walk">'+[["","不限"],["3","走 3 分內"],["5","走 5 分內"],["10","走 10 分內"]].map(([v,l])=>'<option value="'+v+'"'+(f.walk===v?" selected":"")+'>'+l+'</option>').join("")+'</select></label>'+
   '<button type="button" class="pick" data-shop-toggle="noChain" aria-pressed="'+f.noChain+'">排除連鎖</button><button type="button" class="pick" data-shop-toggle="hasLink" aria-pressed="'+f.hasLink+'">有店家頁</button><button type="button" class="pick" data-shop-near="1" aria-pressed="'+!!here+'">離我最近</button></div>';
  const cur=curated(x);
  if(cur.length&&!x.words.length&&!f.ward)html+='<h3 class="list-subhead">先看這幾間：已查到菜單價格</h3>'+cur.slice(0,3).map(api.placeCard).join("");
  const key=window.ATLAS_GPLACES?.hasKey();
  const gq=(x.area?.name||x.pref)+" "+g.label;
  if(key)html+=window.ATLAS_GPLACES.block(gq);
  html+='<h3 class="list-subhead">'+esc(where)+'的'+esc(dishName)+'・'+num(count)+' 間'+(r.inMap?"在地圖畫面內（共 "+num(r.total)+" 間，移動地圖會更新）":"")+'</h3>'+(x.dish?'<p class="task-notice">'+(r.noDish?'沒有店名寫明'+esc(x.dish.label)+'的店，先列全部'+esc(g.label)+'。':'只列店名寫明'+esc(x.dish.label)+'的店；沒寫在店名上的可能漏掉。')+'</p>':"")+(f.sort==="pick"?'<p class="sort-note">排序依據：店名寫明'+esc(g.label)+'、有店家頁、離車站近、非連鎖。沒有評分資料，評價與照片請看 Google 地圖或食べログ。</p>':f.sort==="dense"?'<p class="sort-note">300 m 內同類店越多排越前，適合邊走邊選。</p>':"")+(count?r.items.slice(0,f.limit).map(card).join(""):'<div class="empty"><strong>沒有符合的店</strong>取消一個條件，或換個區域。</div>')+
   (count>f.limit?'<div class="more">'+api.button("shop-more","1","再看 30 間")+'</div>':"")+'<p class="credit">店家資料：Overture Maps（2026-11，CDLA-Permissive-2.0；含 Foursquare，Apache-2.0）。分類、位置與營業狀態可能有誤，出發前請看 Google 評論頁確認。</p>';
 }
 return {html,count,x,label:r.status==="done"?where+dishName+" "+num(r.inMap?r.total:count)+" 間":"",items:r.items,center:r.center,status:r.status};
}
/* 美食頁上方篩選 */
function filters(){
 const pref=scope("").pref,counts=pref&&index?index.prefs[prefOf(pref).id]:null;
 const cur=byKey.get(f.genre);
 return '<div class="seg" role="group" aria-label="美食頁分頁"><button type="button" data-shop-tab="local" aria-pressed="'+(tab==="local")+'">該吃什麼<small>各縣代表料理</small></button><button type="button" data-shop-tab="find" aria-pressed="'+(tab==="find")+'">找店家'+(index?'<small>全日本 '+num(Math.round(index.total/1e4))+' 萬間</small>':"")+'</button><button type="button" data-shop-tab="curated" aria-pressed="'+(tab==="curated")+'">精選餐廳<small>米其林・菜單價格</small></button></div>'+(tab==="find"&&cur?'<details class="genre-pick"><summary><strong>'+emo(cur.key)+" "+cur.label+'</strong><span>換一種料理</span></summary>'+genreChips(f.genre,counts)+'</details>':"");
}
/* 地圖標點：街區層級只給畫面內的，避免一次畫數千個 */
function mapItems(v){
 if(!mapReady()||api.geo.zoom<9)return v.items;
 const b=api.geo.bounds().pad(.15);return v.items.filter(p=>b.contains(p.coords)).slice(0,4000);
}
function moveMap(x){
 const k=(x.area?.name||x.pref)+"|"+x.genre;if(!x.pref||k===lastScope)return;lastScope=k;
 if(!api.geo)return;
 const p=prefOf(x.pref);if(x.area){api.geo.glide(x.area.coords,14);return;}
 if(here||mapReady()&&api.geo.zoom>=10&&nearestPref([api.geo.map.getCenter().lat,api.geo.map.getCenter().lng])===x.pref)return;
 const e=cache.get(p.id+"/"+x.genre);if(e?.status!=="done"){lastScope="";return;}
 /* 移到店最密集的地方，而不是縣的幾何中心 */
 const cell=new Map();for(const r of e.items){const c=r.coords.map(v=>Math.round(v*20)).join();cell.set(c,(cell.get(c)||0)+1);}
 const top=[...cell].sort((a,b)=>b[1]-a[1])[0][0].split(",").map(v=>v/20);
 api.geo.glide(top,12);
}
/* 詳情：基本資訊＋800 m 內同類店比較 */
function body(p){
 const e=cache.get(prefOf(p.pref).id+"/"+p.genre),near=(e?.items||[]).filter(r=>r.id!==p.id).map(r=>[r,window.ATLAS_MAP.km(p.coords,r.coords)]).filter(([,d])=>d<=.8).sort((a,b)=>a[1]-b[1]);
 const indie=near.filter(([r])=>!r.chain).length,rows=near.slice(0,10);
 return '<h2>'+esc(p.title)+'</h2><p class="muted">'+esc(p.pref+"・"+p.osmLabel)+(p.chain?"・連鎖":"")+'</p><div class="rv-row">'+api.reviewLinks(p)+'</div><section class="sc-card">'+window.ATLAS_FINDER.rateRow(p)+'</section>'+
  (window.ATLAS_GPLACES?.hasKey()?'<div class="detail-actions">'+api.button("gp-lookup",p.id,"在本站看星等與評論雷達圖","btn primary","star")+'</div>':"")+
  api.facts([["地址",p.address],["網站",""]])+'<div class="detail-actions">'+api.button("show-map",p.id,"地圖上看","btn primary","map")+api.external(api.direction(p.query),"Google Maps 路線","btn")+(p.web?api.external(p.href,webKind(p.web),"btn"):"")+api.button("trip-add",p.id,"加入行程","btn","plus")+api.button("fav",keptOf(p)||p.id,keptOf(p)?"移除收藏":"收藏","btn","heart")+'</div>'+
  '<h3>走路 10 分鐘內的同類店・'+near.length+' 間</h3>'+(rows.length?'<p class="muted">非連鎖 '+indie+' 間、連鎖 '+(near.length-indie)+' 間</p><div class="table-scroll"><table class="gp-compare"><thead><tr><th>店名</th><th>距離</th><th>類型</th><th>評論與價位</th></tr></thead><tbody><tr class="gp-self"><td>'+esc(p.title)+'（本店）</td><td>–</td><td>'+(p.chain?"連鎖":"獨立店")+'</td><td>'+api.external(reviewUrl(p),"Google")+" "+api.external(tabelogUrl(p),"食べログ")+'</td></tr>'+
  rows.map(([r,d])=>'<tr><td>'+api.button("place",r.id,r.title,"linkish")+'</td><td>'+fmt(d)+'</td><td>'+(r.chain?"連鎖":"獨立店")+'</td><td>'+api.external(reviewUrl(r),"Google")+" "+api.external(tabelogUrl(r),"食べログ")+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">800 m 內沒有其他'+esc(p.osmLabel)+'。</p>')+
  '<h3>附近鐵路車站</h3><div id="near-stations"><p>讀取附近車站…</p></div><div id="near-links"></div>';
}
function setGenre(k){f.genre=k;f.ward="";f.sta="";f.limit=30;lastScope="";}
function init(a){
 api=a;
 document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.shopGenre){const s=api.state;tab="find";if(s.q){const x=parse(s.q);const q=[x.area?.name||x.pref,byKey.get(d.shopGenre).label].filter(Boolean).join(" ");s.q=q;document.getElementById("search").value=q;}setGenre(d.shopGenre);if(s.nav!=="food"&&!s.q)api.switchNav("food");api.refreshShops(true);}
  else if(d.shopPref){api.setPref(d.shopPref);lastScope="";api.refreshShops(true);}
  else if(d.shopTab){tab=d.shopTab;api.refreshShops(true);}
  else if(d.shopToggle){f[d.shopToggle]=!f[d.shopToggle];f.limit=30;api.refreshShops(true);}
  else if(d.shopMore){f.limit+=30;const s=document.getElementById("results").scrollTop;api.refreshShops();document.getElementById("results").scrollTop=s;}
  else if(d.shopNear){
   if(here){here=null;api.refreshShops(true);return;}
   if(!navigator.geolocation){api.notify("這個瀏覽器不支援定位");return;}
   api.notify("定位中…");
   navigator.geolocation.getCurrentPosition(g=>{const c=[g.coords.latitude,g.coords.longitude];if(c[0]<24||c[0]>46||c[1]<122||c[1]>146){api.notify("您目前不在日本，無法用目前位置找店");return;}here=c;f.sort="distance";f.ward="";api.geo?.map.setView(c,15,{animate:false});api.refreshShops(true);},()=>api.notify("無法取得位置，請允許定位"),{timeout:10000});
  }
 });
 document.addEventListener("change",e=>{const k=e.target.dataset.shopSet;if(!k)return;f[k]=e.target.value;f.limit=30;if(k==="ward")f.sta="";if((k==="ward"||k==="sta")&&f[k]){const v=compute(api.state.q);if(v.items.length){const n=v.items.length,c=v.items.reduce((a,r)=>[a[0]+r.coords[0]/n,a[1]+r.coords[1]/n],[0,0]);api.geo?.map.setView(c,14,{animate:false});}}api.refreshShops(true);});
}
const snap=()=>({k:{genre:f.genre,tab},x:{...f},name:tab==="find"?byKey.get(f.genre)?.label||"找店家":tab==="local"?"該吃什麼":"精選餐廳"});
const restore=s=>{Object.assign(f,s.x);tab=s.k.tab;const x=scope(api.state.q);lastScope=(x.area?.name||x.pref)+"|"+x.genre;};
window.ATLAS_SHOPS={snap,load:restore,init,homeGenres,view,filters,handles,parse,body,moveMap,mapItems,setGenre,GENRES,resetScope(){f.ward="";f.sta="";here=null;lastScope="";},reset(){Object.assign(f,{genre:"",ward:"",sta:"",walk:"",sort:"pick",noChain:false,hasLink:false,limit:30});here=null;lastScope="";},resetLimit(){f.limit=30;f.ward="";f.sta="";},active:()=>!!f.genre,get tab(){return tab;},get finding(){return tab==="find";},get total(){return index?.total||0;}};
})();
