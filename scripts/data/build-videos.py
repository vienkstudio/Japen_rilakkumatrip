"""把 research/geodata/details/videos.json 對到地點，輸出候選清單 research/geodata/details/video-pick.json。
人工看過縮圖後把要用的寫進 KEEP（檔名: 地點 id, 起始秒數），再輸出 public/assets/videos.json。
"""
import json, re, sys
from pathlib import Path
R = Path(__file__).resolve().parents[2]
A, D = R / "public/assets", R / "research/geodata/details"
read = lambda p: json.loads(p.read_text(encoding="utf-8"))
vids, extra, fame = read(D / "videos.json"), read(A / "extra.json"), read(A / "fame.json")["r"]
g = (A / "general-places.js").read_text(encoding="utf-8")
places = [{"i": p["i"], "t": p["t"], "j": p.get("j", ""), "al": p.get("al", ""), "p": p["p"], "k": p["k"]} for p in extra["places"]] + \
    [{"i": p["id"], "t": p["title"], "j": p.get("japanese", ""), "al": p.get("aliases", ""), "p": p["pref"], "k": p["kind"]} for p in json.loads(g[g.index("["):g.rindex("]") + 1])]
norm = lambda s: re.sub(r"[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]+", " ", s.lower().replace("ō", "o").replace("ū", "u").replace("ô", "o")).strip()
FREE = re.compile(r"^(CC BY(-SA)? \d|CC0|Public domain)", re.I)
BAD = re.compile(r"interview|speech|politic|minister|protest|demonstration|rally|press conference|lecture|police|army|naval|navy|self-defense|war |earthquake|tsunami|accident|crash|anime|song|music video|railway|train|locomotive|shinkansen|metro|subway|station|aircraft|airport|airline|boeing|airbus|NARA -|openbeelden|open beelden|19[0-7]\d|insect|spider|butterfly|beetle|cicada|moth\b|larva|toilet|cover dance|parliament|festival committee|marathon|baseball|ambulance|fire engine|tram\b|monorail|bus\b|ferry terminal|escalator|elevator|会見|選挙|候補|市長|知事|議員|演説|デモ|電車|鉄道|駅|列車|新幹線|空港|発車|到着|講演|踏切", re.I)
names = []
for p in places:
    for n in {p["j"], p["t"], *re.split(r"[,、;|/]", p["al"])}:
        n = norm(re.sub(r"[(（].*?[)）]", "", n))
        if re.fullmatch(r"[a-z0-9 ]+", n) and len(n) >= 7 and len(n.split()) > 1 or re.fullmatch(r"[a-z]{8,}", n) and not re.search(r"(shi|ken|prefecture|city)$", n) and n not in {"museum", "castle", "temple", "shrine", "island", "tokyo", "kyoto", "osaka", "nagoya", "hiroshima", "sapporo"} or len(n) >= 3 and re.search(r"[\u4e00-\u9fff\u3040-\u30ff]", n):
            names.append((n, p))
names.sort(key=lambda x: -len(x[0]))
out = []
for t, v in vids.items():
    if not v["w"] or min(v["w"], v["h"]) < 700 or not 5 <= v["d"] <= 900 or not FREE.match(v["lic"]): continue
    if BAD.search(t + " " + " ".join(v["cats"])): continue
    hay = " " + norm(t + " | " + " | ".join(v["cats"])) + " ";
    hit = next((p for n, p in names if (" " + n + " " in hay if re.fullmatch(r"[a-z0-9 ]+", n) else n in hay)), None)
    s = fame.get(hit["i"], [0, 0]) if hit else [0, 0]
    out.append({"f": t, "id": hit and hit["i"], "t": hit and hit["t"], "p": hit and hit["p"], "fame": round(s[0] + 3 * s[1]), "d": v["d"], "w": v["w"], "h": v["h"], "thumb": v["thumb"], "cats": v["cats"][:6]})
out.sort(key=lambda x: (not x["id"], -x["fame"]))
(D / "video-pick.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8")
print("可用", len(out), "對到地點", sum(1 for x in out if x["id"]), "地點數", len({x["id"] for x in out if x["id"]}))

# 看過縮圖後選定的影片：video-keep.json 每筆是 [檔名開頭, 地點 id, 起始秒數]
TYPE = {".webm": "video/webm", ".mov": "video/quicktime", ".ogv": "video/ogg"}
done = []
for head, pid, at in read(Path(__file__).with_name("video-keep.json")):
    name = next((t for t in vids if t.startswith(head)), None)
    if not name: print("找不到影片", head); continue
    v = vids[name]
    pick = [s for q in ("480p.vp9.webm", "360p.mpeg4.mov") for s in v["srcs"] if s.endswith(q)]
    if not pick: print("沒有可播放的轉檔", name); continue
    done.append({"id": pid, "src": [[s, TYPE[s[s.rindex("."):]]] for s in pick], "poster": v["thumb"].split("?")[0], "at": at,
                 "by": re.sub(r"\s+", " ", v["by"])[:60], "lic": v["lic"], "licUrl": v["licUrl"], "page": v["page"].split("?")[0], "tall": v["h"] > v["w"], "hd": next((s for s in v["srcs"] if s.endswith("1080p.vp9.webm")), "")})
(A / "videos.json").write_text(json.dumps(done, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("影片", len(done))
