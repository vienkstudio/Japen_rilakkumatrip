"""收集大型場館官方行事曆（演唱會）與 collabo-cafe 的主題活動（咖啡、快閃店、展覽）公開資訊。
只存事實（名稱、日期、地點、票價、連結），不存圖片與文章內容；每 2 秒一頁。
輸出 research/geodata/lives-raw.json。用法：python fetch-lives.py [venues] [ip]
"""
import html, json, re, sys, time, datetime, urllib.request
from pathlib import Path
OUT = Path(__file__).resolve().parents[2] / "research/geodata/lives-raw.json"
db = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"venues": [], "ip": []}
want = sys.argv[1:] or ["venues", "ip"]; today = datetime.date.today()
months = [((today.year * 12 + today.month - 1 + i) // 12, (today.year * 12 + today.month - 1 + i) % 12 + 1) for i in range(12)]

def get(u, js=False):
    for n in range(3):
        try:
            h = {"User-Agent": "travel-atlas-data/1.0"}
            if js: h["Accept"] = "application/vnd.api+json"
            s = urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=60).read().decode("utf-8", "replace"); time.sleep(2); return s
        except Exception as e:
            print("重試", n, u[-70:], str(e)[:70], flush=True); time.sleep(8 * (n + 1))
    return ""
strip = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()
g = lambda p, b: (re.search(p, b, re.S) or [0, ""])[1]
rows = []
def add(venue, y, m, d, title, artist="", time_="", price="", url="", kind=""):
    if title and int(d or 0): rows.append({"venue": venue, "date": f"{int(y)}-{int(m):02d}-{int(d):02d}", "title": strip(title), "artist": strip(artist), "time": strip(time_), "price": strip(price), "url": html.unescape(url), "kind": strip(kind)})

if "venues" in want:
    for y, m in months:
        n0 = len(rows)
        s = get(f"https://www.tokyo-dome.co.jp/dome/event?date={y}-{m:02d}")
        for b in s.split('m-link-event__item"')[1:]:
            d = re.search(r'dateText">(\d+)月(\d+)日', b)
            for c in b.split('m-link-event__contentItem')[1:]:
                if d and int(d[1]) == m: add("東京ドーム", y, m, d[2], g(r'titleText">(.*?)</span>', c), time_=g(r'event__time">(.*?)</span>', c), url=g(r'event__title" href="([^"]+)', c), kind=g(r'm-badge">(.*?)</span>', c))
        s = get(f"https://www.kyoceradome-osaka.jp/events/?yearId={y}&monthId={m}&cat=")
        for b in s.split('<section class="event-box')[1:]:
            d = re.search(r'id="event(\d+)-(\d+)-(\d+)"', b)
            if d: add("京セラドーム大阪", *d.groups(), g(r"<h2>(.*?)</h2>", b), g(r"<h1>(.*?)</h1>", b), g(r'<p class="date">(.*?)</p>', b), g(r'class="price">.*?<p>(.*?)</p>', b), g(r'<h2><a href="([^"]+)', b), g(r'category sp">(.*?)</span>', b))
        s = get(f"https://www.osaka-johall.com/event?ym={y}{m:02d}")
        for b in s.split('<li class="event-detail')[1:]:
            add("大阪城ホール", y, m, g(r'date-num">(\d+)', b), g(r'event-ttl">(.*?)</dt>', b), time_="".join(re.findall(r'd-txt">(.*?)</span>', b)[1:2]), url=g(r'event-ttl"><a href="([^"]+)', b), kind=strip(g(r'<li class="event-genre[^>]*>(.*?)</li>', b)))
        for pg in range(1, 6):
            s = get(f"https://www.nipponbudokan.or.jp/event/" + (f"page/{pg}/" if pg > 1 else "") + f"?event_y={y}&event_m={m}"); k = 0
            for b in s.split('<article class="ea_card">')[1:]:
                d = re.search(r'datetime="(\d+)-(\d+)-(\d+)"', b); k += 1
                if d: add("日本武道館", *d.groups(), g(r'class="ea_title">(.*?)</h2>', b), time_=g(r'class="ea_meta_row">(.*?)</p>', b), url=g(r'class="ea_title"><a href="([^"]+)', b), kind=g(r'class="label [a-z]+">(.*?)</span>', b))
            if not k or f"page/{pg + 1}/" not in s: break
        s = get(f"https://www.shopping-sumitomo-rd.com/tokyo_garden_theater/schedule/?date={y}-{m:02d}")
        for b in s.split('<li class="event_all')[1:]:
            add("東京ガーデンシアター", y, g(r'class="m">(\d+)', b) or m, g(r'class="d">(\d+)', b), g(r'class="title"[^>]*>(.*?)</div>', b), g(r'class="player"[^>]*>(.*?)</div>', b), url=g(r'<a href="([^"]+)', b), kind=g(r'class="tag">(.*?)</div>', b))
        s = get(f"https://www.yokohama-arena.co.jp/event/{y}{m:02d}?_format=json", True)
        try: db["yokohama_" + f"{y}{m:02d}"] = json.loads(s)
        except Exception: print("横浜", y, m, s[:80])
        print(y, m, len(rows) - n0, len(rows), flush=True)
    for i, p in enumerate(["", "next/", "two/", "three/", "last/"]):
        y, m = months[i]; s = get("https://ariake-arena.tokyo/event/" + p)
        for b in re.split(r"<li id=.?detail-\d+", s)[1:]:
            for d in re.findall(r"<span>(\d+)\.(\d+) [A-Z]{3}</span>", b): add("有明アリーナ", y, d[0], d[1], g(r'class="sub_title">(.*?)</p>', b), g(r'class="event_name">(.*?)</div>', b), g(r"公演時間</th>\s*<td>(.*?)</td>", b), g(r"料金</th>\s*<td>(.*?)</td>", b), g(r"<a href=([^ >\"]+)", b), "コンサート")
    s = get("https://www.m-messe.co.jp/event/")
    for b in s.split('<li class="eventInr')[1:]:
        ds = re.findall(r"(\d{4})\.(\d+)\.(\d+)", g(r'class="date">(.*?)</div>', b))
        if ds: add("幕張メッセ", *ds[0], g(r'class="eventTit">(.*?)</div>', b), url="https://www.m-messe.co.jp" + g(r'<a href="([^"]+)', b), kind=g(r'class="category">(.*?)</div>', b)); rows[-1]["end"] = "-".join(ds[-1])
    db["venues"] = rows; db["checked"] = today.isoformat(); OUT.write_text(json.dumps(db, ensure_ascii=False), encoding="utf-8")

if "ip" in want:
    urls = {}
    for cat, pages in (("cafe", 6), ("pop-up-store", 8), ("gengaten-tenjikai", 5), ("theme-park", 4), ("event", 5)):
        for pg in range(1, pages + 1):
            s = get(f"https://collabo-cafe.com/events/category/{cat}/" + (f"page/{pg}/" if pg > 1 else ""))
            for b in s.split("<article ")[1:]:
                u = g(r'<a href="(https://collabo-cafe\.com/events/[^"]+)"', b)
                if u: urls.setdefault(u, {"cat": cat, "cls": g(r'class="([^"]*)"', b), "t": strip(g(r'<h1[^>]*>(.*?)</h1>', b))})
        print(cat, len(urls), flush=True)
    done = {x["src"] for x in db["ip"]}
    for i, (u, v) in enumerate(urls.items()):
        if u in done: continue
        s = get(u)
        for j in re.findall(r'(?s)<script type="application/ld\+json"[^>]*>(.*?)</script>', s):
            try: o = json.loads(j)
            except Exception: continue
            for e in (o if isinstance(o, list) else o.get("@graph", [o])):
                if e.get("@type") == "Event": db["ip"].append({"src": u, "cat": v["cat"], "cls": v["cls"], "listTitle": v["t"], "name": e.get("name"), "start": e.get("startDate"), "end": e.get("endDate"), "loc": e.get("location"), "org": e.get("organizer"), "offers": e.get("offers")})
        if i % 20 == 0: print("IP", i, len(urls), len(db["ip"]), flush=True); OUT.write_text(json.dumps(db, ensure_ascii=False), encoding="utf-8")
    db["checked"] = today.isoformat(); OUT.write_text(json.dumps(db, ensure_ascii=False), encoding="utf-8")
print("完成", len(db["venues"]), len(db["ip"]))
