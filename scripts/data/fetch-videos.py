"""從維基共享資源的影片分類抓日本實景影片清單（只存清單，不下載影片）。
輸出 research/geodata/details/videos.json：{檔名:{w,h,d,url,thumb,srcs,lic,licUrl,by,desc,cats}}
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
OUT = Path(__file__).resolve().parents[2] / "research/geodata/details/videos.json"
PREFS = "Hokkaido Aomori Iwate Miyagi Akita Yamagata Fukushima Ibaraki Tochigi Gunma Saitama Chiba Tokyo Kanagawa Niigata Toyama Ishikawa Fukui Yamanashi Nagano Gifu Shizuoka Aichi Mie Shiga Kyoto Osaka Hyogo Nara Wakayama Tottori Shimane Okayama Hiroshima Yamaguchi Tokushima Kagawa Ehime Kochi Fukuoka Saga Nagasaki Kumamoto Oita Miyazaki Kagoshima Okinawa".split()
ROOTS = ["Drone videos from Japan", "Aerial videos from Japan", "Time-lapse videos from Japan", "Time-lapse videos from Tokyo", "Videos of fireworks in Japan", "Videos of festivals in Japan", "Videos of Mount Fuji", "Videos from Tokyo", "Videos from Osaka", "Videos from Kyoto", "Videos from Hokkaido", "Videos from Okinawa"] + [f"Videos from {p} prefecture" for p in PREFS] + ["Videos from Japan"]
SKIP = re.compile(r"^Videos by |Abe\b|shogi|politic|election|news|speech|interview|military|navy|self-defense|war|earthquake|tsunami|anime|music|song|language|pronunciation|sumo|football|baseball|railway|train|locomotive|metro|bus |aircraft|airport|people|person|NHK|television|history|1[89]\d\d", re.I)

def api(**q):
    q = {"action": "query", "format": "json", "formatversion": 2, "maxlag": 5, **q}
    for n in range(12):
        try:
            r = urllib.request.Request("https://commons.wikimedia.org/w/api.php", urllib.parse.urlencode(q).encode(), headers={"User-Agent": "travel-atlas-data/1.0"})
            d = json.load(urllib.request.urlopen(r, timeout=60))
            if "error" not in d:
                time.sleep(2); return d
            if "too-busy" in d["error"].get("code", ""): print("搜尋忙碌，略過"); return {}
            print("重試", n, d["error"].get("code"), flush=True)
        except Exception as e:
            print("重試", n, str(e)[:80])
        time.sleep(min(120, 15 * (n + 1)))
    return {}

seen, files, queue = {"Videos of Shinzō Abe"}, {}, [(r, 0) for r in ROOTS]
while queue:
    c, depth = queue.pop(0)
    if c in seen: continue
    seen.add(c); cont = {}
    while True:
        d = api(list="categorymembers", cmtitle="Category:" + c, cmtype="file|subcat", cmlimit=500, **cont)
        for m in d.get("query", {}).get("categorymembers", []):
            t = m["title"].split(":", 1)[1]
            if m["ns"] == 14:
                if depth < 2 and re.search(r"video", t, re.I) and not SKIP.search(t): queue.append((t, depth + 1))
            elif re.search(r"\.(webm|ogv|mpg)$", t, re.I): files.setdefault(t, []).append(c)
        cont = {k: v for k, v in d.get("continue", {}).items()}
        if not cont: break
print("分類", len(seen), "影片", len(files))
# 全文搜尋補一輪
for s in [] if "--search" not in sys.argv else ["Japan drone", "Japan flyover", "Japan temple", "Japan shrine", "Japan festival", "Japan waterfall", "Japan castle", "Japan fireworks", "Japan autumn", "Japan cherry blossom", "Japan snow", "Kyoto", "Nara", "Tokyo", "Osaka", "Hokkaido", "Okinawa", "Nikko", "Hiroshima", "Kamakura", "Mount Fuji", "Shibuya", "Kanazawa", "Onsen", "Japan street food", "ramen", "sushi", "takoyaki", "日本 祭", "日本 ドローン", "神社", "滝", "桜", "紅葉", "花火大会", "水族館", "温泉", "城"]:
    for off in (0,):
        d = api(list="search", srnamespace=6, srlimit=50, sroffset=off, srsearch="filetype:video " + s)
        for m in d.get("query", {}).get("search", []): files.setdefault(m["title"].split(":", 1)[1], []).append("搜尋 " + s)
print("加搜尋", len(files))
out = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}      # 接著上次的查
names = [n for n in files if n not in out and not SKIP.search(n) and not re.search(r"NARA|openbeelden|駅|電車|鉄道|列車|line |station", n, re.I)]
print("要查", len(names), flush=True)
for i in range(0, len(names), 50):
    d = api(titles="|".join("File:" + n for n in names[i:i + 50]), prop="videoinfo|categories|coordinates", cllimit=500, clshow="!hidden",
            viprop="size|url|extmetadata|derivatives|mime", viurlwidth=960, viextmetadatafilter="LicenseShortName|Artist|LicenseUrl|ImageDescription")
    for p in d.get("query", {}).get("pages", []):
        v = (p.get("videoinfo") or [{}])[0]
        if not v.get("url"): continue
        m = {k: re.sub(r"<[^>]+>", "", str(x.get("value", ""))).strip() for k, x in v.get("extmetadata", {}).items()}
        out[p["title"].split(":", 1)[1]] = {"w": v.get("width"), "h": v.get("height"), "d": round(v.get("duration") or 0, 1), "url": v["url"], "page": v.get("descriptionurl"), "thumb": v.get("thumburl"),
            "srcs": [x["src"] for x in v.get("derivatives", [])], "lic": m.get("LicenseShortName", ""), "licUrl": m.get("LicenseUrl", ""), "by": m.get("Artist", "")[:120], "desc": m.get("ImageDescription", "")[:400],
            "cats": [c["title"].split(":", 1)[1] for c in p.get("categories", [])], "c": [[c["lat"], c["lon"]] for c in p.get("coordinates", [])][:1], "from": files.get(p["title"].split(":", 1)[1], [])[:4]}
    if i % 500 == 0: print("進度", i, flush=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
print("完成", len(out))
