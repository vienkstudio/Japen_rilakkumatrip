"""收集旅行社公開網頁上的日本團體行程（名稱、天數、航空、出發日、價格、可售名額）。
只讀 robots.txt 允許的頁面，每 2.5 秒一頁，不登入、不繞過防護；擋自動讀取的旅行社只在網站上放連結。
輸出 research/geodata/tours-raw.json。用法：python fetch-tours.py [richmond] [newamazing] [spunk] [fts]
"""
import html, json, re, sys, time, datetime, urllib.parse, urllib.request
from pathlib import Path
OUT = Path(__file__).resolve().parents[2] / "research/geodata/tours-raw.json"
JP = "SPK|CTS|HKD|AKJ|OBO|KUH|MMB|AOJ|SDJ|HNA|AXT|GAJ|KIJ|FKS|TYO|NRT|HND|IBR|FSZ|NGO|KMQ|TOY|OSA|KIX|UKB|OKJ|HIJ|YGJ|TTJ|TAK|MYJ|KCZ|TKS|FUK|KKJ|KMJ|OIT|KMI|KOJ|NGS|HSG|OKA|ISG|MMY|SHI"
today = datetime.date.today()
db = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
want = sys.argv[1:] or ["newamazing", "spunk", "richmond", "fts"]

def get(u):
    for n in range(4):
        try:
            r = urllib.request.Request(u, headers={"User-Agent": "travel-atlas-data/1.0"})
            s = urllib.request.urlopen(r, timeout=60).read().decode("utf-8", "replace"); time.sleep(2.5); return s
        except Exception as e:
            print("重試", n, u[-60:], str(e)[:80], flush=True); time.sleep(20 * (n + 1))
    return ""
def text(s, sep="\n"):
    s = re.sub(r"(?s)<!--.*?-->|<(script|style|noscript).*?</\1>", "", s)
    return re.sub(r"\s*\n\s*", sep, html.unescape(re.sub(r"<[^>]+>", "\n", s))).strip()
num = lambda v: int(re.sub(r"\D", "", v) or 0)
def save(k, rows):
    db[k] = {"checked": today.isoformat(), "rows": rows}
    OUT.write_text(json.dumps(db, ensure_ascii=False), encoding="utf-8")

if "newamazing" in want:      # 新魅力旅遊：團體列表
    rows, page = {}, 1
    while page < 120:
        q = dict(displayType="G", orderCd=1, pageALL=page, pageGO=page, regmCd="0001", regsCd="", beginDt=today.strftime("%Y/%m/%d"), endDt=today.replace(year=today.year + 1).strftime("%Y/%m/%d"), allowJoin=1, allowWait=1)
        s = get("https://www.newamazing.com.tw/EW/GO/GroupList.asp?" + urllib.parse.urlencode(q)); new = 0
        for b in s.split('class="product product_item item"')[1:]:
            c = re.search(r"GroupDetail\.asp\?prodCd=([A-Z0-9\-]+)", b); n = re.search(r'(?s)class="product_num">[^<]*</span>(.*?)<div class="product_tag"', b)
            if not c or not n or c[1] in rows: continue
            g = lambda p: (re.search(p, b, re.S) or [0, ""])[1]
            rows[c[1]] = {"code": c[1], "title": text(n[1], " "), "tags": text(g(r'class="product_tag">(.*?)</div>'), "|"), "days": num(g(r'class="product_days">([^<]*)')), "date": g(r'class="product_date[^>]*>\s*(\d{4}/\d\d/\d\d)'),
                "price": num(g(r'銷售價\$<strong>([\d,]+)')), "seats": num(g(r'class="number">(\d+)')), "btn": text(g(r'class="product_btn">(.*?)</div>\s*<div class="product_remarks'), "|")}
            new += 1
        print("新魅力", page, len(rows), flush=True)
        if not new: break
        page += 1
        if page % 10 == 0: save("newamazing", list(rows.values()))
    save("newamazing", list(rows.values()))

if "spunk" in want:      # 世邦旅遊：搜尋結果
    rows, page = {}, 1
    while page < 80:
        s = get("https://www.4p.com.tw/Products/Group/Search?" + urllib.parse.urlencode({"kwd": "日本", "signup_st": "", "page": page})); new = 0
        for b in s.split('<figure class="block_style">')[1:]:
            c = re.search(r"detail\?id=([A-Z0-9]+)", b)
            if not c or c[1] in rows: continue
            t = text(b, "/"); g = lambda p: (re.search(p, b, re.S) or [0, ""])[1]
            rows[c[1]] = {"code": c[1], "title": text(g(r"<h4>(.*?)</h4>"), " "), "days": num(g(r'class="item_days">\s*(\d+)')), "date": g(r'class="go-date">(\d{4}/\d\d/\d\d)'), "price": num(g(r'text-danger">\$([\d,]+)')),
                "air": g(r'class="plane-abbr">([^<]*)'), "sche": g(r'class="plane-sche">([^<]*)'), "port": g(r'class="airport">([^<]*)'), "text": t[:420]}
            new += 1
        print("世邦", page, len(rows), flush=True)
        if not new: break
        page += 1
    save("spunk", list(rows.values()))

if "richmond" in want:      # 山富旅遊：行程頁（一頁含所有出發日）
    urls = sorted(set(re.findall(r"https://www\.travel4u\.com\.tw/group/itinerary/(?:" + JP + r")[^<]*", get("https://www.travel4u.com.tw/sitemap-group-itinerary.xml"))))
    rows = []; print("山富", len(urls), flush=True)
    for i, u in enumerate(urls):
        s = get(u); t = text(s, "/"); k = t.find("所有團期一覽")
        if k < 0: continue
        dep = [[d.replace("/", "-"), int(n), num(p)] for d, n, p in re.findall(r"(\d{4}/\d\d/\d\d) \(.\)/可售名額: (\d+)/售價: NT\$ ([\d,]+)", t[k:])]
        crumb = re.findall(r'"name": "([^"]+)",\s*"item"', s); kw = re.search(r'<meta name="keywords" content="([^"]*)', s); j = t.find("轉 PDF")
        full = re.search(r"/([^/]{8,240})/(?:[^/]{1,24}/){0,8}$", t[max(0, j - 420):j]); fl = re.search(r"Day 1/([^/]+)/([A-Z0-9]{2}\d+)/", t)
        port = re.search(r"/出發地/([^/]+)/", t[t.find("參考出發日期"):] if "參考出發日期" in t else ""); mn = re.search(r"最低成行人數/(\d+)", t)
        rows.append({"code": u.rstrip("/").split("/")[-1], "url": u, "crumb": crumb, "head": t[max(0, j - 420):j], "kw": html.unescape(kw[1]) if kw else "", "air": fl[1] if fl else "", "port": port[1] if port else "", "min": int(mn[1]) if mn else 0, "dep": dep})
        if i % 20 == 0: print("山富", i, len(rows), len(dep), flush=True); save("richmond", rows)
    save("richmond", rows)
if "fts" in want:      # 良友旅行社：沒有公開的完整清單，只收官網頁面列出的行程
    codes = sorted({c for p in ("https://www.ftstour.com.tw/", "https://www.ftstour.com.tw/group/japan", "https://www.ftstour.com.tw/home/grouptour/") for c in re.findall(r"MGRUP_CD=(EF-JP-[\w-]+)", get(p))})
    rows = []; print("良友", len(codes), flush=True)
    for c in codes:
        u = "https://group.ftstour.com.tw/FTS_Group_Index/RwdGroupList.aspx?FromWeb=&MGRUP_CD=" + c; t = text(get(u), "/"); dep = []
        for md, d, p, n in re.findall(r"出發日期/(\d\d/\d\d)\(.\)/天數/(\d+)/報名截止日/[^/]+/[^/]+/直售價/([^/]+)/可報名/([^/]+)", t):
            if not num(p) or not n.isdigit(): continue      # 請電洽、暫停銷售
            y = today.year + (md < today.strftime("%m/%d")); dep.append([f"{y}-{md.replace('/', '-')}", int(n), num(p)])
        g = lambda p: (re.search(p, t) or [0, ""])[1]
        rows.append({"code": c, "url": u, "title": g(r"^/?良友旅行社 - ([^/]+(?:/(?!良友)[^/]+)*?)/良友旅行社/"), "days": int(g(r"旅遊天數：/(\d+)") or 0), "area": g(r"旅遊地區：/([^/]+)"), "air": g(r"航空公司：/([^/]+)"),
            "port": g(r"第 1 天/([^/]+)/"), "dep": dep})
        print("良友", c, rows[-1]["title"][:40], rows[-1]["area"], rows[-1]["air"], rows[-1]["port"], len(dep), flush=True)
    save("fts", rows)
print("完成", {k: len(v["rows"]) for k, v in db.items()})
