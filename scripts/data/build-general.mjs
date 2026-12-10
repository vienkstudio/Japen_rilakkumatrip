// 產生 public/assets/general-places.js：Wikidata（CC0）主要景點＋人工補充的街區／市場（OSM Nominatim 定位，ODbL）。
import fs from 'node:fs';
import {loadCatalog} from './load-catalog.mjs';
const w=loadCatalog();const A=w.ATLAS;
const root=new URL('../../',import.meta.url);
const geo=JSON.parse(fs.readFileSync(new URL('public/assets/prefectures.json',root)));
const prefById=new Map(A.prefs.map(p=>[p.id,p.name]));
function inRing(pt,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;}
const prefOf=(lat,lon)=>{for(const f of geo.features){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;if(polys.some(p=>inRing([lon,lat],p[0])))return prefById.get(f.properties.id);}return null;};
const wd=JSON.parse(fs.readFileSync(new URL('research/geodata/wikidata-japan-attractions-2026-12-10.json',root)));
const quota={temple:320,castle:120,nature:130,sight:150,themepark:40,zoo:30,museum:70,park:20,shopping:5,onsen:5,station:90};
const kindMap={park:'park',garden:'park'};
const used={};const out=[];
const ALIAS={'鹿苑寺':'金閣寺 金閣 Kinkakuji Golden Pavilion','慈照寺':'銀閣寺 銀閣 Ginkakuji','大坂城':'大阪城 Osaka Castle','厳島神社':'嚴島神社 宮島 Itsukushima','東京国際空港':'羽田機場 羽田空港 Haneda','成田国際空港':'成田機場 Narita','東京駅':'東京車站 東京站 Tokyo Station','伏見稲荷大社':'伏見稻荷 千本鳥居 Fushimi Inari','東京スカイツリー':'晴空塔 天空樹 Skytree','東京タワー':'東京鐵塔 Tokyo Tower','浅草寺':'淺草寺 雷門 Sensoji','東京ディズニーランド':'迪士尼 迪士尼樂園 Disneyland','東京ディズニーシー':'迪士尼海洋 迪士尼 DisneySea','ユニバーサル・スタジオ・ジャパン':'環球影城 USJ Universal Studios','清水寺':'Kiyomizudera','明治神宮':'Meiji Jingu','東大寺':'奈良大佛 Todaiji','平等院':'Byodoin 鳳凰堂'};
const hasKana=s=>/[\u3040-\u30ff]/.test(s);
for(const x of wd){
 const kind=kindMap[x.kind]||x.kind;if(!quota[kind])continue;
 if((used[kind]||0)>=quota[kind])continue;
 const ja=x.labels?.ja;if(!ja)continue;
 const zh=x.labels['zh-tw']||x.labels['zh-hant'];
 const pref=prefOf(x.lat,x.lon);if(!pref)continue;
 if(kind==='station'&&!/駅|空港/.test(ja)&&x.links<30)continue;
 used[kind]=(used[kind]||0)+1;
 out.push({id:'wd-'+x.qid,title:zh&&!hasKana(zh)?zh:ja,japanese:ja,pref,kind:kind==='station'?'transport':kind,coords:[+x.lat.toFixed(6),+x.lon.toFixed(6)],precision:'wikidata',
  note:x.desc||'',aliases:[x.labels.en,ALIAS[ja],zh&&zh!==ja?ja:''].filter(Boolean).join(' '),query:ja+' '+pref,href:'https://www.wikidata.org/wiki/'+x.qid,source:'Wikidata',rank:x.links});
}
// 人工補充：Wikidata 類型未涵蓋的熱門街區、市場、商圈（座標由 Nominatim 查得）。
const extra=JSON.parse(fs.readFileSync(new URL('research/geodata/curated-spots.json',root)));
for(const x of extra){const pp=prefOf(x.coords[0],x.coords[1]);if(pp&&pp!==x.pref){console.log("pref mismatch",x.title,prefOf(x.coords[0],x.coords[1]));continue;}out.push({...x,precision:x.precision||"poi",source:"OpenStreetMap"});}
const seen=new Set();const final=out.filter(p=>{const k=p.japanese+'|'+p.pref;if(seen.has(k))return false;seen.add(k);return true;});
fs.writeFileSync(new URL('public/assets/general-places.js',root),'/* 一般景點資料：Wikidata（CC0）與 OpenStreetMap（ODbL）。由 scripts/data/build-general.mjs 產生，勿手改。 */\nwindow.ATLAS_GENERAL='+JSON.stringify(final)+';\n');
console.log('general places',final.length,used);
