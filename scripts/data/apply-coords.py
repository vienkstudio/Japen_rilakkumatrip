"""把補到的座標寫回前端資料（可重複執行；build-national.py 重跑後要再跑本檔）。

- research/geodata/heritage-coords.json（fetch-heritage-coords.py，日本遺產官方頁的地圖）→ national.json 構成文化財，精度 official
  只收離所在市町村中心 60 km 內、縮放 ≥ 13、同一座標不超過 20 筆的點，避免把故事總覽地圖當成單點位置。
- research/geodata/craft-coords.json（fetch-craft-coords.py）→ 傳統工藝品，座標與地址為「產地組合」，精度 union（只查到町名時為 area，前端標「附近位置」）
- 本檔 EVENTS → 拉拉熊活動會場
- 本檔 FIX → place-geocode.js（精選地點）

用法：python -I -X utf8 scripts/data/apply-coords.py
"""
import json, math, re, time, unicodedata, urllib.parse, urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A, G = ROOT / "public" / "assets", ROOT / "research" / "geodata"

# 查證日 2026-12-23：地理院地址檢索、OSM Nominatim、店家庫（Overture）
EVENTS = {"nt-48cc3adcba": [34.67936, 135.18469], "nt-0778c4fc19": [35.66181, 139.70065], "nt-56bc316ce3": [35.62776, 139.7735], "nt-003769fb19": [35.72876, 139.71616],
          "nt-f845320591": [35.67016, 139.70313], "nt-79708ce941": [35.67421, 139.76366], "nt-fd97b73239": [34.70327, 135.49624], "nt-7bc0ab6cf9": [33.58888, 130.41912], "nt-a0b0892349": [43.05875, 141.35613]}
FIX = {"other-regions-4": [32.788967, 130.688232, "address"], "culture-kyoto-shibori": [35.010128, 135.753701, "poi"], "culture-biman-spinning": [43.04628, 142.96283, "area"],
       "culture-tokyo-race": [35.663698, 139.485458, "poi"], "culture-asakusa-sumo": [35.714272, 139.793243, "address"], "culture-kabukiza": [35.669304, 139.767654, "address"],
       "culture-warasse": [40.829572, 140.735946, "poi"], "heritage-himeji": [34.839331, 134.69402, "poi"], "kyoto-kikunoi-honten": [35.000397, 135.781204, "address"],
       "kyoto-yudofu-sagano": [35.014476, 135.674512, "poi"], "niigata-nagaokakojimaya-tonomachi": [37.445587, 138.850098, "address"], "niigata-benkei-pierbandai": [37.92318, 139.06097, "poi"],
       "saitama-kura-lumine-omiya": [35.90694, 139.62486, "poi"], "hokkaido-ohiso-honten": [43.058247, 141.35846, "poi"], "hokkaido-jingisukanclub-nijo": [43.058247, 141.35846, "poi"],
       "hokkaido-otaru-masazushi-honten": [43.194111, 140.999603, "address"], "chichibu-hotspot": [35.998749, 139.083496, "address"], "chichibu-jibasan": [35.998589, 139.085617, "address"],
       "chichibu-michinoeki": [35.997332, 139.08847, "poi"], "uji-waterpipe": [34.900259, 135.800834, "poi"], "kyoto-hachijo-cafe": [34.980858, 135.761323, "poi"], "kyoto-tower-eupho": [34.987552, 135.759329, "poi"]}


def km(a, b):
    return 111.2 * math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0])))


def from_link(u):
    e = re.search(r"!1d[\d.]+!2d(-?[\d.]+)!3d(-?[\d.]+)", u)  # 內嵌地圖
    if e: return [round(float(e.group(2)), 6), round(float(e.group(1)), 6)]
    m = re.search(r"!3d(-?[\d.]+)!4d(-?[\d.]+)", u) or re.search(r"/@(-?[\d.]+),(-?[\d.]+)", u) or re.search(r"[?&](?:q|query|center)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)", u)
    return [round(float(m.group(1)), 6), round(float(m.group(2)), 6)] if m else None


def by_address(hc):
    """官方頁只給地址（maps?q=日本、〒…）的，用地理院查；快取 heritage-address.json。"""
    f = G / "heritage-address.json"
    d = json.load(open(f, encoding="utf-8")) if f.exists() else {}
    for k, v in hc.items():
        m = re.search(r"/maps\?q=([^&]+)", v.get("g", ""))
        if not m or k in d or from_link(v["g"]): continue
        q = unicodedata.normalize("NFKC", urllib.parse.unquote_plus(m.group(1))).replace("−", "-")
        q = re.sub(r"^日本[、,]|〒\d{3}-?\d{4}|\s", "", q)
        try: r = json.load(urllib.request.urlopen("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + urllib.parse.quote(q), timeout=25))
        except Exception: continue
        time.sleep(0.3)
        t = r[0]["properties"]["title"] if r else ""
        city = re.sub(r"(都|道|府|県).{1,4}?郡", r"\1", v.get("a", "").split(" ")[0])
        ok = r and city and t.startswith(city) and len(t) > len(city) + 1
        d[k] = {"q": q, "t": t, **({"c": [round(r[0]["geometry"]["coordinates"][1], 6), round(r[0]["geometry"]["coordinates"][0], 6)]} if ok else {})}
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    return d


def main():
    f = A / "national.json"
    nat = json.load(open(f, encoding="utf-8"))
    hc = json.load(open(G / "heritage-coords.json", encoding="utf-8"))
    cc = json.load(open(G / "craft-coords.json", encoding="utf-8")) if (G / "craft-coords.json").exists() else {}
    city = {k.split("|")[1] + "|" + k.split("|")[2].split("・")[0]: v for k, v in json.load(open(G / "national-geocode-2026-12-22.json", encoding="utf-8")).items() if v and v[2] == "area"}
    FIXP = {"静岡": "靜岡", "広島": "廣島", "徳島": "德島", "鹿児島": "鹿兒島", "沖縄": "沖繩"}
    city = {k.split("|")[0] + "|" + FIXP.get(k.split("|")[1], k.split("|")[1]): v for k, v in city.items()}
    got, ad = {}, by_address(hc)
    for k, v in hc.items():
        c = v.get("c") or (from_link(v["g"]) if "g" in v else None)
        if c and (v.get("z") or 16) >= 13: got[k] = c
    many = {c for c, n in Counter(map(tuple, got.values())).items() if n > 20}
    st = Counter()
    for p in nat:
        if p["k"] == "heritage":
            if p.pop("o", None) or p.get("r") == "official": p.pop("c", None); p.pop("r", None)
            if p.get("c"): st["文化財原有"] += 1; continue
            c = got.get(p.get("h", "")[2:].strip("/"))
            ar = (ad.get(p.get("h", "")[2:].strip("/")) or {}) if not c else {}
            c = c or ar.get("c")
            if not c: st["文化財無"] += 1; continue
            ref = city.get((p.get("j") or p["t"]) + "|" + p["p"])
            if tuple(c) in many: st["文化財共用點"] += 1; continue
            if not (24 < c[0] < 46 and 122 < c[1] < 146) or ref and km(ref, c) > 60: st["文化財太遠"] += 1; continue
            p["c"] = [round(c[0], 5), round(c[1], 5)]; p["r"] = "official" if not ar or re.search(r"番|号|丁目", ar["t"]) else "area"; p["o"] = 1; st["文化財補上"] += 1
        elif p["k"] == "craft":
            v = cc.get(p.get("h", "")[2:].strip("/")) or {}
            if v.get("a"): p["a"] = v["a"]; p["u"] = v["o"]
            if v.get("c"): p["c"] = v["c"]; p["r"] = "union" if re.search(r"番|号|丁目|\d", v.get("t", "")) else "area"; st["工藝補上"] += 1
            else: st["工藝無"] += 1
        elif p["i"] in EVENTS:
            p["c"] = EVENTS[p["i"]]; st["活動"] += 1
    f.write_text(json.dumps(nat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    g = A / "place-geocode.js"
    s = g.read_bytes().decode("utf-8")
    i, j = s.index("{", s.index("ATLAS_GEO_FIXES")), s.rindex("}") + 1
    d = json.loads(s[i:j]); d.update(FIX)
    g.write_bytes((s[:i] + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + s[j:]).encode("utf-8"))
    print(dict(st), "精選地點", len(FIX))


if __name__ == "__main__":
    main()
