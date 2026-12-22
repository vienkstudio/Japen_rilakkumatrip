"""合併景點詳細資料成 public/assets/details/<縣編號>.json（general.js 看到該縣才載入）。

輸入 research/geodata/details/（fetch-place-details.py 產生）與現有地點清單。
輸出每筆（鍵＝地點 id，沒有的欄位省略）：
  i 中文介紹（維基百科導言，繁體）   j 日文介紹（沒有中文條目時）   w [語言, 條目名稱]
  n 中文名稱（原名是假名時）
  g 由結構化欄位組成的一句中文說明   c 市區町村   b 標章（世界遺產、國寶…）   x [[背景欄位, 值]…]
  h 開放時間   f 費用   t 電話   u 官網   a 地址   a11y 無障礙

用法：python -I -X utf8 scripts/data/build-details.py
"""
import ctypes, json, math, re, unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A = ROOT / "public" / "assets"
D = ROOT / "research" / "geodata" / "details"
OUT = A / "details"
PREFS = "北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 靜岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 廣島 山口 德島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿兒島 沖繩".split()
KIND = {"temple": "寺社", "castle": "城郭", "heritage": "古蹟", "museum": "博物館", "park": "公園", "zoo": "動物園・水族館", "themepark": "主題樂園", "onsen": "溫泉",
        "nature": "自然景觀", "sight": "景點", "viewpoint": "展望景點", "market": "市場", "shopping": "商店街", "transport": "車站"}
BADGE = [("世界遺產", "世界遺產"), ("世界遗产", "世界遺產"), ("特別史跡", "特別史跡"), ("特別名勝", "特別名勝"), ("特別天然", "特別天然記念物"), ("國寶", "國寶"), ("国宝", "國寶"),
         ("重要文化財", "重要文化財"), ("重要文化财", "重要文化財"), ("史跡", "國指定史跡"), ("名勝", "國指定名勝"), ("天然記念物", "天然記念物"), ("天然紀念物", "天然記念物"),
         ("登錄有形", "登錄有形文化財"), ("登録有形", "登錄有形文化財"), ("拉姆薩爾", "拉姆薩爾濕地"), ("ラムサール", "拉姆薩爾濕地")]


def trad(s):
    """簡轉繁（Windows LCMapString，字對字）。"""
    if not s: return s
    n = ctypes.windll.kernel32.LCMapStringW(0x0804, 0x04000000, s, len(s), None, 0)
    b = ctypes.create_unicode_buffer(n)
    ctypes.windll.kernel32.LCMapStringW(0x0804, 0x04000000, s, len(s), b, n)
    return b[:n]


def load(n):
    p = D / n
    return json.load(open(p, encoding="utf-8")) if p.exists() else {}


ENT, LAB, EXT, OSM = load("entities.json"), load("labels.json"), load("extracts.json"), load("osm.json")


def label(q):
    l = LAB.get(q) or {}
    for k in ("zh-tw", "zh-hant", "zh-hk"):
        if l.get(k): return l[k]
    return l.get("ja") or trad(l.get("zh")) or ""


def is_cjk(s):
    return bool(s) and not re.search(r"[A-Za-z]{3}", s)


def when(v):
    t, prec = v
    m = re.match(r"([+-])(\d+)-(\d\d)-(\d\d)", t)
    if not m: return ""
    bc, y = m[1] == "-", int(m[2])
    if prec >= 9: return ("西元前 " if bc else "") + f"{y} 年"
    if prec == 8: return f"{y // 10 * 10} 年代"
    if prec == 7: return ("西元前 " if bc else "") + f"{(y + 99) // 100} 世紀"
    return ""


def number(v, units):
    n, u = v
    name = units.get(u)
    if not name: return ""
    f = float(n)
    return f"{f:,.0f} {name}" if f >= 100 or f == int(f) else f"{f:,.1f} {name}"


LEN = {"Q11573": "公尺", "Q828224": "公里"}
AREA = {"Q25343": "平方公尺", "Q35852": "公頃", "Q712226": "平方公里"}


def clean(t, limit=420, zh=False):
    t = re.sub(r"[ \t\u3000]+", " ", unicodedata.normalize("NFC", t or "")).strip()
    t = re.sub(r"（\s*[，、；;,]*\s*）|\(\s*[，、；;,]*\s*\)", "", t)
    t = re.sub(r"（(?=[^（）]{0,40}(?:日語|日文|日语|羅馬化|羅馬字|假名))[^（）]*(?:（[^（）]*）[^（）]*)*）", "", t)
    if zh: t = re.sub(r"（[\u3040-\u30ff・／/、\s]+）", "", t)
    t = re.sub(r"\.{3}$|…$", "", t)
    t = re.sub(r"\n{2,}", "\n", t)
    if len(t) > limit or not re.search(r"[。！？）)]$", t):
        cut = t[:limit]
        k = max(cut.rfind("。"), cut.rfind("！"), cut.rfind("？"))
        t = cut[:k + 1] if k > 30 else (cut if len(t) <= limit else cut + "…")
    return t.strip()


DAY = {"Mo": "一", "Tu": "二", "We": "三", "Th": "四", "Fr": "五", "Sa": "六", "Su": "日", "PH": "假日", "SH": "學校假期"}
MON = {m: str(i + 1) for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}


def hours(v):
    """OSM opening_hours → 中文；看不懂的語法不收。"""
    v = v.strip()
    if v == "24/7": return "全天開放"
    if re.search(r'"|sunrise|sunset|week|easter|\[|\|\|', v) or len(v) > 160: return ""
    for m, n in MON.items(): v = re.sub(r"\b" + m + r"\b", n + "月", v)
    v = re.sub(r"(\d+月) (\d\d?)\b(?!:)", lambda m: m[1] + str(int(m[2])) + "日", v)
    v = re.sub(r"\b(Mo|Tu|We|Th|Fr|Sa|Su)-(Mo|Tu|We|Th|Fr|Sa|Su)\b", lambda m: "週" + DAY[m[1]] + "至" + DAY[m[2]], v)
    v = re.sub(r"\b((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)\s*,\s*)*(?:Mo|Tu|We|Th|Fr|Sa|Su))\b", lambda m: "週" + "、".join(DAY[x.strip()] for x in m[1].split(",")), v)
    v = v.replace("PH", "假日").replace("SH", "學校假期").replace("off", "休息").replace("closed", "休息").replace("open", "開放")
    v = re.sub(r"(\d\d:\d\d)-(\d\d:\d\d)", r"\1–\2", v)
    v = re.sub(r"\s*;\s*", "；", v); v = re.sub(r"\s*,\s*", "、", v)
    v = re.sub(r"(月|日)-(?=\d)", r"\1至", v).replace("週一至日", "每天")
    return "" if re.search(r"[A-Za-z]", v) else v.strip("； ")


def km(a, b):
    return 111.2 * math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0])))


def places():
    x = json.load(open(A / "extra.json", encoding="utf-8"))
    q_of = {k: v["q"] for k, v in x["patch"].items() if v.get("q")}
    c_of = {k: v["c"] for k, v in x["patch"].items() if v.get("c")}
    gp = (A / "general-places.js").read_text(encoding="utf-8")
    for p in json.loads(gp[gp.index("=[") + 1:].rstrip().rstrip(";")):
        yield p["id"], p["id"][3:], p["pref"], p["kind"], p["japanese"], p["title"], p["coords"]
    for p in x["places"]:
        yield p["i"], p["i"][3:], p["p"], p["k"], p["j"], p["t"], p["c"]
    for f in sorted((A / "city").glob("*.json")):
        for p in json.load(open(f, encoding="utf-8")):
            if p["kind"] != "event":
                yield p["id"], q_of.get(p["id"]), p["pref"], p["kind"], p.get("japanese") or p["title"], p["title"], p.get("coords") or c_of.get(p["id"])
    for p in json.load(open(A / "national.json", encoding="utf-8")):
        if p["k"] in ("heritage", "experience"):
            yield p["i"], q_of.get(p["i"]), p["p"], p["k"], p.get("j") or p["t"], p["t"], p.get("c") or c_of.get(p["i"])


def main():
    by_q, grid = {}, {}
    norm = lambda s: re.sub(r"[\s・（）()「」]", "", unicodedata.normalize("NFKC", s or ""))
    for o in OSM.values():
        if o.get("wikidata"): by_q.setdefault(o["wikidata"], o)
        n = o.get("name:ja") or o.get("name")
        if n: grid.setdefault((round(o["c"][0] * 100), round(o["c"][1] * 100)), []).append((norm(n), o))

    def osm_near(names, c):
        if not c: return None
        k = (round(c[0] * 100), round(c[1] * 100))
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for n, o in grid.get((k[0] + i, k[1] + j), []):
                    if n in names and km(c, o["c"]) < .5: return o
        return None

    out, st = {}, Counter()
    for pid, q, pref, kind, ja, title, c in places():
        if pref not in PREFS: continue
        e, d = ENT.get(q) or {}, {}
        wiki = e.get("wiki", {})
        if "zh" in wiki and EXT.get("zh|" + wiki["zh"]):
            t = clean(EXT["zh|" + wiki["zh"]], zh=True)
            if len(t) >= 15: d["i"], d["w"] = t, ["zh", wiki["zh"]]
        # 名稱還是假名、但有中文條目：改用條目名稱
        if "zh" in wiki and re.search(r"[\u3040-\u30ff]", title) and not re.search(r"[\u3040-\u30ff]", wiki["zh"]):
            d["n"] = trad(re.sub(r"\s*\(.*\)$", "", wiki["zh"]))
        if "i" not in d and "ja" in wiki and EXT.get("ja|" + wiki["ja"]):
            t = clean(EXT["ja|" + wiki["ja"]])
            if len(t) >= 15: d["j"], d["w"] = t, ["ja", wiki["ja"]]
        area = next((label(a) for a in e.get("area", []) if re.search(r"[市區区町村郡]$", label(a))), "")
        if area: d["c"] = area
        desig = [label(a) for a in e.get("designation", [])]
        b = []
        for key, name in BADGE:
            if any(key in s for s in desig) and name not in b and not (name.startswith("國指定") and any(name[3:] in y for y in b)): b.append(name)
        if b: d["b"] = b[:2]
        rows = []
        built = when(e["built"]) if "built" in e else when(e["opened"]) if "opened" in e else ""
        if built: rows.append(["創建" if kind in ("temple", "castle", "heritage") else "成立・開幕", built])
        if len(desig) and not b: rows.append(["指定", "、".join(s for s in desig if is_cjk(s))[:60]])
        elif len(desig) > 1: rows.append(["文化財指定", "、".join(s for s in desig if is_cjk(s))[:80]])
        for k, n in (("religion", "宗派"), ("deity", "供奉"), ("founder", "開創者"), ("architect", "設計"), ("style", "建築樣式"), ("water", "水域"), ("partof", "所屬")):
            v = "、".join(dict.fromkeys(s for s in (label(a) for a in e.get(k, [])) if is_cjk(s)))
            if v: rows.append([n, v[:60]])
        for k, n, u in (("elev", "海拔", LEN), ("height", "高度", LEN), ("length", "長度", LEN), ("depth", "水深", LEN), ("area_size", "面積", AREA)):
            v = number(e[k], u) if k in e else ""
            if v and not v.startswith("0 "): rows.append([n, v])
        if "visitors" in e and float(e["visitors"][0]) >= 1000: rows.append(["年訪客", f"約 {float(e['visitors'][0]):,.0f} 人"])
        rows = [r for r in rows if r[1]]
        if rows: d["x"] = rows
        # 一句中文說明：沒有中文條目時當卡片簡介
        if "i" not in d and q:
            ty = next((label(a) for a in e.get("type", []) if is_cjk(label(a)) and not re.search(r"[\u3040-\u30ff]", label(a)) and len(label(a)) <= 10), "") or KIND.get(kind, "景點")
            suffix = "" if pref == "北海道" else {"東京": "都", "京都": "府", "大阪": "府"}.get(pref, "縣")
            g = f"{pref}{suffix}{area}的{ty}"
            if built: g += "，創建於" + (built if built[0] == "西" else " " + built) if kind in ("temple", "castle", "heritage") else "，" + built + "開幕" if kind in ("museum", "zoo", "themepark", "park", "market", "shopping") else ""
            if b: g += "，" + "、".join(b[:2])
            for r in rows:
                if r[0] in ("海拔", "高度", "供奉", "宗派") and g.count("，") < 3: g += "，" + r[0] + (" " if r[0] in ("海拔", "高度") else "為" if r[0] == "宗派" else "") + r[1]
            d["g"] = g + "。"
        o = by_q.get(q) or osm_near({norm(ja), norm(title)}, c)
        if o:
            h = hours(o.get("opening_hours", ""))
            if h: d["h"] = h
            if o.get("charge") and len(o["charge"]) < 60: d["f"] = o["charge"].replace("JPY", "日圓")
            elif o.get("fee") == "no": d["f"] = "免費"
            elif o.get("fee") == "yes": d["f"] = "需購票（金額請查官網）"
            t = o.get("phone") or o.get("contact:phone")
            if t: d["t"] = re.sub(r"^\+81[\s-]*", "0", t.split(";")[0]).strip()
            u = o.get("website") or o.get("contact:website")
            if u: d["u"] = u
            w = {"yes": "輪椅可通行", "limited": "部分區域輪椅可通行", "no": "輪椅不便通行"}.get(o.get("wheelchair"))
            if w: d["a11y"] = w
        if e.get("phone") and "t" not in d: d["t"] = re.sub(r"^\+81[\s-]*", "0", e["phone"])
        if e.get("site") and "u" not in d: d["u"] = e["site"]
        if e.get("street") and re.search(r"[市区町村]", e["street"]): d["a"] = e["street"]
        if d:
            out.setdefault(PREFS.index(pref) + 1, {})[pid] = d
            st.update(d.keys()); st["_n"] += 1
    OUT.mkdir(exist_ok=True)
    for k, v in out.items():
        (OUT / f"{k}.json").write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    sizes = [f.stat().st_size for f in OUT.glob("*.json")]
    print("地點", st.pop("_n"), dict(st)); print("檔案", len(sizes), "最大", max(sizes) // 1024, "KB 合計", sum(sizes) // 1024, "KB")


if __name__ == "__main__":
    main()
