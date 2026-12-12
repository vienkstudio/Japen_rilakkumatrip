/* 通用日本旅遊資料層：補座標、併入一般景點、類別與主題包、自訂地點。載入於 catalog.js 之後、其他模組之前。 */
(() => {
"use strict";
const A = window.ATLAS, C = window.ATLAS_CATALOG;
if (!A || !C) return;

/* ---------- 類別 ---------- */
const KINDS = {
  sight:     {label:"景點地標", icon:"landmark", color:"#3d6f8f"},
  temple:    {label:"寺社",     icon:"torii",    color:"#b0483a"},
  castle:    {label:"城郭",     icon:"castle",   color:"#4a5a79"},
  nature:    {label:"自然景觀", icon:"mountain", color:"#3f7d4e"},
  park:      {label:"公園庭園", icon:"tree",     color:"#5d8a3a"},
  museum:    {label:"博物館",   icon:"museum",   color:"#6e5a9e"},
  themepark: {label:"主題樂園", icon:"spark",    color:"#c0558a"},
  zoo:       {label:"動物園・水族館", icon:"paw", color:"#2f8a8a"},
  shopping:  {label:"購物街",   icon:"shop",     color:"#b07a1f"},
  market:    {label:"市場・小吃", icon:"food",   color:"#c2662d"},
  onsen:     {label:"溫泉",     icon:"onsen",    color:"#c24f4f"},
  transport: {label:"車站・機場", icon:"train",  color:"#55606b"},
  food:      {label:"美食",     icon:"food",     color:"#a1712a"},
  experience:{label:"體驗",     icon:"craft",    color:"#8f599e"},
  viewpoint: {label:"展望・夜景", icon:"mountain", color:"#3d5f8f"},
  event:     {label:"活動",     icon:"calendar", color:"#407457"},
  custom:    {label:"我的地點", icon:"pin",      color:"#1f4536"},
  osm:       {label:"OSM 搜尋結果", icon:"pin",  color:"#6b6258"}
};
const OLD = {official:"shop",rilanowa:"shop",theme:"shop",retail:"shop",heritage:"landmark",craft:"craft",food:"food",fireworks:"spark",event:"calendar"};
const OLD_COLORS = {official:"#98583a",rilanowa:"#927036",theme:"#8c5537",retail:"#765f43",food:"#a1712a",craft:"#8f599e",heritage:"#4a6b79",fireworks:"#9d4548",event:"#407457"};
window.ATLAS_KINDS = {
  icon: k => KINDS[k]?.icon || OLD[k] || "pin",
  color: k => KINDS[k]?.color || OLD_COLORS[k] || "#55606b",
  label: k => KINDS[k]?.label || C.labels[k] || "地點"
};
for (const [k, v] of Object.entries(KINDS)) C.labels[k] = v.label;

const BEAR = ["official","rilanowa","theme","retail"];
C.categoryKinds = {
  sight:["sight","transport","viewpoint"], temple:["temple"], castle:["castle","heritage"], nature:["nature","park","viewpoint"],
  museum:["museum"], fun:["themepark","zoo"], shopping:["shopping","market","retail"], onsen:["onsen"],
  food:["food","market"], culture:["heritage","craft","temple","castle","experience"], event:["event","fireworks"],
  bear:BEAR, mine:["custom"]
};
C.categories.splice(0, C.categories.length,
  ["all","全部"],["sight","景點地標"],["temple","寺社"],["castle","城・古蹟"],["nature","自然・公園"],
  ["museum","博物館"],["fun","樂園・動物園"],["shopping","購物・市場"],["food","美食"],["onsen","溫泉"],
  ["culture","文化體驗"],["event","活動"],["bear","拉拉熊主題"],["mine","我的地點"]);

/* ---------- 既有地點補座標 ---------- */
const fixes = window.ATLAS_GEO_FIXES || {};
for (const p of C.places) {
  const f = fixes[p.id];
  if (f) { p.coords = [f[0], f[1]]; p.precision = f[2]; p.approx = f[2] === "area"; }
  else if (p.coords) p.precision = p.approx ? "approx" : "exact";
  else p.precision = "none";
  if (BEAR.includes(p.kind) || p.tags?.includes("bear")) p.theme = "rilakkuma";
}

/* ---------- 一般景點 ---------- */
const exists = new Set(C.places.flatMap(p => [(p.japanese || p.title) + "|" + p.pref, p.title + "|" + p.pref]));
for (const g of window.ATLAS_GENERAL || []) {
  if (exists.has(g.japanese + "|" + g.pref) || exists.has(g.title + "|" + g.pref) || C.placesById.has(g.id)) continue;
  const p = {...g, approx: g.precision === "area", general: true};
  C.places.push(p); C.placesById.set(p.id, p);
}

/* 正式名與俗稱：清單顯示旅客熟悉的名字 */
const POPULAR = {"鹿苑寺": "金閣寺（鹿苑寺）", "慈照寺": "銀閣寺（慈照寺）", "教王護国寺": "東寺（教王護國寺）", "教王護國寺": "東寺（教王護國寺）", "賀茂別雷神社": "上賀茂神社", "賀茂御祖神社": "下鴨神社"};
for (const p of C.places) if (POPULAR[p.title]) { p.aliases = [p.aliases, p.title].filter(Boolean).join(" "); p.title = POPULAR[p.title]; }

/* ---------- 四市官方來源點位（京都・大阪・名古屋・神戶）：首頁畫好後才分市抓取，過期活動不載入 ---------- */
const todayJST = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Tokyo"}).format(new Date());
const CITY_FILES = {"京都": "kyoto", "大阪": "osaka", "愛知": "aichi", "兵庫": "hyogo"}, CITY_VER = 5;
function addCity(list) {
  let n = 0;
  for (const g of list || []) {
    if (g.kind === "event" && g.eventEnd && g.eventEnd < todayJST) continue;
    if (exists.has(g.japanese + "|" + g.pref) || C.placesById.has(g.id)) continue;
    exists.add(g.japanese + "|" + g.pref);
    const p = {...g, precision: "official", approx: false, general: true, official: true, checked: "2026-12-10", query: g.japanese + " " + (g.address || "")};
    if (g.kind === "event") p.note = [g.dateText || [g.eventStart, g.eventEnd].filter(Boolean).join("–"), g.note].filter(Boolean).join("｜");
    C.places.push(p); C.placesById.set(p.id, p); n++;
  }
  return n;
}
addCity(window.ATLAS_CITY);
const cityLoads = new Map();
/* 回傳 Promise<新增筆數>；prefs 省略＝四市全部。同一市只抓一次。 */
function loadCity(prefs = Object.keys(CITY_FILES)) {
  return Promise.all(prefs.filter(p => CITY_FILES[p]).map(pref => {
    if (!cityLoads.has(pref)) cityLoads.set(pref, fetch(new URL("./assets/city/" + CITY_FILES[pref] + ".json?v=" + CITY_VER, document.baseURI))
      .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(addCity).catch(() => { cityLoads.delete(pref); return 0; }));
    return cityLoads.get(pref);
  })).then(ns => ns.reduce((a, b) => a + b, 0));
}
const cityPending = () => Object.keys(CITY_FILES).some(p => !cityLoads.has(p));

/* ---------- 自訂地點（本機） ---------- */
const customKey = "japan-atlas-custom-v1";
function loadCustom() { try { const x = JSON.parse(localStorage.getItem(customKey) || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } }
function saveCustom() { try { localStorage.setItem(customKey, JSON.stringify(C.places.filter(p => p.kind === "custom"))); } catch {} }
for (const p of loadCustom()) if (p?.id && p.coords && !C.placesById.has(p.id)) { C.places.push(p); C.placesById.set(p.id, p); }
function addCustom({title, coords, address = "", pref = "", note = "", source = "", japanese = ""}) {
  const p = {id: "custom-" + crypto.randomUUID().slice(0, 8), title: title || address || "自訂地點", japanese, kind: "custom", pref: pref || "", coords,
    precision: "user", address, query: address || title, note: note || "自己新增的地點", source, custom: true};
  C.places.push(p); C.placesById.set(p.id, p); saveCustom(); return p;
}
function removeCustom(id) {
  const i = C.places.findIndex(p => p.id === id && p.kind === "custom");
  if (i >= 0) { C.places.splice(i, 1); C.placesById.delete(id); saveCustom(); }
}

/* ---------- 地理編碼（瀏覽器端） ---------- */
const prefByCode = new Map(A.prefs.map(p => [String(p.id).padStart(2, "0"), p.name]));
async function reversePref(lat, lon) {
  try {
    const r = await fetch("https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=" + lat + "&lon=" + lon);
    const j = await r.json(); const code = j?.results?.muniCd;
    return {pref: code ? prefByCode.get(String(code).padStart(5, "0").slice(0, 2)) || "" : "", address: j?.results?.lv01Nm || ""};
  } catch { return {pref: "", address: ""}; }
}
async function geocode(q) {
  const out = [];
  const tasks = [
    fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + encodeURIComponent(q)).then(r => r.json()).then(j =>
      j.slice(0, 5).forEach(f => out.push({title: f.properties.title, coords: [f.geometry.coordinates[1], f.geometry.coordinates[0]], source: "國土地理院地址"}))).catch(() => {}),
    fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=jp&limit=6&accept-language=ja&q=" + encodeURIComponent(q)).then(r => r.json()).then(j =>
      j.forEach(x => out.push({title: x.name || x.display_name.split(",")[0], detail: x.display_name, coords: [+x.lat, +x.lon], source: "OpenStreetMap"}))).catch(() => {})
  ];
  await Promise.all(tasks);
  const seen = new Set();
  return out.filter(x => { const k = x.coords.map(v => v.toFixed(4)).join(","); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---------- 主題包 ---------- */
const themeKey = "japan-atlas-theme-v1";
let theme = "general";
try { theme = localStorage.getItem(themeKey) === "rilakkuma" ? "rilakkuma" : "general"; } catch {}
function setTheme(t) { theme = t === "rilakkuma" ? "rilakkuma" : "general"; try { localStorage.setItem(themeKey, theme); } catch {} document.documentElement.dataset.theme = theme; }
document.documentElement.dataset.theme = theme;

/* ---------- 搜尋輔助：同義詞、多語 ---------- */
const SYN = [
  ["站","車站","駅","station","えき"],["機場","空港","airport"],["寺","寺院","temple"],["神社","shrine","じんじゃ"],["城","castle","じょう"],
  ["拉拉熊","リラックマ","rilakkuma","懶懶熊"],["拉麵","ラーメン","ramen","拉面"],["壽司","寿司","すし","sushi"],["咖啡","カフェ","cafe","coffee","喫茶"],
  ["便利商店","コンビニ","超商","convenience"],["藥妝","ドラッグストア","drugstore","藥局"],["溫泉","温泉","onsen","おんせん"],["市場","いちば","market"],
  ["迪士尼","ディズニー","disney"],["環球影城","ユニバーサル","usj","universal"],["吉伊卡哇","ちいかわ","chiikawa"],["寶可夢","ポケモン","pokemon"],
  ["居酒屋","izakaya"],["燒肉","焼肉","yakiniku"],["天婦羅","天ぷら","tempura"],["烏龍麵","うどん","udon"],["蕎麥麵","そば","soba"],["百貨","百貨店","デパート","department"],
  ["東京","tokyo","とうきょう"],["大阪","osaka","おおさか"],["京都","kyoto","きょうと"],["北海道","hokkaido"],["札幌","sapporo"],["奈良","nara"],["神戶","神戸","kobe"],
  ["橫濱","横浜","yokohama"],["名古屋","nagoya"],["福岡","fukuoka","博多","hakata"],["沖繩","沖縄","okinawa"],["廣島","広島","hiroshima"],["鎌倉","kamakura"],
  ["箱根","hakone"],["淺草","浅草","asakusa"],["新宿","shinjuku"],["澀谷","渋谷","shibuya"],["原宿","harajuku"],["銀座","ginza"],["池袋","ikebukuro"],["秋葉原","akihabara"],
  ["嵐山","arashiyama"],["祇園","gion"],["金閣寺","鹿苑寺","kinkakuji"],["清水寺","kiyomizu"],["伏見稻荷","伏見稲荷","fushimi inari"]
];
const synIndex = new Map();
for (const group of SYN) for (const w of group) synIndex.set(w.toLowerCase(), group.map(x => x.toLowerCase()));

/* OSM 類別（給「在地圖範圍搜尋」用） */
const OSM_CATS = [
  {key:"ramen", label:"拉麵店", words:["拉麵","ラーメン","ramen","拉面"], q:'nwr["amenity"="restaurant"]["cuisine"~"ramen"]'},
  {key:"sushi", label:"壽司店", words:["壽司","寿司","sushi","すし"], q:'nwr["amenity"="restaurant"]["cuisine"~"sushi"]'},
  {key:"cafe", label:"咖啡店", words:["咖啡","カフェ","cafe","coffee","喫茶"], q:'nwr["amenity"="cafe"]'},
  {key:"konbini", label:"便利商店", words:["便利商店","コンビニ","超商","convenience","7-11","全家","羅森"], q:'nwr["shop"="convenience"]'},
  {key:"drug", label:"藥妝店", words:["藥妝","ドラッグストア","drugstore","藥局","松本清"], q:'nwr["shop"~"chemist|pharmacy"]'},
  {key:"izakaya", label:"居酒屋", words:["居酒屋","izakaya"], q:'nwr["amenity"~"pub|bar|restaurant"]["cuisine"~"japanese|izakaya"]'},
  {key:"yakiniku", label:"燒肉店", words:["燒肉","焼肉","yakiniku"], q:'nwr["amenity"="restaurant"]["cuisine"~"barbecue|yakiniku|korean"]'},
  {key:"udon", label:"烏龍麵／蕎麥麵", words:["烏龍麵","うどん","udon","蕎麥","そば","soba"], q:'nwr["amenity"="restaurant"]["cuisine"~"udon|soba|noodle"]'},
  {key:"restaurant", label:"餐廳", words:["餐廳","美食","吃","restaurant"], q:'nwr["amenity"="restaurant"]'},
  {key:"toilet", label:"廁所", words:["廁所","トイレ","toilet"], q:'nwr["amenity"="toilets"]'},
  {key:"coin", label:"投幣置物櫃", words:["置物櫃","コインロッカー","locker"], q:'nwr["amenity"="locker"]'},
  {key:"atm", label:"ATM", words:["atm","提款"], q:'nwr["amenity"="atm"]'},
  {key:"hotel", label:"住宿", words:["飯店","旅館","住宿","ホテル","hotel"], q:'nwr["tourism"~"hotel|guest_house|hostel"]'},
  {key:"100yen", label:"百元商店", words:["百元","100円","大創","daiso"], q:'nwr["shop"="variety_store"]'},
  {key:"mall", label:"百貨／商場", words:["百貨","商場","mall","デパート"], q:'nwr["shop"~"department_store|mall"]'}
];
function osmCategory(q) {
  const s = String(q || "").toLowerCase().trim();
  if (!s) return null;
  return OSM_CATS.find(c => c.words.some(w => s.includes(w.toLowerCase()))) || null;
}
async function osmSearch(cat, bounds) {
  const [s, w, n, e] = bounds;
  const query = "[out:json][timeout:20];(" + cat.q + "(" + [s, w, n, e].map(v => v.toFixed(4)).join(",") + "););out center 60;";
  const r = await fetch("https://overpass-api.de/api/interpreter", {method: "POST", body: "data=" + encodeURIComponent(query), headers: {"Content-Type": "application/x-www-form-urlencoded"}});
  if (!r.ok) throw Error("overpass " + r.status);
  const j = await r.json();
  return j.elements.map(x => {
    const t = x.tags || {}, lat = x.lat ?? x.center?.lat, lon = x.lon ?? x.center?.lon;
    if (lat == null || !(t.name || t["name:ja"] || t.brand)) return null;
    const name = t["name:zh"] || t.name || t["name:ja"] || t.brand;
    return {id: "osm-" + x.type[0] + x.id, title: name, japanese: t["name:ja"] || t.name || "", kind: "osm", osmLabel: cat.label, coords: [lat, lon], precision: "poi",
      hours: t.opening_hours || "", address: [t["addr:city"], t["addr:quarter"], t["addr:neighbourhood"], t["addr:block_number"], t["addr:housenumber"]].filter(Boolean).join(""),
      note: cat.label + (t.cuisine ? "・" + t.cuisine : "") + "（OpenStreetMap 社群資料，營業時間以店家為準）", query: (t.name || name) + " " + (t["addr:city"] || ""),
      href: "https://www.openstreetmap.org/" + x.type + "/" + x.id, pref: "", source: "OpenStreetMap", temp: true};
  }).filter(Boolean);
}
function registerTemp(list) { for (const p of list) if (!C.placesById.has(p.id)) C.placesById.set(p.id, p); }

/* ---------- 營業中判斷 ---------- */
function openNow(p, at = new Date()) {
  // 支援全形數字與冒號、「～」、多段時間（如 11:00～15:00 18:00～21:00）。無法判斷時回傳 null。
  const h = String(p.hours || "").normalize("NFKC").replace(/[～〜~－—–]/g, "-");
  const ranges = [...h.matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)];
  if (!ranges.length) return null;
  const jst = new Date(at.getTime() + 9 * 3600000), now = jst.getUTCHours() * 60 + jst.getUTCMinutes();
  return ranges.some(m => { const a = +m[1] * 60 + +m[2]; let b = +m[3] * 60 + +m[4]; if (b <= a) b += 1440; return (now >= a && now < b) || (now + 1440 >= a && now + 1440 < b); });
}

window.ATLAS_GENERAL_API = {KINDS, addCustom, removeCustom, saveCustom, geocode, reversePref, get theme() { return theme; }, setTheme, synIndex, osmCategory, osmSearch, OSM_CATS, registerTemp, openNow, loadCity, cityPending, CITY_FILES};
})();
