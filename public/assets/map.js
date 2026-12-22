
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
 pale:["https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png",GSI,18],
 std:["https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png",GSI,18],
 photo:["https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",GSI,18],
 osm:["https://tile.openstreetmap.org/{z}/{x}/{y}.png",OSM,19]
};
function color(line, operator){
 if(line.includes("銀座"))return "#d28722";
 if(line.includes("浅草"))return "#ba645c";
 if(line.includes("半蔵門"))return "#7856b1";
 if(line.includes("山手"))return "#58842f";
 if(line.includes("御堂筋"))return "#a83742";
 if(line.includes("新幹線"))return "#2e806e";
 if(operator.includes("旅客鉄道"))return "#526ba3";
 if(operator.includes("地下鉄")||operator.includes("東京都"))return "#9c5c82";
 return "#647e66";
}
function init({icon,esc,option,external,google,onPref,onPlace,onFailure,onAreaMove}){
 if(!window.L){onFailure("地圖元件載入失敗。地點詳情仍可打開 Google Maps。");return null;}
 const byId=id=>document.getElementById(id);
 const map=L.map("map",{zoomSnap:.5,scrollWheelZoom:true,minZoom:4,maxZoom:19,zoomControl:false,preferCanvas:false});
 L.control.zoom({position:"bottomright"}).addTo(map);
 L.control.scale({position:"bottomleft",imperial:false}).addTo(map);
 map.attributionControl.setPrefix(false); map.attributionControl.addAttribution(MLIT);
 const prefBy=new Map(window.ATLAS.prefs.map(p=>[p.name,p])),prefId=new Map(window.ATLAS.prefs.map(p=>[p.id,p]));
 const REGION_FILL={north:"#6fa8c9",tohoku:"#7fb08a",kanto:"#e0a458",chubu:"#a58bc4",kinki:"#d98080",kansai:"#d98080",chugoku:"#7db7b0",shikoku:"#c7b257",kyushu:"#d79a6c",okinawa:"#6fb0d9"};
 const prefectures=L.geoJSON(null,{style:f=>({color:"#fff",weight:1.2,fillColor:REGION_FILL[prefId.get(f.properties.id)?.region]||"#9ab",fillOpacity:.42}),
  onEachFeature(f,l){const p=window.ATLAS.prefs.find(p=>p.id===f.properties.id);if(p){l.bindTooltip(p.name);l.on("click",()=>onPref(p));}}});
 const rail=L.layerGroup(), station=L.layerGroup(), pins=L.layerGroup().addTo(map);
 let backdrop=null, cellKey="", loadIndex=0, local={l:[],s:[]}, visiblePlaces=[], selected=null, nearbyFocus=null, lineQuery="";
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
 function setBackdrop(layer){if(backdrop)map.removeLayer(backdrop);backdrop=layer;layer.addTo(map);}
 async function base(key){
  baseKey=key;
  if(key!=="zh"){setBackdrop(raster(key));return;}
  /* 向量底圖要先下載程式庫與圖磚：先墊淡色圖磚，畫好再抽掉，不讓地圖空白 */
  const under=raster("pale");setBackdrop(under);
  try{
   await loadVector();await new Promise(ok=>map.whenReady(ok));if(baseKey!=="zh")return;
   const layer=L.maplibreGL({style:window.ATLAS_MAP_STYLE,localIdeographFontFamily:"'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif",attribution:window.ATLAS_MAP_STYLE.sources.o.attribution,interactive:false,padding:.15});
   backdrop=layer;layer.addTo(map);
   const drop=()=>{if(map.hasLayer(under))map.removeLayer(under);},gl=layer.getMaplibreMap();gl.once("idle",drop);setTimeout(drop,20000);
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
  if(map.getZoom()<10.5)return;
  const show=(operator,line)=>!lineQuery||operator+"｜"+line===lineQuery;
  const filterBounds=map.getBounds().pad(.18);
  for (const [,operator,line,coords] of local.l) {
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
  const keys=map.getZoom()>=10.5?visibleGrid():[];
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
   local={l:[...l.values()],s:[...s.values()]};renderLines();
  }catch{if(index===loadIndex){cellKey="";onFailure("鐵路線暫時讀不到。可縮放地圖再試一次。");}}
 }
 const marks={official:"shop",rilanowa:"shop",theme:"shop",retail:"shop",food:"food",craft:"craft",heritage:"landmark",fireworks:"spark",event:"calendar"};
 const colors={official:"#8a5a3b",rilanowa:"#8a5a3b",theme:"#8a5a3b",retail:"#8a5a3b",food:"#d9772b",craft:"#7a4fb0",heritage:"#2f6fa8",fireworks:"#c4407c",event:"#c4407c"};
 const colorOf=k=>window.ATLAS_KINDS?window.ATLAS_KINDS.color(k):colors[k]||"#55606b";
 const dots=L.canvas({padding:.2});
 const short=t=>{t=String(t||"").replace(/[（(].*$/,"").trim()||String(t||"");return t.length>11?t.slice(0,10)+"…":t;};
 const textW=t=>[...t].reduce((n,c)=>n+(c.charCodeAt(0)<256?7.2:13),0);
 /* 全國～地方尺度：每縣一顆「縣名＋數量」；放不下的縮成小點。
    街道尺度：依清單順序放「圖示＋名稱」，會互相蓋到的改成同色小圓點，不再用數字格子。 */
 /* 圖例：說明地圖上各顏色代表的類型（依畫面內數量排序），讓小圓點看得懂 */
 const legend=L.control({position:"bottomleft"});
 legend.onAdd=()=>{const d=L.DomUtil.create("details","kind-legend");d.hidden=true;d.open=!matchMedia("(max-width:820px)").matches;L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);return d;};
 legend.addTo(map);
 let legendKey="";
 const LEGEND={"#c2412d":"寺社","#2f6fa8":"景點・車站・展望","#a0671a":"城・古蹟","#2e8b57":"自然・公園","#7a4fb0":"博物館・樂園・體驗","#d9772b":"美食・購物・市場","#c4407c":"活動・溫泉","#8a5a3b":"拉拉熊門市"};
 function drawLegend(list){
  const el=legend.getContainer();if(!el)return;
  /* 同色的類型合成一列（顏色＝大類） */
  const by=new Map();for(const p of list||[]){const c=colorOf(p.kind);by.set(c,(by.get(c)||0)+1);}
  const rows=[...by].sort((a,b)=>b[1]-a[1]).slice(0,8),K=window.ATLAS_KINDS,kindOf=new Map((list||[]).map(p=>[colorOf(p.kind),p.kind]));
  el.hidden=!rows.length;
  const key=rows.map(r=>r.join(":")).join("|");if(key===legendKey)return;legendKey=key;
  el.innerHTML='<summary>圖例</summary>'+rows.map(([k,n])=>'<span><i style="background:'+k+'"></i>'+esc(LEGEND[k]||(K?K.label(kindOf.get(k)):""))+'<small>'+n.toLocaleString("zh-TW")+'</small></span>').join("")+
   '<em>圖示＝熱門地點；小圓點滑過看名稱</em>';
 }
 function pinRender(){
  if(!map._loaded)return;
  markerBy.clear();pins.clearLayers();
  const entries=[...visiblePlaces];
  for(const p of [selected,nearbyFocus])if(p&&!entries.some(x=>x.id===p.id))entries.push(p);
  const zoom=map.getZoom(),size=map.getSize();if(!size.x)return;
  /* 已選定縣市時直接畫地點，不再縮成標籤 */
  if(zoom<8&&new Set(entries.map(p=>p.pref)).size>1){drawLegend(null);if(zoom<6.5)regionPills(entries);else prefPills(entries);const a=nearbyFocus||selected;if(a?.coords)namePin(a,true);return;}
  const view=map.getBounds().pad(.05),boxes=[],isOn=p=>p.id===selected?.id||p.id===nearbyFocus?.id;
  const inView=entries.filter(p=>p.coords&&view.contains(p.coords));
  inView.sort((a,b)=>isOn(b)-isOn(a));drawLegend(inView);
  const cap=Math.max(10,Math.round(size.x*size.y/15000));
  let named=0;const rest=[];
  for(const p of inView){
   const on=isOn(p),q=map.latLngToContainerPoint(p.coords),t=short(p.title),box=[q.x-16,q.y-16,q.x+20+textW(t),q.y+16];
   if(!on&&(named>=cap||boxes.some(b=>b[0]<box[2]&&b[2]>box[0]&&b[1]<box[3]&&b[3]>box[1]))){rest.push([p,q]);continue;}
   boxes.push(box);named++;namePin(p,on);
  }
  /* 小點依縮放抽稀：遠看只留每格最前面的一個，放大才全部出現 */
  const used=new Set(),step=zoom<11?34:zoom<14?40:zoom<15?34:zoom<16?20:zoom<17?11:7;
  for(const [p,q] of rest){
   if(zoom<16&&boxes.some(b=>q.x>b[0]-2&&q.x<b[2]&&q.y>b[1]+4&&q.y<b[3]-4))continue;
   const cell=Math.round(q.x/step)+"|"+Math.round(q.y/step);if(used.has(cell)&&zoom<17)continue;used.add(cell);
   L.circleMarker(p.coords,{renderer:dots,radius:zoom<14?4:5.5,color:"#fff",weight:1.3,fillColor:colorOf(p.kind),fillOpacity:.92})
    .bindTooltip(esc(p.title),{className:"marker-label",direction:"top"}).on("click",()=>onPlace(p.id,"map")).addTo(pins);
  }
 }
 function namePin(p,on){
  const m=L.marker(p.coords,{title:p.title+(p.approx?"（附近位置）":""),alt:p.title,zIndexOffset:on?2000:400,icon:L.divIcon({className:"npin"+(on?" active":"")+(p.approx?" approximate":""),iconSize:[28,28],iconAnchor:[14,14],
   html:'<i style="--pin:'+colorOf(p.kind)+'">'+icon(window.ATLAS_KINDS?window.ATLAS_KINDS.icon(p.kind):marks[p.kind]||"pin")+'</i><b style="--pin:'+colorOf(p.kind)+'">'+esc(short(p.title))+'</b>'})});
  m.on("click",()=>onPlace(p.id,"map"));m.addTo(pins);markerBy.set(p.id,m);
 }
 /* 全國視角：八個地區各一個標籤，點一下放大到該地區 */
 function regionPills(entries){
  const by=new Map();for(const p of entries){const r=prefBy.get(p.pref)?.region;if(r)by.set(r,(by.get(r)||0)+1);}
  for(const r of window.ATLAS.regions){
   const count=by.get(r.key);if(!count)continue;
   const at=REGION_AT[r.key]||[(r.bounds[2]+r.bounds[3])/2,(r.bounds[0]+r.bounds[1])/2],label=count.toLocaleString("zh-TW"),name=REGION_SHORT[r.key]||r.name,wd=textW(name)*1.16+textW(label)*1.16+34;
   L.marker(at,{title:r.name+"："+label+" 個地點，點一下放大",icon:L.divIcon({className:"pref-pill region",iconSize:[wd,32],iconAnchor:[wd/2,16],html:"<span>"+esc(name)+"<b>"+label+"</b></span>"})})
    .on("click",()=>map.fitBounds([[r.bounds[2],r.bounds[0]],[r.bounds[3],r.bounds[1]]],{maxZoom:7.5,animate:false})).addTo(pins);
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
 /* 選縣市：框住該縣最有名的一群地點，而不是縣的幾何中心（多半是山區） */
 /* 手機清單模式地圖藏著（尺寸 0）時，框選算不準：先記下，地圖顯示後（resize）再做 */
 let deferred=null;
 /* 用容器實際尺寸判斷；Leaflet 未載入前 invalidateSize 不會更新快取的 0 尺寸，所以順手標記重算 */
 const hiddenNow=()=>{const el=map.getContainer(),off=!el.clientWidth||!el.clientHeight;if(!off&&!map._loaded)map._sizeChanged=true;return off;};
 function centerPref(center){
  if(hiddenNow()){deferred=()=>centerPref(center);return;}
  deferred=null;
  const pf=window.ATLAS.prefs.find(x=>x.center===center||(x.center[0]===center[0]&&x.center[1]===center[1]));
  const ps=pf?(window.ATLAS_CATALOG?.places||[]).filter(p=>p.pref===pf.name&&p.coords&&!p.approx&&!p.temp&&p.rank).sort((a,b)=>b.rank-a.rank).slice(0,30):[];
  if(ps.length<6){map.setView(center,9,{animate:false});return;}
  const mid=i=>ps.map(p=>p.coords[i]).sort((a,b)=>a-b)[ps.length>>1],m=[mid(0),mid(1)];
  const near=ps.map(p=>[km(m,p.coords),p.coords]).sort((a,b)=>a[0]-b[0]).slice(0,Math.ceil(ps.length*.6)).map(x=>x[1]);
  map.fitBounds(L.latLngBounds(near),{maxZoom:13.5,padding:[50,60],animate:false});
 }
 const tripLayer=L.layerGroup().addTo(map);
 function showTrip(items){
  tripLayer.clearLayers();visible(items,null);
  items.forEach((p,i)=>{if(!p.coords)return;L.marker(p.coords,{title:(i+1)+". "+p.title,icon:L.divIcon({className:"trip-marker",iconSize:[38,38],iconAnchor:[19,19],html:'<span>'+(i+1)+'</span>'})}).on("click",()=>onPlace(p.id,"map")).addTo(tripLayer);if(i&&items[i-1].coords)L.polyline([items[i-1].coords,p.coords],{dashArray:"5 7",color:"#245343"}).bindTooltip("行程序列直線示意；實際交通請開導航").addTo(tripLayer);});
  const positioned=items.filter(p=>p.coords);if(positioned.length)map.fitBounds(L.latLngBounds(positioned.map(p=>p.coords)),{maxZoom:15,padding:[60,100],animate:false});
 }

 function visible(items,active){visiblePlaces=items;selected=active;pinRender();}
 function focus(p){
  if(!p?.coords)return false;
  nearbyFocus=p;
  /* 手機看清單時地圖是隱藏的（尺寸 0），此時移動會讓底圖出錯；等地圖打開再移 */
  if(hiddenNow()){deferred=()=>focus(p);return true;}
  deferred=null;map.setView(p.coords,Math.max(map._loaded?map.getZoom():0,14),{animate:false});pinRender();
  return true;
 }
 function visit(v){
  nearbyFocus=null;
  if(hiddenNow()){deferred=()=>visit(v);return;}
  deferred=null;
  if(v){
   const distance=v.width/185000;
   map.fitBounds([[v.center[0]-distance*.67,v.center[1]-distance],[v.center[0]+distance*.67,v.center[1]+distance]],{maxZoom:15,padding:[16,25],animate:false});
  }else map.setView([36.82,137.83],5,{animate:false});
 }
 function showStation(record){
  if(!record)return;
  const name=record.query?record.name:record.name+"駅";
  const line=record.line||record.agency+"｜"+record.lines.join("、");
  const query=record.query||name+" "+record.agency;
  map.setView(record.coords,Math.max(14,map.getZoom()),{animate:false});
  L.popup().setLatLng(record.coords).setContent("<strong>"+esc(name)+"</strong><p>"+esc(line)+"</p>"+external(google(query),"開啟 Google Maps ↗")).openOn(map);
 }
 map.on("moveend",()=>{updateRail();pinRender();onAreaMove?.();});
 byId("base").addEventListener("change",e=>base(e.target.value));
 byId("line-filter").addEventListener("change",e=>{lineQuery=e.target.value;renderLines();});
 ["layer-rail","layer-station","layer-boundary"].forEach(k=>byId(k).addEventListener("change",syncLayers));
 fetch("./assets/prefectures.json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();})
 .then(d=>{prefectures.addData(d);syncLayers();})
 .catch(()=>onFailure("縣界暫時讀不到，仍可搜尋地點與切換地圖。"));
 base("zh");
 return {map,pins,visible,focus,visit,showStation,localStations,km,showTrip,clearFocus:()=>{selected=null;nearbyFocus=null;tripLayer.clearLayers();pinRender();},
  /* 手機清單模式時地圖藏著（尺寸 0）：顯示後補設視角，否則畫面會偏到角落 */
  resize:()=>{const run=()=>{const f=deferred;deferred=null;f();};if(!map._loaded){map.invalidateSize();if(hiddenNow())return;deferred?run():visit(null);return;}const prev=map.getSize(),c=map.getCenter(),z=map.getZoom();map.invalidateSize({pan:false,debounceMoveend:true});if(hiddenNow())return;if(!prev.x||!prev.y){if(deferred)run();else map.setView(c,z,{animate:false});}},
  hover,center:centerPref,bounds:()=>map.getBounds(),
  get zoom(){return map.getZoom();}
 };
}
window.ATLAS_MAP={init,localStations,km};
})();


