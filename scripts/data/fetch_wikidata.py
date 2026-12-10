"""從 Wikidata（CC0）抓日本主要景點：每種類型分開查，依維基語言版本數排序。輸出 JSON 到 argv[1]。"""
import json, sys, time, urllib.parse, urllib.request
TYPES = {
 "Q845945":"temple","Q5393308":"temple","Q160742":"temple","Q44539":"temple","Q697295":"temple",
 "Q92026":"castle","Q23413":"castle",
 "Q33506":"museum","Q207694":"museum","Q2772772":"museum",
 "Q194195":"themepark","Q2416723":"themepark","Q43501":"zoo","Q2281788":"zoo",
 "Q1107656":"garden","Q22698":"park","Q46169":"park","Q16970":"temple",
 "Q570116":"sight","Q12518":"sight","Q11303":"sight","Q2977":"temple","Q12280":"sight","Q1440300":"sight","Q4989906":"sight",
 "Q8502":"nature","Q34038":"nature","Q23397":"nature","Q35509":"nature","Q40080":"nature","Q133056":"nature","Q39816":"nature",
 "Q11315":"shopping","Q31374404":"shopping","Q1021645":"sight","Q55488":"station","Q1076486":"sight","Q177380":"onsen",
 "Q1248784":"sight","Q24354":"sight","Q153562":"sight","Q3914":"sight","Q15243209":"sight",
}
Q = """SELECT ?i ?coord ?links WHERE {{ ?i wdt:P31 wd:{t}; wdt:P17 wd:Q17; wdt:P625 ?coord; wikibase:sitelinks ?links. FILTER(?links >= {m}) }}"""
L = """SELECT ?i ?l (LANG(?l) AS ?lang) WHERE {{ VALUES ?i {{ {ids} }} ?i rdfs:label ?l FILTER(LANG(?l) IN ("ja","zh-tw","zh-hant","zh","en")) }}"""
D = """SELECT ?i ?d WHERE {{ VALUES ?i {{ {ids} }} ?i schema:description ?d FILTER(LANG(?d)="zh-hant" || LANG(?d)="zh-tw") }}"""
UA = "JapanTravelAtlasBuild/1.0 (static travel guide data build; python-urllib)"
def run(q):
    for a in range(4):
        try:
            u = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"})
            r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=90)
            return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("retry", a, e, file=sys.stderr); time.sleep(8 * (a + 1))
    return []
items = {}
for t, kind in TYPES.items():
    m = 6 if kind in ("temple", "castle", "garden", "themepark", "onsen", "zoo") else 9
    rows = run(Q.format(t=t, m=m))
    print(t, kind, len(rows), file=sys.stderr)
    for r in rows:
        qid = r["i"]["value"].rsplit("/", 1)[1]
        lon, lat = r["coord"]["value"][6:-1].split(" ")
        n = int(r["links"]["value"])
        if qid not in items or items[qid]["links"] < n:
            items[qid] = {"qid": qid, "kind": items.get(qid, {}).get("kind", kind), "lat": float(lat), "lon": float(lon), "links": n}
    time.sleep(1.5)
ids = list(items)
for k in range(0, len(ids), 150):
    chunk = " ".join("wd:" + i for i in ids[k:k+150])
    for r in run(L.format(ids=chunk)):
        qid = r["i"]["value"].rsplit("/", 1)[1]; items[qid].setdefault("labels", {})[r["lang"]["value"]] = r["l"]["value"]
    for r in run(D.format(ids=chunk)):
        qid = r["i"]["value"].rsplit("/", 1)[1]; items[qid]["desc"] = r["d"]["value"]
    time.sleep(1.5)
json.dump(sorted(items.values(), key=lambda x: -x["links"]), open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("total", len(items), file=sys.stderr)
