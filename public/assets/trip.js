/* 行程模組 v2：時間軸、實際路線與交通時間、拖曳排序與跨天移動、備註、缺座標提示、
   一致的「加入行程」流程、自訂地點、參訪紀錄、匯入匯出、分享連結、列印與雲端同步。
   載入於 planner.js 之後、app.js 之前；透過 ATLAS_PLANNER / ATLAS_TASKS 的公開介面接入。 */
(() => {
"use strict";
const P = window.ATLAS_PLANNER, C = window.ATLAS_CATALOG, A = window.ATLAS, G = window.ATLAS_GENERAL_API, K = window.ATLAS_KINDS;
if (!P || !C) return;
let api = null, local = null, save = () => {};
const TV = {day: null, open: null, fitSig: "", addResults: [], geoResults: []};
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, s => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
const app = () => window.ATLAS_APP;
const icon = n => app()?.icon(n) || "";
const btn = (key, id, label, cls = "btn", sym = "") => '<button type="button" class="' + cls + '" data-' + key + '="' + esc(id) + '">' + (sym ? icon(sym) : "") + esc(label) + "</button>";
const notify = t => (api || app())?.notify(t);
const num = v => v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v);
const toMin = t => /^\d{1,2}:\d{2}$/.test(t || "") ? t.split(":").reduce((n, v) => n * 60 + +v, 0) : null;
const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const ceil5 = m => Math.ceil(m / 5) * 5;
const fmtKm = km => km < 1 ? Math.round(km * 1000) + " m" : km.toFixed(1) + " km";
const fmtDur = m => m < 60 ? m + " 分" : Math.floor(m / 60) + " 小時" + (m % 60 ? " " + (m % 60) + " 分" : "");
const km = (a, b) => window.ATLAS_MAP.km(a, b);
const jstToday = () => new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Tokyo"}).format(new Date());

/* ---------- 列資料 ---------- */
const active = r => r.status !== "取消";
const place = r => P.rowPlace(r);
const coordsOf = r => { const p = place(r); return Array.isArray(p.coords) && p.coords.length === 2 ? p.coords : null; };
const approxOf = r => { if (r.coordsPrecision === "user") return false; const p = C.placesById.get(r.place); return !!(p?.approx) && !Object.hasOwn(r, "coordsPrecision"); };
const rowsOn = day => local.trip.filter(r => (r.date || "") === day);
const stayOf = r => (num(r.minutes) ?? 60) + (num(r.mealMinutes) || 0) + (num(r.pickupMinutes) || 0);
const range = () => P.days(api.state.tripStart, api.state.tripEnd);
const DEFAULT_STAY = {themepark: 360, zoo: 150, museum: 90, temple: 60, castle: 90, nature: 90, park: 60, shopping: 60, market: 60, onsen: 120, transport: 20, food: 75, sight: 60, heritage: 75, craft: 90, official: 45, rilanowa: 30, retail: 30, theme: 60, event: 120, custom: 60, osm: 45};

/* ---------- 路線與交通時間 ---------- */
const LEG_KEY = "japan-atlas-legs-v1";
let legCache = new Map();
try { legCache = new Map(JSON.parse(localStorage.getItem(LEG_KEY) || "[]")); } catch {}
let osrmDown = false, pending = new Set(), refreshTimer = 0;
function persistLegs() { try { localStorage.setItem(LEG_KEY, JSON.stringify([...legCache].slice(-250))); } catch {} }
const MODES = {walk: "步行", transit: "大眾運輸", drive: "開車", auto: "自動"};
function pickMode(mode, d) { return mode && mode !== "auto" ? mode : d <= 1.3 ? "walk" : "transit"; }
function estimate(a, b, mode) {
  const d = km(a, b);
  if (mode === "walk") return {min: Math.max(1, ceil5(d * 1.3 / 4.5 * 60)), km: d * 1.3, source: "estimate", note: "步行估算：直線 ×1.3、時速 4.5 km"};
  if (mode === "drive") return {min: Math.max(5, ceil5(d * 1.35 / (d < 20 ? 22 : d < 80 ? 45 : 70) * 60 + 5)), km: d * 1.35, source: "estimate", note: "開車估算：含市區速度與停車 5 分"};
  if (d <= 1.0) return {min: Math.max(1, ceil5(d * 1.3 / 4.5 *60)), km: d * 1.3, source: "estimate", note: "距離近，以步行估算"};
  const speed = d < 15 ? 22 : d < 60 ? 45 : d < 200 ? 110 : 170;
  const overhead = d < 15 ? 14 : d < 60 ? 20 : 30;
  return {min: ceil5(d / speed * 60 + overhead), km: d, source: "estimate", note: "大眾運輸估算：含走到車站、候車與轉乘（" + (d < 60 ? "市區／近郊鐵路" : d < 200 ? "特急" : "新幹線") + "速度），班次請用導航核對"};
}
const legKey = (a, b, mode) => mode + "|" + a.map(v => v.toFixed(5)).join(",") + "|" + b.map(v => v.toFixed(5)).join(",");
function leg(a, b, modeWanted) {
  const mode = pickMode(modeWanted, km(a, b));
  const est = {...estimate(a, b, mode), mode};
  if (mode === "transit") return est;
  const key = legKey(a, b, mode), hit = legCache.get(key);
  if (hit) return {...hit, mode};
  if (!osrmDown && !pending.has(key) && km(a, b) < (mode === "walk" ? 12 : 400)) fetchLeg(a, b, mode, key);
  return est;
}
async function fetchLeg(a, b, mode, key) {
  pending.add(key);
  const profile = mode === "walk" ? "routed-foot/route/v1/foot" : "routed-car/route/v1/driving";
  try {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch("https://routing.openstreetmap.de/" + profile + "/" + a[1] + "," + a[0] + ";" + b[1] + "," + b[0] + "?overview=simplified&geometries=geojson", {signal: ctl.signal});
    clearTimeout(timer);
    const j = await r.json(); const route = j.routes?.[0];
    if (!route) throw Error("no route");
    const min = Math.max(1, ceil5(route.duration / 60 * (mode === "walk" ? 1.05 : 1.15)));
    legCache.set(key, {min, km: route.distance / 1000, source: "osrm", note: (mode === "walk" ? "步行" : "開車") + "路網計算（OpenStreetMap／OSRM），未含紅綠燈與塞車", geom: route.geometry.coordinates.map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)])});
    persistLegs();
  } catch { osrmDown = true; }
  pending.delete(key);
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(softRefresh, 300);
}
function softRefresh() {
  const el = document.activeElement;
  if (el && el.closest?.(".tp") && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) { el.addEventListener("blur", () => setTimeout(softRefresh, 50), {once: true}); return; }
  if (api?.state.nav === "routes") api.refresh();
}
function gmapsLeg(from, to, mode) {
  const travel = {walk: "walking", drive: "driving", transit: "transit"}[mode] || "transit";
  const pt = r => { const c = coordsOf(r); return c ? c.join(",") : place(r).query; };
  return "https://www.google.com/maps/dir/?api=1&travelmode=" + travel + "&origin=" + encodeURIComponent(pt(from)) + "&destination=" + encodeURIComponent(pt(to));
}

/* 為一天計算各段交通，寫回 transferMinutes（手動填的不覆蓋） */
function computeDay(day) {
  const rows = rowsOn(day).filter(active), legs = new Map();
  let changed = false;
  rows.forEach((r, i) => {
    if (!i) return;
    const prev = rows[i - 1], a = coordsOf(prev), b = coordsOf(r);
    if (!a || !b) { legs.set(r.id, null); return; }
    const L = leg(a, b, r.legMode || "auto"); legs.set(r.id, L);
    if (!r.transferManual && (r.transferMinutes !== L.min || r.transferBasis !== L.note)) { r.transferMinutes = L.min; r.transferBasis = L.note; changed = true; }
  });
  if (rows[0] && !rows[0].transferManual && rows[0].transferMinutes == null) { rows[0].transferMinutes = 0; rows[0].transferBasis = "當天第一站"; changed = true; }
  if (changed) save();
  return legs;
}

/* 一天的可行性檢查：精簡成看得懂的幾條 */
function checkDay(day, legs) {
  const rows = rowsOn(day).filter(active), issues = [], perRow = new Map();
  const add = (r, text, level = "error") => { issues.push({row: r?.id, text, level}); if (r) { if (!perRow.has(r.id)) perRow.set(r.id, []); perRow.get(r.id).push({text, level}); } };
  const inspected = P.inspect(local.trip);
  let cursor = null, prev = null;
  for (const r of rows) {
    const p = place(r);
    if (!coordsOf(r)) add(r, p.title + " 沒有位置，地圖與交通無法計算", "error");
    else if (approxOf(r)) add(r, p.title + " 只有附近位置，交通時間可能不準", "warn");
    const start = toMin(r.time);
    if (start == null) add(r, p.title + " 尚未定時間", "warn");
    const travel = prev ? (num(r.transferMinutes) ?? legs.get(r.id)?.min ?? 0) : 0, queue = num(r.queueMinutes) || 0;
    if (start != null && cursor != null) {
      const need = cursor + travel + queue;
      if (need > start) add(r, "趕不上 " + p.title + "：前站結束＋交通 " + hhmm(need) + "，晚於 " + r.time + "（差 " + (need - start) + " 分）", "error");
    }
    for (const e of inspected.get(r.id)?.errors || []) if (/休|超出|不適用|場館|晚於最後|未核實/.test(e)) add(r, p.title + "：" + e, "error");
    if (start != null) { cursor = start + stayOf(r); if (cursor > 23 * 60 + 30) add(r, p.title + " 結束已近午夜，注意末班車", "warn"); }
    else if (cursor != null) cursor += travel + stayOf(r);
    prev = r;
  }
  const first = rows.find(r => toMin(r.time) != null), last = [...rows].reverse().find(r => toMin(r.time) != null);
  const travelTotal = rows.slice(1).reduce((n, r) => n + (num(r.transferMinutes) || 0), 0);
  const stayTotal = rows.reduce((n, r) => n + stayOf(r), 0);
  return {rows, issues, perRow, errors: issues.filter(i => i.level === "error").length, warns: issues.filter(i => i.level === "warn").length,
    start: first?.time || "", end: last ? hhmm(toMin(last.time) + stayOf(last)) : "", travelTotal, stayTotal};
}

/* ---------- 自動排時間、最短順序 ---------- */
function schedule(day) {
  const rows = rowsOn(day).filter(active); if (!rows.length) return;
  const legs = computeDay(day);
  let cursor = toMin(rows[0].time) ?? 9 * 60; let moved = 0;
  rows.forEach((r, i) => {
    const travel = i ? (num(r.transferMinutes) ?? legs.get(r.id)?.min ?? 20) : 0, queue = num(r.queueMinutes) || 0;
    const ready = ceil5(cursor + travel + queue);
    if (r.confirmedTime && toMin(r.time) != null) cursor = Math.max(ready, toMin(r.time));
    else { if (r.time !== hhmm(ready)) moved++; r.time = hhmm(ready); cursor = ready; }
    if (r.minutes == null) r.minutes = DEFAULT_STAY[place(r).kind] || 60;
    cursor += stayOf(r);
  });
  save(); api.refresh(); notify(moved ? "已依停留與交通時間排好 " + moved + " 站；有官方場次的保留原時間" : "時間已是依序可行的安排");
}
function optimize(day) {
  const rows = rowsOn(day).filter(active); const withC = rows.filter(r => coordsOf(r)), without = rows.filter(r => !coordsOf(r));
  if (withC.length < 3) { notify("至少要 3 個有位置的站才需要排序"); return; }
  const fixed = withC[0], rest = withC.slice(1), order = [fixed];
  while (rest.length) { const last = coordsOf(order.at(-1)); rest.sort((a, b) => km(last, coordsOf(a)) - km(last, coordsOf(b))); order.push(rest.shift()); }
  const ordered = [...order, ...without, ...rowsOn(day).filter(r => !active(r))];
  const others = local.trip.filter(r => (r.date || "") !== day), at = local.trip.findIndex(r => (r.date || "") === day);
  local.trip.splice(0, local.trip.length, ...others.slice(0, Math.max(0, at)), ...ordered, ...others.slice(Math.max(0, at)));
  for (const r of ordered) if (!r.transferManual) r.transferMinutes = null;
  save(); schedule(day); notify("已從第一站出發，依最近距離重排順序並重算時間");
}

/* ---------- 新增列 ---------- */
function makeRow(p, extra = {}) {
  const kind = p.kind || "custom";
  return {id: crypto.randomUUID(), place: p.id, entityType: "place", title: p.title, pref: p.pref || "", query: p.query || p.title, coords: p.coords || null,
    date: "", time: "", minutes: DEFAULT_STAY[kind] || 60, durationBasis: "預設停留，可修改", queueMinutes: 0, queueBasis: "未預留", mealMinutes: 0, pickupMinutes: 0,
    transferMinutes: null, transferBasis: "待計算", status: "計畫中", sourceUrl: p.href || "", checkedAt: null, confirmedTime: false, expenseJPY: null, note: "", legMode: "auto",
    ...(p.temp || p.kind === "custom" ? {coordsPrecision: "user"} : {}), ...extra};
}
function insertRow(row) {
  const day = row.date || "", last = local.trip.map(r => r.date || "").lastIndexOf(day);
  if (last >= 0) local.trip.splice(last + 1, 0, row); else local.trip.push(row);
  save();
}

/* ---------- 對話框 ---------- */
function dialog(html, cls = "") {
  let d = $("tp-dialog");
  if (!d) { d = document.createElement("dialog"); d.id = "tp-dialog"; d.addEventListener("click", e => { if (e.target === d) d.close(); }); document.body.appendChild(d); }
  d.className = "tp-dialog " + cls; d.innerHTML = html;
  if (!d.open) d.showModal();
  return d;
}
const closeDialog = () => $("tp-dialog")?.close();
function dayOptions(selected) {
  const ds = range(), used = [...new Set(local.trip.map(r => r.date).filter(P.validDay))].sort();
  const list = ds.length ? ds : used;
  return list.map((d, i) => '<option value="' + d + '"' + (d === selected ? " selected" : "") + ">" + (ds.length ? "第 " + (i + 1) + " 天・" : "") + d.slice(5).replace("-", "/") + "（" + "日一二三四五六"[new Date(d + "T00:00:00Z").getUTCDay()] + "）</option>").join("") +
    '<option value=""' + (!selected ? " selected" : "") + ">未定日期</option>";
}
let addCtx = null;
function addDialog(p) {
  const hasSession = !!P.activityFor(p.id), dining = !!p.restaurant;
  const day = TV.day && TV.day !== "__all" ? TV.day : api.state.day || range()[0] || "";
  addCtx = {place: p, coords: p.coords || null, precision: p.coords ? (p.approx ? "approx" : "ok") : "none"};
  const loc = addCtx.precision === "none" ? '<p class="plan-error">這個地點沒有座標，加入前請先設定位置（輸入地址或在地圖上點選），才能算交通與畫路線。</p>'
    : addCtx.precision === "approx" ? '<p class="plan-warning">目前只有「附近位置」，交通時間會有誤差。建議先校正位置。</p>' : "";
  dialog('<form method="dialog" class="tp-form"><h2>加入行程</h2><p class="tp-dialog-title"><strong>' + esc(p.title) + "</strong>" + (p.pref ? "・" + esc(p.pref) : "") + "</p>" + loc +
    '<div id="tp-add-loc">' + (addCtx.precision !== "ok" ? btn("tp-locate-add", p.id, addCtx.precision === "none" ? "設定位置" : "校正位置", "btn primary", "pin") : "") + "</div>" +
    (hasSession || dining ? '<p class="task-notice">' + (hasSession ? "此項有官方場次" : "此餐廳有菜單與餐期") + "，可以先加入（時間待確認），或到詳情選" + (hasSession ? "場次" : "菜單") + "，系統會一起帶入時間與費用。</p>" + btn("tp-open-picker", p.id, hasSession ? "選官方場次" : "選菜單與餐期") : "") +
    '<div class="tp-grid"><label>日期<select id="tp-add-day">' + dayOptions(day) + '</select></label><label>開始時間（可空白）<input id="tp-add-time" type="time"></label><label>停留（分鐘）<input id="tp-add-min" type="number" min="5" step="5" value="' + (DEFAULT_STAY[p.kind] || 60) + '"></label></div>' +
    '<label class="tp-note-label">備註<textarea id="tp-add-note" rows="2" placeholder="例：先去售票口、要買御朱印帳、午餐吃這附近"></textarea></label>' +
    '<div class="tp-dialog-actions"><button type="button" class="btn" data-tp-close="1">取消</button>' + btn("tp-confirm-add", p.id, "加入", "btn primary", "plus") + "</div></form>");
}
function confirmAdd() {
  const p = addCtx?.place; if (!p) return;
  if (!addCtx.coords) { notify("請先設定位置"); return; }
  const date = $("tp-add-day").value, time = $("tp-add-time").value, minutes = num($("tp-add-min").value) || 60, note = $("tp-add-note").value.trim();
  const row = makeRow(p, {date, time, minutes, note, coords: addCtx.coords, ...(addCtx.precision === "user" ? {coordsPrecision: "user"} : {}), ...(P.activityFor(p.id) ? {activityId: P.activityFor(p.id).activityId, confirmedTime: false, status: "時間待確認"} : {})});
  insertRow(row); closeDialog();
  if (date) TV.day = date;
  api.refresh(); notify("已加入" + (date ? " " + date.slice(5).replace("-", "/") : "（未定日期）") + "；到「行程」可調整順序與時間");
}

/* 位置挑選：地址／地名搜尋或點地圖 */
let locCtx = null;
function pickLocation(ctx) {
  locCtx = ctx;
  const title = ctx.purpose === "place" ? "新增自訂地點" : "設定位置";
  dialog('<div class="tp-form"><h2>' + title + '</h2><p class="muted">輸入地址、地名或店名（日文更準）。資料來自國土地理院與 OpenStreetMap。</p>' +
    '<div class="tp-search-row"><input id="tp-loc-q" type="search" value="' + esc(ctx.query || "") + '" placeholder="例：京都市東山区清水1丁目、一蘭 新宿">' + btn("tp-loc-search", "1", "搜尋", "btn primary", "search") + "</div>" +
    '<div id="tp-loc-results" class="tp-loc-results"></div>' +
    (ctx.purpose === "place" ? '<label>地點名稱<input id="tp-loc-name" value="' + esc(ctx.query || "") + '" placeholder="顯示在清單上的名稱"></label>' : "") +
    '<div class="tp-dialog-actions"><button type="button" class="btn" data-tp-close="1">取消</button>' + btn("tp-loc-map", "1", "改在地圖上點選", "btn", "map") + "</div></div>");
  if (ctx.query) runGeocode(ctx.query);
  setTimeout(() => $("tp-loc-q")?.focus(), 30);
}
async function runGeocode(q) {
  const box = $("tp-loc-results"); if (!box || !q.trim()) return;
  box.innerHTML = '<p class="muted">搜尋中…</p>';
  const list = await G.geocode(q.trim()); TV.geoResults = list;
  box.innerHTML = list.length ? list.map((x, i) => '<button type="button" class="tp-loc-item" data-tp-loc-pick="' + i + '"><strong>' + esc(x.title) + "</strong><small>" + esc((x.detail || "").slice(0, 70) || x.source) + "・" + esc(x.source) + "</small></button>").join("")
    : '<p class="plan-warning">找不到。換個寫法（加上城市名、改用日文），或改在地圖上點選。</p>';
}
async function applyLocation(coords, label, source) {
  const ctx = locCtx; if (!ctx) return;
  if (ctx.purpose === "place") {
    const name = ($("tp-loc-name")?.value || "").trim() || label;
    const {pref} = await G.reversePref(coords[0], coords[1]);
    const p = G.addCustom({title: name, coords, address: label, pref, source});
    closeDialog(); app()?.renderList(); app()?.openPlace(p.id); notify("已新增「" + name + "」，可收藏或加入行程");
    return;
  }
  if (ctx.purpose === "add") { addCtx.coords = coords; addCtx.precision = "user"; addDialogRestore(label); return; }
  if (ctx.purpose === "row") {
    const r = local.trip.find(x => x.id === ctx.rowId); if (!r) return;
    r.coords = coords; r.coordsPrecision = "user"; r.query = label || r.query; if (!r.transferManual) r.transferMinutes = null;
    save(); closeDialog(); api.refresh(); notify("已設定位置，交通時間重新計算");
  }
}
function addDialogRestore(label) {
  const p = addCtx.place, keep = addCtx; addDialog(p); addCtx = keep;
  $("tp-add-loc").innerHTML = '<p class="task-notice">位置已設定：' + esc(label || keep.coords.map(v => v.toFixed(5)).join(", ")) + "</p>";
  const warn = $("tp-dialog").querySelector(".plan-error,.plan-warning"); if (warn) warn.remove();
}
function mapPick() {
  const geo = app()?.geo; if (!geo) return;
  const ctx = locCtx; closeDialog();
  if (matchMedia("(max-width:820px)").matches) app().setMode("map");
  notify("請在地圖上點選位置");
  document.body.classList.add("tp-picking");
  geo.map.once("click", e => {
    document.body.classList.remove("tp-picking");
    locCtx = ctx; const c = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
    if (ctx.purpose === "place") { dialog('<div class="tp-form"><h2>新增自訂地點</h2><label>地點名稱<input id="tp-loc-name" value="' + esc(ctx.query || "") + '"></label><div class="tp-dialog-actions">' + btn("tp-loc-confirm-map", c.join(","), "建立", "btn primary") + "</div></div>"); }
    else applyLocation(c, "地圖點選位置", "使用者點選");
  });
}

/* ---------- 地圖：當天路線 ---------- */
let layer = null;
const DAY_COLORS = ["#1f4536", "#b0483a", "#3d6f8f", "#c0558a", "#b07a1f", "#6e5a9e", "#2f8a8a"];
function drawMap(viewDay) {
  const geo = app()?.geo; if (!geo || !window.L) return;
  if (!layer) layer = L.layerGroup().addTo(geo.map);
  layer.clearLayers();
  if (api.state.nav !== "routes") return;
  const days = viewDay === "__all" ? [...new Set(local.trip.filter(active).map(r => r.date).filter(P.validDay))].sort() : [viewDay];
  const pts = [];
  days.forEach((day, di) => {
    const rows = rowsOn(day).filter(active), color = viewDay === "__all" ? DAY_COLORS[di % DAY_COLORS.length] : DAY_COLORS[0];
    const legs = computeDay(day); let n = 0, prevC = null;
    rows.forEach((r, i) => {
      const c = coordsOf(r); n++;
      if (!c) { prevC = null; return; }
      pts.push(c);
      const label = viewDay === "__all" ? (range().indexOf(day) + 1 || di + 1) + "-" + n : n;
      L.marker(c, {title: label + ". " + place(r).title, zIndexOffset: 2000, icon: L.divIcon({className: "trip-marker" + (approxOf(r) ? " approx" : ""), iconSize: [38, 38], iconAnchor: [19, 19], html: '<span style="background:' + color + '">' + label + "</span>"})})
        .bindTooltip(esc(place(r).title) + (r.time ? " · " + r.time : ""), {direction: "top", offset: [0, -16]})
        .on("click", () => { TV.open = r.id; if (viewDay !== "__all") api.refresh(); document.querySelector('[data-tp-row="' + CSS.escape(r.id) + '"]')?.scrollIntoView({block: "nearest", behavior: "smooth"}); })
        .addTo(layer);
      if (i && prevC) {
        const L2 = legs.get(r.id), path = L2?.geom || [prevC, c];
        L.polyline(path, {color, weight: L2?.geom ? 5 : 3, opacity: .82, dashArray: L2?.geom ? null : (L2?.mode === "transit" ? "2 8" : "6 8")})
          .bindTooltip(L2 ? MODES[L2.mode] + " " + fmtDur(L2.min) + "・" + fmtKm(L2.km) + (L2.geom ? "" : "（直線示意，時間為估算）") : "交通待計算").addTo(layer);
      }
      prevC = c;
    });
  });
  const sig = viewDay + "|" + pts.map(p => p.join(",")).join(";");
  if (pts.length && sig !== TV.fitSig) { TV.fitSig = sig; requestAnimationFrame(() => { geo.resize(); const h = geo.map.getSize().y, top = Math.min(130, Math.round(h * .22)); geo.map.fitBounds(L.latLngBounds(pts), {maxZoom: 15, paddingTopLeft: [30, top], paddingBottomRight: [30, 24], animate: false}); }); }
}

/* ---------- 畫面 ---------- */
function chooseDay() {
  const ds = range(), used = [...new Set(local.trip.map(r => r.date).filter(P.validDay))].sort();
  if (TV.day && (TV.day === "__all" || TV.day === "__undated" || ds.includes(TV.day) || used.includes(TV.day))) return TV.day;
  const today = jstToday();
  if (ds.includes(today)) return today;
  return ds[0] || used[0] || (local.trip.some(r => !r.date) ? "__undated" : "__all");
}
function autoAssign() {
  const ds = range(), meta = local.tripMeta || (local.tripMeta = {});
  const key = ds.length ? ds[0] + "~" + ds.at(-1) : "";
  if (key && meta.rangeKey !== key) {
    const undated = local.trip.filter(r => active(r) && !r.date);
    if (!meta.rangeKey && undated.length) { undated.forEach(r => r.date = ds[0]); notify("已把 " + undated.length + " 個未定日期的項目放到第 1 天，可再拖曳到其他天"); }
    meta.rangeKey = key; save();
  }
}
function render() {
  autoAssign();
  const ds = range(), day = TV.day = chooseDay();
  const undated = local.trip.filter(r => !r.date);
  const used = [...new Set(local.trip.map(r => r.date).filter(P.validDay))].sort();
  const tabs = ds.length ? ds : used;
  const wd = d => "日一二三四五六"[new Date(d + "T00:00:00Z").getUTCDay()];
  let html = '<div class="tp">';
  /* 還沒有任何內容：只教三步驟，其餘控制項先不出現 */
  if (!ds.length && !local.trip.length) return {count: 0, html: html + '<section class="tp-start"><h3>三步排好日本行程</h3><ol><li>設定旅行日期，自動分成每一天</li><li>在靈感、美食按 ＋ 把地點加進來</li><li>拖曳調整順序，看交通時間與路線</li></ol><div class="btns">' + btn("tp-setrange", "1", "設定旅行日期", "btn primary", "calendar") + btn("nav", "explore", "先找景點", "btn", "compass") + btn("plan-mode", "templates", "套用路線範本", "btn", "route") + '</div><p>已有備份？' + btn("tp-import", "1", "匯入 JSON", "linkish") + "</p></section></div>"};
  if (!ds.length) html += '<div class="tp-setrange"><strong>先設定旅行日期</strong><p class="muted">日期與頁面頂部「整趟旅行起訖」同一組，設定後自動分成每日行程。</p>' + btn("tp-setrange", "1", "設定旅行日期", "btn primary", "calendar") + "</div>";
  html += '<nav class="tp-days" aria-label="選擇日期">' + '<button type="button" class="tp-daytab' + (day === "__all" ? " on" : "") + '" data-tp-day="__all" data-drop-day="">全程</button>' +
    tabs.map((d, i) => { const n = rowsOn(d).filter(active).length; return '<button type="button" class="tp-daytab' + (day === d ? " on" : "") + '" data-tp-day="' + d + '" data-drop-day="' + d + '"><b>' + (ds.length ? "第" + (i + 1) + "天" : d.slice(5)) + "</b><small>" + d.slice(5).replace("-", "/") + "（" + wd(d) + "）" + (n ? "・" + n : "") + "</small></button>"; }).join("") +
    (undated.length ? '<button type="button" class="tp-daytab warn' + (day === "__undated" ? " on" : "") + '" data-tp-day="__undated" data-drop-day="__undated"><b>未定日期</b><small>' + undated.length + " 項</small></button>" : "") + "</nav>";
  if (day === "__all") html += overview(ds, used);
  else html += dayView(day === "__undated" ? "" : day, ds);
  html += '<footer class="tp-footer"><span>匯出與分享</span>' + btn("tp-share", "1", "分享連結", "btn", "share") + btn("tp-print", "1", "列印", "btn", "print") + btn("plan-ics", "trip", "行事曆 ICS", "btn", "calendar") + btn("csv", "trip", "CSV", "btn", "download") +
    btn("tp-export", "1", "備份 JSON", "btn", "download") + btn("tp-import", "1", "匯入 JSON", "btn", "upload") + (/github\.io$/.test(location.hostname) ? "" : btn("tp-sync", "1", "雲端同步", "btn", "cloud")) + "</footer></div>";
  requestAnimationFrame(() => { drawMap(day === "__undated" ? "" : day); bindDrag(); });
  return {count: local.trip.length, html};
}
function overview(ds, used) {
  const days = ds.length ? ds : used;
  if (!days.length) {
    /* 有項目但都還沒日期：直接列出，提示設日期即可分天（審查 N06） */
    if (local.trip.some(r => !r.date)) return '<p class="tp-hint">已加入的地點還沒分天。上方設定旅行日期後按「建立每日行程」，會自動排到第 1 天，再拖曳到其他天。</p>' + dayView("", ds);
    return '<p class="tp-empty">還沒有行程。到「探索」找地點，按卡片上的 ＋ 加入。</p>';
  }
  return '<div class="tp-overview">' + days.map((d, i) => {
    const legs = computeDay(d), c = checkDay(d, legs), rows = c.rows;
    return '<button type="button" class="tp-daycard" data-tp-day="' + d + '"><span class="tp-dot" style="background:' + DAY_COLORS[i % DAY_COLORS.length] + '"></span><strong>' + (ds.length ? "第 " + (i + 1) + " 天・" : "") + d.slice(5).replace("-", "/") + "</strong>" +
      "<small>" + (rows.length ? rows.length + " 站" + (c.start ? "・" + c.start + "–" + c.end : "") + "・交通 " + fmtDur(c.travelTotal) : "尚未安排") + "</small>" +
      (rows.length ? '<span class="tp-verdict ' + (c.errors ? "bad" : c.warns ? "warn" : "ok") + '">' + (c.errors ? c.errors + " 個問題" : c.warns ? c.warns + " 項待補" : "可行") + "</span>" : "") +
      '<ol class="tp-mini">' + rows.slice(0, 6).map(r => "<li>" + esc((r.time || "--:--") + " " + place(r).title) + "</li>").join("") + (rows.length > 6 ? "<li>…</li>" : "") + "</ol></button>";
  }).join("") + "</div>";
}
function dayView(day, ds) {
  const legs = computeDay(day), c = checkDay(day, legs), rows = rowsOn(day);
  const activeRows = rows.filter(active);
  let html = "";
  if (day) {
    html += '<section class="tp-summary"><div class="tp-sum-main"><span class="tp-verdict ' + (!activeRows.length ? "" : c.errors ? "bad" : c.warns ? "warn" : "ok") + '">' + (!activeRows.length ? "尚未安排" : c.errors ? "有 " + c.errors + " 個問題" : c.warns ? c.warns + " 項待補（時間或位置）" : "可行") + "</span>" +
      (activeRows.length ? "<span>" + (c.start ? c.start + "–" + c.end + "・" : "") + activeRows.length + " 站・停留 " + fmtDur(c.stayTotal) + "・交通 " + fmtDur(c.travelTotal) + "</span>" : "") + "</div>" +
      (activeRows.length ? '<div class="tp-sum-actions">' + btn("tp-schedule", day, "依交通排時間", "btn primary", "clock") + btn("tp-optimize", day, "最短路線排序", "btn", "route") + "</div>" : "") +
      (c.issues.length ? '<ul class="tp-issues">' + groupIssues(c.issues).slice(0, 6).map(i => '<li class="' + i.level + '">' + esc(i.text) + (i.row && /沒有位置|附近位置/.test(i.text) ? " " + btn("tp-locate", i.row, "設定位置", "btn tiny") : "") + "</li>").join("") + (groupIssues(c.issues).length > 6 ? "<li>另有 " + (groupIssues(c.issues).length - 6) + " 項，見各站</li>" : "") + "</ul>" : "") + "</section>";
  } else if (rows.length) {
    html += '<section class="tp-summary"><p>這些項目還沒有日期：地圖只標出位置，不計算順序、交通與每日檢查。' + (ds.length ? "</p><div class=\"tp-sum-actions\"><label>全部放到<select id=\"tp-assign-day\">" + dayOptions(ds[0]) + "</select></label>" + btn("tp-assign", "1", "放入", "btn primary") + "</div>" : "請先在上方設定旅行日期。</p>") + "</section>";
  }
  if (!rows.length) html += '<p class="tp-empty">這一天還沒有安排。用下方搜尋加入，或到「探索」按卡片上的 ＋。</p>';
  html += '<ol class="tp-timeline">';
  let n = 0, prev = null;
  rows.forEach(r => {
    const on = active(r);
    if (on && prev && day) {
      const L2 = legs.get(r.id), mode = r.legMode || "auto";
      html += '<li class="tp-leg">' + (L2 ? '<span class="tp-leg-icon">' + icon(L2.mode === "walk" ? "walk" : L2.mode === "drive" ? "car" : "train") + "</span><span><b>" + fmtDur(num(r.transferMinutes) ?? L2.min) + "</b>・" + fmtKm(L2.km) + (r.transferManual ? "・自填" : L2.source === "osrm" ? "・依道路計算" : "・粗估") + "</span>"
        : '<span class="tp-leg-icon">' + icon("route") + "</span><span>缺位置，無法計算交通</span>") +
        '<select data-tp-leg="' + esc(r.id) + '" aria-label="交通方式">' + Object.entries(MODES).map(([k, v]) => '<option value="' + k + '"' + (k === mode ? " selected" : "") + ">" + v + "</option>").join("") + "</select>" +
        '<a class="tp-nav" href="' + esc(gmapsLeg(prev, r, L2?.mode || "transit")) + '" target="_blank" rel="noopener">導航</a></li>';
    }
    if (on) { n++; prev = r; }
    html += stopItem(r, n, c.perRow.get(r.id) || [], day);
  });
  html += "</ol>";
  html += '<div class="tp-add"><label class="tp-add-label">' + icon("plus") + '<input id="tp-add-q" type="search" placeholder="加入地點、店名或地址到' + (day ? "這一天" : "未定日期") + '…" autocomplete="off"></label><div id="tp-add-results" class="tp-add-results"></div></div>';
  return html;
}
function groupIssues(list) {
  const noTime = list.filter(i => /尚未定時間$/.test(i.text)), rest = list.filter(i => !/尚未定時間$/.test(i.text));
  if (noTime.length > 1) rest.push({level: "warn", text: noTime.length + " 站還沒定時間：按「依交通排時間」可一次排好"});
  else rest.push(...noTime);
  return rest;
}
function stopItem(r, n, flags, day) {
  const p = place(r), open = TV.open === r.id, on = active(r), c = coordsOf(r);
  const end = toMin(r.time) != null ? hhmm(toMin(r.time) + stayOf(r)) : "";
  const badges = [!c ? '<span class="tp-badge bad">缺位置</span>' : approxOf(r) ? '<span class="tp-badge warn">附近位置</span>' : "", r.confirmedTime ? '<span class="tp-badge">官方場次</span>' : "", r.status && !["計畫中", "時間待確認"].includes(r.status) ? '<span class="tp-badge">' + esc(r.status) + "</span>" : "", flags.some(f => f.level === "error") ? '<span class="tp-badge bad">需調整</span>' : ""].join("");
  let html = '<li class="tp-stop' + (on ? "" : " cancelled") + (open ? " open" : "") + '" data-tp-row="' + esc(r.id) + '" data-drop-row="' + esc(r.id) + '">' +
    '<button type="button" class="tp-grip" data-grip="' + esc(r.id) + '" aria-label="拖曳排序（也可展開後用上移／下移）" title="按住拖曳排序，或拖到上方日期">' + icon("grip") + "</button>" +
    '<button type="button" class="tp-stop-main" data-tp-toggle="' + esc(r.id) + '" aria-expanded="' + open + '"><span class="tp-time">' + (r.time ? esc(r.time) + (end ? "<small>–" + end + "</small>" : "") : "<small>未定</small>") + "</span>" +
    '<span class="tp-body"><span class="tp-num">' + (on ? n : "×") + "</span><strong>" + esc(p.title) + "</strong>" + badges + '<small class="tp-meta">' + esc([p.pref, K?.label(p.kind), "停留 " + fmtDur(num(r.minutes) ?? 60)].filter(Boolean).join("・")) + "</small>" +
    (r.note ? '<small class="tp-note-preview">' + icon("note") + esc(r.note) + "</small>" : "") + "</span></button></li>";
  if (open) html = html.replace(/<\/li>$/, editor(r, flags, day) + "</li>");
  return html;
}
function editor(r, flags, day) {
  const f = (key, label, type = "number", extra = "") => '<label>' + label + '<input type="' + type + '" data-plan-field="' + key + '" data-row="' + esc(r.id) + '" value="' + esc(r[key] ?? "") + '"' + (type === "number" ? ' min="0" step="5"' : "") + extra + "></label>";
  return '<div class="tp-editor">' + (flags.length ? '<ul class="tp-issues">' + flags.map(x => '<li class="' + x.level + '">' + esc(x.text) + "</li>").join("") + "</ul>" : "") +
    '<div class="tp-grid">' + f("time", r.confirmedTime ? "場次開始" : "開始時間", "time") + f("minutes", "停留（分）") +
    '<label>狀態<select data-plan-field="status" data-row="' + esc(r.id) + '">' + ["計畫中", "時間待確認", "場次已選・待預約", "已預約", "已完成", "取消"].map(s => "<option" + (r.status === s ? " selected" : "") + ">" + s + "</option>").join("") + "</select></label>" +
    '<label>移到<select data-tp-move="' + esc(r.id) + '">' + dayOptions(r.date || "") + "</select></label></div>" +
    '<label class="tp-note-label">備註<textarea data-tp-note="' + esc(r.id) + '" rows="2" placeholder="訂位編號、要買的東西、集合地點…">' + esc(r.note || "") + "</textarea></label>" +
    '<details class="tp-more"><summary>交通、排隊與費用</summary><div class="tp-grid">' +
    '<label>從前站交通（分，空白＝自動）<input type="number" min="0" step="5" data-tp-transfer="' + esc(r.id) + '" value="' + esc(r.transferManual ? r.transferMinutes ?? "" : "") + '" placeholder="' + esc(r.transferMinutes ?? "自動") + '"></label>' +
    f("queueMinutes", "排隊／報到（分）") + f("mealMinutes", "另加用餐（分）") + f("pickupMinutes", "另加取貨（分）") + f("expenseJPY", "費用（日圓）") + "</div>" +
    '<p class="muted">' + esc(r.transferBasis || "") + (r.durationBasis ? "；" + esc(r.durationBasis) : "") + "</p></details>" +
    '<div class="detail-actions">' + (C.placesById.has(r.place) ? btn("place", r.place, "地點詳情", "btn", "info") : "") + btn("tp-locate", r.id, coordsOf(r) ? "校正位置" : "設定位置", "btn", "pin") +
    btn("tp-up", r.id, "上移", "btn") + btn("tp-down", r.id, "下移", "btn") + btn("tp-remove", r.id, "移除", "btn danger") + (r.sourceUrl ? api.external(r.sourceUrl, "來源 ↗", "btn") : "") + "</div></div>";
}

/* ---------- 拖曳排序（滑鼠與觸控） ---------- */
let drag = null;
function bindDrag() {
  document.querySelectorAll(".tp-grip").forEach(g => { g.onpointerdown = startDrag; });
}
function startDrag(e) {
  const id = e.currentTarget.dataset.grip, li = e.currentTarget.closest(".tp-stop"); if (!li) return;
  e.preventDefault();
  const ghost = li.cloneNode(true); ghost.classList.add("tp-ghost"); ghost.style.width = li.offsetWidth + "px"; document.body.appendChild(ghost);
  drag = {id, li, ghost, dy: e.clientY - li.getBoundingClientRect().top, target: null};
  li.classList.add("dragging"); moveGhost(e);
  window.addEventListener("pointermove", onDrag); window.addEventListener("pointerup", endDrag, {once: true}); window.addEventListener("pointercancel", endDrag, {once: true});
}
function moveGhost(e) { drag.ghost.style.transform = "translate(" + (drag.li.getBoundingClientRect().left) + "px," + (e.clientY - drag.dy) + "px)"; }
function onDrag(e) {
  if (!drag) return; moveGhost(e);
  document.querySelectorAll(".drop-before,.drop-after,.drop-on").forEach(x => x.classList.remove("drop-before", "drop-after", "drop-on"));
  drag.ghost.style.display = "none"; const el = document.elementFromPoint(e.clientX, e.clientY); drag.ghost.style.display = "";
  const row = el?.closest("[data-drop-row]"), tab = el?.closest("[data-drop-day]");
  if (row && row.dataset.dropRow !== drag.id) { const r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2; row.classList.add(after ? "drop-after" : "drop-before"); drag.target = {row: row.dataset.dropRow, after}; }
  else if (tab && tab.dataset.dropDay !== "") { tab.classList.add("drop-on"); drag.target = {day: tab.dataset.dropDay}; }
  else drag.target = null;
  const list = document.getElementById("results"); const b = list?.getBoundingClientRect();
  if (b && e.clientY < b.top + 40) list.scrollTop -= 12; else if (b && e.clientY > b.bottom - 40) list.scrollTop += 12;
}
function endDrag() {
  window.removeEventListener("pointermove", onDrag);
  if (!drag) return;
  const {id, target, ghost, li} = drag; drag = null; ghost.remove(); li.classList.remove("dragging");
  document.querySelectorAll(".drop-before,.drop-after,.drop-on").forEach(x => x.classList.remove("drop-before", "drop-after", "drop-on"));
  if (!target) return;
  const i = local.trip.findIndex(r => r.id === id); if (i < 0) return;
  const [row] = local.trip.splice(i, 1);
  if (target.row) { const j = local.trip.findIndex(r => r.id === target.row); const tgt = local.trip[j]; row.date = tgt.date || ""; local.trip.splice(target.after ? j + 1 : j, 0, row); }
  else { row.date = target.day === "__undated" ? "" : target.day; const last = local.trip.map(r => r.date || "").lastIndexOf(row.date); local.trip.splice(last + 1, 0, row); notify("已移到 " + (row.date ? row.date.slice(5).replace("-", "/") : "未定日期")); }
  if (!row.transferManual) row.transferMinutes = null; if (row.sessionId && target.day) { row.confirmedTime = false; }
  local.trip.forEach(r => { if (!r.transferManual) r.transferMinutes = null; });
  save(); api.refresh();
}

/* ---------- 加入列：即時搜尋 ---------- */
let addTimer = 0;
function quickSearch(q) {
  const box = $("tp-add-results"); if (!box) return;
  q = q.trim().toLowerCase(); if (!q) { box.innerHTML = ""; return; }
  const words = (G.synIndex.get(q) || [q]);
  const hits = C.places.filter(p => !p.temp && words.some(w => [p.title, p.japanese, p.aliases].join(" ").toLowerCase().includes(w))).sort((a, b) => (b.rank || 0) - (a.rank || 0)).slice(0, 6);
  TV.addResults = hits;
  box.innerHTML = hits.map(p => '<button type="button" class="tp-add-item" data-tp-quick="' + esc(p.id) + '"><strong>' + esc(p.title) + "</strong><small>" + esc([p.pref, K?.label(p.kind), !p.coords ? "缺位置" : p.approx ? "附近位置" : ""].filter(Boolean).join("・")) + "</small></button>").join("") +
    '<button type="button" class="tp-add-item geo" data-tp-geoplace="' + esc(q) + '">' + icon("pin") + "<strong>用地址／地名搜尋「" + esc(q) + "」</strong><small>國土地理院・OpenStreetMap</small></button>";
}

/* ---------- 首頁今日行程 ---------- */
function homeStrip() {
  if (!local?.trip?.length) return "";
  const today = jstToday(), ds = range();
  const days = [...new Set(local.trip.filter(active).map(r => r.date).filter(d => P.validDay(d) && d >= today))].sort();
  const d = days[0]; if (!d) return "";
  const rows = rowsOn(d).filter(active), nowMin = (() => { const t = new Date(Date.now() + 9 * 3600000); return t.getUTCHours() * 60 + t.getUTCMinutes(); })();
  const next = d === today ? rows.find(r => toMin(r.time) != null && toMin(r.time) + stayOf(r) > nowMin) || rows[0] : rows[0];
  const idx = ds.indexOf(d);
  return '<div class="today-strip"><div><span class="today-kicker">' + (d === today ? "今天" : d.slice(5).replace("-", "/")) + (idx >= 0 ? "・第 " + (idx + 1) + " 天" : "") + "・" + rows.length + " 站</span><strong>" + (next ? esc((next.time ? next.time + " " : "") + place(next).title) : "") + "</strong></div>" + btn("tp-goto", d, "看行程", "btn primary", "route") + "</div>";
}

function inTrip(id) {
  const rows = (local?.trip || []).filter(r => r.place === id && active(r)); if (!rows.length) return "";
  const ds = range();
  return '<p class="in-trip">' + icon("route") + "已在行程：" + rows.map(r => r.date ? (ds.indexOf(r.date) >= 0 ? "第 " + (ds.indexOf(r.date) + 1) + " 天" : r.date.slice(5).replace("-", "/")) + (r.time ? " " + r.time : "") : "未定日期").join("、") + " " + btn("tp-goto", rows[0].date || "__undated", "看行程", "btn tiny") + "</p>";
}
const inTripIds = () => new Set((local?.trip || []).filter(active).map(r => r.place));

/* ---------- 參訪紀錄（日期、評分、花費、心得、照片） ---------- */
const DB_NAME = "japan-atlas-photos";
function idb() { return new Promise((res, rej) => { const q = indexedDB.open(DB_NAME, 1); q.onupgradeneeded = () => q.result.createObjectStore("photos"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function putPhoto(key, blob) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("photos", "readwrite"); t.objectStore("photos").put(blob, key); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function getPhoto(key) { const db = await idb(); return new Promise(res => { const q = db.transaction("photos").objectStore("photos").get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); }
async function shrink(file) {
  const img = await createImageBitmap(file), s = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, "image/jpeg", .82));
}
function visitLog(p) {
  const status = local.visits?.[p.id]; if (!["visited", "done"].includes(status)) return "";
  const v = (local.visitLog ||= {})[p.id] || {};
  const field = (k, label, type) => "<label>" + label + '<input type="' + type + '" data-vlog="' + esc(p.id) + '" data-vlog-field="' + k + '" value="' + esc(v[k] ?? "") + '"' + (type === "number" ? ' min="0" step="100"' : "") + "></label>";
  setTimeout(async () => { const box = document.querySelector('[data-vlog-photos="' + CSS.escape(p.id) + '"]'); if (!box) return; for (const key of v.photos || []) { const b = await getPhoto(key); if (b) { const img = new Image(); img.src = URL.createObjectURL(b); img.alt = "參訪照片"; box.appendChild(img); } } }, 0);
  return '<section class="visit-log"><h3>我的參訪紀錄</h3><div class="tp-grid">' + field("date", "去的日期", "date") +
    field("cost", "實際花費（日圓）", "number") + '</div><label class="tp-note-label">心得<textarea data-vlog="' + esc(p.id) + '" data-vlog-field="memo" rows="3" placeholder="排隊多久、推薦什麼、下次想再來…">' + esc(v.memo || "") + "</textarea></label>" +
    '<div class="vlog-photos" data-vlog-photos="' + esc(p.id) + '"></div><label class="btn vlog-upload">' + icon("image") + '加照片<input type="file" accept="image/*" multiple data-vlog-file="' + esc(p.id) + '" hidden></label><p class="muted">照片只存在這台裝置的瀏覽器，不會上傳。</p></section>';
}

/* 自己的星等：店家編號會隨資料更新變動，改用「縣市＋店名」當鍵 */
const rateKey = p => p.shop ? "shop:" + p.pref + ":" + p.title : p.id;
const rating = p => local?.visitLog?.[rateKey(p)]?.rating || 0;
function rate(p, n) { const v = ((local.visitLog ||= {})[rateKey(p)] ||= {}); if (n) v.rating = String(n); else delete v.rating; if (!Object.keys(v).length) delete local.visitLog[rateKey(p)]; save(); }

/* ---------- 匯入匯出、分享、同步 ---------- */
const STORE_PREFIX = "japan-atlas-";
function snapshot() { const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(STORE_PREFIX) && k !== LEG_KEY && k !== "japan-atlas-sync-key" && k !== "japan-atlas-sync-last") data[k] = localStorage.getItem(k); } return {app: "japan-travel-atlas", version: 1, exportedAt: new Date().toISOString(), data}; }
function restore(obj) {
  if (obj?.app !== "japan-travel-atlas" || !obj.data || typeof obj.data !== "object") throw Error("不是本站的備份檔");
  for (const [k, v] of Object.entries(obj.data)) if (k.startsWith(STORE_PREFIX) && typeof v === "string") localStorage.setItem(k, v);
}
function download(name, text, type) { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], {type})); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function exportJSON() { download("japan-trip-backup-" + jstToday() + ".json", JSON.stringify(snapshot(), null, 1), "application/json"); notify("已下載備份檔（行程、收藏、自訂地點、參訪紀錄；照片不含）"); }
function importJSON() {
  const input = document.createElement("input"); input.type = "file"; input.accept = "application/json,.json";
  input.onchange = async () => {
    try { const obj = JSON.parse(await input.files[0].text()); if (!confirm("匯入會覆蓋這台裝置上的行程、收藏與自訂地點，確定嗎？")) return; restore(obj); location.reload(); }
    catch (e) { notify("匯入失敗：" + e.message); }
  };
  input.click();
}
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function pack(obj) { const s = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream("deflate-raw")); return b64u(new Uint8Array(await new Response(s).arrayBuffer())); }
async function unpack(str) { const s = new Blob([unb64u(str)]).stream().pipeThrough(new DecompressionStream("deflate-raw")); return JSON.parse(await new Response(s).text()); }
async function shareLink() {
  const rows = local.trip.filter(active).map(r => ({p: C.placesById.has(r.place) && !C.placesById.get(r.place).temp && C.placesById.get(r.place).kind !== "custom" ? r.place : null, t: place(r).title, c: coordsOf(r), q: place(r).query, pr: place(r).pref, d: r.date || "", s: r.time || "", m: num(r.minutes), n: r.note || "", lm: r.legMode || "auto"}));
  if (!rows.length) { notify("行程是空的"); return; }
  const code = await pack({v: 1, start: api.state.tripStart, end: api.state.tripEnd, party: api.state.party, rows});
  const url = location.origin + location.pathname + "#trip=" + code;
  try { if (navigator.share && matchMedia("(max-width:820px)").matches) { await navigator.share({title: "我的日本行程", url}); return; } await navigator.clipboard.writeText(url); notify("已複製分享連結（" + rows.length + " 站，含備註）"); }
  catch { dialog('<div class="tp-form"><h2>分享連結</h2><textarea rows="4" readonly>' + esc(url) + '</textarea><div class="tp-dialog-actions"><button type="button" class="btn" data-tp-close="1">關閉</button></div></div>'); }
}
async function readShared() {
  if (!location.hash.startsWith("#trip=")) return;
  try {
    const data = await unpack(location.hash.slice(6));
    history.replaceState(history.state, "", location.pathname + location.search);
    dialog('<div class="tp-form"><h2>收到分享的行程</h2><p>' + esc((data.start || "") + (data.end ? " 至 " + data.end : "")) + "・" + data.rows.length + " 站</p><ol class=\"tp-mini\">" + data.rows.slice(0, 8).map(r => "<li>" + esc((r.d ? r.d.slice(5) + " " : "") + (r.s ? r.s + " " : "") + r.t) + "</li>").join("") + "</ol>" +
      '<div class="tp-dialog-actions"><button type="button" class="btn" data-tp-close="1">不要</button>' + btn("tp-shared", "append", "加到我的行程", "btn") + btn("tp-shared", "replace", "取代我的行程", "btn primary") + "</div></div>");
    TV.shared = data;
  } catch { notify("分享連結無法讀取"); }
}
function applyShared(mode) {
  const data = TV.shared; if (!data) return;
  const rows = data.rows.map(x => { const p = x.p && C.placesById.get(x.p); return makeRow(p || {id: "shared:" + crypto.randomUUID().slice(0, 6), title: x.t, pref: x.pr, query: x.q, coords: x.c, kind: "custom"}, {date: x.d, time: x.s, minutes: x.m ?? 60, note: x.n, legMode: x.lm, coords: x.c, title: x.t, pref: x.pr, query: x.q, coordsPrecision: x.c ? "user" : undefined}); });
  if (mode === "replace") local.trip.splice(0, local.trip.length, ...rows); else local.trip.push(...rows);
  save(); closeDialog();
  if (data.start && data.end) api.setTripRange(data.start, data.end, data.party || api.state.party);
  api.switchNav("routes"); notify("已" + (mode === "replace" ? "取代" : "加入") + " " + rows.length + " 站");
}
function printTrip() { document.body.dataset.print = "trip"; const prevOpen = TV.open; TV.open = null; api.refresh(); setTimeout(() => { window.print(); delete document.body.dataset.print; TV.open = prevOpen; }, 150); }
const SYNC_KEY = "japan-atlas-sync-key";
function syncDialog(msg = "") {
  let key = ""; try { key = localStorage.getItem(SYNC_KEY) || ""; } catch {}
  dialog('<div class="tp-form"><h2>雲端同步</h2><p class="muted">用一組同步碼在不同裝置之間搬行程、收藏、自訂地點與參訪紀錄（照片除外）。同步碼就是鑰匙，別給不信任的人。</p>' +
    (key ? '<p>這台裝置的同步碼：<code class="sync-code">' + esc(key) + "</code></p>" + '<div class="tp-dialog-actions">' + btn("tp-sync-up", "1", "上傳這台的資料", "btn primary", "upload") + btn("tp-sync-down", key, "下載雲端資料", "btn", "download") + "</div>"
      : btn("tp-sync-new", "1", "建立同步碼並上傳", "btn primary", "cloud")) +
    '<hr><label>在另一台裝置：輸入同步碼<input id="tp-sync-input" placeholder="例：k7q2-…" autocomplete="off"></label>' + btn("tp-sync-down", "", "用這個碼下載", "btn") +
    (msg ? '<p class="task-notice">' + esc(msg) + "</p>" : "") + '<div class="tp-dialog-actions"><button type="button" class="btn" data-tp-close="1">關閉</button></div></div>');
}
const NO_SYNC = /github\.io$/.test(location.hostname);
const noSyncMsg = "這個網址（GitHub Pages）沒有雲端同步。請在「匯出與分享」按「備份 JSON」存檔，到另一台裝置按「匯入 JSON」。";
async function syncUp(newKey) {
  if (NO_SYNC) { syncDialog(noSyncMsg); return; }
  let key = ""; try { key = localStorage.getItem(SYNC_KEY) || ""; } catch {}
  if (newKey || !key) { const b = crypto.getRandomValues(new Uint8Array(15)); key = b64u(b).replace(/(.{5})(?=.)/g, "$1-"); try { localStorage.setItem(SYNC_KEY, key); } catch {} }
  try {
    if (!newKey) {
      const g = await fetch("./api/sync", {headers: {"x-sync-key": key}}).then(r => r.ok ? r.json() : null).catch(() => null);
      const last = localStorage.getItem("japan-atlas-sync-last") || "";
      if (g?.updatedAt && g.updatedAt > last && !confirm("雲端資料在 " + new Date(g.updatedAt).toLocaleString("zh-TW") + " 被其他裝置更新過。\n上傳會用這台的資料覆蓋它，確定嗎？（想保留雲端版本請按取消，再按「下載雲端資料」）")) { syncDialog("已取消上傳。"); return; }
    }
    const r = await fetch("./api/sync", {method: "PUT", headers: {"content-type": "application/json", "x-sync-key": key}, body: JSON.stringify(snapshot())});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || r.status);
    try { localStorage.setItem("japan-atlas-sync-last", j.updatedAt || new Date().toISOString()); } catch {}
    syncDialog("已上傳（" + new Date(j.updatedAt || Date.now()).toLocaleString("zh-TW") + "）。在另一台裝置輸入同步碼即可下載。");
  } catch (e) { syncDialog("上傳失敗：" + e.message + "。可先用「備份 JSON」手動搬移。"); }
}
async function syncDown(key) {
  if (NO_SYNC) { syncDialog(noSyncMsg); return; }
  key = (key || $("tp-sync-input")?.value || "").trim(); if (!key) { notify("請輸入同步碼"); return; }
  try {
    const r = await fetch("./api/sync", {headers: {"x-sync-key": key}}); const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || r.status);
    if (!confirm("下載會覆蓋這台裝置上的行程、收藏與自訂地點，確定嗎？")) return;
    restore(j.payload); localStorage.setItem(SYNC_KEY, key); localStorage.setItem("japan-atlas-sync-last", j.updatedAt || ""); location.reload();
  } catch (e) { syncDialog("下載失敗：" + e.message); }
}

/* ---------- 事件 ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("button,[data-tp-close]"); if (!t) return; const d = t.dataset;
  if (d.tpClose) { closeDialog(); return; }
  if (d.tpDay) { TV.day = d.tpDay; TV.open = null; api.refresh(); document.getElementById("results").scrollTop = 0; return; }
  if (d.tpToggle) { TV.open = TV.open === d.tpToggle ? null : d.tpToggle; api.refresh(); return; }
  if (d.tpSchedule) { schedule(d.tpSchedule); return; }
  if (d.tpOptimize) { optimize(d.tpOptimize); return; }
  if (d.tpUp || d.tpDown) { const id = d.tpUp || d.tpDown, r = local.trip.find(x => x.id === id), same = local.trip.filter(x => (x.date || "") === (r.date || "")), i = same.indexOf(r), j = i + (d.tpUp ? -1 : 1); if (j < 0 || j >= same.length) return; const a = local.trip.indexOf(r), b = local.trip.indexOf(same[j]); [local.trip[a], local.trip[b]] = [local.trip[b], local.trip[a]]; local.trip.forEach(x => { if (!x.transferManual) x.transferMinutes = null; }); save(); api.refresh(); return; }
  if (d.tpRemove) { const i = local.trip.findIndex(x => x.id === d.tpRemove); if (i >= 0 && confirm("從行程移除「" + place(local.trip[i]).title + "」？")) { local.trip.splice(i, 1); local.trip.forEach(x => { if (!x.transferManual) x.transferMinutes = null; }); save(); api.refresh(); } return; }
  if (d.tpLocate) { const r = local.trip.find(x => x.id === d.tpLocate); if (r) pickLocation({purpose: "row", rowId: r.id, query: place(r).query || place(r).title}); return; }
  if (d.tpLocateAdd) { const p = addCtx?.place; const keep = addCtx; pickLocation({purpose: "add", query: p?.query || p?.title}); addCtx = keep; return; }
  if (d.tpConfirmAdd) { confirmAdd(); return; }
  if (d.tpOpenPicker) { closeDialog(); api.openPlace(d.tpOpenPicker); setTimeout(() => document.querySelector("[data-activity-session],[data-dining-menu]")?.focus(), 80); return; }
  if (d.tpLocSearch) { runGeocode($("tp-loc-q").value); return; }
  if (d.tpLocPick !== undefined) { const x = TV.geoResults[+d.tpLocPick]; if (x) applyLocation(x.coords, x.detail || x.title, x.source); return; }
  if (d.tpLocMap) { mapPick(); return; }
  if (d.tpLocConfirmMap) { applyLocation(d.tpLocConfirmMap.split(",").map(Number), "地圖點選位置", "使用者點選"); return; }
  if (d.tpQuick) { const p = C.placesById.get(d.tpQuick); if (p) addDialog(p); return; }
  if (d.tpGeoplace !== undefined) { pickLocation({purpose: "place", query: d.tpGeoplace}); return; }
  if (d.tpSetrange) { const det = $("trip-scope-details"); if (det) det.open = true; $("trip-scope")?.scrollIntoView({block: "start"}); $("trip-start")?.focus(); try { $("trip-start")?.showPicker?.(); } catch {} return; }
  if (d.tpAssign) { const day = $("tp-assign-day").value; if (!day) return; local.trip.filter(r => !r.date && active(r)).forEach(r => r.date = day); save(); TV.day = day; api.refresh(); notify("已放到 " + day.slice(5).replace("-", "/")); return; }
  if (d.tpGoto) { TV.day = d.tpGoto; api.switchNav("routes"); return; }
  if (d.tpShare) { shareLink(); return; }
  if (d.tpShared) { applyShared(d.tpShared); return; }
  if (d.tpPrint) { printTrip(); return; }
  if (d.tpExport) { exportJSON(); return; }
  if (d.tpImport) { importJSON(); return; }
  if (d.tpSync) { syncDialog(); return; }
  if (d.tpSyncNew) { syncUp(true); return; }
  if (d.tpSyncUp) { syncUp(false); return; }
  if (d.tpSyncDown !== undefined) { syncDown(d.tpSyncDown); return; }
  if (t.id === "theme-toggle") { G.setTheme(G.theme === "rilakkuma" ? "general" : "rilakkuma"); syncTheme(); app()?.renderList(); notify(G.theme === "rilakkuma" ? "已開啟拉拉熊主題包" : "已切回一般日本旅遊"); return; }
  if (d.removeCustom) { if (confirm("刪除這個自訂地點？已排入行程的站會保留。")) { G.removeCustom(d.removeCustom); app()?.closeDetail(); app()?.renderList(); } return; }
});
document.addEventListener("change", e => {
  const t = e.target, d = t.dataset;
  if (d.tpLeg) { const r = local.trip.find(x => x.id === d.tpLeg); if (r) { r.legMode = t.value; r.transferManual = false; r.transferMinutes = null; save(); api.refresh(); } return; }
  if (d.tpMove !== undefined && d.tpMove) { const r = local.trip.find(x => x.id === d.tpMove); if (!r) return; const i = local.trip.indexOf(r); local.trip.splice(i, 1); r.date = t.value; if (r.sessionId) r.confirmedTime = false; const last = local.trip.map(x => x.date || "").lastIndexOf(r.date); local.trip.splice(last + 1, 0, r); local.trip.forEach(x => { if (!x.transferManual) x.transferMinutes = null; }); save(); notify("已移到 " + (r.date ? r.date.slice(5).replace("-", "/") : "未定日期")); api.refresh(); return; }
  if (d.tpTransfer) { const r = local.trip.find(x => x.id === d.tpTransfer); if (!r) return; const v = num(t.value); r.transferManual = v != null; r.transferMinutes = v; r.transferBasis = v != null ? "使用者自填，請以導航與班次核對" : "待計算"; save(); api.refresh(); return; }
  if (d.vlog && d.vlogField) { const v = ((local.visitLog ||= {})[d.vlog] ||= {}); v[d.vlogField] = t.value; save(); return; }
  if (d.vlogFile) {
    const id = d.vlogFile, v = ((local.visitLog ||= {})[id] ||= {}); v.photos ||= [];
    (async () => { for (const f of t.files) { const key = id + ":" + crypto.randomUUID().slice(0, 8); await putPhoto(key, await shrink(f)); v.photos.push(key); } save(); api.openPlace(id, false); notify("照片已存在這台裝置"); })().catch(() => notify("照片儲存失敗"));
  }
});
document.addEventListener("change", e => {
  const v = e.target.dataset?.visit; if (!v) return;
  setTimeout(() => { if (app()?.state.detail?.id === v) app().openPlace(v, false); }, 0);
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.tpNote) { const r = local.trip.find(x => x.id === t.dataset.tpNote); if (r) { r.note = t.value; clearTimeout(t._s); t._s = setTimeout(save, 400); } return; }
  if (t.id === "tp-add-q") { clearTimeout(addTimer); addTimer = setTimeout(() => quickSearch(t.value), 160); return; }
  if (t.dataset.vlog && t.tagName === "TEXTAREA") { const v = ((local.visitLog ||= {})[t.dataset.vlog] ||= {}); v.memo = t.value; clearTimeout(t._s); t._s = setTimeout(save, 400); }
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "tp-loc-q") { e.preventDefault(); runGeocode(e.target.value); } });
function syncTheme() {
  const on = G.theme === "rilakkuma";
  $("theme-toggle")?.setAttribute("aria-pressed", on);
  const logo = $("brand-logo"); if (logo) logo.src = on ? "./assets/logo-rilakkuma-heritage.svg" : "./assets/app-icon.svg?v=1";
  const sub = $("brand-sub"); if (sub) sub.textContent = on ? "拉拉熊主題・採買與日本日常" : "景點・美食・行程";
}
syncTheme();

/* ---------- 接入既有模組 ---------- */
const origInit = P.init;
P.init = v => { api = v.api; local = v.local; save = v.save; local.visitLog ||= {}; origInit(v); setTimeout(readShared, 300); };
P.render = render;
P.addPlace = p => addDialog(p);
P.mapItems = () => [];
if (window.ATLAS_TASKS) {
  const T = window.ATLAS_TASKS, origExtra = T.placeExtra;
  T.tripItems = () => [];
  T.placeExtra = p => inTrip(p.id) + origExtra(p) + visitLog(p) + (p.kind === "custom" ? '<div class="detail-actions">' + btn("remove-custom", p.id, "刪除這個自訂地點", "btn danger") + "</div>" : "");
}
window.ATLAS_TRIP = {rating, rate, inTripIds,homeStrip, pickLocation, addDialog, wanted: id => local?.visits?.[id] === "want", render, drawMap};
})();
