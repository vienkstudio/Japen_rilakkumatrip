/* 安裝成 APP：能直接安裝就跳系統視窗；iPhone 與其他瀏覽器改顯示操作步驟。已用 APP 開啟時不顯示按鈕。 */
(() => {
"use strict";
if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("./sw.js").catch(e => console.warn("離線功能無法啟用：", e?.message || e));
const dlg = document.getElementById("install-dialog"), body = document.getElementById("install-content");
if (!dlg) return;
const standalone = () => matchMedia("(display-mode:standalone)").matches || navigator.standalone === true;
const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const inApp = /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger|Threads/i.test(ua);
let ask = null;
const sync = (done = standalone()) => document.documentElement.classList.toggle("installed", done);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); ask = e; sync(); });
addEventListener("appinstalled", () => { ask = null; sync(true); if (dlg.open) dlg.close(); window.ATLAS_APP?.notify?.("已安裝，可從主畫面開啟"); });
matchMedia("(display-mode:standalone)").addEventListener?.("change", () => sync());
const steps = list => "<ol>" + list.map(s => "<li>" + s + "</li>").join("") + "</ol>";
function guide() {
  if (inApp) return "<p>目前是在其他 APP 內建的瀏覽器，無法安裝。</p>" + steps(["點右上角或右下角的選單", "選「用預設瀏覽器開啟」" + (ios ? "（Safari）" : "（Chrome）"), "再按一次「安裝」"]);
  if (ios) return steps(["點瀏覽器的「分享」按鈕（方框加向上箭頭）", "往下滑，選「加入主畫面」", "按「加入」，主畫面就會出現日本圖鑑"]);
  if (android) return steps(["點瀏覽器右上角的選單（⋮）", "選「安裝應用程式」或「加到主畫面」", "按「安裝」"]);
  if (/Firefox\//.test(ua)) return "<p>電腦版 Firefox 不一定支援安裝，請改用 Chrome 或 Edge 開啟本站。</p>";
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return steps(["點選單列「檔案」", "選「加入 Dock」"]);
  return steps(["點網址列右側的安裝圖示；沒有的話開右上角選單", "Chrome：「投放、儲存和分享」→「將網頁安裝為應用程式」", "Edge：「應用程式」→「將此網站安裝為應用程式」"]) + "<p>若已安裝過，請直接從桌面或開始功能表開啟。</p>";
}
document.addEventListener("click", async event => {
  if (!event.target.closest?.("[data-install]")) return;
  if (ask) { const e = ask; ask = null; e.prompt(); await e.userChoice.catch(() => {}); return; }
  body.innerHTML = guide(); dlg.showModal();
});
dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-install-close]")) dlg.close(); });
sync();
})();
