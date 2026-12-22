"""各都道府縣景點擴充（Wikidata，CC0）＋ Wikimedia Commons 照片授權。

1. 取 47 都道府縣的 Wikidata 項目
2. 每縣查觀光類型（寺社、城、博物館、公園、自然、溫泉、展望、遺跡…），依語言版本數排序取前 N 筆，含座標、圖片(P18)、官網(P856)
3. 補標籤（ja／zh-tw／zh-hant／zh／en）與繁中描述
4. 另把既有 general-places 的 QID 也查 P18
5. 查 Commons 圖片作者與授權（extmetadata）
輸出：research/geodata/wikidata-prefs-2026-12-22.json（可中斷續跑，階段結果存在同檔）

用法：python -I -X utf8 scripts/data/fetch-wikidata-prefs.py
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "research" / "geodata" / "wikidata-prefs-2026-12-22.json"
UA = "JapanTravelAtlasBuild/1.0 (static travel guide data build; python-urllib)"
PER_PREF = 260

TYPES = {
    "Q845945": "temple", "Q5393308": "temple", "Q44539": "temple", "Q199451": "temple",
    "Q92026": "castle", "Q23413": "castle", "Q109607": "heritage", "Q839954": "heritage", "Q15243209": "sight",
    "Q33506": "museum", "Q207694": "museum", "Q1007870": "museum",
    "Q22698": "park", "Q46169": "park", "Q1107656": "park", "Q167346": "park",
    "Q43501": "zoo", "Q2281788": "zoo", "Q194195": "themepark", "Q2416723": "themepark",
    "Q177380": "onsen", "Q34038": "nature", "Q8502": "nature", "Q23397": "nature", "Q40080": "nature", "Q35509": "nature",
    "Q39816": "nature", "Q150784": "nature", "Q185113": "nature", "Q23442": "nature", "Q130003": "nature",
    "Q570116": "sight", "Q1440300": "viewpoint", "Q12518": "sight", "Q12280": "sight", "Q4989906": "sight", "Q24354": "sight",
    "Q37654": "market", "Q11315": "shopping",
}
PREFS_Q = """SELECT ?p ?l WHERE { ?p wdt:P31 wd:Q50337; rdfs:label ?l. FILTER(LANG(?l)="ja") }"""
Q = """SELECT ?i ?t ?coord ?links ?img ?site WHERE {{
  VALUES ?t {{ {types} }}
  ?i wdt:P31 ?t; wdt:P131* wd:{pref}; wdt:P625 ?coord; wikibase:sitelinks ?links.
  FILTER(?links >= 2)
  OPTIONAL {{ ?i wdt:P18 ?img }} OPTIONAL {{ ?i wdt:P856 ?site }}
}} ORDER BY DESC(?links) LIMIT {lim}"""
L = """SELECT ?i ?l (LANG(?l) AS ?lang) WHERE {{ VALUES ?i {{ {ids} }} ?i rdfs:label ?l FILTER(LANG(?l) IN ("ja","zh-tw","zh-hant","zh","en")) }}"""
D = """SELECT ?i ?d WHERE {{ VALUES ?i {{ {ids} }} ?i schema:description ?d FILTER(LANG(?d)="zh-hant" || LANG(?d)="zh-tw" || LANG(?d)="zh") }}"""
IMG = """SELECT ?i ?img WHERE {{ VALUES ?i {{ {ids} }} ?i wdt:P18 ?img }}"""


def get(url, data=None):
    for a in range(5):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.load(r)
        except Exception as e:
            print("retry", a, str(e)[:80], file=sys.stderr, flush=True); time.sleep(6 * (a + 1))
    return None


def sparql(q):
    j = get("https://query.wikidata.org/sparql", urllib.parse.urlencode({"query": q, "format": "json"}).encode())
    return j["results"]["bindings"] if j else None


def qid(v):
    return v.rsplit("/", 1)[1]


def save(st):
    OUT.write_text(json.dumps(st, ensure_ascii=False), encoding="utf-8")


def main():
    st = json.load(open(OUT, encoding="utf-8")) if OUT.exists() else {"prefs": {}, "done": [], "items": {}, "commons": {}}
    if not st["prefs"]:
        for r in sparql(PREFS_Q) or []:
            st["prefs"][r["l"]["value"]] = qid(r["p"]["value"])
        print("prefs", len(st["prefs"]), flush=True); save(st)
    types = " ".join("wd:" + t for t in TYPES)
    for name, pq in st["prefs"].items():
        if name in st["done"]:
            continue
        rows = sparql(Q.format(types=types, pref=pq, lim=PER_PREF))
        if rows is None:
            print("skip", name, flush=True); continue
        for r in rows:
            i = qid(r["i"]["value"])
            if not r["coord"]["value"].startswith("Point("):
                continue
            lon, lat = r["coord"]["value"][6:-1].split(" ")[:2]
            it = st["items"].setdefault(i, {"qid": i, "pref_ja": name, "kind": TYPES[qid(r["t"]["value"])], "lat": round(float(lat), 6), "lon": round(float(lon), 6),
                                            "links": int(r["links"]["value"])})
            if r.get("img"):
                it["img"] = urllib.parse.unquote(r["img"]["value"].rsplit("/", 1)[1])
            if r.get("site"):
                it["site"] = r["site"]["value"]
        st["done"].append(name)
        print(name, len(rows), "total", len(st["items"]), flush=True); save(st); time.sleep(1.5)
    # 標籤與描述
    need = [i for i, it in st["items"].items() if "labels" not in it]
    for k in range(0, len(need), 120):
        ids = " ".join("wd:" + i for i in need[k:k + 120])
        for r in sparql(L.format(ids=ids)) or []:
            st["items"][qid(r["i"]["value"])].setdefault("labels", {})[r["lang"]["value"]] = r["l"]["value"]
        for r in sparql(D.format(ids=ids)) or []:
            st["items"][qid(r["i"]["value"])]["desc"] = r["d"]["value"]
        for i in need[k:k + 120]:
            st["items"][i].setdefault("labels", {})
        print("labels", k + 120, "/", len(need), flush=True); save(st); time.sleep(1)
    # 既有一般景點的圖片
    gp = (ROOT / "public" / "assets" / "general-places.js").read_text(encoding="utf-8")
    old = sorted(set(re.findall(r'"id":"wd-(Q\d+)"', gp)) - set(st.get("oldimg_done", [])))
    st.setdefault("oldimg", {})
    for k in range(0, len(old), 150):
        for r in sparql(IMG.format(ids=" ".join("wd:" + i for i in old[k:k + 150]))) or []:
            st["oldimg"][qid(r["i"]["value"])] = urllib.parse.unquote(r["img"]["value"].rsplit("/", 1)[1])
        st.setdefault("oldimg_done", []).extend(old[k:k + 150])
        print("oldimg", k + 150, "/", len(old), flush=True); save(st); time.sleep(1)
    # Commons 授權
    lm = OUT.parent / "wikidata-label-match-2026-12-22.json"
    lmf = {m["img"] for m in json.load(open(lm, encoding="utf-8"))["match"].values() if m.get("img")} if lm.exists() else set()
    files = sorted({it["img"] for it in st["items"].values() if it.get("img")} | set(st["oldimg"].values()) | lmf)
    files = [f for f in files if f not in st["commons"]]
    for k in range(0, len(files), 50):
        titles = "|".join("File:" + f for f in files[k:k + 50])
        j = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "format": "json", "prop": "imageinfo", "iiprop": "extmetadata|url", "iiurlwidth": 640, "titles": titles}))
        pages = (j or {}).get("query", {}).get("pages", {})
        norm = {n["to"]: n["from"] for n in (j or {}).get("query", {}).get("normalized", [])}
        for p in pages.values():
            t = norm.get(p.get("title"), p.get("title", ""))
            name = t[5:] if t.startswith("File:") else t
            ii = (p.get("imageinfo") or [{}])[0]
            m = ii.get("extmetadata", {})
            val = lambda k: re.sub(r"<[^>]+>", "", (m.get(k) or {}).get("value", "")).strip()
            st["commons"][name] = {"thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"), "author": val("Artist")[:80],
                                   "license": val("LicenseShortName"), "licenseUrl": val("LicenseUrl")}
        for f in files[k:k + 50]:
            st["commons"].setdefault(f, None)
        if k % 500 == 0:
            print("commons", k + 50, "/", len(files), flush=True); save(st)
        time.sleep(0.5)
    save(st)
    print("完成 items", len(st["items"]), "有圖", sum(1 for x in st["items"].values() if x.get("img")), "舊點補圖", len(st["oldimg"]), "commons", len(st["commons"]), flush=True)


if __name__ == "__main__":
    main()
