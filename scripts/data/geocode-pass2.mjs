// 第二輪：失敗者改用建築／商場名稱查 Nominatim，結果需落在所屬縣內。
import fs from 'node:fs';
import {loadCatalog} from './load-catalog.mjs';
const w=loadCatalog();const A=w.ATLAS,C=w.ATLAS_CATALOG;
const geo=JSON.parse(fs.readFileSync(new URL('../../public/assets/prefectures.json',import.meta.url)));
const prefById=new Map(A.prefs.map(p=>[p.id,p.name]));
function inRing(pt,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;}
const prefOf=(lat,lon)=>{for(const f of geo.features){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;if(polys.some(p=>inRing([lon,lat],p[0])))return prefById.get(f.properties.id);}return null;};
const Q={'official-5':['コピス吉祥寺'],'official-8':['サンシャインシティ アルパ','サンシャインシティ'],'official-9':['新宿 オカダヤ','新宿駅東口'],'official-10':['横浜スカイビル'],'official-11':['JRゲートタワー'],
'rilanowa-52':['umie モザイク','神戸ハーバーランド'],'other-kanto-0':['タカシマヤタイムズスクエア','新宿高島屋'],'other-kanto-1':['京王百貨店 新宿店'],'other-kanto-5':['エキミセ','浅草駅'],
'other-regions-1':['ラブラ万代'],'other-regions-2':['エスパルスドリームプラザ'],'other-regions-3':['ゆめタウン高松'],'other-regions-4':['アミュプラザくまもと'],'other-regions-5':['アミュプラザ鹿児島'],
'atlas-north-4':['芦別温泉','芦別市'],'atlas-tohoku-1':['北上市 アメリカンパラダイス','さくら野百貨店 北上店'],'atlas-tohoku-3':['おふろcafe yusa','山形市 黒沢'],'atlas-tohoku-4':['イオンモールいわき小名浜'],
'atlas-kanto-1':['マホロバマインズ三浦','三浦海岸駅'],'atlas-kanto-3':['草津温泉 湯畑'],'atlas-kanto-5':['イオンモール幕張新都心'],'atlas-kanto-6':['おふろcafe いちごの湯','いちごの湯'],'atlas-kanto-7':['おふろcafe りんねの湯','りんねの湯'],
'atlas-tokyo-2':['アクアシティお台場'],'atlas-chubu-0':['富士急ハイランド'],'atlas-chubu-1':['大月駅'],'atlas-chubu-3':['精文館書店 新豊田店'],'atlas-kansai-1':['河原町オーパ','OPA 河原町'],
'atlas-kansai-6':['びわこ座','おふろcafe びわこ座'],'atlas-kansai-7':['おふろcafe 湯守座','湯守座'],'atlas-chugoku-0':['宮島 表参道商店街','厳島神社'],'atlas-chugoku-1':['ミナモア','広島駅'],
'atlas-chugoku-3':['鳥取砂丘'],'atlas-chugoku-4':['出雲大社'],'atlas-chugoku-5':['下関駅'],'atlas-shikoku-2':['高松駅'],'atlas-kyushu-1':['KITTE博多'],'hakata-kushi':['KITTE博多'],
'atlas-kyushu-2':['黒川温泉'],'atlas-kyushu-3':['アミュプラザおおいた'],'atlas-kyushu-4':['長崎駅'],'atlas-kyushu-5':['鹿児島中央駅'],'atlas-kyushu-6':['国際通り 那覇'],'miyajima-goods':['宮島 表参道商店街','厳島神社'],'regional-miyazaki':['青島神社']};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const UA={'User-Agent':'JapanTravelAtlasBuild/1.0 (static travel guide data build)'};
const out=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));let n=0;
for(const [id,qs] of Object.entries(Q)){const p=C.placesById.get(id);if(!p||out[id])continue;
 for(const q of qs){await sleep(1100);const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=jp&limit=3&accept-language=ja&q='+encodeURIComponent(q),{headers:UA});const j=r.ok?await r.json():[];const hit=j.find(x=>prefOf(+x.lat,+x.lon)===p.pref);
  if(hit){const area=/駅$|市$|温泉$|通り|商店街|湯畑|砂丘|大社$|神社$/.test(q)&&['retail','event','theme'].includes(p.kind)&&/土産|お土産|琉装|りらっくま茶房|湯/.test(p.query);out[id]={coords:[+(+hit.lat).toFixed(6),+(+hit.lon).toFixed(6)],precision:area?'area':'poi',matched:hit.display_name.slice(0,80)};n++;console.log(id,'|',q,'|',out[id].precision,'|',hit.display_name.slice(0,60));break;}}
 if(!out[id])console.log(id,'FAIL');}
fs.writeFileSync(process.argv[2],JSON.stringify(out));console.log('added',n,'total',Object.keys(out).length);
