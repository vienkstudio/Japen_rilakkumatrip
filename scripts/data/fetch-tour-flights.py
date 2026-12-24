"""新魅力每個行程抓一頁，取出航空公司與出發機場（列表頁沒有）。先跑 fetch-tours.py。
輸出 research/geodata/tours-flights.json {團號: [航空, 出發機場]}；已抓過的不重抓。"""
import html, json, re, time, urllib.request
from pathlib import Path
D = Path(__file__).resolve().parents[2] / "research/geodata"; OUT = D / "tours-flights.json"
rows = json.loads((D / "tours-raw.json").read_text(encoding="utf-8"))["newamazing"]["rows"]
done = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
first = {}
for r in rows: first.setdefault(r["title"], r["code"])
for n, code in enumerate(c for c in first.values() if c not in done):
    try:
        b = urllib.request.urlopen(urllib.request.Request("https://www.newamazing.com.tw/EW/GO/GroupDetail.asp?prodCd=" + code, headers={"User-Agent": "travel-atlas-data/1.0"}), timeout=60).read().decode("utf-8", "replace")
        s = re.sub(r"[\s/]+", " ", html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", "/", b, flags=re.S)))
        m = re.search(r"飛行時間 \d+ (\S+) (\S+) (\S+?(?:機場|空港))", s)
        done[code] = [m[1], m[3]] if m else ["", ""]
    except Exception as e: print(code, str(e)[:60], flush=True)
    if n % 20 == 0: OUT.write_text(json.dumps(done, ensure_ascii=False), encoding="utf-8"); print(n, code, done.get(code), flush=True)
    time.sleep(2.5)
OUT.write_text(json.dumps(done, ensure_ascii=False), encoding="utf-8"); print("完成", len(done))
