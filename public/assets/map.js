
(() => {
"use strict";
const coverage = new Set(window.ATLAS_RAIL_GRID || []);
const cache = new Map();
const readCell = key => {
 if(!coverage.has(key)) return Promise.resolve({l:[],s:[]});
 if(!cache.has(key)){
  const operation=fetch("./assets/rails/"+key+".json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
  cache.set(key,operation);
  operation.catch(()=>cache.delete(key));
 }
 return cache.get(key);
};
const cell = p => [Math.floor(p[1]*2),Math.floor(p[0]*2)];
const km = (a,b) => {
 const dy = (a[0]-b[0])*111.2;
 const dx = (a[1]-b[1])*111.2*Math.cos((a[0]+b[0])*Math.PI/360);
 return Math.hypot(dx,dy);
};
async function localStations(p, maxDistance=4, limit=4){
 if(!p?.coords)return [];
 const [x,y]=cell(p.coords);
 const keys=[];
 for(let a=x-1;a<=x+1;a++) for(let b=y-1;b<=y+1;b++) keys.push(a+"-"+b);
 const location=(await Promise.all(keys.map(readCell))).flatMap(f=>f.s);
 const stationRows=location.map(([name,agency,coords,lines])=>({name,agency,coords,lines,km:km(p.coords,coords)}))
  .filter(s=>s.km<=maxDistance).sort((a,b)=>a.km-b.km);
 const groups=[];
 for(const row of stationRows){
  const same=groups.find(s=>s.name===row.name&&km(s.coords,row.coords)<.55);
  if(same){
   same.agencies.add(row.agency);
   same.lines=[...new Set([...same.lines,...row.lines])];
  }else groups.push({...row,agencies:new Set([row.agency])});
 }
 return groups.slice(0,limit).map(s=>({...s,agency:[...s.agencies].join("・"),googleName:s.name+"駅"}));
}
const GSI='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">國土地理院</a>';
const MLIT='<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">國土交通省 N02</a>';
const OSM='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const tiles = {
 blank:["https://cyberjapandata.gsi.go.jp/xyz/blank/{z}/{x}/{y}.png",GSI,14],
 pale:["https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png",GSI,18],
 std:["https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png",GSI,18],
 photo:["https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",GSI,18],
 osm:["https://tile.openstreetmap.org/{z}/{x}/{y}.png",OSM,19]
};
/* 路線色：依各公司公開的路線識別色；未列出的 JR 用深藍、私鐵用灰綠 */
const LINE_COLORS=[
 [/^東京地下鉄/,{銀座:"#ff9500",丸ノ内:"#e5353a",日比谷:"#9b9b93",東西:"#009bbf",千代田:"#00a077",有楽町:"#b8955a",半蔵門:"#8f76d6",南北:"#00a899",副都心:"#9c5e31"}],
 [/^東京都/,{浅草:"#e5605a",三田:"#0068b3",新宿:"#8fa315",大江戸:"#ce1c64",荒川:"#e06a9a",日暮里:"#d1477e"}],
 [/^大阪市高速/,{御堂筋:"#e5171f",谷町:"#6a2c91",四つ橋:"#0078ba",中央:"#019a66",千日前:"#e44d93",堺筋:"#93572b",長堀:"#83ac2c",今里筋:"#e07a1f",南港:"#00a0de"}],
 [/^名古屋市/,{東山:"#d9a400",名城:"#8c4fa0",名港:"#8c4fa0",鶴舞:"#0098c5",桜通:"#d8433f",上飯田:"#d470a2"}],
 [/^京都市/,{烏丸:"#24934a",東西:"#e8552d"}],
 [/^神戸市/,{海岸:"#2a63a8",西神:"#17934f",山手:"#17934f",北神:"#17934f"}],
 [/^福岡市/,{空港:"#e6641e",箱崎:"#1c6fb5",七隈:"#1a8f4c"}],
 [/^札幌市/,{南北:"#13934a",東西:"#e98100",東豊:"#1b81c0"}],
 [/^仙台市/,{南北:"#13934a",東西:"#0b8fbf"}],
 [/^横浜市/,{"1号":"#0a66b7","3号":"#0a66b7","4号":"#1a8f4c"}],
 [/^東日本旅客/,{山手:"#6fae2d",京浜:"#00a7d8",東北線:"#0095c9",根岸:"#00a7d8",中央:"#f06a1a",総武:"#d9b200",赤羽:"#00a078",横須賀:"#1a5fa8",東海道:"#ee7a1f",武蔵野:"#e0662a",南武:"#d9ad00",横浜:"#74ad28",京葉:"#cf2a3c",常磐:"#1a9a80",青梅:"#f06a1a",高崎:"#ee7a1f",埼京:"#00a078",川越:"#8a8f98",相模:"#0a95a5"}],
 [/^西日本旅客/,{大阪環状:"#e8442f",桜島:"#0b5aa8",東海道:"#0072ba",山陽線:"#0072ba",湖西:"#0098a6",奈良:"#a8702a",山陰:"#7a4aa0",関西線:"#1a9a4c",片町:"#d6418f",JR東西:"#d6418f",おおさか東:"#4b6a8c",阪和:"#f08a1c",福知山:"#d8a500",草津:"#4f9a50",桜井:"#c0392b"}]
];
const PRIVATE_COLORS=[[/阪急/,"#8a2f3b"],[/阪神/,"#d98a00"],[/京阪/,"#1d7a4c"],[/近畿日本/,"#c4262e"],[/南海/,"#1a7a5a"],[/小田急/,"#1f7fc2"],[/京王/,"#c4177a"],[/東急|東京急行/,"#c8323c"],[/西武/,"#2b78b8"],[/東武/,"#1b5ea8"],[/京成/,"#1f55a0"],[/京浜急行/,"#d3303a"],[/相模鉄道/,"#2c3a63"],[/名古屋鉄道/,"#c8303a"],[/西日本鉄道/,"#2f8fc0"],[/京福/,"#6a4a9a"],[/叡山/,"#3f8a4a"],[/東京臨海/,"#0a7ab8"],[/ゆりかもめ/,"#1a6fb0"],[/モノレール/,"#5a7fa8"],[/江ノ島電鉄/,"#2f7d43"],[/箱根登山/,"#cc5a2a"]];
const colorCache=new Map();
function color(line,operator){
 const k=operator+line;if(colorCache.has(k))return colorCache.get(k);
 let c="";
 if(line.includes("新幹線"))c="#1f6f5c";
 if(!c)for(const [re,t] of LINE_COLORS)if(re.test(operator)){const n=Object.keys(t).find(n=>line.includes(n));if(n){c=t[n];break;}}
 if(!c)c=PRIVATE_COLORS.find(([re])=>re.test(operator))?.[1]||(operator.includes("旅客鉄道")?"#3f5f9e":"#5d7a63");
 colorCache.set(k,c);return c;
}
/* 地圖上的線名：去掉「12号線」編號與括號，JR 加註 */
const lineName=(line,operator)=>{const m=line.match(/[（(](.+?)[)）]/),n=(m?m[1]:line).replace(/^[0-9０-９]+号線(?=.)/,"");return /旅客鉄道/.test(operator)&&!/^JR|新幹線/.test(n)?"JR "+n:n==="本線"?operator.replace(/(電気鉄道|電鉄|鉄道|急行電鉄)$/,"")+"本線":n;};
function init({icon,esc,option,external,google,onPref,onPlace,onFailure,onAreaMove}){
 if(!window.L){onFailure("地圖元件載入失敗。地點詳情仍可打開 Google Maps。");return null;}
 const byId=id=>document.getElementById(id);
 const map=L.map("map",{zoomSnap:.5,scrollWheelZoom:true,minZoom:5,maxZoom:19,zoomControl:false,preferCanvas:false});
 L.control.zoom({position:"bottomright"}).addTo(map);
 L.control.scale({position:"bottomleft",imperial:false}).addTo(map);
 map.attributionControl.setPrefix(false); map.attributionControl.addAttribution(MLIT);
 const prefBy=new Map(window.ATLAS.prefs.map(p=>[p.name,p])),prefId=new Map(window.ATLAS.prefs.map(p=>[p.id,p]));
 const REGION_FILL={north:"#6fa8c9",tohoku:"#7fb08a",kanto:"#e0a458",chubu:"#a58bc4",kinki:"#d98080",kansai:"#d98080",chugoku:"#7db7b0",shikoku:"#c7b257",kyushu:"#d79a6c",okinawa:"#6fb0d9"};
 const prefectures=L.geoJSON(null,{style:f=>({color:"#fff",weight:1.2,fillColor:REGION_FILL[prefId.get(f.properties.id)?.region]||"#9ab",fillOpacity:.42}),
  onEachFeature(f,l){const p=window.ATLAS.prefs.find(p=>p.id===f.properties.id);if(p){l.bindTooltip(p.name);l.on("click",()=>onPref(p));}}});
 const rail=L.layerGroup(), station=L.layerGroup(), pins=L.layerGroup().addTo(map);
 let backdrop=null, cellKey="", loadIndex=0, local={l:[],s:[]}, visiblePlaces=[], extraPlaces=[], selected=null, nearbyFocus=null, lineQuery="";
 const markerBy=new Map();
 const toggle=(layer,yes)=>{if(yes&&!map.hasLayer(layer))layer.addTo(map);else if(!yes&&map.hasLayer(layer))map.removeLayer(layer)};
 function syncLayers(){
  toggle(prefectures,byId("layer-boundary").checked&&map.getZoom()<8);
  toggle(rail,byId("layer-rail").checked);toggle(station,byId("layer-station").checked);
 }
 /* 預設用中文向量底圖；瀏覽器不支援 WebGL、程式庫或圖磚載不到時退回地理院淡色 */
 let libLoad=null;
 const addTag=(tag,attrs)=>new Promise((ok,no)=>{const e=Object.assign(document.createElement(tag),attrs);e.onload=ok;e.onerror=no;document.head.append(e);});
 function loadVector(){
  if(!libLoad)libLoad=(async()=>{
   const c=document.createElement("canvas");if(!(c.getContext("webgl2")||c.getContext("webgl")))throw Error("no webgl");
   await Promise.all([addTag("link",{rel:"stylesheet",href:"./assets/vendor/maplibre-gl.css"}),addTag("script",{src:"./assets/vendor/maplibre-gl.js"})]);
   await addTag("script",{src:"./assets/vendor/leaflet-maplibre-gl.js"});
  })();
  return libLoad;
 }
 let baseKey="";
 function raster(key){
  const [url,attribution,maxNativeZoom]=tiles[key]||tiles.pale;
  let errors=0;
  return L.tileLayer(url,{attribution,maxNativeZoom,maxZoom:19,noWrap:true,updateWhenIdle:true}).on("tileerror",()=>{if(++errors===5)onFailure("部分底圖未載入，可在圖層切換其他來源。");});
 }
 /* 向量底圖就緒後，鐵路（路線色＋線名）與「讓位標籤」改由它畫：圖釘底下的站名、地名自動隱藏，不再疊字 */
 let vec=null,blockSig="",hubSpots=[];
 const empty=()=>({type:"FeatureCollection",features:[]});
 function vectorReady(gl){
  if(vec===gl||!gl.getStyle())return;
  const name=["get","n"],w=(...s)=>["interpolate",["exponential",1.4],["zoom"],...s];
  gl.addImage("blank",{width:30,height:30,data:new Uint8Array(3600)});
  gl.addSource("n02",{type:"geojson",data:empty(),tolerance:.2});
  gl.addSource("hub",{type:"geojson",data:empty()});
  gl.addSource("pinbox",{type:"geojson",data:empty()});
  gl.addLayer({id:"n02-case",type:"line",source:"n02",layout:{"line-join":"round","line-cap":"round"},paint:{"line-color":"#fff","line-opacity":.9,"line-width":w(10,2,13,4.4,17,9)}},"sea");
  gl.addLayer({id:"n02-line",type:"line",source:"n02",layout:{"line-join":"round","line-cap":"round"},paint:{"line-color":["get","c"],"line-width":w(10,1.1,13,2.6,17,5.5)}},"sea");
  gl.addLayer({id:"n02-name",type:"symbol",source:"n02",minzoom:11.5,layout:{"symbol-placement":"line","symbol-spacing":330,"text-field":name,"text-font":["Noto Sans Bold"],"text-size":11,"text-padding":4,"text-max-angle":35},paint:{"text-color":["get","c"],"text-halo-color":"#fff","text-halo-width":2}},"sta-dot");
  /* 車站：同名同地只標一次（底圖每條線各標一次），遠看先標轉乘多的大站 */
  gl.addLayer({id:"hub-dot",type:"circle",source:"hub",minzoom:9.5,filter:["any",[">=",["zoom"],12],["all",[">=",["zoom"],11],[">=",["get","k"],3]],[">=",["get","k"],5]],paint:{"circle-radius":["interpolate",["linear"],["zoom"],10,2.8,16,5.5],"circle-color":"#fff","circle-stroke-color":"#34507a","circle-stroke-width":1.8}},"sta-dot");
  gl.addLayer({id:"hub",type:"symbol",source:"hub",minzoom:9.5,filter:["any",[">=",["zoom"],12],["all",[">=",["zoom"],11],[">=",["get","k"],3]],[">=",["get","k"],5]],layout:{"text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":["interpolate",["linear"],["zoom"],11,11.5,16,14],"text-variable-anchor":["top","bottom","left","right"],"text-radial-offset":.6,"text-padding":2,"symbol-sort-key":["-",0,["get","k"]]},paint:{"text-color":"#2c4770","text-halo-color":"#fff","text-halo-width":1.6}});
  gl.addLayer({id:"pinbox",type:"symbol",source:"pinbox",layout:{"icon-image":"blank","icon-allow-overlap":true,"text-allow-overlap":true,"text-field":["get","t"],"text-font":["Noto Sans Bold"],"text-size":13.5,"text-max-width":40,"text-padding":1,"text-anchor":["get","a"],"text-offset":["case",["==",["get","a"],"right"],["literal",[-1.4,0]],["literal",[1.4,0]]]},paint:{"icon-opacity":0,"text-opacity":0}});
  vec=gl;blockSig="";syncLayers();renderLines();pinRender();
 }
 function blockLabels(list){
  if(!vec)return;
  const sig=list.map(x=>x[0].id+x[1]).join();if(sig===blockSig)return;blockSig=sig;
  vec.getSource("pinbox")?.setData({type:"FeatureCollection",features:list.map(([p,side])=>({type:"Feature",geometry:{type:"Point",coordinates:[p.coords[1],p.coords[0]]},properties:{t:short(p.title),a:side}}))});
 }
 function setBackdrop(layer){vec=null;if(backdrop)map.removeLayer(backdrop);backdrop=layer;layer.addTo(map);if(map._loaded)renderLines();}
 async function base(key){
  baseKey=key;
  if(key!=="zh"){setBackdrop(raster(key));return;}
  /* 向量底圖要先下載程式庫與圖磚：先墊只有海岸線的白地圖（無文字），畫好再抽掉 */
  const under=raster("blank");setBackdrop(under);
  try{
   await loadVector();await new Promise(ok=>map.whenReady(ok));if(baseKey!=="zh")return;
   const layer=L.maplibreGL({style:window.ATLAS_MAP_STYLE,localIdeographFontFamily:"'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif",attribution:window.ATLAS_MAP_STYLE.sources.o.attribution,interactive:false,padding:.15,fadeDuration:120,pixelRatio:Math.min(window.devicePixelRatio||1,2)});
   backdrop=layer;layer.addTo(map);
   const drop=()=>{if(map.hasLayer(under))map.removeLayer(under);},gl=layer.getMaplibreMap();layer.getContainer().style.zIndex=2;gl.once("load",()=>{if(backdrop===layer)vectorReady(gl);setTimeout(drop,300);});setTimeout(drop,20000);
   let bad=0;gl.on("error",()=>{if(++bad===6&&baseKey==="zh")fallback();});
  }catch(e){console.warn("向量底圖無法使用，改用地理院淡色：",e?.message||e);fallback();}
 }
 function fallback(){byId("base").value="pale";base("pale");}
 function visibleGrid(){
  const bounds=map.getBounds();
  const [x1,y1]=cell([bounds.getSouth(),bounds.getWest()]);
  const [x2,y2]=cell([bounds.getNorth(),bounds.getEast()]);
  const keys=[];
  for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)if(coverage.has(x+"-"+y))keys.push(x+"-"+y);
  return keys;
 }
 function renderLines(){
  rail.clearLayers();station.clearLayers();
  const lineFilter=byId("line-filter");
  const candidates=[...new Set(local.l.map(row=>row[1]+"｜"+row[2]))].sort((a,b)=>a.localeCompare(b,"ja"));
  lineFilter.innerHTML=option("","全部線路")+candidates.map(n=>option(n,n)).join("");
  lineFilter.disabled=candidates.length===0;
  if(candidates.includes(lineQuery))lineFilter.value=lineQuery;
  else lineQuery="";
  if(vec){
   const on=byId("layer-rail").checked&&map.getZoom()>=10;
   vec.getSource("n02")?.setData(!on?empty():{type:"FeatureCollection",features:local.l.filter(r=>!lineQuery||r[1]+"｜"+r[2]===lineQuery).map(([,o,l,cs])=>({type:"Feature",geometry:{type:"LineString",coordinates:cs.map(c=>[c[1],c[0]])},properties:{c:color(l,o),n:lineName(l,o)}}))});
 const hubs=new Map();for(const [n,o,c,ls] of on?local.s:[]){let h=hubs.get(n);while(h&&km(h.c,c)>1.2)h=h.next;if(!h){h={n,c,all:[],l:new Set(),next:hubs.get(n)};hubs.set(n,h);}h.all.push(c);for(const x of ls)h.l.add(o+x);}
   const all=[];for(let h of hubs.values())for(;h;h=h.next)all.push({type:"Feature",geometry:{type:"Point",coordinates:[1,0].map(i=>h.all.reduce((t,c)=>t+c[i],0)/h.all.length)},properties:{n:h.n,k:h.l.size}});
   hubSpots=all.map(f=>[[f.geometry.coordinates[1],f.geometry.coordinates[0]],f.properties.n]);
   vec.getSource("hub")?.setData({type:"FeatureCollection",features:all});
   for(const id of ["rail","rail-d","sta","sta-dot"])vec.setLayoutProperty(id,"visibility",on&&local.l.length?"none":"visible");
   if(!lineQuery)return;
  }
  if(map.getZoom()<10)return;
  const show=(operator,line)=>!lineQuery||operator+"｜"+line===lineQuery;
  const filterBounds=map.getBounds().pad(.18);
  if(!vec)for (const [,operator,line,coords] of local.l) {
   if(!show(operator,line))continue;
   L.polyline(coords,{weight:lineQuery?4:2.2,color:color(line,operator),opacity:.78,interactive:!!lineQuery})
    .bindTooltip(esc(operator+" · "+line)).addTo(rail);
  }
  for(const [name,operator,coords,lines] of local.s){
   if(!filterBounds.contains(coords)||!lines.some(l=>show(operator,l)))continue;
   const key=name+"駅 "+operator;
   const point=L.circleMarker(coords,{radius:map.getZoom()>=13?4.2:3,color:"#3f6279",fillColor:"#fff",fillOpacity:.98,weight:1.45})
     .bindTooltip(esc(name),{direction:"top"});
   point.bindPopup("<strong>"+esc(name+"駅")+"</strong><p>"+esc(operator+"｜"+lines.join("、"))+"</p>"+external(google(key),"Google Maps 車站 ↗"));
   point.addTo(station);
  }
 }
 async function updateRail(){
  syncLayers();
  const keys=map.getZoom()>=10?visibleGrid():[];
  const key=keys.join("|");
  if(key===cellKey){renderLines();return;}
  cellKey=key;
  const index=++loadIndex;
  try{
   const pieces=await Promise.all(keys.map(readCell));
   if(index!==loadIndex)return;
   const l=new Map(),s=new Map();
   for(const piece of pieces){
    for(const row of piece.l)l.set(row[0],row);
    for(const row of piece.s)s.set(row[0]+"|"+row[1]+"|"+row[2].join(","),row);
   }
   local={l:[...l.values()],s:[...s.values()]};renderLines();pinRender();
  }catch{if(index===loadIndex){cellKey="";onFailure("鐵路線暫時讀不到。可縮放地圖再試一次。");}}
 }
 const marks={official:"shop",rilanowa:"shop",theme:"shop",retail:"shop",food:"food",craft:"craft",heritage:"landmark",fireworks:"spark",event:"calendar"};
 const colors={official:"#8a5a3b",rilanowa:"#8a5a3b",theme:"#8a5a3b",retail:"#8a5a3b",food:"#d9772b",craft:"#7a4fb0",heritage:"#2f6fa8",fireworks:"#c4407c",event:"#c4407c"};
 const colorOf=k=>window.ATLAS_KINDS?window.ATLAS_KINDS.color(k):colors[k]||"#55606b";
 const dots=L.canvas({padding:.2,tolerance:7});
 const short=t=>{t=String(t||"").replace(/[（(｜|—].*$/,"").trim()||String(t||"");return t.length>11?t.slice(0,10)+"…":t;};
 const textW=t=>[...t].reduce((n,c)=>n+(c.charCodeAt(0)<256?7.2:13),0);
 /* 全國～地方尺度：每縣一顆「縣名＋數量」；放不下的縮成小點。
    街道尺度：依清單順序放「圖示＋名稱」，會互相蓋到的改成同色小圓點，不再用數字格子。 */
 /* 圖例：說明地圖上各顏色代表的類型（依畫面內數量排序），讓小圓點看得懂 */
 const legend=L.control({position:"bottomleft"});
 legend.onAdd=()=>{const d=L.DomUtil.create("details","kind-legend");d.hidden=true;d.open=map.getContainer().clientWidth>=820;L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);d.addEventListener("toggle",()=>pinRender());return d;};
 legend.addTo(map);
 let legendKey="";
 const LEGEND={"#c2412d":"寺社","#2f6fa8":"景點・車站・展望","#a0671a":"城・古蹟","#2e8b57":"自然・公園","#7a4fb0":"博物館・樂園・體驗","#d9772b":"美食・購物・市場","#c4407c":"活動・溫泉","#8a5a3b":"拉拉熊門市"};
 function drawLegend(list){
  const el=legend.getContainer();if(!el)return;
  /* 同色的類型合成一列（顏色＝大類） */
  const by=new Map(),kinds=new Map();for(const p of list||[]){const c=colorOf(p.kind);by.set(c,(by.get(c)||0)+1);kinds.set(p.kind,(kinds.get(p.kind)||0)+1);}
  const rows=[...by].sort((a,b)=>b[1]-a[1]).slice(0,8),K=window.ATLAS_KINDS,kindOf=new Map([...kinds].sort((a,b)=>a[1]-b[1]).map(([k])=>[colorOf(k),k]));
  el.hidden=!rows.length;
  const key=rows.map(r=>r.join(":")).join("|");if(key===legendKey)return;legendKey=key;
  el.innerHTML='<summary>圖例</summary>'+rows.map(([k,n])=>'<span><i style="background:'+k+'">'+icon(K?K.icon(kindOf.get(k)):"pin")+'</i>'+esc(LEGEND[k]||(K?K.label(kindOf.get(k)):""))+'<small>'+n.toLocaleString("zh-TW")+'</small></span>').join("")+
   '<em>小圓點也是地點，放大或點一下看名稱</em>';
 }
 function pinRender(){
  if(!map._loaded)return;
  markerBy.clear();pins.clearLayers();
  const entries=[...visiblePlaces];
  for(const p of [selected,nearbyFocus])if(p&&!entries.some(x=>x.id===p.id))entries.push(p);
  const zoom=map.getZoom(),size=map.getSize();if(!size.x)return;
  /* 已選定縣市時直接畫地點，不再縮成標籤 */
  if(zoom<8&&new Set(entries.map(p=>p.pref)).size>1){drawLegend(null);blockLabels([]);if(zoom<6.5)regionPills(entries);else prefPills(entries);const a=nearbyFocus||selected;if(a?.coords)namePin(a,true);return;}
  const view=map.getBounds().pad(.05),isOn=p=>p.id===selected?.id||p.id===nearbyFocus?.id;
  const inView=entries.filter(p=>p.coords&&view.contains(p.coords));
  inView.sort((a,b)=>isOn(b)-isOn(a));drawLegend(inView);
  /* 按鈕、圖例、比例尺底下不放圖釘 */
  const root=map.getContainer().getBoundingClientRect(),boxes=[...document.querySelectorAll(".map-top>*:not([hidden]),.kind-legend:not([hidden]),.leaflet-control-zoom,.leaflet-control-scale,.leaflet-control-attribution,.switcher,.map-card:not(:empty)")].map(e=>e.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left-root.left-4,r.top-root.top-4,r.right-root.left+4,r.bottom-root.top+4]);
  const cap=Math.max(10,Math.round(size.x*size.y/20000)),free=b=>!boxes.some(o=>o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]);
  let named=0;const rest=[],shown=[];
  for(const p of inView){
   const on=isOn(p),q=map.latLngToContainerPoint(p.coords),tw=textW(short(p.title));
   /* 名稱放右邊；放不下或超出畫面就放左邊 */
   const right=[q.x-19,q.y-19,q.x+23+tw,q.y+19],left=[q.x-23-tw,q.y-19,q.x+19,q.y+19];
   const side=on||(named<cap&&right[2]<size.x&&free(right))?"left":named<cap&&left[0]>0&&free(left)?"right":"";
   if(!side){rest.push([p,q]);continue;}
   boxes.push(side==="left"?right:left);named++;shown.push([p,side]);namePin(p,on,side==="right");
  }
  blockLabels(shown);
  if(zoom>=9)for(const p of extraPlaces)if(p.coords&&view.contains(p.coords))rest.push([p,map.latLngToContainerPoint(p.coords)]);
  /* 小點依縮放抽稀：遠看只留每格最前面的一個，放大才全部出現 */
  /* 小點不蓋住站名 */
  const names=vec&&zoom>=13&&zoom<16?hubSpots.filter(h=>view.contains(h[0])).map(([c,n])=>{const q=map.latLngToContainerPoint(c),w=textW(n)/2;return [q.x-w-3,q.y-7,q.x+w+3,q.y+23];}):[];
  const used=new Set(),step=zoom<11?34:zoom<14.5?46:zoom<15?36:zoom<16?20:zoom<17?11:7;
  for(const [p,q] of rest){
   if(names.some(b=>q.x>b[0]&&q.x<b[2]&&q.y>b[1]&&q.y<b[3]))continue;
   if(zoom<16&&boxes.some(b=>q.x>b[0]-2&&q.x<b[2]&&q.y>b[1]+4&&q.y<b[3]-4))continue;
   const cell=Math.round(q.x/step)+"|"+Math.round(q.y/step);if(used.has(cell)&&zoom<17)continue;used.add(cell);
   L.circleMarker(p.coords,{renderer:dots,radius:zoom<14.5?4:5.5,color:"#fff",weight:1.3,fillColor:colorOf(p.kind),fillOpacity:.92})
    .bindTooltip(esc(p.title),{className:"marker-label",direction:"top"}).on("click",()=>onPlace(p.id,"map")).addTo(pins);
  }
 }
 function namePin(p,on,flip=false){
  const m=L.marker(p.coords,{title:p.title+(p.approx?"（附近位置）":""),alt:p.title,zIndexOffset:on?2000:400,icon:L.divIcon({className:"npin"+(on?" active":"")+(flip?" flip":"")+(p.approx?" approximate":""),iconSize:[30,30],iconAnchor:[15,15],
   html:'<i style="--pin:'+colorOf(p.kind)+'">'+icon(window.ATLAS_KINDS?window.ATLAS_KINDS.iconOf(p):marks[p.kind]||"pin")+'</i><b style="--pin:'+colorOf(p.kind)+'">'+esc(short(p.title))+'</b>'})});
  m.on("click",()=>onPlace(p.id,"map"));m.addTo(pins);markerBy.set(p.id,m);
 }
 /* 全國視角：八個地區各一個標籤，點一下放大到該地區 */
 function regionPills(entries){
  const by=new Map();for(const p of entries){const r=prefBy.get(p.pref)?.region;if(r)by.set(r,(by.get(r)||0)+1);}
  for(const r of window.ATLAS.regions){
   const count=by.get(r.key);if(!count)continue;
   const at=REGION_AT[r.key]||[(r.bounds[2]+r.bounds[3])/2,(r.bounds[0]+r.bounds[1])/2],label=count.toLocaleString("zh-TW"),name=REGION_SHORT[r.key]||r.name,wd=textW(name)*1.16+textW(label)*1.16+34;
   L.marker(at,{title:r.name+"："+label+" 個地點，點一下放大",icon:L.divIcon({className:"pref-pill region",iconSize:[wd,32],iconAnchor:[wd/2,16],html:"<span>"+esc(name)+"<b>"+label+"</b></span>"})})
    .on("click",()=>glideBounds([[r.bounds[2],r.bounds[0]],[r.bounds[3],r.bounds[1]]],{maxZoom:7.5})).addTo(pins);
  }
 }
 /* 標籤放在該地區旁的海面，免得互相蓋住 */
 const REGION_AT={north:[43.5,142.6],tohoku:[39.6,143.6],kanto:[35.4,142.6],chubu:[38.3,136.2],kansai:[32.7,137.2],chugoku:[36.6,131.6],shikoku:[31.3,134.6],kyushu:[32.1,128.2]},REGION_SHORT={kansai:"關西",chugoku:"中國"};
 const SPOTS=[[0,0],[0,31],[0,-31],[48,24],[-48,-24],[48,-24],[-48,24]];
 function prefPills(entries){
  const by=new Map();for(const p of entries)if(p.pref)by.set(p.pref,(by.get(p.pref)||0)+1);
  const boxes=[];
  for(const [n,count] of [...by].sort((a,b)=>b[1]-a[1])){
   const pf=window.ATLAS.prefs.find(x=>x.name===n);if(!pf?.center)continue;
   const label=count.toLocaleString("zh-TW"),q=map.latLngToContainerPoint(pf.center),wd=textW(n)+textW(label)+30;
   /* 原位放不下就稍微錯開並用細線連回；真的沒位置才縮成小點 */
   let spot=null;
   for(const [dx,dy] of SPOTS){const b=[q.x+dx-wd/2-3,q.y+dy-16,q.x+dx+wd/2+3,q.y+dy+16];if(!boxes.some(o=>o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1])){spot=[dx,dy];boxes.push(b);break;}}
   if(spot&&(spot[0]||spot[1]))L.polyline([pf.center,map.containerPointToLatLng([q.x+spot[0],q.y+spot[1]])],{color:"#17583c",weight:1.2,opacity:.65,interactive:false}).addTo(pins);
   L.marker(pf.center,{title:n+"："+label+" 個地點，點一下放大",zIndexOffset:spot?500:0,icon:spot?L.divIcon({className:"pref-pill",iconSize:[wd,28],iconAnchor:[wd/2-spot[0],14-spot[1]],html:"<span>"+esc(n)+"<b>"+label+"</b></span>"}):L.divIcon({className:"pref-dot",iconSize:[14,14],iconAnchor:[7,7],html:"<i></i>"})})
    .on("click",()=>onPref(pf)).addTo(pins);
  }
 }
 /* 滑過清單卡片時，地圖上同一點放大提示 */
 let hoverRing=null;
 function hover(id){
  hoverRing?.remove();hoverRing=null;
  const p=id&&(visiblePlaces.find(x=>x.id===id));if(!p?.coords||!map._loaded)return;
  hoverRing=L.circleMarker(p.coords,{radius:19,color:"#e0453a",weight:4,fill:false,interactive:false}).addTo(map);
 }
 /* 平滑移動：圖釘先淡出，地圖飛過去，到了再淡入。分頁在背景或使用者要求減少動態時直接到位 */
 const calm=matchMedia("(prefers-reduced-motion:reduce)");
 let flight=0,auto=false;
 function glide(center,zoom,{seconds=0}={}){
  const el=map.getContainer(),to=L.latLng(center),n=++flight,byPref=auto;zoom=map._limitZoom(zoom);
  if(!map._loaded||calm.matches||document.hidden){map.setView(to,zoom,{animate:false});return;}
  const far=km([map.getCenter().lat,map.getCenter().lng],[to.lat,to.lng]);
  if(far<.03&&Math.abs(zoom-map.getZoom())<.05){map.setView(to,zoom,{animate:false});return;}
  const s=seconds||Math.min(1.25,.55+Math.log10(1+far)*.22);
  el.classList.add("gliding");map.flyTo(to,zoom,{duration:s,easeLinearity:.28});
  const done=()=>{if(n===flight)el.classList.remove("gliding");map.off("moveend",done);};map.on("moveend",done);
  /* 動畫被瀏覽器節流時的保險 */
  setTimeout(()=>{if(n===flight&&el.classList.contains("gliding")){auto=byPref;map.stop();auto=byPref;map.setView(to,zoom,{animate:false});el.classList.remove("gliding");}},s*1000+900);
 }
 const glideBounds=(b,o={})=>{
  b=L.latLngBounds(b);if(!map._loaded){map.fitBounds(b,{...o,animate:false});return;}
  const v=map._getBoundsCenterZoom(b,o);glide(v.center,Math.min(v.zoom,o.maxZoom??99),o);
 };
 /* 選縣市：框住該縣最有名的一群地點，而不是縣的幾何中心（多半是山區） */
 /* 手機清單模式地圖藏著（尺寸 0）時，框選算不準：先記下，地圖顯示後（resize）再做 */
 let deferred=null;
 /* 用容器實際尺寸判斷；Leaflet 未載入前 invalidateSize 不會更新快取的 0 尺寸，所以順手標記重算 */
 const hiddenNow=()=>{const el=map.getContainer(),off=!el.clientWidth||!el.clientHeight;if(!off&&!map._loaded)map._sizeChanged=true;return off;};
 function centerPref(center){
  if(hiddenNow()){deferred=()=>centerPref(center);return;}
  deferred=null;auto=true;
  /* 第一次打開地圖：從全日本飛進去 */
  if(!map._loaded)map.setView([36.82,137.83],6,{animate:false});auto=true;
  const pf=window.ATLAS.prefs.find(x=>x.center===center||(x.center[0]===center[0]&&x.center[1]===center[1]));
  const ps=pf?(window.ATLAS_CATALOG?.places||[]).filter(p=>p.pref===pf.name&&p.coords&&!p.approx&&!p.temp&&p.rank).sort((a,b)=>b.rank-a.rank).slice(0,30):[];
  if(ps.length<6){glide(center,9);return;}
  const mid=i=>ps.map(p=>p.coords[i]).sort((a,b)=>a-b)[ps.length>>1],m=[mid(0),mid(1)];
  const near=ps.map(p=>[km(m,p.coords),p.coords]).sort((a,b)=>a[0]-b[0]).slice(0,Math.ceil(ps.length*.6)).map(x=>x[1]);
  glideBounds(near,{maxZoom:13.5,padding:[50,60]});
 }
 const tripLayer=L.layerGroup().addTo(map);
 function showTrip(items){
  tripLayer.clearLayers();visible(items,null);
  items.forEach((p,i)=>{if(!p.coords)return;L.marker(p.coords,{title:(i+1)+". "+p.title,icon:L.divIcon({className:"trip-marker",iconSize:[38,38],iconAnchor:[19,19],html:'<span>'+(i+1)+'</span>'})}).on("click",()=>onPlace(p.id,"map")).addTo(tripLayer);if(i&&items[i-1].coords)L.polyline([items[i-1].coords,p.coords],{dashArray:"5 7",color:"#245343"}).bindTooltip("行程序列直線示意；實際交通請開導航").addTo(tripLayer);});
  const positioned=items.filter(p=>p.coords);if(positioned.length)glideBounds(positioned.map(p=>p.coords),{maxZoom:15,padding:[60,100]});
 }

 /* 地圖中心落在哪個都道府縣（用縣界判斷；海上回傳空字串） */
 let prefShapes=[];
 const inRing=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[m,n]=r[j];if((b>y)!==(n>y)&&x<(m-a)*(y-b)/(n-b)+a)c=!c;}return c;};
 function prefAt(){
  const {lat,lng}=map.getCenter();
  for(const f of prefShapes){const g=f.geometry,ps=g.type==="Polygon"?[g.coordinates]:g.coordinates;if(ps.some(p=>inRing(lng,lat,p[0])))return prefId.get(f.properties.id)?.name||"";}
  return "";
 }
 function visible(items,active,extras=[]){visiblePlaces=items;extraPlaces=extras;selected=active;pinRender();}
 function focus(p){
  if(!p?.coords)return false;
  nearbyFocus=p;
  /* 手機看清單時地圖是隱藏的（尺寸 0），此時移動會讓底圖出錯；等地圖打開再移 */
  if(hiddenNow()){deferred=()=>focus(p);return true;}
  deferred=null;glide(p.coords,Math.max(map._loaded?map.getZoom():0,14),{seconds:.7});pinRender();
  return true;
 }
 function visit(v){
  nearbyFocus=null;
  if(hiddenNow()){deferred=()=>visit(v);return;}
  deferred=null;
  if(v){
   const distance=v.width/185000;
   glideBounds([[v.center[0]-distance*.67,v.center[1]-distance],[v.center[0]+distance*.67,v.center[1]+distance]],{maxZoom:15,padding:[16,25]});
  }else glide([36.82,137.83],5);
 }
 function showStation(record){
  if(!record)return;
  const name=record.query?record.name:record.name+"駅";
  const line=record.line||record.agency+"｜"+record.lines.join("、");
  const query=record.query||name+" "+record.agency;
  map.setView(record.coords,Math.max(14,map.getZoom()),{animate:false});
  L.popup().setLatLng(record.coords).setContent("<strong>"+esc(name)+"</strong><p>"+esc(line)+"</p>"+external(google(query),"開啟 Google Maps ↗")).openOn(map);
 }
 map.on("moveend",()=>{const byPref=auto;auto=false;updateRail();pinRender();onAreaMove?.(byPref);});
 byId("base").addEventListener("change",e=>base(e.target.value));
 byId("line-filter").addEventListener("change",e=>{lineQuery=e.target.value;renderLines();
  /* 選的線不在畫面內就移過去 */
  const b=L.latLngBounds(local.l.filter(r=>lineQuery&&r[1]+"｜"+r[2]===lineQuery).flatMap(r=>r[3]));if(b.isValid()&&!map.getBounds().pad(-.15).intersects(b))glideBounds(b,{maxZoom:13,padding:[40,40]});});
 ["layer-rail","layer-station","layer-boundary"].forEach(k=>byId(k).addEventListener("change",()=>{syncLayers();renderLines();}));
 fetch("./assets/prefectures.json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();})
 .then(d=>{prefShapes=d.features;prefectures.addData(d);syncLayers();})
 .catch(()=>onFailure("縣界暫時讀不到，仍可搜尋地點與切換地圖。"));
 base("zh");
 return {map,pins,get vector(){return vec;},visible,focus,visit,showStation,localStations,km,showTrip,clearFocus:()=>{selected=null;nearbyFocus=null;tripLayer.clearLayers();pinRender();},
  /* 手機清單模式時地圖藏著（尺寸 0）：顯示後補設視角，否則畫面會偏到角落 */
  resize:()=>{const run=()=>{const f=deferred;deferred=null;f();};if(!map._loaded){map.invalidateSize();if(hiddenNow())return;deferred?run():visit(null);return;}const prev=map.getSize(),c=map.getCenter(),z=map.getZoom();map.invalidateSize({pan:false,debounceMoveend:true});if(hiddenNow())return;if(!prev.x||!prev.y){if(deferred)run();else map.setView(c,z,{animate:false});}},
  hover,prefAt,glide,center:centerPref,bounds:()=>map.getBounds(),
  get zoom(){return map.getZoom();}
 };
}
window.ATLAS_MAP={init,localStations,km};
})();


