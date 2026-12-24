"""名氣與公認名單 → public/assets/fame.json（評分用，全國一次載入）。

{"lists":[[中文名單名, 權重 0–100]…], "gone":[已關閉的地點id], "r":{地點id:[日文瀏覽/日, 外語瀏覽/日, 名單序號…]}}
瀏覽量是維基百科近 60 天每日中位數（日文；外語＝中文＋英文）。先跑 fetch-fame.py。
用法：python -I -X utf8 scripts/data/build-fame.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
A, D = ROOT / "public/assets", ROOT / "research/geodata/details"
read = lambda p: json.loads(p.read_text(encoding="utf-8"))
NAME = {"日本三景": ("日本三景", 80), "日本三名園": ("日本三名園", 75), "国立公園": ("國立公園", 55), "重要伝統的建造物群保存地区": ("重要傳統建築群", 60), "日本100名城": ("日本100名城", 55), "続日本100名城": ("續日本100名城", 35),
        "日本百名山": ("日本百名山", 50), "日本百景": ("日本百景", 45), "日本の滝百選": ("日本瀑布百選", 45), "名水百選": ("名水百選", 35), "日本さくら名所100選": ("賞櫻名所100選", 45),
        "日本の灯台50選": ("日本燈塔50選", 35), "日本の地質百選": ("日本地質百選", 35), "日本の道100選": ("日本道路百選", 35), "日本百名橋": ("日本百名橋", 35),
        "日本の音風景100選": ("日本音風景百選", 30), "日本の棚田百選": ("日本梯田百選", 40), "日本の夜景100選": ("日本夜景100選", 45), "日本遺産": ("日本遺產", 25)}
fame, ent = read(D / "fame.json"), read(D / "entities.json")
fame["lists"].update({"日本三景": ["松島", "天橋立", "厳島"], "日本三名園": ["兼六園", "偕楽園", "後楽園"]})
views, alias = fame["views"], fame["alias"]
lists = [k for k in NAME if fame["lists"].get(k)]
member = {}
for i, k in enumerate(lists):
    for t in fame["lists"][k]:
        member.setdefault(t, []).append(i)

wiki, x = {}, read(A / "extra.json")
qid = {p["i"]: p["i"][3:] for p in x["places"]} | {i: v["q"] for i, v in x["patch"].items() if v.get("q")}
for f in (A / "details").glob("*.json"):
    for i, v in read(f).items():
        if v.get("w"):
            wiki[i] = dict([v["w"]])
        if i.startswith("wd-Q"):
            qid.setdefault(i, i[3:])
out = {}
for i in wiki.keys() | qid.keys():
    w = {**wiki.get(i, {}), **{k: t for k, t in ((ent.get(qid.get(i, "")) or {}).get("wiki") or {}).items() if t}}
    ja = views.get("ja|" + w["ja"], 0) if w.get("ja") else 0
    fo = sum(views.get(k + "|" + w[k], 0) for k in ("zh", "en") if w.get(k))
    if fo < 20:      # 幾乎沒有外語查詢卻暴量的，多半是機器人或新聞
        ja = min(ja, 60 + fo * 20)
    if any((t or "").endswith(("事件", "の戦い", "の変", "合戦")) for t in w.values()):
        ja, fo = ja * .2, fo * .2      # 條目寫的是事件，不是現場
    names = {w.get("ja"), alias.get("ja|" + (w.get("ja") or ""))} - {None}
    ls = sorted({n for t in names for n in member.get(t, [])})
    if ja or fo or ls:
        out[i] = [round(ja, 1) if ja % 1 else int(ja), round(fo, 1) if fo % 1 else int(fo), *ls]
# 已關閉或拆除的地點：不給分、排最後。城跡、寺社遺跡本來就是看遺跡，不算
PLACE_KIND = {"themepark", "zoo", "museum", "shopping", "viewpoint", "sight", "park"}
CLOSED = re.compile(r"(かつて[^。]{0,60}(存在し|あった|営業し|運営し|所在し|開園し)|(閉園|閉館|閉店|廃業|廃園)(した|となった|され)|(已|並已|後)(於[^，。]{0,14})?(關閉|閉園|停業|歇業|閉館|拆除|結束營業)|年(\d+月)?(\d+日)?(正式)?(關閉|閉園|停業|歇業|閉館|結束營業))")
OPEN = {"陸中海岸國立公園", "長野県信濃美術館・東山魁夷館", "高畠華宵大正浪漫館", "太陽劇團東京劇場", "仙台海之杜水族館", "越前松島水族館", "莫埃來沼公園", "MOSS", "Soyora武藏狹山", "Soyora成田新市鎮", "名掛丁藤村広場", "和之塔", "御殿場公園", "出雲勾玉之里 傳承館", "道之驛南房樂園"}
ALSO = {"wd-Q7392969", "wd-Q11304375", "wd-Q11512050", "wd-Q11669123"}
intro = {i: (v.get("i") or v.get("j") or "")[:150] for f in (A / "details").glob("*.json") for i, v in read(f).items()}
g = (A / "general-places.js").read_text(encoding="utf-8")
spots = x["places"] + [{"i": p["id"], "t": p["title"], "k": p["kind"]} for p in json.loads(g[g.index("["):g.rindex("]") + 1])]
gone = sorted(p["i"] for p in spots if p["t"] == "奈良ドリームランド" or p["i"] in ALSO or p["t"] not in OPEN and p["k"] in PLACE_KIND and (
    (ent.get(p["i"][3:]) or {}).get("gone") or (ent.get(p["i"][3:]) or {}).get("closed_on") or CLOSED.search(intro.get(p["i"], ""))))
print("已關閉", len(gone), "、".join(p["t"] for p in spots if p["i"] in set(gone)))
(A / "fame.json").write_text(json.dumps({"lists": [list(NAME[k]) for k in lists], "gone": gone, "r": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(out), "筆；有名單", sum(1 for v in out.values() if len(v) > 2), "筆；", (A / "fame.json").stat().st_size // 1024, "KB")
for i, v in sorted(out.items(), key=lambda t: -(t[1][0] + t[1][1]))[:25]:
    print(i, v, wiki.get(i))
