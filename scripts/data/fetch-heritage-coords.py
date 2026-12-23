"""日本遺產構成文化財：從日本遺産ポータルサイト各筆官方頁取地圖座標，並記錄失效連結。

只取事實資料（座標、縮放層級、所在地、HTTP 狀態），不存介紹文。
結果：research/geodata/heritage-coords.json {頁碼: {s: 狀態, c: [緯, 經], z: 縮放, m: 地圖代號, a: 所在地}}，可中斷續跑。

用法：python -I -X utf8 scripts/data/fetch-heritage-coords.py
"""
import html, json, re, threading, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "research" / "geodata" / "heritage-coords.json"
BASE = "https://japan-heritage.bunka.go.jp/ja/culturalproperties/result/"
UA = "Mozilla/5.0 (compatible; static-data-build/1.0)"
LOCK = threading.Lock()


def one(i):
    for t in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{BASE}{i}/", headers={"User-Agent": UA}), timeout=30) as r:
                h = r.read().decode("utf-8", "replace")
            break
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return {"s": e.code}
            time.sleep(3 + t * 5)
        except Exception:
            time.sleep(3 + t * 5)
    else:
        return None
    h = html.unescape(h)
    o = {"s": 200}
    m = re.search(r"google\.[a-z.]+/maps/[^\"']*?[?&]ll=(-?[\d.]+)(?:%2C|,)(-?[\d.]+)[^\"']*", h)
    if m:
        o["c"] = [round(float(m.group(1)), 6), round(float(m.group(2)), 6)]
        z = re.search(r"[?&]z=(\d+)", m.group(0)); mid = re.search(r"mid=([\w-]+)", m.group(0))
        if z: o["z"] = int(z.group(1))
        if mid: o["m"] = mid.group(1)
    elif "google.com/maps" in h:
        o["g"] = re.search(r"https?://[^\"']*google\.com/maps[^\"']*", h).group(0)[:300]
    a = re.search(r"<th>\s*所在地\s*</th>\s*<td[^>]*>(.*?)</td>", h, re.S)
    if a: o["a"] = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", a.group(1))).strip()[:120]
    return o


def main():
    n = json.load(open(ROOT / "public" / "assets" / "national.json", encoding="utf-8"))
    ids = [p["h"][2:].strip("/").lstrip("/") for p in n if p["k"] == "heritage" and p.get("h", "").startswith("$1")]
    d = json.load(open(OUT, encoding="utf-8")) if OUT.exists() else {}
    todo = [i for i in dict.fromkeys(ids) if i.isdigit() and i not in d]
    print("待查", len(todo), flush=True)
    done = [0]

    def run(i):
        r = one(i); time.sleep(0.6)
        with LOCK:
            if r: d[i] = r
            done[0] += 1
            if done[0] % 200 == 0:
                OUT.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8"); print(done[0], flush=True)

    with ThreadPoolExecutor(4) as ex:
        list(ex.map(run, todo))
    OUT.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    v = d.values()
    print("完成", len(d), "有座標", sum("c" in x for x in v), "失效", sum(x["s"] != 200 for x in v))


if __name__ == "__main__":
    main()
