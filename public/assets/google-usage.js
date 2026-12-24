/* Google 金鑰教學與用量通知。
 * - 次數由本站自己數，只記在這個瀏覽器，不是 Google 的帳單數字；多台裝置共用一把金鑰時，用「裝置數」把額度平分。
 * - 80%、95% 各跳一次通知；到上限先暫停，使用者按「繼續使用」才會再查（之後會計費）。
 * - 額度與單價：https://developers.google.com/maps/billing-and-pricing/pricing（2026-12-23 查），有變動時改 KINDS。
 */
(() => {
"use strict";
const STORE = "japan-atlas-gmaps-usage", SHARE = "japan-atlas-gmaps-devices";
/* spare：一次畫面最多會載入的張數，剩不到這個數就先停，避免一口氣超過 */
const KINDS = {
  search: { label: "搜尋店家", unit: "次", free: 1000, usd: 35, spare: 1 },
  nearby: { label: "附近店家比較", unit: "次", free: 1000, usd: 35, spare: 1 },
  detail: { label: "看評論", unit: "次", free: 1000, usd: 25, spare: 1 },
  photo: { label: "照片", unit: "張", free: 1000, usd: 7, spare: 20 }
};
const $ = id => document.getElementById(id);
let api = null, memory = null, queued = new Map(), waiting = false;
/* Google 以美國太平洋時間換月 */
const month = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
function read() {
  let v = memory;
  try { v = JSON.parse(localStorage.getItem(STORE) || "null") || memory; } catch {}
  if (!v || v.m !== month()) v = { m: month(), n: {}, seen: {}, go: {} };
  v.n ||= {}; v.seen ||= {}; v.go ||= {};
  return v;
}
function write(v) { memory = v; try { localStorage.setItem(STORE, JSON.stringify(v)); } catch {} }
const devices = () => { let n = 1; try { n = +localStorage.getItem(SHARE) || 1; } catch {} return Math.min(5, Math.max(1, n)); };
const limit = k => Math.floor(KINDS[k].free / devices());
const used = (k, v = read()) => +v.n[k] || 0;
const full = (k, v = read()) => used(k, v) + KINDS[k].spare > limit(k);
const allow = k => { const v = read(); return !!v.go[k] || !full(k, v); };
const percent = (k, v) => Math.min(999, Math.round(used(k, v) / limit(k) * 100));
const level = (k, v) => full(k, v) ? 100 : percent(k, v) >= 95 ? 95 : percent(k, v) >= 80 ? 80 : 0;

function add(k, n = 1) {
  const v = read();
  v.n[k] = used(k, v) + n;
  const lv = level(k, v);
  if (lv && lv > (v.seen[k] || 0)) { v.seen[k] = lv; queued.set(k, lv); }
  write(v);
  paint();
  if (queued.size && !waiting) { waiting = true; setTimeout(() => { waiting = false; alertNow([...queued.keys()]); queued.clear(); }, 300); }
}
const bar = (k, v = read(), act = false) => {
  const lv = level(k, v), K = KINDS[k];
  return '<div class="gu-row" data-lv="' + lv + '"><span>' + K.label + '</span><b>' + used(k, v).toLocaleString() + "／" + limit(k).toLocaleString() + " " + K.unit + '</b><i><em style="width:' + Math.min(100, percent(k, v)) + '%"></em></i>' +
    (full(k, v) ? "<small>" + (v.go[k] ? "已選擇繼續使用，超過免費額度會計費" : "已暫停，避免計費") + (act ? ' <button type="button" class="gu-copy" data-gu-' + (v.go[k] ? "stop" : "go") + '="' + k + '">' + (v.go[k] ? "改為暫停" : "繼續使用（會計費）") + "</button>" : "") + "</small>" : "") + "</div>";
};
const RESET = "額度在台灣時間每月 1 日下午重新計算。";

let shown = [];
function alertNow(kinds) {
  const v = read(), d = $("gp-alert");
  if (d?.open) kinds = [...new Set([...shown, ...kinds])];      /* 視窗還開著就合併，不蓋掉前一則 */
  shown = kinds;
  const over = kinds.filter(k => full(k, v) && !v.go[k]);
  if (!d || !kinds.length) return;
  $("gp-alert-title").textContent = over.length ? "Google 免費額度已到上限" : "Google 免費額度快用完了";
  $("gp-alert-content").innerHTML = kinds.map(k => bar(k, v)).join("") +
    "<p>" + (over.length ? "已先暫停" + over.map(k => KINDS[k].label).join("、") + "。繼續使用會開始計費：" + over.map(k => KINDS[k].label + "每 1,000 " + KINDS[k].unit + "約 US$" + KINDS[k].usd).join("；") + "。" : "到上限時會自動暫停，不會直接超過。") + RESET + "</p>" +
    '<div class="detail-actions">' + (over.length ? '<button type="button" class="btn primary" data-gu-close="1">暫停到下個月</button><button type="button" class="btn" data-gu-go="' + over.join(",") + '">繼續使用（會計費）</button>' : '<button type="button" class="btn primary" data-gu-close="1">知道了</button><button type="button" class="btn" data-gp-guide="1">看用量</button>') + "</div>";
  if (!d.open) d.showModal();
  window.ATLAS_BACK?.touch();
}
/* 查詢前先問；到上限就跳視窗並擋下 */
function need(k) { if (allow(k)) return; alertNow([k]); throw Error("gu-limit"); }

const link = (path, text) => api.external("https://console.cloud.google.com/" + path, text);
function guide() {
  const has = window.ATLAS_GPLACES.hasKey(), ref = location.origin + "/*", v = read();
  const usage = '<section class="gu-usage"><h3>本月用量（估算）</h3><div id="gu-bars">' + Object.keys(KINDS).map(k => bar(k, v, true)).join("") + "</div>" +
    '<label class="gu-dev">這把金鑰用在幾台裝置<select id="gu-devices">' + [1, 2, 3, 4, 5].map(n => '<option value="' + n + '"' + (n === devices() ? " selected" : "") + ">" + n + " 台</option>").join("") + "</select></label>" +
    "<p>只計算這個瀏覽器的次數，多台裝置會平分額度。用到 80%、95% 會跳出通知，到上限自動暫停。" + RESET + "實際用量以 " + link("google/maps-apis/metrics", "Google Cloud") + " 為準。</p></section>";
  const steps = "<section><h3>申請步驟</h3><ol>" + [
    "用電腦開 " + link("projectcreate", "Google Cloud") + "，登入後建立專案，名稱自訂。",
    "到 " + link("billing", "帳單") + " 綁定信用卡。沒綁卡，金鑰不能用。",
    "逐一開啟這三頁，按「啟用」：" + [["places.googleapis.com", "Places API (New)"], ["maps-backend.googleapis.com", "Maps JavaScript API"], ["maps-embed-backend.googleapis.com", "Maps Embed API"]].map(x => link("apis/library/" + x[0], x[1])).join("、") + "。",
    "到 " + link("google/maps-apis/credentials", "憑證") + "，按「建立憑證」→「API 金鑰」，複製 AIza 開頭的字串。",
    '<b>限制網站（必做，避免被盜刷）</b>：點進該金鑰，「應用程式限制」選「網站」，加入 <code>' + api.esc(ref) + '</code> <button type="button" class="gu-copy" data-gu-copy="' + api.esc(ref) + '">複製</button>',
    "「API 限制」選「限制金鑰」，只勾上面三個 API，儲存後等約 5 分鐘。",
    "把金鑰貼到" + (has ? "本站的金鑰欄位" : "上方欄位") + "，按「儲存並使用」。手機和電腦要各填一次。"
  ].map(s => "<li>" + s + "</li>").join("") + "</ol></section>";
  const cost = '<section><h3>費用</h3><table class="gu-cost"><thead><tr><th>項目</th><th>每月免費</th><th>超過後每 1,000</th></tr></thead><tbody>' + Object.values(KINDS).map(K => "<tr><td>" + K.label + "</td><td>" + K.free.toLocaleString() + " " + K.unit + "</td><td>US$" + K.usd + "</td></tr>").join("") + "</tbody></table>" +
    "<p>搜尋一次最多載入 20 張照片，約 50 次搜尋就會用完照片額度。（" + api.external("https://developers.google.com/maps/billing-and-pricing/pricing", "Google 價格表") + "，2026-12-23 查）</p>" +
    "<p><b>要完全避免扣款</b>：到 " + link("google/maps-apis/quotas", "配額") + " 選 Places API (New)，把每日上限各設為 30。預算通知只會寄信，不會停止扣款。</p></section>";
  const faq = "<section><h3>出現錯誤時</h3><ul><li>「Google 拒絕這把金鑰」：檢查三個 API 是否都啟用、網站限制是否為 <code>" + api.esc(ref) + "</code>、帳單是否已綁定。</li><li>「金鑰格式不像 Google API key」：字串沒有複製完整。</li></ul></section>";
  const reset = has ? '<div class="detail-actions">' + api.button("gp-reset-key", "1", "移除這台裝置的金鑰", "btn") + "</div>" : "";
  return (has ? usage : window.ATLAS_GPLACES.keyForm(true)) + steps + cost + faq + reset;
}
function openGuide() {
  const d = $("gp-dialog"); if (!d) return;
  $("gp-dialog-title").textContent = window.ATLAS_GPLACES.hasKey() ? "Google 評論・用量" : "Google 評論・金鑰教學";
  $("gp-dialog-content").innerHTML = guide();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  window.ATLAS_BACK?.touch();
}
function paint() {
  const v = read(), box = $("gu-bars");
  if (box) box.innerHTML = Object.keys(KINDS).map(k => bar(k, v, true)).join("");
  for (const b of document.querySelectorAll(".gu-chip")) b.outerHTML = chip();
}
/* 清單標題旁的用量，顯示用得最多的那一項 */
function chip() {
  const v = read(), k = Object.keys(KINDS).sort((a, b) => percent(b, v) - percent(a, v))[0];
  return '<button type="button" class="gu-chip" data-gp-guide="1" data-lv="' + level(k, v) + '">本月用量 ' + Math.min(100, percent(k, v)) + "%</button>";
}
/* 照片以實際載入計；同一張在這次開啟期間只算一次 */
const counted = new Set();
document.addEventListener("load", e => {
  const i = e.target; if (i?.tagName !== "IMG" || i.dataset.gpPhoto === undefined || counted.has(i.src)) return;
  counted.add(i.src); add("photo");
}, true);

document.addEventListener("click", async e => {
  const t = e.target.closest?.("button"), d = t?.dataset;
  if (e.target === $("gp-dialog") || e.target === $("gp-alert")) { e.target.close(); return; }
  if (!d) return;
  if (d.gpGuide !== undefined) { $("gp-alert").close(); openGuide(); }
  else if (d.guClose !== undefined) t.closest("dialog").close();
  else if (d.guGo) { const v = read(); for (const k of d.guGo.split(",")) if (KINDS[k]) { v.go[k] = 1; v.seen[k] = 100; } write(v); $("gp-alert").close(); paint(); api.renderList(); }
  else if (d.guStop) { const v = read(); delete v.go[d.guStop]; write(v); paint(); }
  else if (d.guCopy) { try { await navigator.clipboard.writeText(d.guCopy); t.textContent = "已複製"; } catch { getSelection().selectAllChildren(t.previousElementSibling); t.textContent = "請手動複製"; } }
});
document.addEventListener("change", e => {
  if (e.target.id !== "gu-devices") return;
  try { localStorage.setItem(SHARE, e.target.value); } catch {}
  const v = read(); v.seen = {}; write(v); paint();
});
window.ATLAS_GUSAGE = { init: a => { api = a; }, add, need, allow, chip, openGuide, refresh: () => { if ($("gp-dialog")?.open) openGuide(); } };
})();
