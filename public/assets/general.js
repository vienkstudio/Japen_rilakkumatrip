/* 通用日本旅遊資料層：補座標、併入一般景點、類別與主題包、自訂地點。載入於 catalog.js 之後、其他模組之前。 */
(() => {
"use strict";
const A = window.ATLAS, C = window.ATLAS_CATALOG;
if (!A || !C) return;

/* ---------- 類別 ---------- */
const KINDS = {
  sight:     {label:"景點地標", icon:"camera", color:"#2f6fa8"},
  temple:    {label:"寺社",     icon:"torii",    color:"#c2412d"},
  castle:    {label:"城郭",     icon:"castle",   color:"#a0671a"},
  nature:    {label:"自然景觀", icon:"mountain", color:"#2e8b57"},
  park:      {label:"公園庭園", icon:"tree",     color:"#2e8b57"},
  museum:    {label:"博物館",   icon:"museum",   color:"#7a4fb0"},
  themepark: {label:"主題樂園", icon:"wheel",    color:"#7a4fb0"},
  zoo:       {label:"動物園・水族館", icon:"paw", color:"#7a4fb0"},
  shopping:  {label:"購物街",   icon:"bag",     color:"#d9772b"},
  market:    {label:"市場・小吃", icon:"basket",   color:"#d9772b"},
  onsen:     {label:"溫泉",     icon:"onsen",    color:"#c4407c"},
  hotel:     {label:"住宿",     icon:"bed",      color:"#5b6b8c"},
  transport: {label:"車站・機場", icon:"train",  color:"#2f6fa8"},
  food:      {label:"美食",     icon:"food",     color:"#d9772b"},
  experience:{label:"體驗",     icon:"palette",    color:"#7a4fb0"},
  viewpoint: {label:"展望・夜景", icon:"view", color:"#2f6fa8"},
  event:     {label:"活動",     icon:"party", color:"#c4407c"},
  dish:      {label:"鄉土料理", icon:"soup",     color:"#d9772b"},
  craft:     {label:"傳統工藝・手作", icon:"craft", color:"#7a4fb0"},
  heritage:  {label:"古蹟・文化財", icon:"pagoda", color:"#a0671a"},
  custom:    {label:"我的地點", icon:"pin",      color:"#1f4536"},
  osm:       {label:"OSM 搜尋結果", icon:"pin",  color:"#6b6258"}
};
const OLD = {official:"bear",rilanowa:"bear",theme:"bear",retail:"bear",heritage:"pagoda",craft:"craft",food:"food",fireworks:"spark",event:"party"};
const OLD_COLORS = {official:"#8a5a3b",rilanowa:"#8a5a3b",theme:"#8a5a3b",retail:"#8a5a3b",food:"#d9772b",craft:"#7a4fb0",heritage:"#a0671a",fireworks:"#c4407c",event:"#c4407c"};
window.ATLAS_KINDS = {
  icon: k => KINDS[k]?.icon || OLD[k] || "pin",
  /* 同類再依名稱細分：神社鳥居、寺院佛堂、教堂、機場、港口、水岸、高塔、咖啡 */
  iconOf: p => {
    const t = [p.title, p.japanese].filter(Boolean).join(" "), has = re => re.test(t);
    if (/^(temple|sight|nature|heritage)$/.test(p.kind) && has(/教堂|教会|教會|座堂|聖堂|修道院|修女院/)) return "church";
    switch (p.kind) {
      case "temple": return has(/神社|神宮|大社|八幡|天[滿満]宮|稲荷|稻荷|明神|東照宮|[宮]( |$)/) ? "torii" : "hall";
      case "transport": return has(/機場|空港/) ? "plane" : has(/港|碼頭|フェリー|渡輪/) ? "ship" : "train";
      case "nature": return has(/(館|會館|会館)( |$)/) ? "landmark" : has(/(瀑布|滝|瀧|湖|沼|池|川|溪|渓|峽|峡|海岸|海灘|海|浜|濱|灘|岬|灣|湾)( |$)/) ? "waves" : has(/島( |$)/) ? "palm" : "mountain";
      case "sight": case "viewpoint": return has(/機場|空港/) ? "plane" : has(/塔|タワー|晴空樹|スカイツリー|tower/i) ? "tower" : KINDS[p.kind].icon;
      case "heritage": return has(/城(跡|址)?( |$)/) ? "castle" : "pagoda";
      case "food": return has(/咖啡|カフェ|珈琲|喫茶|caf[eé]|coffee/i) ? "coffee" : "food";
      default: return KINDS[p.kind]?.icon || OLD[p.kind] || "pin";
    }
  },
  color: k => KINDS[k]?.color || OLD_COLORS[k] || "#55606b",
  label: k => KINDS[k]?.label || C.labels[k] || "地點"
};
for (const [k, v] of Object.entries(KINDS)) C.labels[k] = v.label;

const BEAR = ["official","rilanowa","theme","retail"];
C.categoryKinds = {
  sight:["sight","transport","viewpoint"], temple:["temple"], castle:["castle","heritage"], nature:["nature","park","viewpoint"],
  museum:["museum"], fun:["themepark","zoo"], shopping:["shopping","market","retail"], onsen:["onsen"], stay:["hotel"],
  food:["food","market","dish"], culture:["heritage","craft","temple","castle","experience"], event:["event","fireworks"],
  bear:BEAR, mine:["custom"]
};
C.categories.splice(0, C.categories.length,
  ["all","全部"],["sight","景點地標"],["temple","寺社"],["castle","城・古蹟"],["nature","自然・公園"],
  ["museum","博物館"],["fun","樂園・動物園"],["shopping","購物・市場"],["food","美食"],["onsen","溫泉"],["stay","住宿"],
  ["culture","文化體驗"],["event","活動"],["bear","拉拉熊主題"],["mine","我的地點"]);

/* ---------- 既有地點補座標 ---------- */
const fixes = window.ATLAS_GEO_FIXES || {}, NAMES = window.ATLAS_NAME_FIXES || {};
function nameFix(p) { const v = NAMES[p.title]; if (v) { p.japanese ||= p.title; p.title = v; } }
/* 文化體驗、餐廳等由較晚載入的檔案加入，app.js 開頭再補一次 */
function lateFixes() {
  for (const p of C.places) {
    const f = fixes[p.id];
    if (f && !p.coords) { p.coords = [f[0], f[1]]; p.precision = f[2]; p.approx = f[2] === "area"; }
    nameFix(p);
  }
}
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
for (const p of C.places) nameFix(p);

/* 店家公告（San-X，2026-12-16 查核）：到期後自動不顯示 */
const NOTICES = [
  {ids: ["official-18", "rilanowa-52"], until: "2027-01-31", text: "【閉店公告】2027/1/31 為神戶店最後營業日；1/25 起單筆含拉拉熊商品滿 ¥2,500 送磁鐵（送完為止）。之後由三宮 KIDDY LAND 3F 快閃店接續，開幕日待公告。",
   href: "https://www.san-x.co.jp/ja/store-blogs/2026-12-post-0236310/"}
];
for (const n of NOTICES) for (const id of n.ids) {
  const p = C.placesById.get(id);
  if (!p) continue;
  if (new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Tokyo"}).format(new Date()) > n.until) { p.closedNotice = "2027/1/31 已閉店"; p.note = "【已閉店】" + (p.note || ""); continue; }
  p.note = n.text + (p.note ? "\n" + p.note : "");
  p.sources = [...(p.sources || (p.href ? [["店家官方頁", p.href]] : [])), ["閉店公告（San-X）", n.href]];
}

/* ---------- 四市官方來源點位（京都・大阪・名古屋・神戶）：首頁畫好後才分市抓取，過期活動不載入 ---------- */
const todayJST = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Tokyo"}).format(new Date());
const CITY_FILES = {"京都": "kyoto", "大阪": "osaka", "愛知": "aichi", "兵庫": "hyogo"}, CITY_VER = 7;
/* 官方開放資料把飯店混在寺社、公園、景點裡，依名稱改歸「住宿」 */
const isHotel = g => /ホテル|ホステル|ゲストハウス|飯店|HOTEL/i.test(g.title + (g.japanese || "")) && !["event", "food", "onsen", "heritage", "dish", "craft", "experience", "hotel"].includes(g.kind);
function addCity(list) {
  let n = 0;
  for (const g of list || []) {
    if (g.kind === "event" && g.eventEnd && g.eventEnd < todayJST) continue;
    if (exists.has(g.japanese + "|" + g.pref) || C.placesById.has(g.id)) continue;
    exists.add(g.japanese + "|" + g.pref);
    const p = {...g, precision: "official", approx: false, general: true, official: true, checked: "2026-12-10", query: g.japanese + " " + (g.address || "")};
    if (isHotel(p)) p.kind = "hotel";
    if (g.kind === "event") p.note = [g.dateText || [g.eventStart, g.eventEnd].filter(Boolean).join("–"), g.note].filter(Boolean).join("｜");
    applyPatch(p); C.places.push(p); C.placesById.set(p.id, p); n++;
  }
  return n;
}
addCity(window.ATLAS_CITY);
const cityLoads = new Map();
/* 回傳 Promise<新增筆數>；prefs 省略＝四市全部。同一市只抓一次。 */
let loadCity = function (prefs = Object.keys(CITY_FILES)) {
  return Promise.all(prefs.filter(p => CITY_FILES[p]).map(pref => {
    if (!cityLoads.has(pref)) cityLoads.set(pref, fetch(new URL("./assets/city/" + CITY_FILES[pref] + ".json?v=" + CITY_VER, document.baseURI))
      .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(addCity).catch(() => { cityLoads.delete(pref); return 0; }));
    return cityLoads.get(pref);
  })).then(ns => ns.reduce((a, b) => a + b, 0));
}
/* ---------- 全國主題資料（日本遺產、傳統工藝、手作體驗、鄉土料理、RilaNowa、拉拉熊動態）：與四市一起延遲載入 ---------- */
const NATIONAL_VER = 4;
let nationalLoad = null;
/* 精簡欄位見 scripts/data/build-national.py */
const N_PREFIX = {"$1": "https://japan-heritage.bunka.go.jp/ja/culturalproperties/result/", "$2": "https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/", "$3": "https://kougeihin.jp/craft/"};
const N_LINK = {heritage: "日本遺產官方頁（文化廳）", craft: "傳統工藝品介紹（伝統的工芸品産業振興協会）", dish: "食材與做法（農林水產省）",
  rilanowa: "RilaNowa 認證店名錄（San-X）", event: "San-X 官方公告", experience: "場館頁面"};
const N_SOURCE = {heritage: "日本遺產", craft: "傳統工藝品", dish: "農林水產省 鄉土料理", rilanowa: "San-X RilaNowa", event: "San-X 官方公告", experience: "手作與參觀"};
function expandNational(g) {
  const href = g.h ? (N_PREFIX[g.h.slice(0, 2)] ? N_PREFIX[g.h.slice(0, 2)] + g.h.slice(2) : g.h) : "";
  const p = {id: g.i, title: g.t, japanese: g.j || g.t, kind: g.k, pref: g.p, prefs: g.ps, coords: g.c, precision: g.c ? (g.r || "address") : "none",
    approx: g.r === "area", address: g.a, area: g.ar, href, sources: [...(href ? [[N_LINK[g.k] || "來源頁面", href]] : []), ...(g.xl || [])],
    source: N_SOURCE[g.k], checked: "2026-12-16", general: true, national: true, query: (g.j || g.t) + " " + (g.a || g.ar || g.p)};
  if (g.k === "heritage") p.note = "日本遺產「" + (g.st || "") + "」構成文化財" + (g.g ? "・" + g.g : "") + "。含文物、祭典與未開放資產，能否參觀請查各管理單位。";
  else if (g.k === "craft") p.note = "經濟產業大臣指定傳統工藝品・" + (g.n || "") + "。可在產地工房、資料館或百貨物產展找；參觀與體驗另查。" + (g.u && g.c ? "地圖標示的是產地組合「" + g.u + "」所在地，去之前先聯絡。" : "");
  else if (g.k === "dish") { p.note = (g.n || "").replace("餐廳供應另查。", "") + "按「查地點」可在 Google Maps 找吃得到的店。"; p.query = (g.j || g.t) + " " + g.p; }
  else p.note = g.n || "";
  if (g.k === "rilanowa" || g.k === "event") p.theme = "rilakkuma";
  if (g.k === "event") { p.eventStart = g.es; p.eventEnd = g.ee; p.dateText = [g.es, g.ee].filter(Boolean).join(" – "); }
  return p;
}
function addNational(list) {
  let n = 0;
  const evTitles = new Set((A.events || []).map(e => e.title));
  for (const raw of list || []) {
    const p = expandNational(raw);
    if (p.kind === "event" && p.eventEnd && p.eventEnd < todayJST) continue;
    const k = p.japanese + "|" + p.pref;
    if (C.placesById.has(p.id) || (p.kind !== "dish" && p.kind !== "craft" && exists.has(k))) continue;
    exists.add(k);
    if (p.theme === "rilakkuma" && p.kind === "event" && A.events && !evTitles.has(p.title))
      A.events.push({id: p.id, when: p.dateText, title: p.title, start: p.eventStart || null, end: p.eventEnd || p.eventStart || null, kind: "event", href: p.href,
        prefs: (p.prefs || [p.pref]).filter(n => window.ATLAS.prefs.some(x => x.name === n)), note: p.note || "", venue: p.address || ""});
    applyPatch(p); C.places.push(p); C.placesById.set(p.id, p); n++;
  }
  return n;
}
function loadNational() {
  if (!nationalLoad) nationalLoad = fetch(new URL("./assets/national.json?v=" + NATIONAL_VER, document.baseURI))
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(addNational).catch(e => { console.warn("全國資料載入失敗：", e?.message || e); nationalLoad = null; return 0; });
  return nationalLoad;
}
/* ---------- Wikidata 擴充（各縣景點、Commons 照片、名稱比對補座標）：見 scripts/data/build-extra.py ---------- */
const EXTRA_VER = 8, PH = window.ATLAS_PHOTOS || (window.ATLAS_PHOTOS = {});
let extraPatch = {}, extraLoad = null;
function applyPatch(p) {
  const e = extraPatch[p.id];
  if (!e) return;
  if (e.ph && !p.photo && PH[e.ph]) p.photo = e.ph;
  if (e.c && !p.coords) { p.coords = e.c; p.precision = "wikidata"; p.approx = false; }
  if (e.q && !p.wikidata) p.wikidata = e.q;
  if (e.rk && !p.rank) p.rank = e.rk;
}
function addExtra(x) {
  const licUrl = l => { const m = /^CC (BY(?:-SA)?) (\d\.\d)( jp)?/i.exec(l || ""); return m ? "https://creativecommons.org/licenses/" + m[1].toLowerCase() + "/" + m[2] + "/" + (m[3] ? "jp/" : "") : /^CC0/.test(l) ? "https://creativecommons.org/publicdomain/zero/1.0/" : ""; };
  const file = k => encodeURIComponent(k.replace(/ /g, "_"));
  /* 直接連縮圖伺服器，省掉轉址；原圖比縮圖小時會失敗，由 thumb() 的 onerror 改用 alt */
  const thumbUrl = (k, h, w) => "https://upload.wikimedia.org/wikipedia/commons/thumb/" + h[0] + "/" + h + "/" + file(k) + "/" + w + "px-" + file(k) + (/\.svg$/i.test(k) ? ".png" : /\.tiff?$/i.test(k) ? ".jpg" : "");
  for (const [k, v] of Object.entries(x.photos || {}))
    PH[k] = {src: thumbUrl(k, v[2], 960), small: thumbUrl(k, v[2], 250), alt: "https://commons.wikimedia.org/wiki/Special:FilePath/" + file(k) + "?width=500", label: "", author: v[0], license: v[1], licenseUrl: licUrl(v[1]),
      source: "https://commons.wikimedia.org/wiki/File:" + file(k), type: "實景照", remote: true};
  extraPatch = x.patch || {};
  for (const p of C.places) { applyPatch(p); if (p.photo && PH[p.photo] && !PH[p.photo].label) PH[p.photo].label = p.title; }
  let n = 0;
  for (const g of x.places || []) {
    if (C.placesById.has(g.i) || exists.has(g.j + "|" + g.p)) continue;
    exists.add(g.j + "|" + g.p);
    const p = {id: g.i, title: g.t, japanese: g.j, kind: g.k, pref: g.p, coords: g.c, precision: "wikidata", approx: false, note: g.n || "", aliases: g.al || "",
      href: "https://www.wikidata.org/wiki/" + g.i.slice(3), site: g.s, photo: g.ph, rank: g.rk, general: true, source: "Wikidata", query: g.j + " " + g.p,
      sources: [["Wikidata 條目", "https://www.wikidata.org/wiki/" + g.i.slice(3)], ...(g.s ? [["官方網站", g.s]] : [])]};
    if (p.photo && PH[p.photo] && !PH[p.photo].label) PH[p.photo].label = p.title;
    C.places.push(p); C.placesById.set(p.id, p); n++;
  }
  return n;
}
function loadExtra() {
  if (!extraLoad) extraLoad = fetch(new URL("./assets/extra.json?v=" + EXTRA_VER, document.baseURI))
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(addExtra).catch(e => { console.warn("擴充資料載入失敗：", e?.message || e); extraLoad = null; return 0; });
  return extraLoad;
}
/* ---------- 重複地點（N16、異體字）：同名且相距 1.5 km 內只留一筆（有照片、排名、官方者優先）。
   被併掉的 id 仍指向留下的那筆，收藏與行程不會失效；來源連結與說明併入。 ---------- */
const VARIANT = {"澤":"沢","邊":"辺","邉":"辺","嶋":"島","龍":"竜","櫻":"桜","濱":"浜","廣":"広","國":"国","當":"当","德":"徳","藏":"蔵","瀧":"滝","驛":"駅","寳":"宝","寶":"宝","髙":"高","﨑":"崎","黑":"黒","圓":"円","塚":"塚","條":"条","舊":"旧","學":"学","齋":"斎","齊":"斉","佛":"仏","戶":"戸","戸":"戸","鄉":"郷","臺":"台","萬":"万","與":"与","澁":"渋","廳":"庁","縣":"県","樂":"楽","館":"館","繪":"絵","園":"園","觀":"観","縄":"縄","繩":"縄","區":"区","岳":"岳","嶽":"岳"};
const normName = s => String(s || "").replace(/[（(][^）)]*[)）]/g, "").replace(/[\s・･\-ー－]/g, "").replace(/./g, c => VARIANT[c] || c);
const DEDUPE_SKIP = new Set(["event", "dish", "craft", "rilanowa", "official", "retail", "theme", "custom", "hotel", "food", "osm"]);
const kmOf = (a, b) => 111.2 * Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180));
const prio = p => (p.photo ? 4 : 0) + (p.rank ? 2 : 0) + (p.official ? 1 : 0) + (p.id.startsWith("wd-") ? 1 : 0);
function dedupe() {
  const groups = new Map(), gone = new Set();
  for (const p of C.places) {
    if (!p.coords || DEDUPE_SKIP.has(p.kind)) continue;
    for (const k of new Set([normName(p.japanese), normName(p.title)])) if (k.length >= 2) (groups.get(k) || groups.set(k, []).get(k)).push(p);
  }
  /* 手作體驗在精選資料與全國索引各有一筆：同名同縣以精選那筆為準 */
  const exp = new Map(C.places.filter(p => p.experience).map(p => [p.title + "|" + p.pref, p]));
  for (const b of C.places) {
    const a = b.national && b.kind === "experience" ? exp.get(b.title + "|" + b.pref) : null;
    if (a) { gone.add(b.id); C.placesById.set(b.id, a); }
  }
  /* 官方店與認證店名錄是同一家（電話相同）：留官方店，店名用名錄的完整名稱（審查 N16） */
  const tel = p => String(p.tel || "").replace(/\D/g, ""), shop = new Map(C.places.filter(p => p.kind === "official" && tel(p)).map(p => [tel(p), p]));
  for (const b of C.places) {
    const a = b.kind === "rilanowa" ? shop.get(tel(b)) : null; if (!a) continue;
    gone.add(b.id); C.placesById.set(b.id, a); a.aliases = [a.aliases, a.title, b.japanese].filter(Boolean).join(" "); a.title = b.title; a.japanese = b.japanese || a.japanese; a.address ||= b.address; a.coords ||= b.coords;
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => prio(b) - prio(a));
    for (let i = 0; i < list.length; i++) {
      const a = list[i]; if (gone.has(a.id)) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]; if (a === b || gone.has(b.id) || kmOf(a.coords, b.coords) > 1.5) continue;
        gone.add(b.id); C.placesById.set(b.id, a);
        const have = new Set((a.sources || []).map(x => x[1]));
        a.sources = [...(a.sources || []), ...(b.sources || []).filter(x => x[1] && !have.has(x[1]))];
        if (!a.note && b.note) a.note = b.note;
      }
    }
  }
  for (let i = C.places.length - 1; i >= 0; i--) if (gone.has(C.places[i].id)) C.places.splice(i, 1);
  return gone.size;
}
const _loadCity = loadCity;
loadCity = (prefs) => Promise.all([_loadCity(prefs), prefs ? 0 : loadNational(), prefs ? 0 : loadExtra()]).then(([a, b, c]) => { dedupe(); return reapplyDetails(a + b + c); });
const cityPending = () => !nationalLoad || !extraLoad || Object.keys(CITY_FILES).some(p => !cityLoads.has(p));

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
  ["遊樂園","主題樂園","樂園","テーマパーク","遊園地","amusement"],["水族館","aquarium","すいぞくかん"],["動物園","zoo"],["博物館","美術館","museum"],
  ["夜景","展望台","展望","viewpoint"],["瀑布","滝","waterfall"],["溫泉街","温泉街"],["城","城跡","城址"],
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
  {key:"hostel", label:"青年旅館・背包客棧", words:["青年旅館","背包客","hostel","ゲストハウス","民宿","膠囊"], q:'nwr["tourism"~"hostel|guest_house"]'},
  {key:"onsen-bath", label:"錢湯・日歸溫泉", words:["錢湯","銭湯","日歸溫泉","日帰り温泉","泡湯"], q:'nwr["amenity"="public_bath"]'},
  {key:"souvenir", label:"伴手禮・特產店", words:["伴手禮","土產","お土産","特產","名產"], q:'nwr["shop"~"gift|confectionery|souvenir"]'},
  {key:"bus", label:"巴士站", words:["巴士","公車","バス停","bus"], q:'nwr["highway"="bus_stop"]'},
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

/* 依類別補搜尋詞：搜「親子」「雨天」等找得到對應類別 */
const KIND_WORDS = {themepark: "親子 遊樂園 樂園", zoo: "親子 動物園 水族館 雨天備案", museum: "雨天備案 室內", park: "親子 散步 賞花", nature: "健行 絕景",
  onsen: "泡湯 溫泉", viewpoint: "夜景 展望", heritage: "古蹟 文化財 歷史", castle: "古蹟 歷史", temple: "古蹟 參拜 御朱印", craft: "手作 伴手禮 工藝",
  experience: "手作 體驗 DIY", dish: "鄉土料理 在地美食", market: "小吃 市場 伴手禮", shopping: "購物 伴手禮"};
/* ---------- 景點詳細資料（簡介、開放時間、門票、背景）：每縣一檔，看到該縣才載入。見 scripts/data/build-details.py ---------- */
const DETAIL_VER = 9, detailLoads = new Map(), detailRows = [];
/* 縣檔可能比全國／擴充地點先到：地點陸續加入後再補套一次 */
function reapplyDetails(n) { detailRows.forEach(applyDetails); return n; }
function applyDetails(rows) {
  if (!detailRows.includes(rows)) detailRows.push(rows);
  for (const [id, d] of Object.entries(rows)) {
    const p = C.placesById.get(id); if (!p || p.more) continue;
    p.more = d;
    if (d.n) { p.japanese ||= p.title; p.title = d.n; }
    if (d.h && !p.hours) { p.hours = d.h; p.hoursFrom = "osm"; }
    if (d.c && !p.address) p.city = d.c;
    for (const [k, f] of [["price", "f"], ["tel", "t"], ["site", "u"], ["address", "a"]]) if (d[f] && !p[k]) p[k] = d[f];
  }
}
function ensureDetails(prefNames) {
  const need = [...new Set(prefNames)].map(n => window.ATLAS.prefs.find(p => p.name === n)).filter(p => p && !detailLoads.has(p.id));
  if (!need.length) return null;
  return Promise.all(need.map(p => {
    const job = fetch(new URL("./assets/details/" + p.id + ".json?v=" + DETAIL_VER, document.baseURI)).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
      .then(applyDetails).catch(() => {});
    detailLoads.set(p.id, job); return job;
  }));
}
const detailsReady = n => { const p = window.ATLAS.prefs.find(x => x.name === n); return (p && detailLoads.get(p.id)) || Promise.resolve(); };
window.ATLAS_GENERAL_API = {lateFixes, KIND_WORDS, dedupe, ensureDetails, detailsReady, resetDetails: () => detailLoads.clear(), KINDS, addCustom, removeCustom, saveCustom, geocode, reversePref, get theme() { return theme; }, setTheme, synIndex, osmCategory, osmSearch, OSM_CATS, registerTemp, openNow, loadCity, cityPending, CITY_FILES};
})();
