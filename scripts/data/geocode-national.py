"""全國主題資料補座標（國土地理院 AddressSearch）。

讀 12/16 研究檔 geo.json，對沒有座標的 手作與參觀／文化體驗／認證店線索／拉拉熊店／構成文化財／花火 查座標：
1. 先查名稱（或 loc 地址），結果的 addressCode 前兩碼須與該筆都道府縣相符 → precision "poi"/"address"
2. 名稱查不到時查「縣＋市町村」→ precision "area"
結果快取在 research/geodata/national-geocode-2026-12-22.json，可中斷續跑。

用法：python -I -X utf8 scripts/data/geocode-national.py <geo.json>
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "research" / "geodata" / "national-geocode-2026-12-22.json"
UA = "JapanTravelAtlasBuild/1.0 (static travel guide data build)"
CATS = {"手作與參觀", "文化體驗", "認證店線索", "拉拉熊店", "構成文化財", "花火"}

PREFS = ["北海道","青森","岩手","宮城","秋田","山形","福島","茨城","栃木","群馬","埼玉","千葉","東京","神奈川","新潟","富山","石川","福井","山梨","長野",
         "岐阜","靜岡","愛知","三重","滋賀","京都","大阪","兵庫","奈良","和歌山","鳥取","島根","岡山","廣島","山口","德島","香川","愛媛","高知","福岡",
         "佐賀","長崎","熊本","大分","宮崎","鹿兒島","沖繩"]
PREF_CODE = {p: f"{i + 1:02d}" for i, p in enumerate(PREFS)}
ALT = {"静岡": "靜岡", "広島": "廣島", "徳島": "德島", "鹿児島": "鹿兒島", "沖縄": "沖繩"}


def code_of(p):
    return PREF_CODE.get(ALT.get(p, p))


def search(q):
    url = "https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + urllib.parse.quote(q)
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=20) as r:
                return json.load(r)
        except Exception:
            time.sleep(2 + i * 3)
    return None


def pick(res, codes, want_poi):
    for f in res or []:
        ac = str(f["properties"].get("addressCode") or "")
        if not ac:
            if want_poi:
                continue
        elif ac.zfill(5)[:2] not in codes:
            continue
        if want_poi and f["properties"].get("dataSource") is None:
            continue
        lon, lat = f["geometry"]["coordinates"]
        return [round(lat, 6), round(lon, 6)]
    return None


def area_of(x):
    """從說明或地址抓「縣＋市町村」。"""
    for s in (x.get("loc"), x.get("d")):
        m = re.search(r"(東京都|北海道|(?:京都|大阪)府|.{2,3}県)(.{1,6}?(?:市|区|町|村|郡.{1,5}?(?:町|村)))", s or "")
        if m:
            return m.group(1) + m.group(2)
    return None


def clean(n):
    return re.sub(r"[（(].*?[)）]|｜.*$", "", n).strip()


def main(src):
    data = json.load(open(src, encoding="utf-8"))
    cache = json.load(open(CACHE, encoding="utf-8")) if CACHE.exists() else {}
    todo = [x for x in data if x["c"] in CATS and not x.get("xy")]
    print("待查", len(todo), "已快取", len(cache))
    n = 0
    for x in todo:
        key = x["c"] + "|" + x["n"] + "|" + "・".join(x["p"])
        if key in cache:
            continue
        codes = {code_of(p) for p in x["p"]} - {None}
        hit, prec = None, None
        addr = None
        m = re.search(r"(東京都|北海道|(?:京都|大阪)府|[^\s]{2,3}県)[^\s]+", x.get("loc") or "")
        if m:
            addr = re.sub(r"\d+F.*$|地下.*$|[0-9０-９]+階.*$", "", m.group(0))
        for q, poi, label in [(clean(x["n"]), True, "poi"), (addr, False, "address")]:
            if not q:
                continue
            res = search(q); time.sleep(0.25)
            hit = pick(res, codes, poi) if res else None
            if hit:
                prec = label
                break
        if not hit:
            a = area_of(x)
            if a:
                res = search(a); time.sleep(0.25)
                f = (res or [None])[0]
                if f:
                    lon, lat = f["geometry"]["coordinates"]; hit, prec = [round(lat, 6), round(lon, 6)], "area"
        cache[key] = [hit[0], hit[1], prec] if hit else None
        n += 1
        if n % 100 == 0:
            CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
            print("進度", n, "/", len(todo), flush=True)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    vals = [v for v in cache.values()]
    print("完成", len(vals), "poi/address", sum(1 for v in vals if v and v[2] != "area"), "area", sum(1 for v in vals if v and v[2] == "area"), "無", sum(1 for v in vals if not v))


if __name__ == "__main__":
    main(sys.argv[1])
