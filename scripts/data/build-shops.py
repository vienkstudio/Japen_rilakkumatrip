# 由 Overture Maps Places 2026-11-18.0 產生網站店家庫：public/assets/shops/<縣>/<類型>.json
import duckdb,json,re,unicodedata,collections,os,shutil,math
SITE="D:/Coding/日本旅遊/網站/public/assets/"
c=duckdb.connect();c.execute("load spatial")
pj=json.load(open(SITE+"prefectures.json",encoding="utf-8"))
json.dump([{"id":f["properties"]["id"],"g":json.dumps(f["geometry"])} for f in pj["features"]],open("pref_tmp.json","w"))
c.execute("create table pf as select cast(id as integer) id,st_geomfromgeojson(g) g,st_xmin(st_geomfromgeojson(g)) x0,st_xmax(st_geomfromgeojson(g)) x1,st_ymin(st_geomfromgeojson(g)) y0,st_ymax(st_geomfromgeojson(g)) y1 from read_json('pref_tmp.json')")
MIN=0.6
c.execute(f"create table s as select * from 'jp_food.parquet' where confidence>={MIN} and name is not null and (st is null or st='open')")
c.execute("create table j as select s.id,min(pf.id) p from s join pf on s.lon between x0 and x1 and s.lat between y0 and y1 and st_contains(pf.g,st_point(s.lon,s.lat)) group by 1")
rows=c.execute("select s.id,name,lat,lon,confidence,web,tel,addr,loc,region,tx,alt,brand,p from s left join j using(id)").fetchall()
os.remove("pref_tmp.json")
print("in",len(rows))
# 名稱判型優先於來源分類（來源常只寫 japanese_restaurant）
N=[("sushi",r"寿司|壽司|鮨|鮓|すし(?!ろく)|スシ|\bsushi\b"),("unagi",r"うなぎ|鰻|ウナギ|\bunagi\b"),("ramen",r"ラーメン|らーめん|らぁめん|らぁ麺|拉麺|拉麵|中華そば|つけ麺|つけめん|油そば|まぜそば|担々麺|麺屋|\bramen\b"),
("udon",r"うどん|饂飩|\budon\b"),("soba",r"そば(?!うどん)|蕎麦|そば処|\bsoba\b"),("tempura",r"天ぷら|天麩羅|てんぷら|天丼|\btempura\b"),("tonkatsu",r"とんかつ|トンカツ|豚カツ|豚かつ|かつや|カツ丼|\btonkatsu\b"),
("takoyaki",r"たこ焼|たこやき|タコ焼|蛸焼|\btakoyaki\b"),("okonomi",r"お好み焼|おこのみ|もんじゃ|鉄板焼|\bokonomiyaki\b"),("kushikatsu",r"串カツ|串かつ|串揚|\bkushikatsu\b"),("yakitori",r"焼き?鳥|やきとり|ヤキトリ|焼とり|串焼|\byakitori\b"),
("yakiniku",r"焼き?肉|ホルモン|ジンギスカン|\byakiniku\b"),("nabe",r"しゃぶ|すき焼|すきやき|もつ鍋|ちゃんこ|ふぐ|河豚|\bshabu|\bsukiyaki\b"),("crab",r"かに|蟹|カニ|\bcrab\b"),
("gyoza",r"餃子|ぎょうざ|ギョーザ"),("curry",r"カレー|\bcurry\b"),("don",r"牛丼|吉野家|松屋|すき家|海鮮丼|丼丸|どんぶり"),("kaiseki",r"懐石|会席|割烹|料亭|京料理|\bkaiseki\b"),
("izakaya",r"居酒屋|酒場|酒蔵|大衆|炉端|立ち?飲み|\bizakaya\b"),("cafe",r"カフェ|珈琲|喫茶|コーヒー|\bcafe\b|\bcafé\b|\bcoffee\b"),("bakery",r"ベーカリー|パン屋|\bbakery\b")]
N=[(k,re.compile(p,re.I)) for k,p in N]
T={"sushi_restaurant":"sushi","ramen_restaurant":"ramen","barbecue_restaurant":"yakiniku","sake_bar":"izakaya","pub":"izakaya","gastropub":"izakaya","bar_and_grill_restaurant":"izakaya","cafe":"cafe","coffee_shop":"cafe","tea_room":"cafe","bakery":"bakery","bagel_shop":"bakery",
"dessert_shop":"sweets","candy_store":"sweets","ice_cream_shop":"sweets","donut_shop":"sweets","chocolatier":"sweets","gelato_shop":"sweets","pancake_house":"sweets","cupcake_shop":"sweets","bubble_tea_shop":"sweets",
"chinese_restaurant":"chinese","taiwanese_restaurant":"chinese","dim_sum_restaurant":"chinese","dumpling_restaurant":"gyoza","italian_restaurant":"italian","pizza_restaurant":"italian","french_restaurant":"french",
"steakhouse":"western","burger_restaurant":"burger","fast_food_restaurant":"burger","seafood_restaurant":"seafood","korean_restaurant":"korean","indian_restaurant":"curry","nepalese_restaurant":"curry",
"thai_restaurant":"asian","asian_restaurant":"asian","vietnamese_restaurant":"asian","spanish_restaurant":"western","european_restaurant":"western","american_restaurant":"western","diner":"western","mexican_restaurant":"western","chicken_restaurant":"yakitori","japanese_restaurant":"washoku"}
DROP=re.compile(r"スナック|キャバ|ガールズ|ラウンジ|ホスト|雀荘|ネットカフェ|漫画喫茶|マンガ喫茶|快活|カラオケ|閉店|移転|株式会社|有限会社|合同会社|本社|工場|コンカフェ|メイド")
def genre(n,tx,alt):
    for k,p in N:
        if p.search(n): return k
    if tx in T and T[tx]!="washoku": return T[tx]
    if tx=="japanese_restaurant": return "washoku"
    return None
nk=lambda s:unicodedata.normalize("NFKC",s)
key=lambda s:re.sub(r"[^\w]","",nk(s).lower())
jp=lambda s:bool(re.search(r"[\u3040-\u30ff\u4e00-\u9fff]",s))
ok=[]
cent={f["properties"]["id"]:None for f in pj["features"]}
nop=0
for i,n,la,lo,cf,web,tel,ad,loc,reg,tx,alt,br,p in rows:
    n=re.sub(r"\s+"," ",nk(n)).strip()
    if len(n)<1 or len(n)>60 or DROP.search(n):continue
    g=genre(n,tx,alt)
    if not g:continue
    if not p:
        m=re.match(r"JP-(\d\d)$",reg or "")
        if m:p=int(m.group(1))
        else:nop+=1;continue
    ok.append([p,g,n,la,lo,cf,web or "",re.sub(r"\D","",(tel or "").replace("+81","0")),re.sub(r"\s+"," ",nk(ad or "")).strip(),nk(loc or ""),br])
print("kept",len(ok),"nopref",nop)
# 去重：同電話或同名、相距 250 m 內只留一筆（日文名、可信度高者優先）
ok.sort(key=lambda r:(-jp(r[2]),-r[5]))
seen=collections.defaultdict(list);out=[]
def near(k,r,m):
    return any(abs(a-r[3])*111200<m and abs(b-r[4])*91000<m for a,b in seen[k])
for r in ok:
    ks=[("n",key(r[2]))]+([("t",r[7])] if len(r[7])>=9 else [])
    if near(ks[0],r,250) or (len(ks)>1 and near(ks[1],r,250)):continue
    for k in ks:seen[k].append((r[3],r[4]))
    out.append(r)
print("dedup",len(out))
# 連鎖：去掉分店名後全國 8 間以上同名
def stem(n):
    s=re.split(r"[ 　(（]",n)[0]
    return key(re.sub(r"(本店|[^ ]{1,8}店)$","",s)) or key(s)
cnt=collections.Counter(stem(r[2]) for r in out)
brand=collections.Counter(key(r[10]) for r in out if r[10])
pref=re.compile(r"^(〒?\d{3}-?\d{4}\s*)?(日本,?\s*)?(東京都|北海道|(?:京都|大阪)府|.{2,3}県)")
D=SITE+"shops";shutil.rmtree(D,ignore_errors=True)
B=collections.defaultdict(list)
for p,g,n,la,lo,cf,web,tel,ad,loc,br in out:
    ad=pref.sub("",ad).strip(" ,")
    if loc and jp(loc):
        city=re.sub(r"^.*?[市郡](?=.+区)","",loc)
        if loc not in ad and city not in ad: ad=loc+ad
        elif loc not in ad: ad=re.sub(r"^"+re.escape(city),loc,ad)
    elif not ad: ad=loc
    web=re.sub(r"^https?://(www\.)?","",web.split("?")[0]).rstrip("/")
    if re.search(r"facebook|instagram\.com$|google\.|youtu\.?be|bit\.ly|goo\.gl|lin\.ee|linktr\.ee|wikipedia|mercari|amazon\.|foursquare|tripadvisor",web) or len(web)>70:web=""
    chain=1 if (cnt[stem(n)]>=8 and len(stem(n))>=2) or (br and brand[key(br)]>=8) else 0
    B[p,g].append([n,round(la,5),round(lo,5),ad[:48],web,chain])
idx=collections.defaultdict(dict);tot=0
for (p,g),v in B.items():
    v.sort(key=lambda r:(r[1],r[2]))
    os.makedirs(f"{D}/{p}",exist_ok=True)
    s=json.dumps(v,ensure_ascii=False,separators=(",",":"));tot+=len(s.encode())
    open(f"{D}/{p}/{g}.json","w",encoding="utf-8",newline="").write(s);idx[p][g]=len(v)
json.dump({"source":"Overture Maps Places 2026-11-18.0","total":len(out),"prefs":{str(k):idx[k] for k in sorted(idx)}},open(D+"/index.json","w",encoding="utf-8"),separators=(",",":"))
print("MB",tot/1e6,"files",len(B))
print("osaka",idx[27]);G=collections.Counter()
for p in idx:
    for g,n in idx[p].items():G[g]+=n
print(G.most_common())
print(json.dumps(B[27,"sushi"][1000:1012],ensure_ascii=False))
