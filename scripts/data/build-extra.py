"""合併 Wikidata 擴充成 public/assets/extra.json（general.js 載入）。

輸入：
- research/geodata/wikidata-prefs-2026-12-22.json（fetch-wikidata-prefs.py）：各縣新景點、舊點 P18、Commons 授權
- research/geodata/wikidata-label-match-2026-12-22.json（match-wikidata-labels.py）：四市與文化財依名稱對到的 QID／圖／座標
輸出 extra.json：
  photos: {Commons 檔名: [作者, 授權, 檔名 md5 前兩碼]}（縮圖網址、頁面、授權網址由前端組）
  places: 新景點（精簡欄位同 national.json：i t k p c n h …，ph 照片 key，rk 排名）
  patch:  {既有地點 id: {ph: 照片 key, c: [lat, lon]（原本沒座標才給）, q: QID}}
只收 CC0／CC BY／CC BY-SA／Public domain 授權的圖。

用法：python -I -X utf8 scripts/data/build-extra.py
"""
import ctypes, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A = ROOT / "public" / "assets"
G = ROOT / "research" / "geodata"
PREF_FIX = {"静岡": "靜岡", "広島": "廣島", "徳島": "德島", "鹿児島": "鹿兒島", "沖縄": "沖繩"}
PREFS47 = set("北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 靜岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 廣島 山口 德島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿兒島 沖繩".split())
OK_LIC = re.compile(r"^(CC0|CC BY(-SA)?( \d\.\d)?.*|Public domain|PD.*|Attribution.*)$", re.I)


def trad(s):
    """簡轉繁（Windows LCMapString，簡轉繁，字對字）。"""
    if not s: return s
    n = ctypes.windll.kernel32.LCMapStringW(0x0804, 0x04000000, s, len(s), None, 0)
    b = ctypes.create_unicode_buffer(n)
    ctypes.windll.kernel32.LCMapStringW(0x0804, 0x04000000, s, len(s), b, n)
    return b[:n]


def pref_name(ja):
    n = re.sub(r"(都|府|県)$", "", ja) if ja != "北海道" else ja
    return PREF_FIX.get(n, n)


def photo_key(fname):
    return fname


def main():
    wp = json.load(open(G / "wikidata-prefs-2026-12-22.json", encoding="utf-8"))
    lm = json.load(open(G / "wikidata-label-match-2026-12-22.json", encoding="utf-8")) if (G / "wikidata-label-match-2026-12-22.json").exists() else {"match": {}}
    commons = wp.get("commons", {})
    photos = {}

    def use(fname, label):
        m = commons.get(fname)
        if not m or not m.get("thumb") or not OK_LIC.match(m.get("license") or ""):
            return None
        k = photo_key(fname)
        import hashlib
        hx = hashlib.md5(fname.replace(" ", "_").encode()).hexdigest()[:2]  # Commons 縮圖路徑用
        photos.setdefault(k, [re.sub(r"\s+", " ", m.get("author") or "Wikimedia Commons")[:40], m["license"], hx])
        return k

    # 既有地點 id（避免重複）
    gp = (A / "general-places.js").read_text(encoding="utf-8")
    old_ids = set(re.findall(r'"id":"(wd-Q\d+)"', gp))
    old_names = set()
    for f in (A / "city").glob("*.json"):
        for p in json.load(open(f, encoding="utf-8")):
            old_names.add((p.get("japanese") or p["title"]) + "|" + p["pref"])
    for m in re.finditer(r'"japanese":"([^"]*)","pref":"([^"]*)"', gp):
        old_names.add(m.group(1) + "|" + m.group(2))

    # 既有有座標的點（四市、一般景點、全國），用來剔除同一地點的不同名稱
    import math, unicodedata
    norm = lambda t: re.sub(r"[\s・･（）()「」『』\-ー－]|大本山|本山|総本山", "", unicodedata.normalize("NFKC", t or ""))
    near = {}
    def put(pid, name, kind, c):
        near.setdefault((round(c[0] * 200), round(c[1] * 200)), []).append((pid, norm(name), kind, c))
    for f in (A / "city").glob("*.json"):
        for q in json.load(open(f, encoding="utf-8")):
            if q.get("coords"):
                put(q["id"], (q.get("japanese") or "") + "|" + q["title"], q["kind"], q["coords"])
    for m in re.finditer(r'"id":"(wd-Q\d+)","title":"([^"]*)","japanese":"([^"]*)"[^}]*?"kind":"(\w+)","coords":\[([\d.]+),([\d.]+)\]', gp):
        put(m.group(1), m.group(3) + "|" + m.group(2), m.group(4), (float(m.group(5)), float(m.group(6))))
    def km(a, b):
        return 6371 * 2 * math.asin(math.sqrt(math.sin(math.radians(b[0] - a[0]) / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2))
    def twin(name, kind, c):
        n1 = norm(name); k = (round(c[0] * 200), round(c[1] * 200))
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for pid, n2, k2, c2 in near.get((k[0] + i, k[1] + j), []):
                    d = km(c, c2)
                    if d < 0.15 and any(x and len(x) >= 2 and (x in n2 or any(y and (y in x) for y in n2.split("|") if len(y) >= 2)) for x in n1.split("|")):
                        return pid
                    if d < 0.03 and k2 == kind:
                        return pid
        return None
    dups = {}
    places = []
    known_pref = set(json.load(open(A / "national.json", encoding="utf-8")) and [])
    for it in sorted(wp["items"].values(), key=lambda x: -x["links"]):
        pid = "wd-" + it["qid"]
        lb = it.get("labels", {})
        ja = lb.get("ja") or ""
        if not ja or re.fullmatch(r"Q\d+", ja):
            continue
        pref = pref_name(it["pref_ja"])
        if pref not in PREFS47:
            continue
        if pid in old_ids or (ja + "|" + pref) in old_names:
            continue
        title = lb.get("zh-tw") or lb.get("zh-hant") or ja
        tw = twin(ja + "|" + title, it["kind"], (it["lat"], it["lon"]))
        if tw:
            if it.get("img"):
                dups[tw] = it["img"]
            continue
        p = {"i": pid, "t": title, "j": ja, "k": it["kind"], "p": pref, "c": [round(it["lat"], 5), round(it["lon"], 5)], "rk": it["links"]}
        if it.get("desc"):
            p["n"] = trad(it["desc"][:80])
        if lb.get("en") and lb["en"] != title:
            p["al"] = lb["en"]
        if it.get("site"):
            p["s"] = it["site"]
        if it.get("img"):
            k = use(it["img"], title)
            if k:
                p["ph"] = k
        old_names.add(ja + "|" + pref)
        places.append(p)

    patch = {}
    # 原站地點沒有條目數：三語條目都有 12、兩種 5，供清單排序
    ef = ROOT / "research/geodata/details/entities.json"
    ents = json.loads(ef.read_text(encoding="utf-8")) if ef.exists() else {}
    for q, fname in wp.get("oldimg", {}).items():
        k = use(fname, "")
        if k:
            patch["wd-" + q] = {"ph": k}
    for pid, fname in dups.items():
        k = use(fname, "")
        if k:
            patch.setdefault(pid, {}).setdefault("ph", k)
    for pid, m in lm["match"].items():
        e = patch.setdefault(pid, {})
        e["q"] = m["qid"]
        if m.get("img"):
            k = use(m["img"], "")
            if k:
                e["ph"] = k
        e["c"] = [round(m["lat"], 5), round(m["lon"], 5)]
        n = len(ents.get(m["qid"], {}).get("wiki", {}))
        if n > 1: e["rk"] = 12 if n == 3 else 5
    out = {"photos": photos, "places": places, "patch": patch}
    (A / "extra.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    from collections import Counter
    print("重複剔除", len(dups), "places", len(places), "有圖", sum(1 for p in places if p.get("ph")), "patch", len(patch), "patch有圖", sum(1 for v in patch.values() if v.get("ph")), "photos", len(photos))
    print(sorted(Counter(p["p"] for p in places).items(), key=lambda x: x[1])[:15])


if __name__ == "__main__":
    main()
