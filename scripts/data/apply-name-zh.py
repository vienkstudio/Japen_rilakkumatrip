"""把日文（含假名）地點名換成繁中名，原名留在日文欄位。

對照表：research/geodata/name-zh.json（{日文原名: 繁中名}，翻譯整理而成，可手動修正後重跑）。
作用檔：public/assets/extra.json（t 換中文；j 本來就是日文）、public/assets/national.json（t 換中文，原名存 j）、
        public/assets/city/*.json（title 換中文，japanese 留原名）。
可重複執行：以 j（原名）為準查表。build-extra.py、build-national.py 重跑後要再跑本檔。

另輸出 public/assets/name-fixes.js 給首頁直接載入的地點用。

用法：python -I -X utf8 scripts/data/apply-name-zh.py
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A = ROOT / "public" / "assets"
M = json.load(open(ROOT / "research" / "geodata" / "name-zh.json", encoding="utf-8"))
KANA = re.compile(r"[\u3040-\u309f\u30a0-\u30fa\u30fc-\u30ff]")  # 不含「・」


def zh(ja):
    v = (M.get(ja) or "").strip()
    return v if v and not KANA.search(v) else ""


# 認證店名：只換通路與商場的通用名稱，其餘照原文
STORE = [("りらっくま茶房", "拉拉熊茶房"), ("りらっくまの湯", "拉拉熊之湯"), ("リラックマストア", "拉拉熊專賣店 "), ("キデイランド", "KIDDY LAND "), ("アメリカンパラダイス", "American Paradise"),
         ("イオンモール", "AEON MALL "), ("いわき", "磐城"), ("ザ・モール", "THE MALL "), ("ららぽーと", "LaLaport "), ("ロフト", " LOFT"), ("ハンズ", "HANDS"), ("パルコ", " PARCO"), ("ザッカニア", "ZACCANIA"),
         ("アニメイト", "animate "), ("アミュプラザおおいた", "AMU PLAZA 大分"), ("東京スカイツリーソラマチ", "東京晴空塔 Solamachi "), ("東京スカイツリータウン・ソラマチ", "東京晴空塔 Solamachi "), ("サンシャインシティ", "太陽城"), ("キューズモール", " Q's MALL "), ("あべの", "阿倍野"),
         ("レイクタウン", " LakeTown "), ("アートマン", " ARTMAN"), ("インキューブ", " INCUBE "), ("ラゾーナ", "LAZONA "), ("トレッサ", "TRESSA "), ("アリオ", "Ario "), ("ニュータウン", "新市鎮"), ("おおたかの森", "大鷹之森"),
         ("セントラル", " CENTRAL"), ("ヤマシロヤ", "山城屋"), ("桜ヶ丘", "櫻丘"), ("ＬＥＣＴ", " LECT ")]


def store(ja):
    if ja == "バラサバルコ": return ja
    v = ja.replace("バラサバルコ", "\0")
    for a, b in STORE: v = v.replace(a, b)
    return re.sub(r" +(店)", r"\1", re.sub(r"\s+", " ", v.replace("\0", "バラサバルコ"))).strip()


def main():
    x = json.load(open(A / "extra.json", encoding="utf-8"))
    n1 = 0
    for p in x["places"]:
        ja = p.get("j") or p["t"]
        v = zh(ja) if KANA.search(ja) else ""
        if v and p["t"] != v: p["t"] = v; p.setdefault("j", ja); n1 += 1
    (A / "extra.json").write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    nat = json.load(open(A / "national.json", encoding="utf-8"))
    n2 = 0
    for p in nat:
        ja = p.get("j") or p["t"]
        if p["k"] == "rilanowa":
            v = store(ja)
            if v != p["t"]: p["j"] = ja; p["t"] = v; n2 += 1
            continue
        v = zh(ja) if KANA.search(ja) else ""
        if v and p["t"] != v: p["j"] = ja; p["t"] = v; n2 += 1
    (A / "national.json").write_text(json.dumps(nat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n3 = 0
    for f in sorted((A / "city").glob("*.json")):
        rows = json.load(open(f, encoding="utf-8"))
        for p in rows:
            ja = p.get("japanese") or p["title"]
            v = zh(p["title"]) or zh(ja) if KANA.search(p["title"]) else ""
            if v and p["title"] != v: p.setdefault("japanese", p["title"]); p["title"] = v; n3 += 1
        f.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # 首頁直接載入的精選、一般景點與認證店：輸出 {日文名: 繁中名} 對照，前端顯示時替換
    det = {}
    for f in (A / "details").glob("*.json"): det.update(json.load(open(f, encoding="utf-8")))
    g = (A / "general-places.js").read_text(encoding="utf-8")
    rows = json.JSONDecoder().raw_decode(g[g.index("[", g.index("ATLAS_GENERAL=")):])[0]
    fix = {}
    for p in rows:
        if KANA.search(p["title"]):
            v = (det.get(p["id"]) or {}).get("n") or zh(p["title"])
            if v: fix[p["title"]] = v.replace("拉面", "拉麵")
    for p in nat:
        if p["k"] == "rilanowa" and p.get("j"): fix[p["j"]] = p["t"]
    for n in ("いちごの湯", "りんねの湯", "ハレニワの湯", "白寿の湯", "あげき温泉", "びわこ座"):
        if zh(n): fix[n] = zh(n)
    (A / "name-fixes.js").write_text("/* 由 scripts/data/apply-name-zh.py 產生，勿手改。 */\nwindow.ATLAS_NAME_FIXES=" + json.dumps(fix, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print("前端對照", len(fix))
    left = sum(1 for p in x["places"] if KANA.search(p["t"])) + sum(1 for p in nat if p["k"] != "rilanowa" and KANA.search(p["t"]))
    print("extra 換名", n1, "national 換名", n2, "四市換名", n3, "extra/national 仍含假名", left)


if __name__ == "__main__":
    main()
