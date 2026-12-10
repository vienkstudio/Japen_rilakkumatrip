// 為缺座標／概略座標的地點補座標：先用國土地理院地址檢索（有地址者），再用 Nominatim 找設施名稱；結果必須落在該地點所屬都道府縣內。
import fs from 'node:fs';
import {loadCatalog} from './load-catalog.mjs';
const w=loadCatalog();const A=w.ATLAS,C=w.ATLAS_CATALOG;
const geo=JSON.parse(fs.readFileSync(new URL('../../public/assets/prefectures.json',import.meta.url)));
const prefById=new Map(A.prefs.map(p=>[p.id,p.name]));
function inRing(pt,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;}
export function prefOf(lat,lon){for(const f of geo.features){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;if(polys.some(p=>inRing([lon,lat],p[0])&&!p.slice(1).some(h=>inRing([lon,lat],h))))return prefById.get(f.properties.id);}return null;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const UA={'User-Agent':'JapanTravelAtlasBuild/1.0 (static travel guide data build)'};
async function gsi(q){const r=await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q='+encodeURIComponent(q),{headers:UA});const j=await r.json();return j.map(f=>({lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0],title:f.properties.title}));}
async function nomi(q){await sleep(1100);const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=jp&limit=3&accept-language=ja&q='+encodeURIComponent(q),{headers:UA});if(!r.ok)return [];const j=await r.json();return j.map(x=>({lat:+x.lat,lon:+x.lon,title:x.display_name,type:x.type,cls:x.category}));}
const cleanAddr=a=>String(a||'').replace(/[（(].*$/,'').replace(/\s.*$/,'').replace(/(\d+(?:[-－‐]\d+)*(?:番地?|号)?)[^\d]*$/,'$1');
const building=q=>String(q||'').replace(/リラックマストア|RilaNowa|リラックマ|拉拉熊/g,'').replace(/\d+F|B\d+F?|\d+階|地下\d+階|本館|東館|西館|南館|北館|ANNEX/gi,'').trim();
const out={};const log=[];
const targets=C.places.filter(p=>!p.coords||p.approx);
for(const p of targets){
 let hit=null,how='';
 if(p.address){const a=cleanAddr(p.address);const r=(await gsi(a)).find(x=>prefOf(x.lat,x.lon)===p.pref);if(r){hit=r;how='address';}}
 if(!hit){for(const q of [p.query,building(p.query),p.japanese,p.floor&&building(p.floor)].filter(Boolean)){const r=(await nomi(q)).find(x=>prefOf(x.lat,x.lon)===p.pref);if(r){hit=r;how='poi';break;}}}
 if(!hit&&!p.address&&p.query){const r=(await gsi(building(p.query).split(' ').slice(-1)[0]||p.query)).find(x=>prefOf(x.lat,x.lon)===p.pref&&x.title.length>4);if(r&&/[市区町村]/.test(r.title)){hit=r;how='address';}}
 if(hit){out[p.id]={coords:[+hit.lat.toFixed(6),+hit.lon.toFixed(6)],precision:how,matched:hit.title.slice(0,80)};}
 log.push([p.id,p.pref,p.title,how||'FAIL',hit?.title?.slice(0,50)||''].join(' | '));
 process.stderr.write('.');
}
fs.writeFileSync(process.argv[2],JSON.stringify(out,null,0));
console.log(log.join('\n'));
console.log('fixed',Object.keys(out).length,'of',targets.length);
