"""依日文名稱對 Wikidata，替既有地點補照片（P18）、座標與 QID。

對象：public/assets/city/*.json 全部、national.json 的文化財／體驗、general-places 以外的舊點
比對規則：Wikidata 日文標籤（或別名）完全相同，且
  - 地點已有座標：Wikidata 座標距離 ≤ 1.5 km
  - 地點沒有座標：Wikidata 座標落在該縣多邊形內（public/assets/prefectures.json）
輸出：research/geodata/wikidata-label-match-2026-12-22.json  {id: {qid, lat, lon, img}}，可續跑

用法：python -I -X utf8 scripts/data/match-wikidata-labels.py
"""
import json, math, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A = ROOT / "public" / "assets"
OUT = ROOT / "research" / "geodata" / "wikidata-label-match-2026-12-22.json"
UA = "JapanTravelAtlasBuild/1.0 (static travel guide data build; python-urllib)"
PREFS = ["北海道","青森","岩手","宮城","秋田","山形","福島","茨城","栃木","群馬","埼玉","千葉","東京","神奈川","新潟","富山","石川","福井","山梨","長野",
         "岐阜","靜岡","愛知","三重","滋賀","京都","大阪","兵庫","奈良","和歌山","鳥取","島根","岡山","廣島","山口","德島","香川","愛媛","高知","福岡",
         "佐賀","長崎","熊本","大分","宮崎","鹿兒島","沖繩"]
Q = """SELECT ?l ?i ?c ?img WHERE {{ VALUES ?l {{ {labels} }}
  {{ ?i rdfs:label ?l }} UNION {{ ?i skos:altLabel ?l }}
  ?i wdt:P17 wd:Q17; wdt:P625 ?c. OPTIONAL {{ ?i wdt:P18 ?img }} }}"""


def sparql(q):
    for a in range(5):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("retry", a, str(e)[:80], file=sys.stderr, flush=True); time.sleep(8 * (a + 1))
    return None


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def inside(pt, polys):
    y, x = pt
    for poly in polys:
        ring = poly[0]; c = False; j = len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i]; xj, yj = ring[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
                c = not c
            j = i
        if c:
            return True
    return False


def targets():
    out = []
    for f in sorted((A / "city").glob("*.json")):
        for p in json.load(open(f, encoding="utf-8")):
            if p.get("kind") != "event":
                out.append((p["id"], p.get("japanese") or p["title"], p["pref"], p.get("coords")))
    for p in json.load(open(A / "national.json", encoding="utf-8")):
        if p["k"] in ("heritage", "experience"):
            out.append((p["i"], p.get("j") or p["t"], p["p"], p.get("c")))
    return out


def main():
    st = json.load(open(OUT, encoding="utf-8")) if OUT.exists() else {"done": [], "match": {}}
    feats = json.load(open(A / "prefectures.json", encoding="utf-8"))["features"]
    shapes = {}
    for f in feats:
        i = f["properties"]["id"]
        g = f["geometry"]
        shapes[PREFS[int(i) - 1] if str(i).isdigit() else i] = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    ts = [t for t in targets() if t[0] not in st["done"]]
    print("待比對", len(ts), flush=True)
    for k in range(0, len(ts), 80):
        chunk = ts[k:k + 80]
        labels = sorted({re.sub(r"[\"\\\\]", "", t[1]) for t in chunk if t[1]})
        rows = sparql(Q.format(labels=" ".join('"%s"@ja' % l for l in labels)))
        if rows is None:
            print("skip chunk", k, flush=True); continue
        cand = {}
        for r in rows:
            if not r["c"]["value"].startswith("Point("):
                continue
            lon, lat = map(float, r["c"]["value"][6:-1].split(" ")[:2])
            cand.setdefault(r["l"]["value"], []).append({"qid": r["i"]["value"].rsplit("/", 1)[1], "lat": lat, "lon": lon,
                                                          "img": urllib.parse.unquote(r["img"]["value"].rsplit("/", 1)[1]) if r.get("img") else None})
        for pid, name, pref, coords in chunk:
            best = None
            for c in cand.get(name, []):
                if coords:
                    d = km(coords, (c["lat"], c["lon"]))
                    if d <= 1.5 and (best is None or d < best[0]):
                        best = (d, c)
                elif pref in shapes and inside((c["lat"], c["lon"]), shapes[pref]):
                    best = best or (0, c)
            if best:
                st["match"][pid] = best[1]
            st["done"].append(pid)
        if k % 800 == 0:
            print("進度", k + 80, "/", len(ts), "命中", len(st["match"]), flush=True)
            OUT.write_text(json.dumps(st, ensure_ascii=False), encoding="utf-8")
        time.sleep(1)
    OUT.write_text(json.dumps(st, ensure_ascii=False), encoding="utf-8")
    print("完成 命中", len(st["match"]), "有圖", sum(1 for v in st["match"].values() if v.get("img")), flush=True)


if __name__ == "__main__":
    main()
