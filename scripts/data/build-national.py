"""把 12/16 全國主題研究檔併成網站資料。

輸入：研究檔 geo.json（設計規劃/資料研究/2026-12-16/原串/geo.json）、座標快取 research/geodata/national-geocode-2026-12-22.json
輸出：
- public/assets/national.json：日本遺產構成文化財、傳統工藝品、手作與參觀、文化體驗、鄉土料理、RilaNowa 認證店、拉拉熊動態
- public/assets/fireworks-data.js：補 6 場花火、片貝 2027 日期
不放外站圖片（授權未確認），只放來源連結。

用法：python -I -X utf8 scripts/data/build-national.py <geo.json>
"""
import hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public" / "assets"
CACHE = ROOT / "research" / "geodata" / "national-geocode-2026-12-22.json"
CHECKED = "2026-12-16"
LINK_UNUSED = {"日本遺產": "日本遺產官方頁（文化廳）", "傳統工藝品產業振興協會": "傳統工藝品介紹（伝統的工芸品産業振興協会）",
        "農林水產省 うちの郷土料理": "食材與做法（農林水產省）", "San-X RilaNowa": "RilaNowa 認證店名錄（San-X）", "San-X 官方公告": "San-X 官方公告"}


def nid(*parts):
    return "nt-" + hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:10]


# 精簡欄位（general.js addNational 展開）：
# i id, t 名稱, k 類別, p 縣, ps 跨縣, c 座標, r 精度, n 說明, h 來源連結（$1=日本遺產、$2=農水省、$3=工藝 前綴）,
# a 地址, ar 市町村, st 日本遺產主題, g 指定等級, xl 其他連結 [[名,網址]], es/ee 活動起訖, th 主題
PREFIX = {"$1": "https://japan-heritage.bunka.go.jp/ja/culturalproperties/result/", "$2": "https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/",
          "$3": "https://kougeihin.jp/craft/"}
SRC = {"heritage": "jh", "craft": "kg", "dish": "maff", "rilanowa": "rn", "event": "sx", "experience": "ex"}


def short(u):
    for k, v in PREFIX.items():
        if u.startswith(v):
            return k + u[len(v):]
    return u


def place(x, kind, geo, **extra):
    key = x["c"] + "|" + x["n"] + "|" + "・".join(x["p"])
    g = geo.get(key)
    p = {"i": nid(key), "t": x["n"], "k": kind, "p": x["p"][0]}
    if len(x["p"]) > 1:
        p["ps"] = x["p"]
    # 文化財只查到市町村中心時不給座標：避免大量圖釘疊在市役所位置誤導，仍可搜尋與用 Google Maps 查
    if g and not (kind == "heritage" and g[2] == "area"):
        p["c"] = [round(g[0], 5), round(g[1], 5)]
        if g[2] != "address":
            p["r"] = g[2]
    if x.get("d") and kind not in ("heritage",):
        p["n"] = x["d"]
    if x.get("u"):
        p["h"] = short(x["u"])
    if x.get("loc"):
        a = re.sub(r"^\S+\s+", "", x["loc"]) if re.match(r"^\S+\s+\S*[都道府県]", x["loc"]) else x["loc"]
        if a != x["n"]:
            p["a"] = a
    p.update({k: v for k, v in extra.items() if v})
    return p


def heritage(x, geo):
    m = re.match(r"^(\S+)\s+(.*?)\s*｜\s*(.*)$", x.get("d", ""))
    city, grade, story = (m.group(1), m.group(2), m.group(3)) if m else ("", "", "")
    return place(x, "heritage", geo, ar=city, st=story, g=grade)


def main(src):
    data = json.load(open(src, encoding="utf-8"))
    geo = json.load(open(CACHE, encoding="utf-8"))
    out, seen = [], set()

    def add(p):
        k = p["t"] + "|" + p["p"] + "|" + p["k"]
        if k in seen:
            return
        seen.add(k); out.append(p)

    for x in data:
        c = x["c"]
        if c == "構成文化財":
            add(heritage(x, geo))
        elif c == "工藝品":
            add(place(x, "craft", geo))
        elif c in ("手作與參觀", "文化體驗"):
            add(place(x, "experience", geo, xl=[["體驗索引", x["guide"]]] if x.get("guide") else None))
        elif c == "鄉土料理":
            add(place(x, "dish", geo))
        elif c == "認證店線索":
            add(place(x, "rilanowa", geo))
        elif c == "拉拉熊動態":
            add(place(x, "event", geo, es=x.get("start"), ee=x.get("end")))
    (ASSETS / "national.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    from collections import Counter
    print("national.json", len(out), dict(Counter(p["k"] for p in out)), "有座標", sum(1 for p in out if p.get("c")))

    # ---- 花火 ----
    fp = ASSETS / "fireworks-data.js"
    s = fp.read_text(encoding="utf-8")
    head, fw = s[:s.index("[")], json.loads(s[s.index("["):s.rindex("]") + 1])
    ids = {f["id"] for f in fw}
    for f in fw:
        if f["id"] == "katakai":
            f["date_2027"] = ["2027-09-10", "2027-09-11"]
            if "2027 確定" not in f["note"]:
                f["note"] = re.sub(r"；?2027 未公布", "", f["note"]) + "；2027 確定 9/10、9/11，兩晚四尺玉均 22:00（煙火協會公告，2026-12-16 查核）"
            f["source_urls"] = list(dict.fromkeys(f["source_urls"] + ["https://katakaimachi-enkakyokai.info/enka_info.html"]))
    NEW = {
        "熱海海上花火大會": dict(id="atami", name_ja="熱海海上花火大会", pref="靜岡", city="熱海市", venue="熱海湾（親水公園一帶）", max_shell=None, access="JR熱海駅 徒歩15分"),
        "ISOGAI花火劇場 in 名古屋港": dict(id="isogai-nagoya", name_ja="ISOGAI花火劇場 in 名古屋港", pref="愛知", city="名古屋市港区", venue="名古屋港ガーデンふ頭", max_shell=None, access="地下鉄名港線 名古屋港駅"),
        "お台場レインボー花火2026": dict(id="odaiba-rainbow", name_ja="お台場レインボー花火2026", pref="東京", city="港区", venue="お台場海浜公園沖", max_shell=None, access="ゆりかもめ お台場海浜公園駅"),
        "河口湖冬花火2027": dict(id="kawaguchiko-winter", name_ja="河口湖冬花火2027", pref="山梨", city="富士河口湖町", venue="大池公園・畳岩・八木崎公園", max_shell=None, access="富士急行 河口湖駅 徒歩約15分"),
        "富士山花火 vs スピードウェイ2027": dict(id="fuji-speedway", name_ja="富士山花火 vs スピードウェイ2027", pref="靜岡", city="小山町", venue="富士スピードウェイ", max_shell="二尺玉", access="接駁巴士（待公告）"),
        "豪斯登堡 Grand Finale Night／跨年花火": dict(id="huistenbosch-ny", name_ja="ハウステンボス 年越し花火", pref="長崎", city="佐世保市", venue="ハウステンボス園內", max_shell=None, access="JRハウステンボス駅"),
    }
    # 會場概略座標（地理院查不到活動名稱時用）
    VENUE = {'atami': (35.096, 139.078), 'isogai-nagoya': (35.089, 136.881), 'odaiba-rainbow': (35.63, 139.774), 'kawaguchiko-winter': (35.5065, 138.757), 'fuji-speedway': (35.372, 138.927), 'huistenbosch-ny': (33.085, 129.788)}
    added = 0
    for x in data:
        if x["c"] != "花火" or x["n"] not in NEW or NEW[x["n"]]["id"] in ids:
            continue
        b = NEW[x["n"]]
        g = geo.get(x["c"] + "|" + x["n"] + "|" + "・".join(x["p"]))
        dates = re.findall(r"\d{4}-\d{2}-\d{2}", x["d"])
        rec = {"id": b["id"], "name_ja": b["name_ja"], "name_zh": x["n"], "pref": b["pref"], "city": b["city"], "venue": b["venue"],
               "lat": g[0] if g else VENUE[b["id"]][0], "lng": g[1] if g else VENUE[b["id"]][1],
               "date_2026": [d for d in dates if d.startswith("2026")] or None, "date_2027": [d for d in dates if d >= "2027"] or None,
               "date_rule": None, "start_time": None, "end_time": None, "shots": None, "shots_year": None,
               "shell_sizes": [b["max_shell"]] if b["max_shell"] else [], "max_shell": b["max_shell"], "paid_seats": None, "seat_price_note": None,
               "crowd": None, "access": b["access"], "official_url": x["u"], "source_urls": [x["u"]],
               "note": re.sub(r"未取得四尺玉證據\s*|本批未核最大玉徑\s*", "", re.sub(r"^(\d{4}-\d{2}-\d{2}、?)+\s*", "", x["d"])) + "（2026-12-09 查核；時間、發數未公布）"}
        fw.append(rec); added += 1
    fp.write_text("/* 由 research/fireworks-2026-12-12.json 產生；2026-12-22 依 12/16 研究補 6 場與片貝 2027 */\n" +
                  "window.ATLAS_FIREWORKS=" + json.dumps(fw, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print("fireworks", len(fw), "新增", added)


if __name__ == "__main__":
    main(sys.argv[1])
