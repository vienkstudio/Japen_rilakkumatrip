/* 產生 public/assets/icons.js：通用圖示取自 Lucide（ISC 授權，node_modules/lucide-react），
   日本特有的鳥居、天守、五重塔、溫泉、拉拉熊自繪。用法：node scripts/build-icons.mjs */
import {readFileSync, writeFileSync, existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
const dir = "node_modules/lucide-react/dist/esm/icons/";
const MAP = {
  info: "info", pin: "map-pin", layers: "layers", close: "x", back: "chevron-left", next: "chevron-right", play: "play", review: "message-square-text", list: "list", shop: "store", landmark: "landmark",
  craft: "amphora", food: "utensils", arrow: "arrow-right", link: "external-link", share: "share-2",
  mountain: "mountain", tree: "trees", museum: "landmark", paw: "paw-print", bed: "bed-double", train: "train-front",
  clock: "clock", plus: "plus", check: "check", note: "notebook-pen", grip: "grip-vertical", sliders: "sliders-horizontal",
  compare: "scale", walk: "footprints", car: "car", download: "download", upload: "upload", print: "printer", cloud: "cloud",
  sort: "arrow-up-down", ticket: "ticket", star: "star", heart: "heart", calendar: "calendar-days", compass: "compass",
  search: "search", map: "map", route: "route", image: "image", camera: "camera", wheel: "ferris-wheel", bag: "shopping-bag",
  basket: "shopping-basket", palette: "palette", view: "binoculars", party: "party-popper", soup: "soup",
  church: "church", plane: "plane", ship: "ship", waves: "waves-horizontal", palm: "tree-palm", coffee: "coffee",
  flower: "flower-2", snow: "snowflake", music: "music", mask: "drama", users: "users", temp: "thermometer", question: "circle-question-mark"
};
const CUSTOM = {
  navTour: '<g class="tone"><rect x="3" y="5" width="18" height="12.500" rx="2.500"/></g><rect x="3" y="5" width="18" height="12.500" rx="2.500"/><path d="M3 11.500h18"/><path d="M9 5v6.500"/><path d="M15 5v6.500"/><circle cx="7.500" cy="18.500" r="1.800"/><circle cx="16.500" cy="18.500" r="1.800"/>',
  navHeart: '<g class="tone"><path d="M12 20.500S3 15.300 3 9a4.800 4.800 0 0 1 9-2.300A4.800 4.800 0 0 1 21 9c0 6.300-9 11.500-9 11.500z"/></g><path d="M12 20.500S3 15.300 3 9a4.800 4.800 0 0 1 9-2.300A4.800 4.800 0 0 1 21 9c0 6.300-9 11.500-9 11.500z"/>',
  navExplore: '<g class="tone"><path d="M2 20.500 8.800 8.600A1.300 1.300 0 0 1 9.900 8h2.200a1.300 1.300 0 0 1 1.100.600L20 20.500z"/><circle cx="18" cy="6.500" r="3"/></g><path d="M2 20.500 8.800 8.600A1.300 1.300 0 0 1 9.900 8h2.200a1.300 1.300 0 0 1 1.100.600L20 20.500z"/><path d="m6.300 13 2.200 1.800L11 12.500l2.500 2.300 2.200-1.800"/><circle cx="18" cy="6.500" r="3"/>',
  navShop: '<g class="tone"><path d="M5 8h14l1.200 13H3.800z"/></g><path d="M5 8h14l1.200 13H3.800z"/><path d="M8.500 11V6.500a3.500 3.500 0 0 1 7 0V11"/><path d="M12 18.200s-2.600-1.400-2.600-3a1.350 1.350 0 0 1 2.600-.5 1.350 1.350 0 0 1 2.600.5c0 1.600-2.600 3-2.600 3z" fill="currentColor"/>',
  navEvent: '<g class="tone"><path d="M8.500 5h7c2.600 1.400 4 3.600 4 6s-1.400 4.600-4 6h-7c-2.600-1.400-4-3.600-4-6s1.400-4.600 4-6z"/></g><path d="M12 2v3"/><path d="M8.500 5h7c2.600 1.400 4 3.600 4 6s-1.400 4.600-4 6h-7c-2.600-1.400-4-3.600-4-6s1.400-4.600 4-6z"/><path d="M4.900 9h14.200"/><path d="M4.900 13h14.200"/><path d="M9 17v2h6v-2"/><path d="M12 19v3"/>',
  navFood: '<g class="tone"><path d="M2.500 12h19c0 4.200-2.500 7.200-6 8.400H8.500c-3.500-1.200-6-4.200-6-8.400z"/></g><path d="M2.500 12h19c0 4.200-2.500 7.200-6 8.400H8.500c-3.500-1.200-6-4.200-6-8.400z"/><path d="M5 12c.4-2.800 2.600-4.500 5.500-4.500 2.500 0 4.400 1.400 5 4"/><path d="m13 7.500 5-6"/><path d="m16.500 9 5-6"/>',
  navTrip: '<g class="tone"><rect x="4" y="7" width="16" height="13" rx="2.500"/></g><rect x="4" y="7" width="16" height="13" rx="2.500"/><path d="M9 7V4.500A1.500 1.500 0 0 1 10.500 3h3A1.500 1.500 0 0 1 15 4.500V7"/><path d="M8.500 7v13"/><path d="M15.500 7v13"/><path d="M7.500 20v1.800"/><path d="M16.500 20v1.800"/>',
  spark: '<path d="M12 8.500V6"/><path d="M12 15.500V22"/><path d="M8.500 12H6"/><path d="M15.500 12H18"/><path d="m9.500 9.500-2-2"/><path d="m14.500 9.500 2-2"/><path d="m9.500 14.500-2 2"/><path d="m14.500 14.500 2 2"/><path d="M12 2.500h.01"/><path d="M2.500 12h.01"/><path d="M21.500 12h.01"/><path d="M5 5h.01"/><path d="M19 5h.01"/><path d="M5 19h.01"/><path d="M19 19h.01"/>',
  torii: '<path d="M2.500 4.500c6 1.700 13 1.700 19 0"/><path d="M5 10h14"/><path d="M12 5.800V10"/><path d="M7.500 5.600 6.500 21"/><path d="m16.500 5.600 1 15.400"/>',
  castle: '<path d="M12 2v2"/><path d="M5.500 9C8 8.500 9.500 6.500 10 4h4c.5 2.500 2 4.500 4.500 5z"/><path d="M8 9v3.500"/><path d="M16 9v3.500"/><path d="M3 16c2.500-.4 4-1.500 4.500-3.500h9c.5 2 2 3.100 4.500 3.500z"/><path d="M6 16v5h12v-5"/><path d="M10.500 21v-2.500h3V21"/>',
  pagoda: '<path d="M12 1.500V5"/><path d="M6 8.500C8.500 8 10.500 7 12 5c1.500 2 3.500 3 6 3.500z"/><path d="M9 8.500v2.200"/><path d="M15 8.500v2.200"/><path d="M4.500 14c2-.4 3.500-1.500 4.500-3.300h6c1 1.800 2.500 2.900 4.500 3.300z"/><path d="M8 14v2"/><path d="M16 14v2"/><path d="M3 19.300c2.200-.4 4-1.500 5-3.300h8c1 1.800 2.800 2.900 5 3.300z"/><path d="M7.500 19.300V22"/><path d="M16.500 19.300V22"/>',
  hall: '<path d="M12 3v1.500"/><path d="M2 11.500c3.500-.6 6-3 7-7h6c1 4 3.500 6.400 7 7z"/><path d="M4.500 11.500V19"/><path d="M19.500 11.500V19"/><path d="M9.500 19v-4.500h5V19"/><path d="M2.500 19h19"/><path d="M5 22h14"/>',
  tower: '<path d="M12 1.500V5"/><path d="M10.500 5h3l1 6h-5z"/><path d="M8.500 11h7"/><path d="M9.500 11C9 15 7.500 19 5 22"/><path d="M14.500 11c.5 4 2 8 4.500 11"/><path d="M8 16.500h8"/><path d="M9 22c0-2 1.200-3.200 3-3.200s3 1.200 3 3.200"/>',
  onsen: '<path d="M7.500 12.500C4.500 13.200 2.500 14.700 2.500 16.500c0 2.800 4.300 5 9.500 5s9.500-2.200 9.500-5c0-1.800-2-3.300-5-4"/><path d="M8 16c-1.500-2 1.500-3.500 0-5.500S9.500 7 8 5"/><path d="M12 16.500c-1.700-2.500 1.700-4.300 0-7s1.700-4.300 0-7"/><path d="M16 16c-1.500-2 1.500-3.500 0-5.500S17.500 7 16 5"/>',
  bear: '<circle cx="5.500" cy="6.500" r="2.800"/><circle cx="18.500" cy="6.500" r="2.800"/><path d="M12 4.500c5 0 9 3.500 9 8.500s-4 8-9 8-9-3-9-8 4-8.500 9-8.500z" fill="var(--bear,none)"/><path d="M8 12h.01"/><path d="M16 12h.01"/><ellipse cx="12" cy="15.800" rx="3.300" ry="2.600"/><path d="M12 14.800h.01"/>'
};
const out = {};
for (const [k, f] of Object.entries(MAP)) {
  const file = dir + f + ".mjs";
  if (!existsSync(file)) { console.error("缺少", f); process.exitCode = 1; continue; }
  const node = (await import(pathToFileURL(file))).__iconNode ?? JSON.parse(readFileSync(file, "utf8").match(/\[\s*\[[\s\S]*?\]\s*\]/)[0]);
  out[k] = node.map(([t, a]) => "<" + t + Object.entries(a).filter(([n]) => n !== "key").map(([n, v]) => " " + n + '="' + v + '"').join("") + "/>").join("");
}
Object.assign(out, CUSTOM);
writeFileSync("public/assets/icons.js", "/* 由 scripts/build-icons.mjs 產生。通用圖示：Lucide（ISC License，https://lucide.dev/license）；日本特有圖示自繪。 */\nwindow.ATLAS_ICONS=" + JSON.stringify(out, null, 1) + ";\n");
console.log(Object.keys(out).length, "icons");
