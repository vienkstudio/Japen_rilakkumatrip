"""篩選與排序用的精簡欄位（全國一次載入，不必等各縣詳細檔）。

輸出
- public/assets/facets.json：{"m":[市區名],"r":{地點id:[市區序號+1, 文化財級別位元, 年代, 旗標]}}
  文化財級別（第 n 級＝位元 n-1，可同時多級）1 世界遺產 2 國寶・特別史跡名勝 3 重要文化財 4 史跡・名勝・天然記念物 5 國登錄文化財 6 縣市指定
  旗標 1 免費 2 需購票 4 有開放時間 8 輪椅可通行
- public/assets/stations.json：[[站名, 緯度, 經度, 線名]]（國土交通省 N02，由 rails/*.json 彙整）

市區：以店家資料（Overture）約 51 萬筆「地址＋座標」投票，取最近的同縣店家所在市區；超過 6 公里不判定。
在 build-details／apply-coords／build-shops 之後重跑：python -I -X utf8 scripts/data/build-facets.py
"""
import ctypes, glob, json, math, re, subprocess
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PUB = ROOT / "public/assets"
read = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))


def trad(s):
    fixed = s.translate(str.maketrans("沢浜広区斎斉国学桜辺竜鉄宝円渋浅蔵黒塩寿焼鶏徳静県恵栄豊滝仏総応当会内売単弥万姫稲温関縄駅気鴎戸条来両壱滝瀬郷桧薬岳島峡亀頼兎緑満芦栃逗嶋曽",
                                     "澤濱廣區齋齊國學櫻邊龍鐵寶圓澀淺藏黑鹽壽燒雞德靜縣惠榮豐瀧佛總應當會內賣單彌萬姬稻溫關繩驛氣鷗戶條來兩壹瀧瀨鄉檜藥岳島峽龜賴兔綠滿蘆栃逗嶋曾"))
    n = ctypes.windll.kernel32.LCMapStringEx("zh-TW", 0x04000000, fixed, len(fixed), None, 0, None, None, 0)
    buf = ctypes.create_unicode_buffer(n)
    ctypes.windll.kernel32.LCMapStringEx("zh-TW", 0x04000000, fixed, len(fixed), buf, n, None, None, 0)
    return buf.value[:n].replace("巖", "岩").replace("さいたま市", "埼玉市")


MUNI = re.compile(r"^(?:[^\d\s,]{1,5}?郡)?((?:四日市市|廿日市市|市川市|市原市|野々市市|余市町|.{1,7}?市(?:.{1,4}?区)?)|.{1,4}?区|.{1,6}?[町村])")
DESIGNATED = set("札幌 仙台 さいたま 千葉 横浜 川崎 相模原 新潟 静岡 浜松 名古屋 京都 大阪 堺 神戸 岡山 広島 北九州 福岡 熊本".split())


def muni(addr):
    a = re.sub(r"^〒?[\d-]*\s*", "", addr or "")
    a = re.sub(r"^(北海道|東京都|京都府|大阪府|.{2,3}県)", "", a)
    m = MUNI.match(a)
    if not m:
        return ""
    v = m.group(1)
    c = re.match(r"(.+?)市(.+区)$", v)
    return v if not c or c.group(1) in DESIGNATED else c.group(1) + "市"


def tier(text):
    t = text or ""
    if re.search(r"世界(遺産|遺產)", t):
        return 1
    if re.search(r"未指定", t) or not t:
        return 0
    local = re.search(r"(県|市|町|村|都|府|道|区)(指定|史跡|名勝|有形|無形|重文|天然|重要|民俗|登録|宝|文化財)", t.replace("重要", "重要"))
    nation = re.search(r"国|國|日本", t)
    if re.search(r"国宝|國寶|特別史跡|特別名勝|特別天然", t):
        return 2
    if local and not nation:
        return 6
    if re.search(r"登録|登錄|登入", t):
        return 5
    if re.search(r"重文|重要文化|重伝建|重要伝統|重要傳統|重要無形|重要有形|重要美術", t):
        return 3
    if re.search(r"史跡|史蹟|古蹟|名勝|天然記念|無形|有形|ラムサール|拉姆薩爾", t):
        return 4
    return 6 if local else 0


def year(x):
    for k, v in x:
        if k in ("創建", "成立・開幕"):
            m = re.match(r"^(\d+) (年代|世紀|年)", v)
            if m:
                n = int(m.group(1))
                return (n - 1) * 100 + 50 if m.group(2) == "世紀" else n
    return 0


def fee(v):
    t = v or ""
    if re.search(r"有料|\d\s*[円圓]|[¥￥]\s*\d|需購票|日圓", t):
        return 2
    return 1 if re.search(r"無料|免費|拝観自由|参拝自由", t) else 0


def main():
    prefs = {f["properties"]["id"]: None for f in read(PUB / "prefectures.json")["features"]}
    code = ("import('./scripts/data/load-catalog.mjs').then(m=>{const c=m.loadCatalog();const C=c.ATLAS_CATALOG;"
            "process.stdout.write(JSON.stringify({prefs:c.ATLAS.prefs.map(p=>[p.id,p.name]),places:C.places.map(p=>({i:p.id,p:p.pref,c:p.coords,a:p.address,f:p.price,h:p.hours}))}))})")
    cur = json.loads(subprocess.run(["node", "-e", code], cwd=ROOT, capture_output=True, encoding="utf-8", check=True).stdout)
    pid = {name: i for i, name in cur["prefs"]}
    rows = {}

    def add(i, pref, c, a="", ar="", g="", f="", h=""):
        rows.setdefault(i, {"p": pref, "c": c, "a": a, "ar": ar, "g": g, "f": f, "h": h})

    for p in cur["places"]:
        a = p.get("a")
        add(p["i"], p["p"], p.get("c"), a if isinstance(a, str) else "", f=str(p.get("f") or ""), h=str(p.get("h") or ""))
    text = (PUB / "general-places.js").read_text(encoding="utf-8")
    dec = json.JSONDecoder()
    for m in re.finditer(r"window\.\w+=(?=\[\{)", text):
        for p in dec.raw_decode(text, m.end())[0]:
            if isinstance(p, dict) and "id" in p:
                add(p["id"], p.get("pref"), p.get("coords"), p.get("address") or "", h=p.get("hours") or "", f=str(p.get("price") or ""))
    for f in glob.glob(str(PUB / "city/*.json")):
        for p in read(f):
            add(p["id"], p["pref"], p.get("coords"), p.get("address") or "", h="" if p.get("hours") in ("-", None) else p["hours"], f=str(p.get("price") or ""))
    x = read(PUB / "extra.json")
    for p in x["places"]:
        add(p["i"], p["p"], p.get("c"))
    for i, e in x["patch"].items():
        if e.get("c") and i in rows and not rows[i]["c"]:
            rows[i]["c"] = e["c"]
    for p in read(PUB / "national.json"):
        add(p["i"], p["p"], p.get("c"), p.get("a") or "", p.get("ar") or "", p.get("g") or "")

    grid, seen = defaultdict(list), set()
    for f in glob.glob(str(PUB / "shops/*/*.json")):
        k = int(Path(f).parent.name)
        for r in read(f):
            if (r[1], r[2]) in seen:
                continue
            seen.add((r[1], r[2]))
            v = muni(r[3])
            if v:
                grid[(k, int(r[1] * 20), int(r[2] * 20))].append((r[1], r[2], v))
    known = Counter((k[0], v[2]) for k, vs in grid.items() for v in vs)

    def near(k, c):
        y, z, out = int(c[0] * 20), int(c[1] * 20), []
        for ring in range(3):
            for a in range(y - ring, y + ring + 1):
                for b in range(z - ring, z + ring + 1):
                    if max(abs(a - y), abs(b - z)) == ring:
                        out += [(111.2 * math.hypot(s[0] - c[0], (s[1] - c[1]) * math.cos(math.radians(c[0]))), s[2]) for s in grid.get((k, a, b), ()) if known[(k, s[2])] >= 4]
            if ring and len(out) >= 5:
                break
        out = [o for o in sorted(out)[:7] if o[0] <= 6]
        return Counter(v for _, v in out).most_common(1)[0][0] if out else ""

    det = {}
    for f in glob.glob(str(PUB / "details/*.json")):
        det.update(read(f))
    names, index, out, stat = [], {}, {}, Counter()
    for i, r in rows.items():
        d, k = det.get(i, {}), pid.get(r["p"])
        v = muni(r["ar"]) if r["ar"] and len(re.findall("[市区町村]", r["ar"])) == 1 else ""
        own = muni(r["a"])
        if k and own and known[(k, own)] >= 4:
            v = own
        if k and r["c"] and (not v or v[:-1] in DESIGNATED):
            v = near(k, r["c"]) or v
        if v:
            z = trad(v)
            if z not in index:
                index[z] = len(names)
                names.append(z)
        t = sum(1 << (n - 1) for n in {n for n in [tier(b) for b in (d.get("b") or [])] + [tier(q) for a, w in d.get("x", []) if a in ("指定", "文化財指定") for q in w.split("、")] + [tier(r["g"])] if n})
        price = fee(r["f"]) or fee(d.get("f"))
        flag = price | (4 if r["h"] or d.get("h") else 0) | (8 if d.get("a11y", "").startswith("輪椅") else 0)
        row = [index[trad(v)] + 1 if v else 0, t, year(d.get("x", [])), flag]
        stat.update(市區=bool(v), 文化財=bool(t), 年代=bool(row[2]), 免費=price == 1, 購票=price == 2, 時間=bool(flag & 4), 輪椅=bool(flag & 8))
        while row and not row[-1]:
            row.pop()
        if row:
            out[i] = row
    (PUB / "facets.json").write_text(json.dumps({"m": names, "r": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    st = {}
    for f in glob.glob(str(PUB / "rails/*.json")):
        for n, op, c, lines in read(f).get("s", []):
            st.setdefault((n, round(c[0], 3), round(c[1], 3)), [n, round(c[0], 5), round(c[1], 5), set()])[3].update(lines)
    (PUB / "stations.json").write_text(json.dumps([[a, b, c, "、".join(sorted(d))] for a, b, c, d in st.values()], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tiers = Counter(n + 1 for r in out.values() if len(r) > 1 for n in range(6) if r[1] >> n & 1)
    print(len(rows), "地點", {k: v for k, v in stat.items()}, "級別", dict(sorted(tiers.items())), "市區名", len(names), "車站", len(st))
    print({k: (PUB / k).stat().st_size // 1024 for k in ("facets.json", "stations.json")}, "KB")


if __name__ == "__main__":
    main()
