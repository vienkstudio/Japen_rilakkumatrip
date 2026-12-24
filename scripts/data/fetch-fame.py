"""名氣與公認名單的原始資料（可中斷續跑，存 research/geodata/details/fame.json）。

  views  "ja|標題" → 每日瀏覽量（維基媒體官方每小時統計檔，CC0；隔日各取一個小時、共 24 個時段，去掉最高兩個再換算成一天）
  lists  名單名稱 → 日文維基該分類底下的條目標題（日本100名城、名水百選…）

用法：python -I -X utf8 scripts/data/fetch-fame.py [最後一天 YYYY-MM-DD]，之後跑 build-fame.py
"""
import datetime, gzip, json, sys, time, zlib, urllib.error, urllib.parse, urllib.request
from pathlib import Path

DIR = Path(__file__).resolve().parents[2] / "research/geodata/details"
OUT = DIR / "fame.json"
LISTS = {"日本の世界遺産": 2, "国立公園": 0, "日本百名山": 0, "日本百景": 0, "日本の滝百選": 0, "名水百選": 0, "日本100名城": 0, "続日本100名城": 0,
         "日本さくら名所100選": 0, "日本の灯台50選": 0, "日本の地質百選": 0, "日本の道100選": 0, "日本百名橋": 0, "日本の音風景100選": 0,
         "日本の棚田百選": 0, "日本の夜景100選": 0, "重要伝統的建造物群保存地区": 0, "日本三景": 0, "日本遺産": 0, "日本の歴史公園100選": 0, "日本の都市公園100選": 0}


PACE = [3.0]      # 兩次請求的間隔秒數；被限流就照 Retry-After 等，並放慢


def api(lang, **p):
    p.update(format="json", formatversion=2, maxlag=5)
    url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(p)
    for a in range(8):
        try:
            time.sleep(PACE[0])
            r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "travel-atlas-data/1.0", "Accept-Encoding": "gzip"}), timeout=90)
            b = r.read()
            d = json.loads(gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b)
            if "error" in d:
                raise RuntimeError(d["error"].get("code"))
            return d
        except urllib.error.HTTPError as e:
            wait = max(int(e.headers.get("Retry-After") or 0), 10) * (a + 1); PACE[0] = min(20, PACE[0] * 1.3)
            print("限流", e.code, "等", wait, "間隔", round(PACE[0], 1), flush=True); time.sleep(wait)
        except Exception as e:
            print("retry", a, str(e)[:80], file=sys.stderr, flush=True); time.sleep(5 * (a + 1))
    return {}


def members(cat, depth):
    out, cont = set(), {}
    while True:
        d = api("ja", action="query", list="categorymembers", cmtitle="Category:" + cat, cmlimit=500, cmtype="page|subcat", **cont)
        for m in d.get("query", {}).get("categorymembers", []):
            if m["ns"] == 0:
                out.add(m["title"])
            elif m["ns"] == 14 and depth:
                out |= members(m["title"][9:], depth - 1)
        cont = d.get("continue") or {}
        if not cont:
            return out


db = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"views": {}, "lists": {}, "alias": {}}
save = lambda: OUT.write_text(json.dumps(db, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
for name, depth in LISTS.items():
    if name not in db["lists"]:
        db["lists"][name] = sorted(members(name, depth)); print(name, len(db["lists"][name]), flush=True); save()

want = {"ja": set(), "zh": set(), "en": set()}
for e in json.loads((DIR / "entities.json").read_text(encoding="utf-8")).values():
    for lang, t in (e.get("wiki") or {}).items():
        if lang in want and t:
            want[lang].add(t.replace(" ", "_"))
for f in (DIR.parents[2] / "public/assets/details").glob("*.json"):
    for v in json.loads(f.read_text(encoding="utf-8")).values():
        if v.get("w") and v["w"][0] in want:
            want[v["w"][0]].add(v["w"][1].replace(" ", "_"))
print({k: len(v) for k, v in want.items()}, flush=True)
key = {(d + m).encode(): d for d in want for m in ("", ".m")}
wantb = {d: {t.encode() for t in ts} for d, ts in want.items()}
hours = db.setdefault("hours", {})


def stream(name):
    """逐行讀官方每小時檔（約 50 MB），只留需要的條目，不存原檔。"""
    got, z, rest = {}, zlib.decompressobj(31), b""
    url = f"https://dumps.wikimedia.org/other/pageviews/{name[:4]}/{name[:4]}-{name[4:6]}/pageviews-{name}0000.gz"
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "travel-atlas-data/1.0"}), timeout=120) as r:
        while chunk := r.read(1 << 20):
            lines = (rest + z.decompress(chunk)).split(b"\n")
            rest = lines.pop()
            for ln in lines:
                if ln[:2] not in (b"ja", b"zh", b"en"):
                    continue
                a = ln.split(b" ")
                d = key.get(a[0])
                if d and a[1] in wantb[d]:
                    k = d + "|" + a[1].decode().replace("_", " ")
                    got[k] = got.get(k, 0) + int(a[2])
    return got


day = datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today() - datetime.timedelta(days=3)
for n in range(24):
    name = (day - datetime.timedelta(days=n * 2)).strftime("%Y%m%d") + f"-{n * 7 % 24:02d}"
    if name in hours:
        continue
    for a in range(3):
        try:
            hours[name] = stream(name); save(); print(name, len(hours[name]), time.strftime("%H:%M:%S"), flush=True); break
        except Exception as e:
            print("retry", name, str(e)[:80], flush=True); time.sleep(20)
n = len(hours)
for k in {k for h in hours.values() for k in h}:
    c = sorted(h.get(k, 0) for h in hours.values())[:n - 2]      # 去掉最高兩個小時，避開新聞暴衝
    db["views"][k] = round(sum(c) / len(c) * 24, 1)
save(); print("done", len(db["views"]))
