/* 幫旅客做決定的三個地方：
 *  - 首頁「什麼時候、幾天、喜歡什麼」→ 直接給目的地
 *  - 月份比較（還沒決定何時去）
 *  - 跟團比價（各旅行社公開行程的價格、機位、特色）
 * 評論、導航、訂位交給 Google 地圖、食べログ與旅行社，本站只負責找靈感與排行程。 */
(() => {
"use strict";
const S = window.ATLAS_SEASON, C = window.ATLAS_CATALOG, P = window.ATLAS_PHOTOS, $ = id => document.getElementById(id);
let api = null, esc = v => v, icon = () => "";
const KEY = "japan-atlas-pick-v1", LK = new Map(S.LIKES.map(l => [l[0], l]));
const pick = { month: 0, days: "", likes: [], cheap: false, quiet: false };
try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (o.month >= 1 && o.month <= 12) pick.month = +o.month; if (["3", "5", "7"].includes(o.days)) pick.days = o.days; if (Array.isArray(o.likes)) pick.likes = o.likes.filter(k => LK.has(k)); pick.cheap = !!o.cheap; pick.quiet = !!o.quiet; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(pick)); } catch {} };
const DAYS = [["", "都可以"], ["3", "3–4 天"], ["5", "5–6 天"], ["7", "7 天以上"]];
const nt = n => "NT$ " + Number(n).toLocaleString("en-US");
const today = () => new Date().toLocaleDateString("en-CA");
const curMonth = () => new Date().getMonth() + 1;
/* 從這個月開始排，跨年標明年份 */
const monthOrder = () => Array.from({ length: 12 }, (_, i) => (curMonth() - 1 + i) % 12 + 1);
const yearOf = m => new Date().getFullYear() + (m < curMonth() ? 1 : 0);
const photo = id => { const p = C.placesById.get(id), ph = p && P[p.photo]; return ph ? ph.remote ? (ph.small || ph.src).replace("/250px-", "/500px-") : "./assets/" + ph.src : ""; };
const alt = id => { const p = C.placesById.get(id), ph = p && P[p.photo]; return ph?.alt ? ' data-alt="' + esc(ph.alt) + '"' : ""; };

/* ---- 資料：演唱會、角色活動、跟團摘要（先載）；跟團明細（用到才載） ---- */
let feed = null, tours = null, dishes = null, loading = "";
const get = (f, v) => fetch("./assets/" + f + "?v=" + v).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const VER = 1;
function boot() {
  get("feed.json", VER).then(d => { feed = d; window.ATLAS_LIVES = d.lives; window.ATLAS_EVENTS?.changed?.(); redraw(); }).catch(e => console.warn("活動資料未載入", e.message));
  get("dishes.json", VER).then(d => { dishes = d; redraw(); }).catch(() => {});
}
function needTours() {
  if (tours || loading === "tours") return; loading = "tours";
  get("tours.json", VER).then(d => { tours = d; tours.rows = d.rows.map((r, i) => ({ i, ag: r[0], title: r[1], line: r[2], days: r[3], reg: r[4], port: r[5], air: r[6], tags: r[7].map(x => d.tags[x]), url: r[8], min: r[9], dep: unpack(r[10], d.base) })); loading = ""; redraw(); })
    .catch(() => { loading = "error"; redraw(); });
}
/* 出發日以「距基準日天數、價格、剩餘名額（-1＝沒公開）、狀態」四個一組存放 */
function unpack(a, base) {
  const out = [], t0 = Date.parse(base + "T00:00:00Z");
  for (let i = 0; i < a.length; i += 4) out.push({ date: new Date(t0 + a[i] * 864e5).toISOString().slice(0, 10), price: a[i + 1], seats: a[i + 2], open: a[i + 3] === 1 });
  return out;
}
function redraw() { if (api && ["explore", "when", "tours", "calendar", "food"].includes(api.state.nav)) { const y = $("results").scrollTop, xs = [...$("results").querySelectorAll("[data-keep-x]")].map(e => e.scrollLeft); api.renderList(); $("results").scrollTop = y; [...$("results").querySelectorAll("[data-keep-x]")].forEach((e, i) => e.scrollLeft = xs[i] || 0); } }

/* ---- 計分 ---- */
const evCount = (m, type, prefs) => window.ATLAS_EVENTS?.count?.({ month: m, type, prefs }) || 0;
const tourStat = (reg, m) => feed?.tours?.stat?.[reg]?.[m] || null;      /* [最低, 中位數, 行程數] */
const level = (n, list) => { const top = Math.max(...list, 1); return n ? Math.max(1, Math.round(n / top * 3)) : 0; };
const QUIET = [2, 2, 1, 0, 1, 3, 1, 0, 1, 1, 1, 2], COMFY = [0, 0, 1, 2, 3, 2, 1, 0, 1, 3, 3, 1];
let monthCache = null, monthKey = "";
function monthScores() {
  const key = JSON.stringify([pick.likes, pick.cheap, pick.quiet, !!feed, window.ATLAS_EVENTS?.version]);
  if (key === monthKey) return monthCache;
  const all = S.MONTHS.map(x => x.m), n = { fire: all.map(m => evCount(m, "fireworks")), live: all.map(m => evCount(m, "concert")), ip: all.map(m => evCount(m, "ip")) }, price = all.map(m => tourStat("全部", m)?.[1] || 0), known = price.filter(Boolean), lo = Math.min(...known), hi = Math.max(...known);
  monthKey = key;
  monthCache = all.map((m, i) => {
    let s = 0; const why = [];
    for (const k of pick.likes) { const w = k === "live" ? level(n.live[i], n.live) : k === "ip" ? level(n.ip[i], n.ip) : LK.get(k)[3][i]; s += w * 3; if (w >= 3 || w === 2 && pick.likes.length < 3) why.push(LK.get(k)[1]); }
    const cheap = price[i] ? 3 - Math.round((price[i] - lo) / Math.max(1, hi - lo) * 3) : 1;
    if (pick.cheap) { s += cheap * 3; if (price[i] && cheap === 3) why.push("團費低"); }
    if (pick.quiet) { s += QUIET[i] * 3; if (QUIET[i] >= 2) why.push("人少"); }
    s += (COMFY[i] + QUIET[i] + cheap) / (pick.likes.length || pick.cheap || pick.quiet ? 4 : 1);
    if (m === curMonth() && new Date().getDate() > 10) s -= 5;      /* 這個月快過完了，來不及訂 */
    if (!why.length && COMFY[i] === 3) why.push("氣溫舒服"); if (!why.length && QUIET[i] === 3) why.push("人少");
    return { m, s, why, price: price[i], fire: n.fire[i], live: n.live[i], ip: n.ip[i] };
  });
  return monthCache;
}
function destScore(d, m) {
  const w = d.why[m]; let s = 0; const why = [];
  s += w ? w[0] * 2.2 : m ? -2.5 : 0;
  const wl = w ? w[2].split(" ") : [];
  for (const k of pick.likes) {
    if (k === "live" || k === "ip") { const n = evCount(m, k === "live" ? "concert" : "ip", d.prefs); s += n ? Math.min(5, 1.5 + n / 4) : d.likes.includes(k) ? .5 : -1; continue; }
    if (wl.includes(k)) s += 4; else if (d.likes.includes(k)) s += 2.4; else s -= .8;
  }
  if (pick.days) { const n = +pick.days; s += d.d[0] <= n + 1 && d.d[1] >= n ? 2 : -3; }
  if (pick.quiet && ["東京", "京都", "大阪"].includes(d.name)) s -= 3;
  if (pick.cheap) { const t = tourStat(d.tour, m), a = tourStat("全部", m); if (t && a) s += Math.max(-2, Math.min(3, (a[1] - t[1]) / 5000)); }
  return { s, w, m };
}
function topDests(n) {
  const months = pick.month ? [pick.month] : S.MONTHS.map(x => x.m), ms = pick.month ? null : new Map(monthScores().map(x => [x.m, x.s]));
  const rows = S.DESTS.flatMap(d => months.map(m => destScore(d, m)).map(x => ({ d, ...x, s: x.s + (ms ? ms.get(x.m) / 8 : 0) }))).sort((a, b) => b.s - a.s);
  /* 前幾名不要全擠在同一區；還沒決定時間時，也不要都是同一個月 */
  const area = new Map(), mon = new Map(), used = new Set(), out = [], add = (r, cap) => {
    const a = area.get(r.d.tour) || 0, m = mon.get(r.m) || 0;
    if (out.length >= n || used.has(r.d.name) || cap && (a >= 2 || !pick.month && m >= 2)) return;
    area.set(r.d.tour, a + 1); mon.set(r.m, m + 1); used.add(r.d.name); out.push(r);
  };
  rows.forEach(r => add(r, true)); rows.forEach(r => add(r, false));
  return out;
}

/* ---- 首頁 ---- */
const chip = (k, v, label, on, ic) => '<button type="button" class="ask" data-ask="' + k + '" data-v="' + v + '" aria-pressed="' + on + '">' + (ic ? icon(ic) : "") + "<span>" + label + "</span></button>";
function askBox() {
  const order = monthOrder();
  return '<div class="ask-box"><div class="ask-line"><b>什麼時候</b><div>' + chip("month", 0, "還沒決定", !pick.month) + order.map(m => chip("month", m, m + " 月", pick.month === m)).join("") + '</div></div><div class="ask-line"><b>幾天</b><div>' +
    DAYS.map(([v, l]) => chip("days", v, l, pick.days === v)).join("") + '</div></div><div class="ask-line"><b>喜歡什麼</b><div>' + S.LIKES.map(([k, l, ic]) => chip("like", k, l, pick.likes.includes(k), ic)).join("") + "</div></div></div>";
}
function syncAsk() {
  for (const b of document.querySelectorAll("[data-ask]")) { const { ask: k, v } = b.dataset; b.setAttribute("aria-pressed", k === "month" ? pick.month === +v : k === "days" ? pick.days === v : k === "like" ? pick.likes.includes(v) : !!pick[k]); }
}
const summary = () => [pick.month ? pick.month + " 月" : "", pick.days ? DAYS.find(d => d[0] === pick.days)[1] : "", ...pick.likes.map(k => LK.get(k)[1])].filter(Boolean).join("・");
function destCard({ d, w, m }) {
  const t = tourStat(d.tour, m), nLive = evCount(m, "concert", d.prefs), nIp = evCount(m, "ip", d.prefs), nFire = evCount(m, "fireworks", d.prefs), n = nLive + nIp + nFire;
  const src = photo(d.pic);
  return '<article class="dest"><button type="button" class="dest-main" data-set-pref="' + esc(d.prefs[0]) + '">' + (src ? '<img src="' + esc(src) + '"' + alt(d.pic) + ' alt="" loading="lazy" decoding="async">' : "") + '<span class="dest-month">' + m + " 月</span><span class=\"dest-name\"><strong>" + esc(d.name) + "</strong><small>" + esc(d.line) + "</small></span></button>" +
    '<ul class="dest-why">' + (w ? "<li>" + icon("star") + "<span>" + esc(w[1]) + "</span></li>" : "") + "<li>" + icon("clock") + "<span>適合 " + d.d[0] + "–" + d.d[1] + " 天</span></li>" + (n ? "<li>" + icon("calendar") + '<button type="button" data-season="' + m + '" data-season-pref="' + esc(d.prefs[0]) + '">' + [nFire ? "煙火 " + nFire : "", nLive ? "演唱會 " + nLive : "", nIp ? "角色活動 " + nIp : ""].filter(Boolean).join("・") + "</button></li>" : "") +
    (t ? "<li>" + icon("navTour") + '<button type="button" data-tour-go="' + esc(d.tour) + '" data-tour-month="' + m + '">' + esc(d.tour) + "跟團 " + nt(t[0]) + " 起</button></li>" : "") + "</ul></article>";
}
const row = (title, sub, more, body, cls = "") => '<section class="home-row ' + cls + '"><div class="home-row-head"><div><h2>' + title + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" + more + '</div><div class="home-scroll" data-keep-x>' + body + "</div></section>";
function homePicks() {
  const s = summary(), list = topDests(8);
  return row(s ? s + "，先看這幾個地方" : "先看這幾個地方", pick.month ? S.MONTHS[pick.month - 1].crowd : "還沒決定時間：每個地方都附上最推薦的月份", '<button type="button" class="home-all" data-nav="when">比較月份</button>', list.map(destCard).join(""), "dest-row");
}
function dishCard(x, big) {
  const u = "https://tabelog.com/rstLst/?vs=1&sa=" + encodeURIComponent(x.pref) + "&sk=" + encodeURIComponent(x.ja) + "&sw=" + encodeURIComponent(x.ja);
  return '<article class="dish' + (big ? " big" : "") + '">' + (x.img ? '<img src="' + esc(x.img) + '" alt="' + esc(x.zh) + '" loading="lazy" decoding="async">' : '<span class="dish-none">' + icon("soup") + "</span>") + "<div><small>" + esc(x.pref) + "</small><strong>" + esc(x.zh) + '</strong><i lang="ja">' + esc(x.ja) + "</i><p>" + esc(x.line) + '</p><span class="dish-acts">' + api.external(u, "食べログ找店", "") + api.external(api.google(x.ja + " " + x.pref), "Google 地圖找店", "") + "</span></div></article>";
}
function homeDishes() {
  if (!dishes) return "";
  const seen = new Set(), day = Math.floor(Date.now() / 864e5), x = dishes.filter(d => d.img), out = [];
  for (let i = 0; i < x.length && out.length < 10; i++) { const d = x[(i * 7 + day) % x.length]; if (!seen.has(d.pref)) { seen.add(d.pref); out.push(d); } }
  return row("每個縣有自己的味道", "先決定吃什麼，再去食べログ挑店", '<button type="button" class="home-all" data-nav="food">看各縣料理</button>', out.map(d => dishCard(d)).join(""));
}
function homeTours() {
  const x = feed?.tours?.pick; if (!x?.length) return "";
  return row("不想自己排，跟團多少錢", feed.tours.agencies.map(a => a[0]).join("、") + "的公開行程，價格 " + feed.tours.checked + " 查", '<button type="button" class="home-all" data-nav="tours">全部比較</button>', x.map(t => '<button type="button" class="tour-mini" data-tour-go="' + esc(t[0]) + '" data-tour-month="' + t[1] + '"><small>' + esc(t[0]) + "・" + t[1] + " 月</small><strong>" + nt(t[2]) + " 起</strong><span>" + t[3] + " 個行程可選</span></button>").join(""));
}

/* ---- 月份比較 ---- */
function whenPage() {
  const rows = monthScores(), best = [...rows].sort((a, b) => b.s - a.s).slice(0, 3).map(r => r.m), prices = rows.map(r => r.price).filter(Boolean), hi = Math.max(...prices, 1);
  const order = monthOrder(), at = new Map(rows.map(r => [r.m, r])), city = ["東京", "札幌", "大阪", "那霸"];
  const card = m => {
    const r = at.get(m), x = S.MONTHS[m - 1], rank = best.indexOf(m), src = photo(x.pic);
    return '<article class="mon' + (rank >= 0 ? " top" : "") + '"><div class="mon-head">' + (src ? '<img src="' + esc(src) + '"' + alt(x.pic) + ' alt="" loading="lazy" decoding="async">' : "") + "<div><b>" + m + "<small>月</small></b><strong>" + esc(x.name) + "</strong>" + (rank >= 0 ? "<em>推薦第 " + (rank + 1) + "</em>" : "") + "</div></div>" +
      (r.why.length ? '<p class="mon-why">' + r.why.slice(0, 4).map(w => "<span>" + icon("check") + esc(w) + "</span>").join("") + "</p>" : "") +
      '<ul class="mon-hot">' + x.hot.map(([t, p, n]) => "<li><strong>" + esc(t) + "</strong><span>" + esc((p ? p + "・" : "") + n) + "</span></li>").join("") + "</ul>" +
      '<dl class="mon-facts"><dt>' + icon("temp") + "氣溫</dt><dd>" + x.t.map((t, i) => "<span>" + city[i] + " " + Math.round(t[1]) + "–" + Math.round(t[0]) + "°</span>").join("") + "</dd><dt>" + icon("users") + "人潮</dt><dd>" + esc(x.crowd) + "</dd>" +
      "<dt>" + icon("navTour") + "團費</dt><dd>" + (r.price ? '<i class="bar"><i style="width:' + Math.round(r.price / hi * 100) + '%"></i></i><span>中位數 ' + nt(r.price) + "</span>" : "還沒有足夠的公開團") + "</dd></dl>" +
      '<div class="mon-acts"><button type="button" class="btn primary" data-pick-month="' + m + '">' + m + " 月去哪裡</button>" + (r.fire + r.live + r.ip ? '<button type="button" class="btn" data-season="' + m + '">活動 ' + (r.fire + r.live + r.ip) + "</button>" : "") + (r.price ? '<button type="button" class="btn" data-tour-go="" data-tour-month="' + m + '">跟團</button>' : "") + "</div></article>";
  };
  return { count: 12, label: "", html: '<div class="when"><div class="when-ask"><p>選你在意的，月份會重新排名。</p><div class="when-chips">' + chip("cheap", 1, "想省錢", pick.cheap, "ticket") + chip("quiet", 1, "怕人多", pick.quiet, "users") + S.LIKES.map(([k, l, ic]) => chip("like", k, l, pick.likes.includes(k), ic)).join("") + '</div></div><p class="when-best">' + (pick.likes.length || pick.cheap || pick.quiet ? "依你的選擇，最適合：" : "都還沒選，先看整體最推薦：") + best.map(m => '<button type="button" data-jump-month="' + m + '">' + yearOf(m) + " 年 " + m + " 月</button>").join("") + '</p><div class="mon-grid">' + order.map(m => card(m).replace("<article ", '<article id="mon-' + m + '" ')).join("") + "</div>" +
    '<p class="credit">氣溫為日本氣象廳 1991–2020 平年值（每月平均最低–最高）。花期與祭典為往年時間，當年以官方公告為準。演唱會與角色活動通常前 1–3 個月才公布，越遠的月份數字越少。團費為本站收錄行程的中位數' + (feed ? "（" + feed.tours.checked + " 查）" : "") + "。</p></div>" };
}

/* ---- 跟團比價 ---- */
/* 類型：預設不含「只買機票」，免得拉低團費比較 */
const KIND = [["", "團體・機加酒"], ["group", "團體行程"], ["free", "半自助・機加酒"], ["air", "只買機票"]], FREE = "半自助・機加酒", AIR = "只有機票";
const kindOk = r => { const air = r.tags.includes(AIR), free = r.tags.includes(FREE); return tf.kind === "air" ? air : !air && (tf.kind === "free" ? free : tf.kind === "group" ? !free : true); };
const T0 = { kind: "", reg: "", month: "", days: "", port: "", ag: "", tag: "", sort: "price", open: true, limit: 20 };
const tf = { ...T0 };
const AGENCY = () => tours?.agencies || feed?.tours?.agencies || [];
const wk = d => "日一二三四五六"[new Date(d + "T00:00:00Z").getUTCDay()], md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
const deps = r => { const t = today(); return r.dep.filter(d => d.date >= t && (!tf.month || +d.date.slice(5, 7) === +tf.month) && (!tf.open || d.open)); };
function hit(r, skip) {
  return kindOk(r) && (skip === "reg" || !tf.reg || r.reg === tf.reg) && (skip === "days" || !tf.days || (tf.days === "3" ? r.days <= 4 : tf.days === "5" ? r.days === 5 : tf.days === "6" ? r.days === 6 : r.days >= 7)) && (skip === "port" || !tf.port || r.port === tf.port) && (skip === "ag" || !tf.ag || r.ag === +tf.ag) && (skip === "tag" || !tf.tag || r.tags.includes(tf.tag));
}
function seatText(d) {
  if (!d.open) return "額滿・可候補";
  return d.seats < 0 ? "可報名" : d.seats <= 5 ? "剩 " + d.seats + " 位" : "可售 " + d.seats;
}
function tourCard(x) {
  const { r, list, min } = x, shown = list.slice(0, 6);
  return '<article class="tour"><p class="tour-meta"><b>' + esc(AGENCY()[r.ag][0]) + "</b>" + esc([r.reg, r.days + " 天", r.port + "出發", r.air].filter(Boolean).join("・")) + "</p><h2>" + esc(r.title) + "</h2>" + (r.line ? '<p class="tour-line">' + esc(r.line) + "</p>" : "") +
    (r.tags.length ? '<p class="tour-tags">' + r.tags.slice(0, 6).map(t => "<span>" + esc(t) + "</span>").join("") + "</p>" : "") +
    '<p class="tour-price"><strong>' + nt(min) + "</strong> 起" + (r.min ? "<small>" + r.min + " 人成行</small>" : "") + '</p><div class="dep-row">' + shown.map(d => '<span class="dep' + (d.open ? d.seats >= 0 && d.seats <= 5 ? " few" : "" : " full") + '"><b>' + md(d.date) + "（" + wk(d.date) + "）</b>" + (d.price ? d.price.toLocaleString("en-US") : "電洽") + "<small>" + seatText(d) + "</small></span>").join("") + (list.length > 6 ? '<span class="dep more">再 ' + (list.length - 6) + " 團</span>" : "") + "</div>" +
    api.external(r.url, "到" + AGENCY()[r.ag][0] + "看行程與報名", "btn primary") + "</article>";
}
function toursPage() {
  needTours();
  if (loading === "error") return { count: 1, label: "", html: '<div class="empty"><strong>跟團資料載入失敗</strong>請重新整理頁面。</div>' };
  if (!tours) return { count: 1, label: "", html: '<div class="empty"><strong>跟團資料載入中…</strong></div>' };
  const opt = (list, v) => list.map(([k, l]) => '<option value="' + esc(k) + '"' + (String(v) === String(k) ? " selected" : "") + ">" + esc(l) + "</option>").join("");
  const sel = (k, label, list) => '<label class="pill-select' + (tf[k] && k !== "sort" ? " on" : "") + '"><span>' + label + '</span><select data-tour-set="' + k + '">' + opt(list, tf[k]) + "</select></label>";
  const live = tours.rows.map(r => ({ r, list: deps(r) })).filter(x => x.list.length);
  const cnt = (k, f) => { const m = new Map(); for (const x of live) if (hit(x.r, k)) for (const v of [].concat(f(x.r))) m.set(v, (m.get(v) || 0) + 1); return m; };
  const regs = cnt("reg", r => r.reg), ports = cnt("port", r => r.port), tags = cnt("tag", r => r.tags), ags = cnt("ag", r => r.ag);
  const items = live.filter(x => hit(x.r)).map(x => ({ ...x, min: Math.min(...x.list.map(d => d.price || 9e6)) })).filter(x => x.min < 9e6);
  const by = { price: (a, b) => a.min - b.min, day: (a, b) => a.min / a.r.days - b.min / b.r.days, date: (a, b) => a.list[0].date.localeCompare(b.list[0].date) || a.min - b.min, seats: (a, b) => Math.max(...b.list.map(d => d.seats)) - Math.max(...a.list.map(d => d.seats)) }[tf.sort];
  items.sort(by);
  const bar = '<div class="tour-filters"><div class="pick-chips">' + [["", "全部地區"], ...tours.regions.map(r => [r, r])].map(([k, l]) => '<button type="button" class="pick" data-tour-reg="' + esc(k) + '" aria-pressed="' + (tf.reg === k) + '">' + esc(l) + (k ? "<small>" + (regs.get(k) || 0) + "</small>" : "") + "</button>").join("") + '</div><div class="pill-row" data-keep-x>' +
    sel("kind", "類型", KIND) + sel("month", "月份", [["", "不限"], ...monthOrder().map(m => [m, yearOf(m) + " 年 " + m + " 月"])]) + sel("days", "天數", [["", "不限"], ["3", "4 天以內"], ["5", "5 天"], ["6", "6 天"], ["7", "7 天以上"]]) + sel("port", "出發地", [["", "不限"], ...[...ports].filter(p => p[0]).sort((a, b) => b[1] - a[1]).map(([p, n]) => [p, p + "（" + n + "）"])]) +
    sel("tag", "特色", [["", "不限"], ...[...tags].filter(t => ![AIR, FREE].includes(t[0])).sort((a, b) => b[1] - a[1]).map(([t, n]) => [t, t + "（" + n + "）"])]) + sel("ag", "旅行社", [["", "全部"], ...AGENCY().map((a, i) => [i, a[0] + "（" + (ags.get(i) || 0) + "）"])]) + sel("sort", "排序", [["price", "價格低"], ["day", "平均每天便宜"], ["date", "最早出發"], ["seats", "名額多"]]) +
    '<button type="button" class="pick" data-tour-open="1" aria-pressed="' + tf.open + '">只看還能報名</button></div></div>';
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const table = AGENCY().map((a, i) => { const x = items.filter(t => t.r.ag === i); if (!x.length) return ""; const low = x.reduce((p, c) => c.min < p.min ? c : p), all = x.flatMap(t => t.list), first = low.list.find(d => d.price === low.min); return "<tr><th>" + esc(a[0].replace("旅遊", "")) + "</th><td><strong>" + nt(low.min) + "</strong><small>" + low.r.days + " 天・" + md(first.date) + " 出發</small></td><td>" + nt(med(x.map(t => t.min))) + "</td><td>" + x.length + "<small>" + all.length + " 團</small></td></tr>"; }).join("");
  return { count: items.length, label: items.length + " 個跟團行程", html: '<div class="tours">' + bar + (table ? '<table class="tour-table"><caption>同條件下，各家比較</caption><thead><tr><th>旅行社</th><th>最低價</th><th>中位數</th><th>行程數</th></tr></thead><tbody>' + table + "</tbody></table>" : "") +
    (items.length ? '<div class="tour-grid">' + items.slice(0, tf.limit).map(tourCard).join("") + "</div>" + (items.length > tf.limit ? '<div class="more"><button type="button" class="btn" data-tour-more="1">再看 20 個</button></div>' : "") : '<div class="empty"><strong>沒有符合的團</strong>換個月份或天數試試。</div>') +
    '<section class="tour-others"><h3>其他旅行社</h3><p>這幾家的網站不提供自動查價，請直接到官網看。</p><div>' + S.AGENCY_LINKS.map(([n, u]) => api.external(u, n, "btn")).join("") + "</div></section>" +
    '<p class="credit">價格為每人含稅售價，機位以旅行社公開頁面為準，' + tours.checked + " 查，會隨時變動。" + esc(tours.note) + "本站不收訂單、不抽佣。</p></div>" };
}
function goTours(reg, month) { Object.assign(tf, T0, { reg: reg || "", month: month && month !== "0" ? String(month) : "" }); if (api.state.nav !== "tours") api.switchNav("tours"); else api.renderList(); $("results").scrollTop = 0; }

/* ---- 美食：這個縣該吃什麼 ---- */
function foodPage() {
  const pf = api.state.pref, prefs = window.ATLAS.prefs.map(p => p.name), x = (dishes || []).filter(d => !pf || d.pref === pf), top = pf ? x : x.filter(d => d.img), names = new Set(x.map(d => d.ja));
  const rest = pf ? C.places.filter(p => p.kind === "dish" && p.pref === pf && !names.has(p.japanese) && !p.temp) : [];
  return { count: Math.max(1, top.length + rest.length), label: pf ? pf + "的代表料理" : "各縣代表料理", html: '<div class="eat"><div class="eat-prefs" data-keep-x role="group" aria-label="選縣市">' + [["", "全日本"], ...prefs.map(n => [n, n])].map(([k, l]) => '<button type="button" class="pick" data-eat-pref="' + esc(k) + '" aria-pressed="' + (pf === k) + '">' + esc(l) + "</button>").join("") + "</div>" +
    (top.length ? '<div class="dish-grid">' + top.map(d => dishCard(d, true)).join("") + "</div>" : dishes ? "" : '<div class="empty"><strong>載入中…</strong></div>') +
    (rest.length ? '<h3 class="ev-sub">' + esc(pf) + "的其他鄉土料理・" + rest.length + '</h3><div class="dish-list">' + rest.map(p => '<button type="button" data-place="' + esc(p.id) + '"><strong>' + esc(p.title) + "</strong><span>" + esc(p.more?.i || p.summary || p.note || p.japanese || "") + "</span></button>").join("") + "</div>" : "") +
    '<p class="credit">料理照片來自維基共享資源，作者與授權見' + top.filter(d => d.img).map(d => api.external(d.page, d.zh + "（" + d.by + "，" + d.lic + "）", "")).join("、") + "。其他鄉土料理整理自日本農林水產省「我們的鄉土料理」。</p></div>" };
}

/* ---- 主題玩法 ---- */
const PLAY = [["spark", "四尺玉煙火", "二尺玉以上的大會", 'data-nav="calendar" data-ev-type="fireworks"', "#c4407c"], ["music", "演唱會", "巨蛋、武道館、Arena", 'data-nav="calendar" data-ev-type="concert"', "#7a4fb0"], ["mask", "動漫・角色", "主題咖啡、快閃店、展覽", 'data-nav="calendar" data-ev-type="ip"', "#2f6fa8"], ["castle", "古蹟老街", "天守、寺院、町並", 'data-home-cat="castle"', "#8a5a3b"], ["craft", "親手做", "染布、製器、藝能", 'data-nav="experiences"', "#1f6b4a"], ["pin", "動漫踩點", "作品裡的真實地點", 'data-task="anime"', "#b3401f"], ["food", "各縣料理", "先看該吃什麼", 'data-nav="food"', "#d9772b"], ["bag", "買物", "逛街・拉拉熊商品", 'data-nav="shopping"', "#5c6670"]];
const homePlay = () => '<section class="home-row"><div class="home-row-head"><div><h2>照主題玩</h2></div></div><div class="play-grid">' + PLAY.map(([ic, t, s, at, c]) => '<button type="button" class="play" style="--k:' + c + '" ' + at + ">" + icon(ic) + "<span><strong>" + t + "</strong><small>" + s + "</small></span></button>").join("") + "</div></section>";

function init(a) {
  api = a; esc = a.esc; icon = a.icon;
  $("pick-box").innerHTML = askBox();
  document.addEventListener("click", e => {
    const t = e.target.closest?.("button"), d = t?.dataset; if (!d) return;
    if (d.ask) {
      const v = d.v;
      if (d.ask === "month") pick.month = +v; else if (d.ask === "days") pick.days = v; else if (d.ask === "like") pick.likes = pick.likes.includes(v) ? pick.likes.filter(k => k !== v) : [...pick.likes, v]; else pick[d.ask] = !pick[d.ask];
      keep(); syncAsk(); redraw();
      if (api.state.nav === "explore") $("results").querySelector(".dest-row .home-scroll")?.scrollTo({ left: 0 });
      return;
    }
    if (d.pickMonth) { pick.month = +d.pickMonth; keep(); syncAsk(); api.state.pref = ""; api.refreshPref(); api.state.showAll = false; api.switchNav("explore"); $("results").querySelector(".dest-row")?.scrollIntoView({ block: "start" }); return; }
    if (d.jumpMonth) { $("mon-" + d.jumpMonth)?.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if (d.season !== undefined) { api.state.pref = d.seasonPref || ""; api.refreshPref(); window.ATLAS_EVENTS.reset(); window.ATLAS_EVENTS.load({ month: d.season }); api.switchNav("calendar"); return; }
    if (d.tourGo !== undefined) { goTours(d.tourGo, d.tourMonth); return; }
    if (d.tourReg !== undefined) { tf.reg = d.tourReg; tf.limit = 20; redraw(); $("results").scrollTop = 0; return; }
    if (d.tourOpen) { tf.open = !tf.open; tf.limit = 20; redraw(); return; }
    if (d.tourMore) { tf.limit += 20; redraw(); return; }
    if (d.eatPref !== undefined) { api.setPref(d.eatPref); api.renderList(); $("results").scrollTop = 0; const b = $("results").querySelector('[data-eat-pref][aria-pressed="true"]'); b?.parentElement.scrollTo({ left: b.offsetLeft - 60 }); }
  });
  document.addEventListener("change", e => { const k = e.target.dataset?.tourSet; if (!k) return; tf[k] = e.target.value; tf.limit = 20; redraw(); });
  boot();
}
const page = nav => nav === "when" ? whenPage() : nav === "tours" ? toursPage() : nav === "food" && window.ATLAS_SHOPS?.tab === "local" ? foodPage() : null;
window.ATLAS_DECIDE = { init, page, homePicks, homePlay, homeDishes, homeTours, snap: () => ({ tf: { ...tf }, pick: { ...pick, likes: [...pick.likes] } }), load: o => { if (!o) return; Object.assign(tf, o.tf); Object.assign(pick, o.pick); syncAsk(); } };
})();
