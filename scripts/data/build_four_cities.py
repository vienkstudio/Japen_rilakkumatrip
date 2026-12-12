"""四市資料：第二、三階段（候選、去重、可信點位、活動、商品、街區 cluster）。

用法：python -X utf8 build_four_cities.py <輸出資料夾（含 ingest.sqlite）> <prefectures.json>
讀取第一階段的 ingest.sqlite，輸出 candidates.jsonl、verified_points.jsonl、events.jsonl、products.jsonl、
clusters.jsonl、facilities.jsonl、counts.json，並把無法處理的紀錄追加到 issues.jsonl。
判定原則：
- 「可信點位」(verified_points)＝名稱、地址與座標都出自官方觀光網站頁面或市府／府開放資料，座標落在該府縣界內；
  checked_at 為官方頁擷取日（不是今天重新致電確認），營業現況仍列 needs_check。
- 食品營業許可、Toreta（COVID-19 時期）、Retty、OSM 只當候選，不進地圖。
- 活動以結束日判斷：結束日早於今天＝past，不可排程；無法解析日期＝needs_check。
"""
import csv, json, math, os, re, sqlite3, sys, unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from urllib.parse import quote

OUT, PREF_GEO = sys.argv[1], sys.argv[2]
TODAY = date.fromisoformat(os.environ.get("TODAY", date.today().isoformat()))
con = sqlite3.connect(os.path.join(OUT, "ingest.sqlite"))
con.row_factory = sqlite3.Row
ISSUES = open(os.path.join(OUT, "issues.jsonl"), "a", encoding="utf-8")
def issue(**kw):
    ISSUES.write(json.dumps({**kw, "stage": "phase2", "at": datetime.now(timezone.utc).isoformat()}, ensure_ascii=False) + "\n")

CITY = {"kyoto": ("京都府", "京都市", 26), "osaka": ("大阪府", "大阪市", 27), "nagoya": ("愛知県", "名古屋市", 23), "kobe": ("兵庫県", "神戸市", 28)}
PREF_ID = {"京都府": 26, "大阪府": 27, "愛知県": 23, "兵庫県": 28}

# ---------- 府縣界（點在多邊形內） ----------
geo = json.load(open(PREF_GEO, encoding="utf-8"))
polys = {}
for f in geo["features"]:
    pid = f["properties"].get("id")
    g = f["geometry"]
    rings = g["coordinates"] if g["type"] == "Polygon" else [r for p in g["coordinates"] for r in p]
    polys[pid] = [r if g["type"] == "MultiPolygon" else r for r in (rings if g["type"] == "MultiPolygon" else [g["coordinates"][0]])]
    if g["type"] == "Polygon":
        polys[pid] = [g["coordinates"][0]]
    else:
        polys[pid] = [p[0] for p in g["coordinates"]]
def inside(pid, lat, lng):
    for ring in polys.get(pid, []):
        c = False; j = len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i][0], ring[i][1]; xj, yj = ring[j][0], ring[j][1]
            if (yi > lat) != (yj > lat) and lng < (xj - xi) * (lat - yi) / (yj - yi + 1e-15) + xi:
                c = not c
            j = i
        if c:
            return True
    return False
def pref_of(lat, lng):
    for name, pid in PREF_ID.items():
        if inside(pid, lat, lng):
            return name
    return None

# ---------- 共用 ----------
def nz(s):
    return unicodedata.normalize("NFKC", s or "").strip()
def norm_name(s):
    s = nz(s).lower()
    s = re.sub(r"[（(][^）)]*[）)]", "", s)
    return re.sub(r"[\s・･\-‐ー―〜~「」『』【】\[\]、,.。!！?？:：'\"]", "", s)
def norm_addr(s):
    s = nz(s)
    s = re.sub(r"〒?\d{3}-?\d{4}", "", s)
    s = re.sub(r"^(日本、?)", "", s)
    s = re.sub(r"(京都府|大阪府|愛知県|兵庫県)", "", s)
    s = s.replace("丁目", "-").replace("番地", "-").replace("番", "-").replace("号", "")
    s = re.sub(r"[\s　]", "", s)
    s = re.sub(r"-+", "-", s).strip("-")
    return s
def km(a, b):
    R = 6371; p1, p2 = math.radians(a[0]), math.radians(b[0]); dp = p2 - p1; dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))
def r6(x):
    return None if x is None else round(float(x), 6)
def gmaps(name, addr):
    return "https://www.google.com/maps/search/?api=1&query=" + quote(" ".join(x for x in [name, addr] if x))
def gdir(lat, lng):
    return f"https://www.google.com/maps/dir/?api=1&destination={lat:.6f},{lng:.6f}" if lat is not None else None
def pick(pairs, *keys):
    for k in keys:
        for pk, pv in pairs:
            if pk.rstrip("：:") == k and pv:
                return pv
    return None

# ---------- 日期 ----------
DATE_RX = re.compile(r"(?:(20\d{2})\s*[年./／-]\s*)?(\d{1,2})\s*[月./／-]\s*(\d{1,2})\s*日?")
def parse_dates(text, default_year=None):
    if not text:
        return None, None
    t = nz(text)
    out, year = [], default_year
    for m in DATE_RX.finditer(t):
        y, mo, d = m.group(1), int(m.group(2)), int(m.group(3))
        if y:
            year = int(y)
        if not year or not (1 <= mo <= 12 and 1 <= d <= 31):
            continue
        try:
            dt = date(year, mo, d)
        except ValueError:
            continue
        if out and dt < out[-1] and not y and (out[-1] - dt).days > 150:
            try:
                dt = date(year + 1, mo, d); year += 1
            except ValueError:
                continue
        out.append(dt)
    if not out:
        return None, None
    return min(out), max(out)

# ---------- 類別 ----------
def kind_of(name, extra=""):
    n, x = nz(name), nz(extra)
    rules = [("temple", r"寺|院|神社|大社|神宮|天満宮|八幡宮|稲荷|権現|御堂"), ("castle", r"城(?!山)|城跡|御所|離宮|陣屋|古墳"),
             ("museum", r"美術館|博物館|資料館|記念館|ミュージアム|museum|ギャラリー|文学館|科学館"), ("zoo", r"動物園|水族館|アクアリウム|シーワールド|海遊館|AQUARIUM"),
             ("themepark", r"テーマパーク|レゴランド|ユニバーサル|遊園地"), ("onsen", r"温泉|銭湯|スパ"),
             ("food", r"食堂|レストラン|料理|料亭|カフェ|喫茶|ラーメン|うどん|そば|寿司|鮨|焼肉|居酒屋|ダイニング|ベーカリー|スイーツ|和菓子|茶房|割烹|懐石|甘味|もみぢ家|庵$"),
             ("market", r"市場|商店街|横丁|朝市"), ("shopping", r"百貨店|モール|ショップ|SHOP|ストア|アウトレット|本舗|老舗|みやげ|土産"),
             ("park", r"公園|庭園|植物園|苑|ガーデン"), ("nature", r"山|滝|渓|峡|川|湖|浜|海岸|島|森|岳|峠")]
    for k, rx in rules:
        if re.search(rx, n):
            return k
    for k, rx in rules:
        if k not in ("nature", "park") and re.search(rx, x[:60]):
            return k
    return "sight"
CAT_ZH = {"temple": ("景點", "寺社"), "castle": ("景點", "城・古蹟"), "museum": ("景點", "博物館・美術館"), "zoo": ("景點", "動物園・水族館"),
          "themepark": ("景點", "主題樂園"), "onsen": ("溫泉", "溫泉・錢湯"), "park": ("景點", "公園・庭園"), "nature": ("景點", "自然"),
          "market": ("購物", "市場・商店街"), "shopping": ("購物", "商店"), "food": ("餐飲", "餐廳"), "sight": ("景點", "景點・設施"),
          "experience": ("體驗", "體驗"), "viewpoint": ("景點", "眺望景觀"), "lodging": ("住宿", "旅館・飯店"), "rental": ("便利設施", "租借服務"),
          "monument": ("景點", "駒札・歌碑（史蹟說明牌）")}
KYOTO_CRUMB = {"寺院・神社": "temple", "食・グルメ・ショッピング": None, "宿泊": "lodging", "名所・旧跡": "castle", "美術館・博物館": "museum",
               "工房・体験施設": "experience", "お土産・伝統工芸": "shopping", "アクティビティ": "experience", "レンタル": "rental", "駒札・歌碑": "monument"}

def mk_point(**k):
    lat, lng = r6(k.get("lat")), r6(k.get("lng"))
    p = {"id": k["id"], "type": "place", "name_ja": k["name_ja"], "name_zh": None, "name_en": k.get("name_en"),
         "category": CAT_ZH.get(k["kind"], ("景點", ""))[0], "sub_category": k.get("sub_category") or CAT_ZH.get(k["kind"], ("", ""))[1], "kind": k["kind"],
         "themes": k.get("themes", []), "prefecture": CITY[k["city"]][0], "city": k.get("city_ja") or CITY[k["city"]][1], "city_key": k["city"],
         "address_ja": k.get("address"), "lat": lat, "lng": lng, "coord_source": k.get("coord_source"),
         "gmaps_url": gmaps(k["name_ja"], k.get("address")), "gmaps_dir_url": gdir(lat, lng),
         "nearest_station": None, "access": k.get("access"), "hours": k.get("hours"), "closed_days": k.get("closed"), "price_jpy": None, "price_note": k.get("price"),
         "tel": k.get("tel"), "website": k.get("website"), "suggested_stay_min": None, "reservation": None, "best_time": None, "area_cluster": None,
         "tags": k.get("tags", []), "summary_ja": (k.get("summary") or "")[:160] or None, "summary_zh": None,
         "source_urls": [u for u in k.get("source_urls", []) if u], "sources": [k["source"]], "retrieved_at": k.get("retrieved_at"),
         "checked_at": (k.get("retrieved_at") or "")[:10] or None, "source_license": k.get("license"),
         "raw_ref": k.get("raw_ref"), "needs_check": list(k.get("needs_check", []))}
    return p

def page_rows(city, segs):
    q = "SELECT id,file,url,title,lat,lng,coord_basis,data,text,retrieved_at FROM records WHERE kind='page' AND city=?"
    for r in con.execute(q, (city,)):
        seg = (r["url"] or "").split("/")[3] if r["url"] and r["url"].count("/") >= 3 else ""
        if seg in segs:
            yield seg, r

def page_coord(data):
    cs = data.get("coords_found") or []
    if not cs:
        return None, None, "no_coord"
    if len(cs) == 1:
        return cs[0][0], cs[0][1], cs[0][2]
    base = cs[0]
    if all(km((base[0], base[1]), (c[0], c[1])) < 0.3 for c in cs):
        return base[0], base[1], base[2] + "+consistent"
    pri = [c for c in cs if c[2] == "jsonld"]
    if len(pri) == 1:
        return pri[0][0], pri[0][1], "jsonld(multiple_on_page)"
    return None, None, f"ambiguous:{len(cs)}"

SITE_SUFFIX = re.compile(r"\s*[|｜\-–—]\s*(京都観光Navi|京都観光オフィシャルサイト.*|大阪観光局.*|OSAKA-INFO.*|名古屋観光情報.*|名古屋コンシェルジュ.*|Feel KOBE.*|神戸公式観光サイト.*)$")
GENERIC_TITLE = re.compile(r"^(観光スポット・サービス情報|観光スポット・体験|イベント情報|イベント|観光スポット|グルメ|体験|ショッピング|京都観光Navi)$")
ENDED = re.compile(r"[＜<]\s*終了しました\s*[＞>]")
def clean_title(d, title, city=None):
    pairs = d.get("pairs", [])
    if city == "kyoto":
        t0 = nz((title or "").split("｜")[0])
        t0 = ENDED.sub("", t0).strip()
        if t0 and not GENERIC_TITLE.match(t0):
            return pick(pairs, "正式名称") or t0
        h = re.sub(r"^[ぁ-ゖァ-ヺー・\s　!！?？a-zA-Z0-9]+?(?=[一-龥々〆ヵヶ「『【（(＜])", "", nz(d.get("h1") or "")) if "　" in (d.get("h1") or "") else d.get("h1")
        return ENDED.sub("", nz(pick(pairs, "正式名称", "通称名称") or h or "")).strip() or None
    h1 = None if GENERIC_TITLE.match(nz(d.get("h1"))) else d.get("h1")
    if not h1:  # h1 只是分類麵包屑（如 OSAKA-INFO 的「観光スポット・体験」「イベント」）→ 改用 JSON-LD 名稱或頁面標題
        h1 = next((o.get("name") for o in d.get("jsonld", []) if isinstance(o, dict) and isinstance(o.get("name"), str) and o.get("name").strip()), None) \
            or nz(d.get("og_title") or title or "").split("｜")[0]
    t = pick(pairs, "正式名称", "通称名称") or h1 or d.get("og_title") or title or ""
    t = SITE_SUFFIX.sub("", nz(t))
    return None if GENERIC_TITLE.match(t.strip()) else (t.strip() or None)

counts = defaultdict(Counter)
candidates, points, events, products, facilities, courses = [], [], [], [], [], []

# ---------- A. 官方觀光網站頁面 ----------
PLACE_SEGS = {"kyoto": {"tourism"}, "osaka": {"spot", "gourmet", "experience"}, "nagoya": {"spot", "gourmet", "souvenir"}, "kobe": {"facilities"}}
EVENT_SEGS = {"kyoto": {"event"}, "osaka": {"event"}, "nagoya": {"event"}, "kobe": {"event"}}
COURSE_SEGS = {"nagoya": {"tour"}, "kobe": {"model_course"}}
LIST_PAGE = re.compile(r"/(page/\d+/?|list/?|search.*|category/.*|tag/.*|area/.*)?$")
for city in CITY:
    for seg, r in page_rows(city, PLACE_SEGS[city] | EVENT_SEGS[city] | COURSE_SEGS.get(city, set())):
        d = json.loads(r["data"]); pairs = d.get("pairs", [])
        src = f"{city}_official_tourism_page"
        counts[src]["raw_record_count"] += 1
        name = clean_title(d, r["title"], city)
        ended_mark = bool(ENDED.search(r["title"] or "") or ENDED.search(d.get("h1") or ""))
        url = r["url"]
        path = url.split("/", 3)[3] if url.count("/") >= 3 else ""
        is_index = path.strip("/").count("/") == 0 or re.search(r"/(page/\d+|list|search|category|tag)(/|$)", path) is not None
        lat, lng, basis = page_coord(d)
        ret = r["retrieved_at"]
        lic = {"kyoto": "京都市観光協会『京都観光Navi』頁面（引用、非開放授權）", "osaka": "大阪観光局『OSAKA-INFO』頁面（引用、非開放授權）",
               "nagoya": "名古屋観光文化交流局『名古屋コンシェルジュ』頁面（引用、非開放授權）", "kobe": "神戸観光局『Feel KOBE』頁面（引用、非開放授權）"}[city]
        if seg in COURSE_SEGS.get(city, set()):
            courses.append({"id": f"{city}-course-{r['id']}", "type": "course", "city": CITY[city][1], "name_ja": name, "source_urls": [url], "retrieved_at": ret,
                            "stops": [v for k, v in pairs if k == "住所"][:20], "duration": pick(pairs, "所要時間"), "raw_ref": r["id"]})
            counts[src]["course_count"] += 1
            continue
        if is_index or not name:
            counts[src]["index_or_untitled_pages"] += 1
            issue(file=r["file"], reason="索引／列表頁或無標題，不建立點位", url=url)
            continue
        if seg in EVENT_SEGS[city]:
            when = pick(pairs, "開催日程", "開催日時", "日程", "スケジュール", "開催期間", "期間", "会期")
            ld = next((o for o in d.get("jsonld", []) if isinstance(o, dict) and o.get("startDate")), None)
            st, en = parse_dates(when, default_year=int(ret[:4]) if ret else None)
            if ld:
                try:
                    st = date.fromisoformat(str(ld["startDate"])[:10]); en = date.fromisoformat(str(ld.get("endDate") or ld["startDate"])[:10])
                except Exception:
                    pass
            status = "unknown" if not en else ("past" if en < TODAY else ("ongoing" if st and st <= TODAY else "upcoming"))
            if ended_mark:
                status = "past"
            venue = pick(pairs, "場所", "開催場所", "開催地", "会場")
            nc = []
            if status == "unknown":
                nc.append("無法從官方頁解析活動日期")
            if lat is None:
                nc.append("官方頁無單一座標" if basis == "no_coord" else f"官方頁座標不明確（{basis}）")
            pref = pref_of(lat, lng) if lat is not None else None
            if lat is not None and pref != CITY[city][0]:
                nc.append(f"座標落在 {pref or '四府縣外'}，與城市不符");
            canceled = bool(re.search(r"中止|延期|開催見合わせ", (name or "") + " " + (when or "") + " " + (r["text"] or "")[:800]))
            ev = {"id": f"{city}-event-{r['id']}", "type": "event", "name_ja": name, "city": CITY[city][1], "city_key": city, "prefecture": CITY[city][0],
                  "start_date": st.isoformat() if st else None, "end_date": en.isoformat() if en else None, "date_text": when, "status": status,
                  "venue": venue, "address_ja": venue, "lat": r6(lat), "lng": r6(lng), "coord_source": f"官方觀光網站頁面地圖（{basis}）" if lat is not None else None,
                  "hours": pick(pairs, "時間", "開催時間"), "price_note": pick(pairs, "料金", "前売", "当日"), "ticketing": pick(pairs, "予約フォーム", "申込方法", "チケット"),
                  "organizer": pick(pairs, "主催者", "問合わせ先", "お問い合わせ先"), "tel": pick(pairs, "TEL", "電話番号"), "website": pick(pairs, "ホームページ", "URL", "ホームページURL"),
                  "cancel_status": "可能中止或延期（頁面出現中止／延期字樣，需確認）" if canceled else None,
                  "schedulable": status in ("ongoing", "upcoming") and lat is not None and not nc and not canceled,
                  "summary_ja": (d.get("description") or "")[:160] or None, "source_urls": [url], "retrieved_at": ret, "checked_at": (ret or "")[:10],
                  "source_license": lic, "raw_ref": r["id"], "needs_check": nc + (["中止／延期字樣"] if canceled else [])}
            events.append(ev)
            counts[src]["event_count"] += 1
            counts[src]["event_" + status] += 1
            continue
        addr = pick(pairs, "住所・所在地", "住所", "所在地")
        hours = pick(pairs, "営業時間", "開館時間", "時間", "開催日時")
        closed = pick(pairs, "定休日", "休館日", "休日")
        nc = []
        if lat is None:
            nc.append("官方頁無單一座標" if basis == "no_coord" else f"官方頁座標不明確（{basis}）")
        if not addr:
            nc.append("官方頁無地址")
        pref = pref_of(lat, lng) if lat is not None else None
        if lat is not None and pref is None:
            nc.append("座標不在京都／大阪／愛知／兵庫府縣界內")
        crumbs = d.get("breadcrumbs", [])
        crumb = crumbs[2] if city == "kyoto" and len(crumbs) > 3 else None
        k = "food" if seg == "gourmet" else ("shopping" if seg == "souvenir" else ("experience" if seg == "experience" else kind_of(name, " ".join(crumbs))))
        if crumb in KYOTO_CRUMB:
            k = KYOTO_CRUMB[crumb] or ("shopping" if kind_of(name) in ("shopping", "market") else "food")
        if seg == "souvenir":
            products.append({"id": f"{city}-souvenir-{r['id']}", "type": "product", "name_ja": name, "city": CITY[city][1], "seller": name, "seller_address": addr,
                             "price_note": pick(pairs, "料金", "価格"), "sale_period": None, "limited": None, "source_urls": [url], "retrieved_at": ret,
                             "raw_ref": r["id"], "needs_check": ["官方『名古屋みやげ』頁面為店家／品項介紹，價格與販售期以店家為準"]})
        pt = mk_point(id=f"{city}-{seg}-{r['id']}", name_ja=name, kind=k, city=city, address=addr, lat=lat, lng=lng,
                      coord_source=f"官方觀光網站頁面地圖（{basis}）" if lat is not None else None, access=pick(pairs, "アクセス", "交通"), hours=hours, closed=closed,
                      price=pick(pairs, "料金", "入場料", "拝観料"), tel=pick(pairs, "TEL", "電話番号"), website=pick(pairs, "ホームページ", "URL", "ホームページURL"),
                      summary=d.get("description"), source_urls=[url], source=src, retrieved_at=ret, license=lic, raw_ref=r["id"], needs_check=nc,
                      tags=[x for x in [pick(pairs, "エリア", "エリア：")] if x], sub_category=crumb)
        pt["needs_check"].append("營業現況、時間、費用以官方頁擷取日為準，出發前再確認")
        candidates.append(pt)
        counts[src]["candidate_count"] += 1

# ---------- B. 京都市公共施設（最新一期為現況，歷期保留於 ingest） ----------
KYOTO_TOUR = {"128": "experience", "131": "museum", "133": "viewpoint", "136": "sight", "108": "zoo"}
KYOTO_FAC = {"137": "toilet", "104": "transport", "138": "smoking"}
kf = con.execute("SELECT path,retrieved_at,label FROM files WHERE source_group='municipal_facilities' AND city='kyoto' AND format='csv' AND raw_rows>100").fetchall()
def kyoto_date(label):
    m = re.search(r"(20\d{6})", label or "")
    return m.group(1) if m else "0"
latest = max(kf, key=lambda r: kyoto_date(r["label"])) if kf else None
for r in con.execute("SELECT r.id,r.file,r.data,r.retrieved_at FROM records r JOIN files f ON f.path=r.file WHERE f.source_group='municipal_facilities' AND f.city='kyoto'"):
    counts["kyoto_municipal_facilities"]["raw_record_count"] += 1
    if not latest or r["file"] != latest["path"]:
        continue
    d = {re.sub(r"[（(].*$", "", k).strip(): v for k, v in json.loads(r["data"]).items()}
    full = json.loads(r["data"])
    def g(sub):
        for k, v in full.items():
            if sub in k and str(v).strip():
                return str(v).strip()
        return None
    cate = (g("cate_id") or "").split(",")[0].strip()
    name, lat, lng = g("(name)") or g("名称"), g("(lat)"), g("(lng)")
    try:
        lat, lng = float(lat), float(lng)
    except Exception:
        lat = lng = None
    counts["kyoto_municipal_facilities"]["latest_snapshot_rows"] += 1
    if cate in KYOTO_FAC:
        facilities.append({"id": f"kyoto-fac-{g('(id)') or r['id']}", "type": "facility", "facility_kind": KYOTO_FAC[cate], "name_ja": name, "city": "京都市",
                           "address_ja": g("(address)"), "lat": r6(lat), "lng": r6(lng), "coord_source": "京都市公共施設オープンデータ", "hours": g("(optime)"),
                           "source_urls": [latest["path"]], "source_license": "CC BY 4.0（京都市）", "retrieved_at": r["retrieved_at"], "raw_ref": r["id"]})
        counts["kyoto_municipal_facilities"]["facility_count"] += 1
        continue
    if cate not in KYOTO_TOUR:
        counts["kyoto_municipal_facilities"]["non_tourism_rows"] += 1
        continue
    nc = [] if lat else ["開放資料無座標"]
    if lat and pref_of(lat, lng) != "京都府":
        nc.append("座標不在京都府內")
    pt = mk_point(id=f"kyoto-muni-{g('(id)') or r['id']}", name_ja=name, kind=KYOTO_TOUR[cate] if KYOTO_TOUR[cate] not in ("sight",) else kind_of(name), city="kyoto",
                  address=g("(address)"), lat=lat, lng=lng, coord_source="京都市公共施設オープンデータ（緯度・経度欄）", access=g("(access)"), hours=g("(optime)"),
                  closed=g("(holiday)"), price=g("(fee)"), tel=g("(tel)"), website=g("(url)"), summary=g("(note)"), source_urls=["https://data.city.kyoto.lg.jp/dataset/00003/"],
                  source="kyoto_municipal_facilities", retrieved_at=r["retrieved_at"], license="CC BY 4.0（京都市）", raw_ref=r["id"], needs_check=nc + ["市府資料更新日：" + kyoto_date(latest["label"])])
    candidates.append(pt); counts["kyoto_municipal_facilities"]["candidate_count"] += 1

# ---------- C. 大阪府觀光設施 ----------
for r in con.execute("SELECT r.id,r.data,r.retrieved_at FROM records r JOIN files f ON f.path=r.file WHERE f.source_group='prefectural_tourism_facilities'"):
    counts["osaka_prefectural_tourism"]["raw_record_count"] += 1
    d = json.loads(r["data"])
    name = d.get("名称")
    try:
        lat, lng = float(d.get("緯度")), float(d.get("経度"))
        if lat > 100:
            lat, lng = lng, lat
    except Exception:
        lat = lng = None
    addr = d.get("所在地_連結表記")
    pref = pref_of(lat, lng) if lat else None
    nc = []
    if not lat:
        nc.append("開放資料無座標")
    elif pref != "大阪府":
        nc.append(f"座標落在 {pref or '四府縣外'}")
    a2 = re.sub(r"^〒?\s*\d{3}-?\d{4}\s*", "", nz(addr or "")).replace("大阪府", "").strip()
    m = re.match(r"(大阪市|堺市|[^\s市]{1,6}?郡[^\s町村]{1,5}?[町村]|[^\s市]{1,5}?市|[^\s町村]{1,5}?[町村])", a2)
    city_ja = d.get("所在地_市区町村") or (m.group(1) if m else None)
    desc = d.get("説明") or ""
    k = kind_of(name, desc[:40])
    pt = mk_point(id=f"osaka-pref-{d.get('ID') or r['id']}", name_ja=name, name_en=d.get("名称_英語"), kind=k, city="osaka", city_ja=city_ja, address=addr, lat=lat, lng=lng,
                  coord_source="大阪府觀光設施開放資料（緯度・経度欄）", access=d.get("アクセス方法"), hours=" ".join(x for x in [d.get("開始時間"), d.get("終了時間")] if x) or d.get("利用可能日時特記事項"),
                  closed=d.get("利用可能曜日"), price=d.get("料金(基本)"), tel=d.get("電話番号"), website=d.get("URL"), summary=desc,
                  source_urls=["https://data.bodik.jp/dataset/270008_tourism"], source="osaka_prefectural_tourism", retrieved_at=r["retrieved_at"],
                  license="CC BY 4.0（大阪府）", raw_ref=r["id"], needs_check=nc)
    candidates.append(pt); counts["osaka_prefectural_tourism"]["candidate_count"] += 1

# ---------- D. 神戶市眺望景觀（CSV；KMZ 同內容另計） ----------
for r in con.execute("SELECT r.id,r.file,r.kind,r.title,r.lat,r.lng,r.data,r.retrieved_at FROM records r WHERE r.city='kobe' AND r.source_group='municipal_tourism'"):
    counts["kobe_municipal_views"]["raw_record_count"] += 1
    if r["kind"] != "row":
        continue
    d = json.loads(r["data"])
    try:
        lat, lng = float(d.get("緯度")), float(d.get("経度"))
    except Exception:
        continue
    name = re.sub(r"^\d+_", "", d.get("名前") or "")
    pt = mk_point(id=f"kobe-view-{r['id']}", name_ja=name, kind="viewpoint", city="kobe", address=None, lat=lat, lng=lng, coord_source="神戸市眺望景観開放資料（経度・緯度欄）",
                  summary=d.get("説明"), source_urls=["https://data.city.kobe.lg.jp/"], source="kobe_municipal_views", retrieved_at=r["retrieved_at"],
                  license="CC BY 4.0（神戸市）", raw_ref=r["id"], needs_check=["開放資料無地址；為眺望點而非設施"], themes=["眺望", "夜景"] if "夜景" in name else ["眺望"])
    candidates.append(pt); counts["kobe_municipal_views"]["candidate_count"] += 1

# ---------- E. 神戶便利與安全設施（NowSpot，CSV 為主，GeoJSON 同內容） ----------
for r in con.execute("SELECT r.id,r.file,r.data,r.retrieved_at FROM records r WHERE r.source_group='nowspot_city_derived'"):
    counts["kobe_nowspot"]["raw_record_count"] += 1
    if not r["file"].endswith(".csv"):
        continue
    d = json.loads(r["data"])
    try:
        lat, lng = float(d.get("緯度")), float(d.get("経度"))
    except Exception:
        lat = lng = None
    fk = os.path.basename(r["file"]).replace(".csv", "")
    facilities.append({"id": d.get("id") or f"kobe-{fk}-{r['id']}", "type": "facility", "facility_kind": fk, "name_ja": d.get("名称"), "city": "神戸市",
                       "address_ja": d.get("住所"), "lat": r6(lat), "lng": r6(lng), "coord_source": "NowSpot（神戸市開放資料轉換）", "detail": {k: v for k, v in d.items() if k not in ("id", "名称", "住所", "緯度", "経度")},
                       "source_urls": [d.get("出典URL") or "https://kobe.nowspot.jp/opendata/"], "source_license": "CC BY 4.0；需標示神戸市與 NowSpot", "retrieved_at": r["retrieved_at"], "raw_ref": r["id"]})
    counts["kobe_nowspot"]["facility_count"] += 1

# ---------- F. 候選（不進地圖）：Toreta、Retty、食品營業許可、OSM ----------
for r in con.execute("SELECT r.id,r.data,r.retrieved_at FROM records r WHERE r.file LIKE '%toreta_restaurant_open_data/restaurants.csv'"):
    counts["toreta"]["raw_record_count"] += 1
    d = json.loads(r["data"]); city_s = d.get("city") or ""
    ck = next((c for c, v in CITY.items() if v[1] in city_s), None)
    if not ck:
        continue
    candidates.append({"id": f"toreta-{r['id']}", "type": "place_candidate", "name_ja": d.get("name"), "category": "餐飲", "sub_category": d.get("genre"), "city_key": ck,
                       "city": CITY[ck][1], "address_ja": (d.get("city") or "") + (d.get("street") or "") + (d.get("building") or ""), "lat": r6(d.get("lat")), "lng": r6(d.get("lng")),
                       "coord_source": "Toreta restaurants-opendata（COVID-19 時期外帶地圖）", "sources": ["toreta"], "source_license": "CC BY 4.0（Toreta）",
                       "retrieved_at": r["retrieved_at"], "raw_ref": r["id"], "verification_status": "candidate_only",
                       "needs_check": ["COVID-19 時期資料，營業現況與座標須重新查證", "不可直接進地圖或行程"]})
    counts["toreta"]["candidate_count"] += 1
permit_seen = {}
for r in con.execute("SELECT r.id,r.data,r.retrieved_at,r.sheet FROM records r WHERE r.source_group='retty_candidates' AND r.kind='json_item'"):
    d = json.loads(r["data"])
    if not isinstance(d, dict) or not str(d.get("id", "")).startswith("retty-"):
        continue
    if d["id"] in permit_seen:
        counts["retty"]["duplicate_copy_in_zip"] += 1
        continue
    permit_seen[d["id"]] = True
    counts["retty"]["raw_record_count"] += 1
    ck = next((c for c, v in CITY.items() if v[1] in (d.get("city") or "") or v[1] in (d.get("address_partial_ja") or "")), None)
    candidates.append({**{k: d.get(k) for k in ("id", "name_ja", "category", "sub_category", "prefecture", "city", "ward", "address_partial_ja", "nearest_station", "source_urls", "popularity_signal", "checked_at")},
                       "type": "place_candidate", "city_key": ck, "lat": None, "lng": None, "sources": ["retty"], "raw_ref": r["id"], "raw_file_member": r["sheet"],
                       "verification_status": "candidate_only", "needs_check": (d.get("needs_check") or []) + ["Retty 報告數只是平台人氣訊號，不代表在地人推薦"]})
    counts["retty"]["candidate_count"] += 1
for r in con.execute("SELECT r.id,r.city,r.file,r.data,r.retrieved_at FROM records r WHERE r.source_group IN ('food_permits','lodging_permits') AND r.kind='row'"):
    src = f"{r['city']}_{'lodging' if 'lodging' in r['file'] else 'food'}_permits"
    counts[src]["raw_record_count"] += 1
    d = json.loads(r["data"])
    vals = {nz(k): v for k, v in d.items()}
    name = next((str(v) for k, v in vals.items() if re.search(r"屋号|営業所名称|施設の名称|名称|店名", k)), None)
    addr = next((str(v) for k, v in vals.items() if re.search(r"所在地|住所", k)), None)
    biz = next((str(v) for k, v in vals.items() if re.search(r"業種", k)), None)
    no = next((str(v) for k, v in vals.items() if re.search(r"許可番号|指令番号", k)), None)
    if not name:
        counts[src]["rows_without_name"] += 1
        continue
    key = (r["city"], no or "", norm_name(name), norm_addr(addr))
    if key in permit_seen:
        permit_seen[key]["snapshots"] += 1
        counts[src]["duplicate_snapshot_rows"] += 1
        continue
    lat = lng = None
    la, ln = vals.get("緯度"), vals.get("経度")
    try:
        a, b = float(la), float(ln)
        lat, lng = (b, a) if a > 100 else (a, b)
    except Exception:
        pass
    c = {"id": f"permit-{r['id']}", "type": "permit_record", "name_ja": name, "business_type": biz, "permit_no": no, "city_key": r["city"], "city": CITY[r["city"]][1],
         "address_ja": addr, "lat": r6(lat), "lng": r6(lng), "coord_source": "大阪市食品營業許可資料（緯度・経度欄，原檔欄名對調）" if lat and r["city"] == "osaka" else None,
         "sources": [src], "raw_ref": r["id"], "snapshots": 1, "verification_status": "permit_only",
         "needs_check": ["營業許可紀錄，不等於餐廳或觀光店家；可能已停業或為非餐飲業態"]}
    permit_seen[key] = c; candidates.append(c); counts[src]["candidate_count"] += 1
OSM_KEEP = re.compile(r"^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream|biergarten)$")
for r in con.execute("SELECT r.id,r.file,r.data,r.lat,r.lng,r.retrieved_at FROM records r WHERE r.source_group='overpass_tiles' AND r.kind='osm_element'"):
    counts["osm"]["raw_record_count"] += 1
    d = json.loads(r["data"]); t = d.get("tags") or {}
    if not t.get("name") or r["lat"] is None:
        counts["osm"]["unnamed_or_no_coord"] += 1
        continue
    oid = f"osm-{d.get('type')}-{d.get('id')}"
    if oid in permit_seen:
        counts["osm"]["tile_overlap_duplicates"] += 1
        continue
    permit_seen[oid] = True
    cat = "餐飲" if OSM_KEEP.match(t.get("amenity", "")) else ("購物" if t.get("shop") else ("住宿" if t.get("tourism") in ("hotel", "hostel", "guest_house", "motel") else "景點"))
    ck = next((c for c in CITY if os.path.basename(r["file"]).startswith(c)), None)
    candidates.append({"id": oid, "type": "place_candidate", "name_ja": t.get("name:ja") or t.get("name"), "name_en": t.get("name:en"), "category": cat,
                       "sub_category": t.get("amenity") or t.get("shop") or t.get("tourism") or t.get("historic"), "city_key": ck,
                       "address_ja": " ".join(x for x in [t.get("addr:province"), t.get("addr:city"), t.get("addr:quarter"), t.get("addr:neighbourhood"), t.get("addr:block_number"), t.get("addr:housenumber")] if x) or None,
                       "lat": r6(r["lat"]), "lng": r6(r["lng"]), "coord_source": "OpenStreetMap（Overpass）", "hours": t.get("opening_hours"), "website": t.get("website"),
                       "sources": ["osm"], "source_license": "ODbL 1.0（© OpenStreetMap contributors）", "retrieved_at": r["retrieved_at"], "raw_ref": r["id"],
                       "verification_status": "candidate_only", "needs_check": ["社群編輯資料，營業現況未查證"]})
    counts["osm"]["candidate_count"] += 1

# ---------- G. 去重與可信點位 ----------
places = [c for c in candidates if c.get("type") == "place"]
groups = []
by_name = defaultdict(list)
for p in places:
    by_name[(p["city_key"], norm_name(p["name_ja"]))].append(p)
for key, ps in by_name.items():
    merged = []
    for p in ps:
        tgt = None
        for m in merged:
            same_addr = p["address_ja"] and m["address_ja"] and norm_addr(p["address_ja"]) == norm_addr(m["address_ja"])
            near = p["lat"] is not None and m["lat"] is not None and km((p["lat"], p["lng"]), (m["lat"], m["lng"])) < 0.08
            if same_addr or near:
                tgt = m; break
        if tgt is None:
            merged.append(dict(p, merged_ids=[p["id"]]))
        else:
            tgt["merged_ids"].append(p["id"])
            for f in ("address_ja", "lat", "lng", "coord_source", "hours", "closed_days", "price_note", "access", "tel", "website", "summary_ja", "name_en"):
                if not tgt.get(f) and p.get(f):
                    tgt[f] = p[f]
            tgt["sources"] = sorted(set(tgt["sources"]) | set(p["sources"]))
            tgt["source_urls"] = list(dict.fromkeys(tgt["source_urls"] + p["source_urls"]))
            tgt["needs_check"] = list(dict.fromkeys(tgt["needs_check"] + p["needs_check"]))
    groups += merged
for g in groups:
    if g["lat"] is not None:
        g["gmaps_dir_url"] = gdir(g["lat"], g["lng"])
    g["gmaps_url"] = gmaps(g["name_ja"], g["address_ja"])
    hard = [n for n in g["needs_check"] if re.search(r"無單一座標|座標不明確|無座標|不在|落在|與城市不符", n)]
    if g["lat"] is not None and not hard:
        g["needs_check"] = [n for n in g["needs_check"] if not re.search(r"無單一座標|座標不明確", n)]
        g["verification_status"] = "official_source"
    else:
        g["verification_status"] = "unresolved"
verified = [g for g in groups if g["verification_status"] == "official_source"]
unresolved = [g for g in groups if g["verification_status"] != "official_source"]

# ---------- H. Jalan 人氣訊號（只做名稱對應，不推論在地人） ----------
jalan = []
import gzip as _gz
for r in con.execute("SELECT r.id,r.url,r.data,r.text,r.retrieved_at,f.path FROM records r JOIN files f ON f.path=r.file WHERE f.source_group='jalan_rankings' AND r.kind='page'"):
    raw = open(os.path.join(os.path.dirname(OUT), "四市原始包-2026-12-11", r["path"]), "rb").read()
    h = _gz.decompress(raw).decode("utf-8", "replace")
    names = re.findall(r'class="[^"]*(?:item-name|spotName|cassette-title|ranking-title)[^"]*"[^>]*>\s*(?:<a[^>]*>)?\s*([^<]{2,60})<', h)
    if not names:
        names = re.findall(r'<p class="item-name">\s*<a[^>]*>([^<]+)</a>', h)
    for i, n in enumerate(dict.fromkeys(nz(x) for x in names), 1):
        jalan.append({"rank_on_page": i, "name_ja": n, "url": r["url"], "retrieved_at": r["retrieved_at"]})
    counts["jalan"]["raw_record_count"] += 1
    counts["jalan"]["names_parsed"] += len(names)
vindex = defaultdict(list)
for v in verified:
    vindex[norm_name(v["name_ja"])].append(v)
for j in jalan:
    for v in vindex.get(norm_name(j["name_ja"]), []):
        v.setdefault("popularity_signals", []).append({"platform": "じゃらん", "rank_on_page": j["rank_on_page"], "url": j["url"], "retrieved_at": j["retrieved_at"]})
        counts["jalan"]["matched_to_verified"] += 1

# ---------- I. 拉拉熊／San-X：商品與活動 ----------
for r in con.execute("SELECT r.id,r.url,r.title,r.data,r.text,r.retrieved_at,f.source_group FROM records r JOIN files f ON f.path=r.file WHERE f.source_group IN ('rilakkuma_official','sanx_2026_news') AND r.kind='page'"):
    counts[r["source_group"]]["raw_record_count"] += 1
    d = json.loads(r["data"]); text = r["text"] or ""; title = nz(d.get("h1") or d.get("og_title") or r["title"])
    bear = bool(re.search(r"リラックマ|コリラックマ|キイロイトリ|チャイロイコグマ|Rilakkuma", title + text))
    cities = [CITY[c][1] for c in CITY if re.search({"kyoto": "京都", "osaka": "大阪|梅田|難波|なんば|心斎橋|天王寺", "nagoya": "名古屋|栄|名駅", "kobe": "神戸|三宮|元町"}[c], title + text)]
    st, en = parse_dates(text[:3000], default_year=int((r["retrieved_at"] or "2026")[:4]))
    is_event = bool(re.search(r"イベント|ポップアップ|POP UP|フェア|開催|期間限定|コラボカフェ|ショップ", title + text[:600]))
    is_product = bool(re.search(r"新商品|発売|グッズ|商品|販売|ぬいぐるみ|税込", title + text[:1200]))
    prices = re.findall(r"([\d,]{3,7})\s*円\s*[（(]?税込", text)
    rec = {"id": f"sanx-{r['id']}", "title_ja": title, "theme": "rilakkuma" if bear else "san-x_other", "cities_mentioned": cities,
           "start_date": st.isoformat() if st else None, "end_date": en.isoformat() if en else None,
           "status": None if not en else ("past" if en < TODAY else "current_or_upcoming"), "source_urls": [r["url"]], "retrieved_at": r["retrieved_at"],
           "source_license": "San-X／りらっくま茶房官方頁（引用）", "raw_ref": r["id"], "needs_check": ["日期由頁面文字自動擷取，需人工確認"] + ([] if cities else ["未提及四市"])}
    if is_event:
        events.append({**rec, "type": "event", "name_ja": title, "schedulable": False, "lat": None, "lng": None, "venue": None})
        counts[r["source_group"]]["event_count"] += 1
    if is_product:
        products.append({**rec, "type": "product", "name_ja": title, "price_jpy_found": [int(p.replace(",", "")) for p in prices][:20], "seller": None, "sale_period": None,
                         "limited": bool(re.search(r"限定", title + text[:1500]))})
        counts[r["source_group"]]["product_count"] += 1

# ---------- J. 街區 cluster（直線 600 m 內分群；步行時間未以路網計算） ----------
clusters = []
for city in CITY:
    pts = [v for v in verified if v["city_key"] == city]
    unassigned = sorted(pts, key=lambda v: -len(v.get("popularity_signals", [])) - (1 if v["kind"] in ("temple", "castle", "museum") else 0))
    cid = 0
    while unassigned:
        seed = unassigned.pop(0)
        near = sorted(((km((seed["lat"], seed["lng"]), (p["lat"], p["lng"])), i) for i, p in enumerate(unassigned)), key=lambda t: t[0])
        mem = [seed] + [unassigned[i] for dkm, i in near if dkm <= 0.45][:19]
        if len(mem) < 3:
            continue
        ids = {id(p) for p in mem}
        unassigned = [p for p in unassigned if id(p) not in ids]
        cid += 1
        clat = sum(p["lat"] for p in mem) / len(mem); clng = sum(p["lng"] for p in mem) / len(mem)
        towns = Counter(re.sub(r"\d.*$", "", re.sub(r"^.*?[区市]", "", norm_addr(p["address_ja"] or ""))) for p in mem if p["address_ja"])
        areas = Counter(t for p in mem for t in p.get("tags", []))
        nm = (areas.most_common(1)[0][0] if areas else None) or (towns.most_common(1)[0][0] if towns and towns.most_common(1)[0][0] else seed["name_ja"] + "周邊")
        name = f"{nm}・{seed['name_ja']}周邊" if nm != seed["name_ja"] + "周邊" else nm
        order, cur, rest = [], seed, [p for p in mem if p is not seed]
        order.append(seed)
        while rest:
            rest.sort(key=lambda p: km((cur["lat"], cur["lng"]), (p["lat"], p["lng"]))); cur = rest.pop(0); order.append(cur)
        cl_id = f"{city}-cluster-{cid:03d}"
        for p in mem:
            p["area_cluster"] = name; p["area_cluster_id"] = cl_id
        clusters.append({"id": cl_id, "type": "cluster", "name": name, "city": CITY[city][1], "center": [round(clat, 6), round(clng, 6)], "member_count": len(mem),
                         "suggested": "半日" if len(mem) <= 8 else "整日", "suggested_order": [p["id"] for p in order], "nearest_station": None,
                         "method": "以種子點直線 450 m 內、最多 20 點分群，依最近鄰排序", "walk_time": None,
                         "needs_check": ["步行時間未以路網計算，不可當成步行 15 分鐘的保證", "名稱由地址町名或官方『エリア』欄自動產生"]})

# ---------- 輸出 ----------
def dump(name, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        for x in rows:
            fh.write(json.dumps(x, ensure_ascii=False, default=str) + "\n")
dump("candidates.jsonl", candidates)
dump("verified_points.jsonl", verified)
dump("unresolved_points.jsonl", unresolved)
dump("events.jsonl", events)
dump("products.jsonl", products)
dump("clusters.jsonl", clusters)
dump("facilities.jsonl", facilities)
dump("courses.jsonl", courses)
summary = {"generated_at": datetime.now(timezone.utc).isoformat(), "today": TODAY.isoformat(),
           "raw_record_count": con.execute("SELECT COUNT(*) FROM records").fetchone()[0],
           "candidate_count": len(candidates), "place_candidate_official": len(places), "unique_place_count": len(groups),
           "verified_count": len(verified), "unresolved_count": len(unresolved),
           "verified_by_city": dict(Counter(v["city_key"] for v in verified)), "verified_by_municipality": dict(Counter(v["city"] for v in verified).most_common(15)), "verified_by_kind": dict(Counter(v["kind"] for v in verified)),
           "events": len(events), "events_by_status": dict(Counter(e.get("status") for e in events)), "events_schedulable": sum(bool(e.get("schedulable")) for e in events),
           "products": len(products), "products_rilakkuma": sum(p.get("theme") == "rilakkuma" for p in products),
           "clusters": len(clusters), "facilities": len(facilities), "facilities_by_kind": dict(Counter(f["facility_kind"] for f in facilities)), "courses": len(courses),
           "by_source": {k: dict(v) for k, v in counts.items()}}
json.dump(summary, open(os.path.join(OUT, "counts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in summary.items() if k != "by_source"}, ensure_ascii=False, indent=1))
