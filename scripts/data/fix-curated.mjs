// 補抓第一輪失敗或落在錯誤縣的熱門街區（查詢加上城市名）。
import fs from 'node:fs';
const f=new URL('../../research/geodata/curated-spots.json',import.meta.url);const cur=JSON.parse(fs.readFileSync(f));
const fix=[['嵐山竹林小徑','竹林の小径 京都市右京区','京都','nature','Arashiyama Bamboo 竹林 嵐山'],['哲學之道','哲学の道 京都市左京区','京都','nature','Philosopher Path 櫻花'],['豐洲市場','豊洲市場 江東区','東京','market','Toyosu 鮪魚拍賣'],['仲見世通','仲見世通り 台東区','東京','shopping','淺草 雷門 Nakamise'],['大須商店街','大須 名古屋市中区','愛知','shopping','Osu 名古屋 小吃'],['函館朝市','函館朝市 函館市','北海道','market','Hakodate Morning Market 海鮮'],['國際通','国際通り 那覇市','沖繩','shopping','Kokusai Dori 那霸'],['草津溫泉湯畑','湯畑 草津町','群馬','onsen','Kusatsu 溫泉'],['阿美橫丁','アメ横 台東区','東京','market','Ameyoko 上野 藥妝'],['teamLab Planets','チームラボプラネッツ','東京','museum','teamLab 數位藝術'],['宮島表參道商店街','宮島 表参道','廣島','shopping','宮島 楓葉饅頭'],['川越小江戶','川越 一番街','埼玉','sight','Kawagoe 小江戶 菓子屋橫丁']];
const UA={'User-Agent':'JapanTravelAtlasBuild/1.0 (static travel guide data build)'};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const [zh,q,pref,kind,aliases] of fix){await sleep(1100);const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=jp&limit=1&accept-language=ja&q='+encodeURIComponent(q),{headers:UA});const j=r.ok?await r.json():[];
 const i=cur.findIndex(x=>x.title===zh);if(i>=0)cur.splice(i,1);if(!j[0]){console.log('FAIL',zh);continue;}
 cur.push({id:'osm-'+j[0].osm_type[0]+j[0].osm_id,title:zh,japanese:q.split(' ')[0],pref,kind,coords:[+(+j[0].lat).toFixed(6),+(+j[0].lon).toFixed(6)],precision:'area',note:'',aliases,query:q,href:'https://www.openstreetmap.org/'+j[0].osm_type+'/'+j[0].osm_id,matched:j[0].display_name.slice(0,60)});console.log(zh,'|',j[0].display_name.slice(0,50));}
fs.writeFileSync(f,JSON.stringify(cur,null,1));
