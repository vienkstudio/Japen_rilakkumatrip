// 把四市可信點位（verified_points.jsonl）與可排程活動（events.jsonl）轉成前端 public/assets/city/<府縣>.json（分市檔，首頁載入後才延遲抓取）。
// title 為中文顯示名（scripts/data/zh-name.mjs 保守轉換；無法轉者保留日文），japanese 保留官方日文原名。
// 用法：node export-city-places.mjs <四市入庫資料夾>
// 與現有景點（catalog＋一般景點）同名且 400 m 內者不重複加入，只把官方營業時間等補到對照表。
import fs from 'node:fs'; import path from 'node:path';
import {loadCatalog} from './load-catalog.mjs';
import {zhName, zhChars} from './zh-name.mjs';
const dir = process.argv[2];
const read = f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const pts = read('verified_points.jsonl').filter(v => !['lodging', 'rental'].includes(v.kind)), evs = read('events.jsonl').filter(e => e.schedulable);
const ctx = loadCatalog(['place-geocode.js', 'general-places.js', 'general.js']);
const existing = ctx.ATLAS_CATALOG.places.filter(p => p.coords);
const nz = s => (s || '').normalize('NFKC').toLowerCase().replace(/[（(][^（()）]*[）)]/g, '').replace(/[（(][^（()）]*[）)]/g, '').replace(/[\s・･\-‐ー―〜~「」『』【】\[\]、,.。!！?？:：'"（()）]/g, '');
// 名稱裡的讀音括號「(ろくおんじ)」移除；括號內的漢字別名（金閣寺）拿來比對重複
const dropReading = s => String(s || '').replace(/[（(]\s*[ぁ-ゖー・\s]+\s*[)）]/g, '').trim();
const innerNames = s => [...dropReading(s).matchAll(/[（(]([^（()）]{2,})[)）]/g)].map(m => m[1]);
const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b[0] - a[0]), dLo = r(b[1] - a[1]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const byName = new Map();
for (const p of existing) for (const n of [p.title, p.japanese, ...(p.aliases ? String(p.aliases).split(/\s+/) : [])].filter(Boolean)) { const k = nz(n); if (k.length >= 2) { if (!byName.has(k)) byName.set(k, []); byName.get(k).push(p); } }
const PREF = {'京都府': '京都', '大阪府': '大阪', '愛知県': '愛知', '兵庫県': '兵庫'};
const short = (s, n) => s ? String(s).replace(/\s+/g, ' ').trim().slice(0, n) : undefined;
const freq = new Map(); for (const x of [...pts, ...evs]) { const k = x.summary_ja; if (k) freq.set(k, (freq.get(k) || 0) + 1); }
const uniq = t => t && freq.get(t) <= 3 ? t : undefined; // 全站共用的 meta description 不當簡介
const out = [], dup = [];
for (const v of pts) {
  const c = [v.lat, v.lng], names = [v.name_ja, ...innerNames(v.name_ja)];
  const hit = names.flatMap(n => byName.get(nz(n)) || []).find(p => km(p.coords, c) < 0.4);
  if (hit) { dup.push({id: v.id, existing: hit.id}); continue; }
  const ja = dropReading(v.name_ja), inner = innerNames(v.name_ja);
  out.push({id: 'oc-' + v.id, title: zhName(ja) || ja, japanese: ja, aliases: inner.length ? inner.join(' ') : undefined, pref: PREF[v.prefecture] || v.prefecture,
    kind: v.kind === 'monument' || v.sub_category === '名所・旧跡' ? 'heritage' : v.kind, coords: c,
    note: short(uniq(v.summary_ja), 60), address: short(v.address_ja, 80), hours: short(v.hours, 70), closed: short(v.closed_days, 50), price: short(v.price_note, 60),
    access: short(v.access, 50), href: v.source_urls[0], site: v.website && /^https?:/.test(v.website) ? v.website : undefined, area: zhChars(v.area_cluster) || undefined,
    source: v.sources.join('+'), rank: (v.popularity_signals || []).length ? 30 : undefined});
}
for (const e of evs) {
  out.push({id: 'oe-' + e.id, title: zhName(dropReading(e.name_ja)) || dropReading(e.name_ja), japanese: dropReading(e.name_ja), pref: PREF[e.prefecture] || e.prefecture, kind: 'event', coords: [e.lat, e.lng],
    note: short(uniq(e.summary_ja), 60), address: short(e.venue, 80), hours: short(e.hours, 70), price: short(e.price_note, 60), href: e.source_urls[0],
    eventStart: e.start_date, eventEnd: e.end_date, dateText: short(e.date_text, 60), source: e.city_key + '_official_event'});
}
const strip = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const FILE = {'京都': 'kyoto', '大阪': 'osaka', '愛知': 'aichi', '兵庫': 'hyogo'}, outDir = new URL('../../public/assets/city/', import.meta.url);
fs.mkdirSync(outDir, {recursive: true});
let bytes = 0, zh = 0;
for (const [pref, key] of Object.entries(FILE)) {
  const list = out.filter(x => x.pref === pref).map(strip);
  const json = JSON.stringify(list); bytes += json.length; zh += list.filter(x => x.title !== x.japanese).length;
  fs.writeFileSync(new URL(key + '.json', outDir), json);
  console.log(key, list.length, json.length);
}
const rest = out.filter(x => !FILE[x.pref]); if (rest.length) throw new Error('未對應府縣 ' + rest.length);
fs.writeFileSync(path.join(dir, 'site-export-duplicates.json'), JSON.stringify(dup, null, 1));
console.log('exported', out.length, 'places', out.length - evs.length, 'events', evs.length, 'skipped-duplicates', dup.length, 'bytes', bytes, 'zh-titles', zh);
