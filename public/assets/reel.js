/* 滑著逛：滿版圖片與短影片，上下滑換景點、左右滑換縣市。
 * - 影片：assets/videos.json（維基共享資源，自由授權，靜音播放）；沒有影片的地點用照片做緩慢運鏡。
 * - 評論與更多照片一律連到 Google 地圖、食べログ、YouTube，本站不轉載。
 * - 首頁頂端輪播、首頁與縣市頁的直式卡片列也由這裡產生。 */
(() => {
"use strict";
const A = window.ATLAS_APP, C = window.ATLAS_CATALOG, FD = window.ATLAS_FINDER, G = window.ATLAS_GENERAL_API, P = window.ATLAS_PHOTOS || C.photos;
const $ = id => document.getElementById(id), esc = A.esc, icon = A.icon, VER = 2, PAGE = 12;
const PREFS = window.ATLAS.prefs.map(p => p.name), calm = matchMedia("(prefers-reduced-motion:reduce)");
const KINDS = new Set(["sight", "temple", "castle", "nature", "museum", "themepark", "zoo", "viewpoint", "park", "onsen", "heritage", "experience", "craft", "shopping", "culture", "dish"]);
const box = $("reel"), feed = $("reel-feed"), bar = $("reel-bar");
let pref = "", items = [], shown = 0, active = null, open = false, watcher = null;
const videos = new Map(), cache = new Map(); let size = -1;
/* 每天換一次順序，天天打開都有新東西 */
const today = new Date().toLocaleDateString("en-CA");
const dice = id => { let h = 7; for (const c of today + id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 1000 / 1000; };
const photo = (p, w) => { const v = videos.get(p.id), ph = P[p.photo]; if (!ph) return v ? v.poster : ""; return ph.remote ? w > 960 ? ph.src.replace("/960px-", "/1280px-") : w > 500 ? ph.src : (ph.small || ph.src).replace("/250px-", "/500px-") : "./assets/" + ph.src; };

function list(name) {
  if (size !== C.places.length) { cache.clear(); size = C.places.length; FD.sort([]); }      /* 地點陸續載入時重排 */
  if (cache.has(name)) return cache.get(name);
  const all = [];
  for (const p of C.places) {
    if (p.temp || p._gone || !KINDS.has(p.kind) && !videos.has(p.id) || name && p.pref !== name || !videos.has(p.id) && (!P[p.photo] || p.nearbyPhoto)) continue;
    const b = FD.score(p).base ?? (p.kind === "experience" ? 62 : p.kind === "dish" ? 48 : videos.has(p.id) ? 60 : null);
    if (b == null || !name && b < 70 && !videos.has(p.id)) continue;
    all.push([p, b + dice(p.id) * 14 + (videos.has(p.id) ? 22 : 0)]);
  }
  all.sort((a, b) => b[1] - a[1]);
  /* 相鄰兩則不同類型；全日本時也不同縣市 */
  const rest = all.slice(0, 160).map(x => x[0]), out = [];
  while (rest.length) {
    const last = out[out.length - 1], i = last ? rest.slice(0, 14).findIndex(p => p.kind !== last.kind && (name || p.pref !== last.pref)) : 0;
    out.push(rest.splice(Math.max(0, i), 1)[0]);
  }
  cache.set(name, out);
  return out;
}

const place = p => [p.pref, p.city || ""].filter(Boolean).join(" ");
const hook = p => { const t = String(p.more?.i || p.summary || p.more?.g || p.note || "").replace(/\s+/g, " ").trim(); if (!t || /[\u3040-\u30ff]{4}/.test(t)) return ""; const s = t.split(/(?<=[。！？])/)[0]; return s.length > 70 ? s.slice(0, 68) + "…" : s; };
function credit(p) {
  const v = videos.get(p.id), ph = P[p.photo];
  if (v) return '<p class="reel-credit">影片：' + A.external(v.page, v.by || "維基共享資源") + "・" + (v.licUrl ? A.external(v.licUrl, v.lic) : esc(v.lic)) + "</p>";
  return ph ? '<p class="reel-credit">照片：' + A.external(ph.source, ph.author) + "・" + (ph.licenseUrl ? A.external(ph.licenseUrl, ph.license) : esc(ph.license)) + "</p>" : "";
}
function slide(p, i) {
  const v = videos.get(p.id), K = window.ATLAS_KINDS, s = FD.score(p).base, on = A.saved.has(p.id), trip = !!window.ATLAS_TRIP?.inTripIds?.().has(p.id), h = hook(p);
  return '<article class="reel-item" data-i="' + i + '" data-id="' + esc(p.id) + '" style="--k:' + K.color(p.kind) + '"><div class="reel-media' + (i % 2 ? " back" : "") + '">' +
    (v ? '<video muted loop playsinline preload="none" poster="' + esc(photo(p, 960)) + '"></video>' : '<img data-src="' + esc(photo(p, 1280)) + '" data-small="' + esc(photo(p, 960)) + '" alt="' + esc(p.title) + '" decoding="async">') + "</div>" +
    '<div class="reel-info"><p class="reel-meta"><i></i>' + esc([C.labels[p.kind] || "景點", place(p)].filter(Boolean).join("・")) + (s >= 72 ? "<b>" + s + " " + (s >= 85 ? "必去" : "很推薦") + "</b>" : "") + "</p><h2>" + esc(p.title) + '</h2><p class="reel-hook"' + (h ? "" : " hidden") + ">" + esc(h) + "</p>" +
    '<div class="reel-links">' + A.reviewLinks(p) + "</div>" + credit(p) + "</div>" +
    '<div class="reel-rail"><button type="button" data-fav="' + esc(p.id) + '" aria-pressed="' + on + '">' + icon("heart") + "<span>收藏</span></button>" +
    '<button type="button" data-trip-add="' + esc(p.id) + '"' + (trip ? ' class="done"' : "") + ">" + icon(trip ? "check" : "plus") + "<span>行程</span></button>" +
    '<button type="button" data-place="' + esc(p.id) + '">' + icon("info") + "<span>介紹</span></button>" +
    '<button type="button" data-share="' + esc(p.id) + '">' + icon("share") + "<span>分享</span></button></div></article>";
}
function more() {
  const next = items.slice(shown, shown + PAGE); if (!next.length) return;
  const at = shown; shown += next.length;
  feed.insertAdjacentHTML("beforeend", next.map((p, i) => slide(p, at + i)).join(""));
  for (const el of [...feed.children].slice(at)) watcher.observe(el);
}
function load(el) {
  const img = el?.querySelector("img[data-src]"); if (!img) return;
  img.dataset.alt = img.dataset.small; img.src = img.dataset.src; delete img.dataset.src;
}
/* 大螢幕才用高畫質；省流量模式一律 480p */
const sources = d => d.hd && innerWidth > 900 && !navigator.connection?.saveData ? [[d.hd, "video/webm"], ...d.src] : d.src;
function play(el, on) {
  const v = el?.querySelector("video"); if (!v) return;
  if (!on) { v.pause(); return; }
  const d = videos.get(el.dataset.id);
  if (!v.childElementCount && !v.src) {
    for (const [src, type] of sources(d)) { const s = document.createElement("source"); s.src = src + (d.at ? "#t=" + d.at : ""); s.type = type; v.append(s); }
    /* 播不了就留封面照片，改用照片運鏡 */
    v.lastElementChild.addEventListener("error", () => { const m = v.parentElement; m.innerHTML = '<img src="' + esc(photo({ id: el.dataset.id, photo: C.placesById.get(el.dataset.id)?.photo }, 960)) + '" alt="">'; });
    if (d.at) v.addEventListener("ended", () => { v.currentTime = d.at; v.play().catch(() => {}); });
    v.load();
  }
  if (!calm.matches) v.play().catch(() => {});
}
function activate(el) {
  if (!el || el === active) return;
  play(active, false); active?.classList.remove("on");
  active = el; el.classList.add("on");
  load(el); load(el.nextElementSibling); load(el.previousElementSibling); play(el, true);
  const i = +el.dataset.i, p = items[i];
  if (i >= shown - 4) more();
  /* 介紹文字晚一點才到 */
  for (const q of [p, items[i + 1]]) if (q && !q.more && !q.temp) { G?.ensureDetails?.([q.pref]); G?.detailsReady?.(q.pref).then(() => { const n = feed.querySelector('[data-id="' + CSS.escape(q.id) + '"] .reel-hook'), h = hook(q); if (n && h && n.hidden) { n.textContent = h; n.hidden = false; } }); }
  window.ATLAS_BACK?.touch();
}
function drawBar() {
  bar.innerHTML = [["", "全日本"], ...PREFS.map(n => [n, n])].filter(([n]) => !n || list(n).length > 2).map(([n, t]) => '<button type="button" data-reel-go="' + esc(n) + '" aria-pressed="' + (n === pref) + '">' + esc(t) + "</button>").join("");
}
function mark(smooth) {
  for (const b of bar.children) b.setAttribute("aria-pressed", b.dataset.reelGo === pref);
  const b = bar.querySelector('[aria-pressed="true"]');
  if (b) bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: smooth && !calm.matches ? "smooth" : "auto" });
}
function fill(name, id) {
  watcher?.disconnect(); play(active, false); active = null;
  pref = name; items = list(name); shown = 0; feed.innerHTML = "";
  /* 指定從哪一則開始：移到最前面，不用等前面的都載入 */
  const p = id && C.placesById.get(id);
  if (p) items = [p, ...items.filter(x => x.id !== id)];
  watcher = new IntersectionObserver(es => { for (const e of es) if (e.intersectionRatio >= .6) activate(e.target); }, { root: feed, threshold: [.6] });
  more(); feed.scrollTop = 0; activate(feed.firstElementChild);
}
/* 換縣市：舊畫面往旁邊滑出、新的滑進來 */
function go(name, id) {
  if (name === pref && !id) return;
  const names = [...bar.children].map(b => b.dataset.reelGo), dir = names.indexOf(name) < names.indexOf(pref) ? -1 : 1, old = active;
  if (old && !calm.matches && !document.hidden) {
    const ghost = old.cloneNode(true), v = old.querySelector("video"), gv = ghost.querySelector("video");
    ghost.classList.add("reel-ghost"); ghost.setAttribute("aria-hidden", "true");
    if (gv && v?.readyState > 1) { const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; try { c.getContext("2d").drawImage(v, 0, 0); gv.replaceWith(c); } catch {} }
    box.append(ghost);
    const o = { duration: 380, easing: "cubic-bezier(.22,.8,.25,1)" };
    ghost.animate([{ transform: "none" }, { transform: "translateX(" + -100 * dir + "%)" }], o);
    setTimeout(() => ghost.remove(), 370);
    fill(name, id);
    feed.animate([{ transform: "translateX(" + 100 * dir + "%)" }, { transform: "none" }], o);
  } else fill(name, id);
  mark(true); window.ATLAS_BACK?.touch();
}
function step(d) { const n = [...bar.children].map(b => b.dataset.reelGo), i = n.indexOf(pref) + d; if (i >= 0 && i < n.length) go(n[i]); }
function show(name = "", id = "", quiet = false) {
  if (name && !PREFS.includes(name)) name = "";
  const first = !open; open = true; box.hidden = false; document.documentElement.classList.add("reel-on");
  if (!bar.childElementCount) drawBar();
  fill(name, id); mark(false);
  if (first && !quiet && !calm.matches) box.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "ease-out" });
  feed.focus({ preventScroll: true }); stage();
  if (!quiet) window.ATLAS_BACK?.touch();
}
function close(quiet = false) {
  if (!open) return;
  open = false; play(active, false); active = null; watcher?.disconnect(); feed.innerHTML = ""; box.hidden = true; document.documentElement.classList.remove("reel-on"); stage();
  if (!quiet) window.ATLAS_BACK?.touch();
}

/* ---- 直式卡片列、縣市頁頭 ---- */
const card = (p, name) => '<button type="button" class="reel-card" data-reel="' + esc(p.id) + '" data-reel-pref="' + esc(name) + '"><img src="' + esc(photo(p, 500)) + '"' + (P[p.photo]?.alt ? ' data-alt="' + esc(P[p.photo].alt) + '"' : "") + ' alt="" loading="lazy" decoding="async">' + (videos.has(p.id) ? '<i class="reel-play">' + icon("play") + "</i>" : "") + "<span><b>" + esc(p.title) + "</b><small>" + esc(name ? C.labels[p.kind] || "景點" : p.pref) + "</small></span></button>";
const strip = (name, n = 12) => list(name).slice(0, n).map(p => card(p, name)).join("");
function head(name) {
  const x = list(name), pf = window.ATLAS.prefs.find(p => p.name === name); if (!pf || !x.length) return "";
  const i = PREFS.indexOf(name), near = PREFS.filter(n => window.ATLAS.prefs.find(p => p.name === n).region === pf.region), region = window.ATLAS.regions.find(r => r.key === pf.region)?.name || "";
  const star = [...x].sort((a, b) => (FD.score(b).base || 0) - (FD.score(a).base || 0)).find(p => P[p.photo]) || x[0], side = (n, ic, t) => n ? '<button type="button" class="region-side ' + ic + '" data-set-pref="' + esc(n) + '" aria-label="' + t + "：" + esc(n) + '">' + icon(ic) + "</button>" : "";
  return '<section class="region-head" data-region-head="' + esc(name) + '"><div class="region-cover"><img src="' + esc(photo(star, 960)) + '" data-alt="' + esc(photo(star, 500)) + '" alt="' + esc(star.title) + '">' + side(PREFS[i - 1], "back", "上一個縣市") + side(PREFS[i + 1], "next", "下一個縣市") +
    "<div><small>" + esc(region) + "</small><h2>" + esc(name) + '</h2><button type="button" class="reel-start" data-reel="" data-reel-pref="' + esc(name) + '">' + icon("play") + "滑著逛" + esc(name) + "</button></div></div>" +
    (near.length > 1 ? '<div class="region-near" role="group" aria-label="附近縣市">' + near.map(n => '<button type="button" data-set-pref="' + esc(n) + '" aria-pressed="' + (n === name) + '">' + esc(n) + "</button>").join("") + "</div>" : "") +
    '<div class="home-scroll reel-strip">' + strip(name) + "</div></section>";
}

/* ---- 首頁頂端輪播 ---- */
let stageAt = -1, stageTimer = 0;
const hero = $("hero-stage");
function stage() {
  clearTimeout(stageTimer);
  const on = $("workspace").dataset.home === "on" && !open && !document.hidden;
  for (const v of hero.querySelectorAll("video")) on ? v.play().catch(() => {}) : v.pause();
  if (!on) return;
  if (!hero.childElementCount) turn(); else stageTimer = setTimeout(turn, 6500);
}
function turn() {
  const x = list("").slice(0, 10); if (!x.length) return;
  const p = x[++stageAt % x.length], v = videos.get(p.id), el = document.createElement("div"); el.className = "hero-slide" + (stageAt % 2 ? " back" : "");
  const media = document.createElement(v ? "video" : "img");
  const ready = () => {
    if (!$("workspace") || el.isConnected) return;
    hero.append(el); el.append(media); requestAnimationFrame(() => el.classList.add("on"));
    $("hero-cap").hidden = false; $("hero-cap").dataset.reel = p.id; $("hero-cap").innerHTML = icon("play") + "<span>" + esc(p.title) + "・" + esc(p.pref) + "</span>";
    setTimeout(() => { while (hero.childElementCount > 1) hero.firstElementChild.remove(); }, 1300);
  };
  if (v) { media.muted = media.loop = media.playsInline = true; media.poster = photo(p, 960); for (const [src, type] of v.src) { const s = document.createElement("source"); s.src = src + (v.at ? "#t=" + v.at : ""); s.type = type; media.append(s); } media.addEventListener("loadeddata", () => { ready(); if (!calm.matches) media.play().catch(() => {}); }, { once: true }); media.load(); }
  else { media.alt = ""; media.addEventListener("load", ready, { once: true }); media.src = photo(p, 960); }
  if (!calm.matches) stageTimer = setTimeout(turn, 6500);
}

/* ---- 操作 ---- */
document.addEventListener("click", e => {
  const t = e.target.closest?.("button"), d = t?.dataset; if (!d) return;
  if (d.reel !== undefined) { show(d.reelPref || "", d.reel); return; }
  if (d.reelGo !== undefined) { go(d.reelGo); return; }
  if (d.reelClose !== undefined) { close(); return; }
  if (!open || !box.contains(t)) return;
  if (d.place) close(true);
  else if (d.fav) t.setAttribute("aria-pressed", A.saved.has(d.fav));
  else if (d.tripAdd) { t.classList.add("done"); t.innerHTML = icon("check") + "<span>行程</span>"; }
});
document.addEventListener("keydown", e => {
  if (!open || document.querySelector("dialog[open]")) return;
  const k = e.key, y = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 }[k];
  if (k === "Escape") close(); else if (k === "ArrowRight") step(1); else if (k === "ArrowLeft") step(-1);
  else if (y) (y > 0 ? active?.nextElementSibling : active?.previousElementSibling)?.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
/* 左右滑：滑著逛換縣市；縣市頁的大圖也可以 */
let x0 = null, y0 = 0;
document.addEventListener("touchstart", e => { const t = e.target.closest?.("#reel-feed,.region-cover"); x0 = t && e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
document.addEventListener("touchend", e => {
  if (x0 === null) return;
  const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
  if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  if (open) step(dx < 0 ? 1 : -1); else document.querySelector(".region-side." + (dx < 0 ? "next" : "back"))?.click();
}, { passive: true });
document.addEventListener("visibilitychange", () => { stage(); if (open) play(active, !document.hidden); });
new MutationObserver(stage).observe($("workspace"), { attributes: true, attributeFilter: ["data-home"] });

fetch("./assets/videos.json?v=" + VER).then(r => r.ok ? r.json() : []).catch(() => []).then(x => { Promise.resolve(FD.ready).then(() => { for (const v of x) if (C.placesById.has(v.id)) videos.set(v.id, v); size = -1; bar.innerHTML = ""; A.renderList(); stage(); }); });
window.ATLAS_REEL = { show, close, head, strip, has: id => videos.has(id), get open() { return open; }, snap: () => ({ pref, id: active?.dataset.id || "" }), get name() { return "滑著逛" + (pref || "日本"); } };
})();
