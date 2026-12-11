// 在 Node 中以假 window 載入前端資料檔，取得合併後的 ATLAS_CATALOG。
import fs from 'node:fs'; import vm from 'node:vm';
export function loadCatalog(extra=[]){
 const dir=new URL('../../public/assets/',import.meta.url);
 const store={};
 const ctx={console,URL,Intl,Date,Math,JSON,Set,Map,Array,Object,String,Number,RegExp,Promise,crypto:globalThis.crypto,
  localStorage:{getItem:()=>null,setItem(){}},document:{documentElement:{dataset:{}},getElementById:()=>null,querySelectorAll:()=>[],addEventListener(){}},addEventListener(){},matchMedia:()=>({matches:false})};
 ctx.window=ctx;vm.createContext(ctx);
 for(const f of ['data.js','photos.js','rail-grid.js','travel-details.js','culture-data.js','catalog.js',...extra])
  vm.runInContext(fs.readFileSync(new URL(f,dir),'utf8'),ctx,{filename:f});
 return ctx;
}
