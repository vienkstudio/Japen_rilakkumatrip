import {env} from 'cloudflare:workers';
import {createHash} from 'node:crypto';
// 以同步碼（使用者自行保存的隨機字串）在裝置間搬移本機資料；伺服器只存同步碼的雜湊，不建立帳號。
export const dynamic='force-dynamic';
const MAX=600_000;
const idOf=(key:string)=>'sync:'+createHash('sha256').update(key).digest('hex');
const keyOf=(req:Request)=>{const k=(req.headers.get('x-sync-key')||'').trim();return /^[A-Za-z0-9_-]{5}(?:-?[A-Za-z0-9_-]{1,5}){2,8}$/.test(k)?k:null;};
const json=(body:any,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
export async function GET(req:Request){
 const key=keyOf(req);if(!key)return json({error:'同步碼格式不正確'},400);
 try{const db=(env as any).DB;const row=await db.prepare('SELECT payload, updated_at FROM user_trips WHERE id = ?').bind(idOf(key)).first();
  if(!row)return json({error:'找不到這個同步碼的資料'},404);
  return json({payload:JSON.parse(row.payload),updatedAt:row.updated_at});}
 catch(e:any){return json({error:'同步服務暫不可用',detail:String(e?.message||e).slice(0,160)},503);}
}
export async function PUT(req:Request){
 const key=keyOf(req);if(!key)return json({error:'同步碼格式不正確'},400);
 const text=await req.text();if(text.length>MAX)return json({error:'資料太大（上限約 600 KB），請改用備份 JSON'},413);
 let body:any;try{body=JSON.parse(text);}catch{return json({error:'資料格式錯誤'},400);}
 if(body?.app!=='japan-travel-atlas'||typeof body.data!=='object')return json({error:'資料格式錯誤'},400);
 for(const k of Object.keys(body.data))if(!k.startsWith('japan-atlas-')||typeof body.data[k]!=='string')return json({error:'資料格式錯誤'},400);
 const now=new Date().toISOString();
 try{const db=(env as any).DB;const id=idOf(key);
  await db.prepare('INSERT INTO user_trips (id, user_id, payload, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at').bind(id,id,text,now).run();
  return json({ok:true,updatedAt:now});}
 catch(e:any){return json({error:'同步服務暫不可用',detail:String(e?.message||e).slice(0,160)},503);}
}
