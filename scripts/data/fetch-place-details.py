"""替有 Wikidata QID 的地點抓詳細內容：維基百科導言、Wikidata 結構化欄位、OpenStreetMap 營業時間。

階段（可中斷續跑，全部存在 research/geodata/details/）：
  entities.json  QID → {wiki: {zh, ja, en}, 欄位}          Wikidata wbgetentities（CC0）
  labels.json    欄位引用到的 QID → 繁中／日文名稱           Wikidata（CC0）
  extracts.json  "zh|標題"／"ja|標題" → 導言純文字            維基百科 TextExtracts（CC BY-SA 4.0，前端附出處連結）
  osm.json       有營業時間、收費、電話、無障礙標籤的日本點位    OpenStreetMap Overpass（ODbL）

用法：python -I -X utf8 scripts/data/fetch-place-details.py        （維基部分，約 40 分鐘）
      python -I -X utf8 scripts/data/fetch-place-details.py extracts（只補維基百科導言；Wikidata 回 429 時用）
      python -I -X utf8 scripts/data/fetch-place-details.py osm    （OpenStreetMap 部分）
"""
import gzip, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A = ROOT / "public" / "assets"
DIR = ROOT / "research" / "geodata" / "details"
UA = "JapanTravelAtlasBuild/1.0 (static travel guide data build; python-urllib)"
ITEM = {"P131": "area", "P31": "type", "P1435": "designation", "P149": "style", "P140": "religion", "P825": "deity", "P84": "architect",
        "P197": "station", "P81": "line", "P206": "water", "P112": "founder", "P361": "partof"}
QTY = {"P2044": "elev", "P2048": "height", "P2046": "area_size", "P1174": "visitors", "P2043": "length", "P4511": "depth"}
TIME = {"P571": "built", "P1619": "opened", "P3999": "closed_on", "P576": "gone"}
TEXT = {"P1329": "phone", "P856": "site", "P281": "zip", "P6375": "street", "P2002": "x", "P2003": "ig"}


PACE = 1.5          # 維基系列 API：每次請求至少間隔秒數；遇 429 依 Retry-After 再加長
last = [0.0]


def get(url, data=None, timeout=90):
    for a in range(9):
        if "wiki" in url:
            time.sleep(max(0, last[0] + PACE - time.time())); last[0] = time.time()
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": "application/json", "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                b = r.read()
                return json.loads(gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b)
        except urllib.error.HTTPError as e:
            wait = max(int(e.headers.get("Retry-After") or 0), 10) * (a + 1)
            print("retry", a, e.code, "等", wait, file=sys.stderr, flush=True); time.sleep(wait)
        except Exception as e:
            print("retry", a, str(e)[:80], file=sys.stderr, flush=True); time.sleep(5 * (a + 1))
    return None


def load(n, d):
    p = DIR / n
    return json.load(open(p, encoding="utf-8")) if p.exists() else d


def save(n, d):
    (DIR / n).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def qids():
    x = json.load(open(A / "extra.json", encoding="utf-8"))
    s = {p["i"][3:] for p in x["places"]} | {v["q"] for v in x["patch"].values() if v.get("q")}
    s |= set(re.findall(r'"id":"wd-(Q\d+)"', (A / "general-places.js").read_text(encoding="utf-8")))
    return sorted(s)


def claims(e):
    out = {}
    def vals(p):
        cs = [c for c in e.get("claims", {}).get(p, []) if c.get("rank") != "deprecated" and c["mainsnak"].get("snaktype") == "value"]
        best = [c for c in cs if c["rank"] == "preferred"] or cs
        # 有結束時間的舊值不用
        return [c["mainsnak"]["datavalue"]["value"] for c in best if "P582" not in c.get("qualifiers", {})]
    for p, k in ITEM.items():
        v = [x["id"] for x in vals(p) if isinstance(x, dict) and "id" in x]
        if v: out[k] = v[:4]
    for p, k in QTY.items():
        v = vals(p)
        if v: out[k] = [v[-1]["amount"].lstrip("+"), v[-1]["unit"].rsplit("/", 1)[-1]]
    for p, k in TIME.items():
        v = vals(p)
        if v: out[k] = [v[0]["time"], v[0]["precision"]]
    for p, k in TEXT.items():
        v = vals(p)
        if v: out[k] = v[0]["text"] if isinstance(v[0], dict) else v[0]
    return out


def osm():
    if not (DIR / "osm.json").exists():
        rows = {}
        head = '[out:json][timeout:300];area["ISO3166-1"="JP"][admin_level=2]->.a;'
        for q in ('nwr(area.a)["wikidata"]["opening_hours"];', 'nwr(area.a)["wikidata"]["tourism"];',
                  'nwr(area.a)["tourism"~"^(museum|gallery|attraction|zoo|aquarium|theme_park|viewpoint)$"]["opening_hours"];',
                  'nwr(area.a)["historic"]["opening_hours"];', 'nwr(area.a)["amenity"="place_of_worship"]["opening_hours"];',
                  'nwr(area.a)["leisure"~"^(park|garden)$"]["opening_hours"];', 'nwr(area.a)["amenity"="public_bath"]["opening_hours"];'):
            j = get("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": head + "(" + q + ");out tags center;"}).encode(), 330)
            for e in (j or {}).get("elements", []):
                t = e.get("tags", {})
                keep = {k: t[k] for k in ("name", "name:ja", "name:zh", "wikidata", "opening_hours", "fee", "charge", "phone", "contact:phone", "website",
                                          "contact:website", "wheelchair", "toilets", "tourism", "historic", "amenity", "leisure") if k in t}
                c = e.get("center") or e
                if "lat" in c: rows[e["type"][0] + str(e["id"])] = {**keep, "c": [round(c["lat"], 5), round(c["lon"], 5)]}
            print("osm", q[:60], len(rows), flush=True); time.sleep(8)
        if rows: save("osm.json", rows)


def main():
    DIR.mkdir(parents=True, exist_ok=True)
    if "osm" in sys.argv:
        return osm()
    ent = load("entities.json", {})
    need = [q for q in qids() if q not in ent]
    print("entities 待抓", len(need), flush=True)
    if "extracts" in sys.argv: need = []
    for k in range(0, len(need), 50):
        ch = need[k:k + 50]
        j = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(ch),
                "props": "sitelinks|claims|descriptions", "sitefilter": "zhwiki|jawiki|enwiki", "languages": "zh-tw|zh-hant|zh|ja"}))
        for q, e in (j or {}).get("entities", {}).items():
            sl = e.get("sitelinks", {})
            ent[q] = {"wiki": {s[:2]: sl[s]["title"] for s in ("zhwiki", "jawiki", "enwiki") if s in sl}, **claims(e)}
        if k % 1000 == 0:
            print("entities", k + 50, "/", len(need), flush=True); save("entities.json", ent)
    save("entities.json", ent)

    lab = load("labels.json", {})
    # 「extracts」：Wikidata 被限流時跳過欄位名稱，只抓維基百科導言
    refs = set() if "extracts" in sys.argv else {q for e in ent.values() for k in ITEM.values() for q in e.get(k, [])} | {e[k][1] for e in ent.values() for k in QTY.values() if k in e}
    need = sorted(q for q in refs if q.startswith("Q") and q not in lab)
    for k in range(0, len(need), 50):
        j = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(need[k:k + 50]),
                "props": "labels", "languages": "zh-tw|zh-hant|zh-hk|zh|ja|en"}))
        for q, e in (j or {}).get("entities", {}).items():
            L = e.get("labels", {})
            lab[q] = {a: L[a]["value"] for a in ("zh-tw", "zh-hant", "zh-hk", "zh", "ja", "en") if a in L}
    if refs: save("labels.json", lab)
    print("labels", len(lab), flush=True)

    ext = load("extracts.json", {})
    for lang in ("zh", "ja"):
        # 沒有中文條目才用日文導言
        titles = sorted({e["wiki"][lang] for e in ent.values() if lang in e["wiki"] and (lang == "zh" or "zh" not in e["wiki"])})
        titles = [t for t in titles if lang + "|" + t not in ext]
        print("extracts", lang, len(titles), flush=True)
        for k in range(0, len(titles), 20):
            q = {"action": "query", "format": "json", "formatversion": 2, "prop": "extracts", "exintro": 1, "explaintext": 1, "exlimit": 20, "exchars": 700,
                 "titles": "|".join(titles[k:k + 20])}
            if lang == "zh": q["variant"] = "zh-tw"
            j = get("https://" + lang + ".wikipedia.org/w/api.php?" + urllib.parse.urlencode(q)) or {}
            for p in j.get("query", {}).get("pages", []):
                ext[lang + "|" + p["title"]] = p.get("extract", "")
            if k % 600 == 0:
                print("extracts", lang, k + 20, "/", len(titles), flush=True); save("extracts.json", ext)
        save("extracts.json", ext); print("extracts", len(ext), flush=True)

    print("完成", len(ent), len(lab), len(ext), flush=True)


if __name__ == "__main__":
    main()
