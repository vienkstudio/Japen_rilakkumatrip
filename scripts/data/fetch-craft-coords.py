"""傳統工藝品：從伝統的工芸品産業振興協会各品目頁取「產地組合」名稱與地址，用國土地理院 AddressSearch 查座標。

結果：research/geodata/craft-coords.json {網址末段: {o: 組合名, a: 地址, c: [緯, 經]}}，可中斷續跑。
用法：python -I -X utf8 scripts/data/fetch-craft-coords.py
"""
import html, json, re, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "research" / "geodata" / "craft-coords.json"
UA = "Mozilla/5.0 (compatible; static-data-build/1.0)"


def get(u):
    for t in range(3):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30).read().decode("utf-8", "replace")
        except Exception:
            time.sleep(3 + 4 * t)
    return ""


def finer(t, q):
    """結果要比市町村更細（地理院標題會省略郡名、字）。"""
    q0 = re.sub(r"(都|道|府|県).{1,4}?郡", r"\1", q)
    q0 = re.sub(r"大字|字", "", re.sub(r"[\d０-９].*$", "", q0))
    city = re.match(r".{2,4}?[都道府県].{1,6}?[市区町村]", q0)
    t0 = re.sub(r"大字|字", "", t)
    return bool(city) and t0.startswith(city.group(0)) and len(t0) > len(city.group(0)) + 1


def parse(h):
    i = h.find("■産地組合")
    if i < 0:
        return None
    s = h[i + 5:i + 2500]
    s = re.split(r"</(?:dd|td|section|table|dl)>|■", s)[0]
    L = [x.strip() for x in html.unescape(re.sub(r"<[^>]+>", "\n", s)).replace("\u3000", " ").split("\n") if x.strip()]
    o = L[0] if L else ""
    a = ""
    for k, x in enumerate(L):
        if "〒" in x:
            rest = [re.sub(r"〒?\s*\d{3}-?\d{4}", "", x).strip()] + L[k + 1:k + 4]
            rest = [r for r in rest if r and not re.search(r"TEL|FAX|電話|https?:|@", r, re.I)]
            a = rest[0] if rest else ""
            break
    return {"o": o, "a": a}


def main():
    n = json.load(open(ROOT / "public" / "assets" / "national.json", encoding="utf-8"))
    d = json.load(open(OUT, encoding="utf-8")) if OUT.exists() else {}
    from collections import Counter
    PREF = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split()
    ZH = {"靜岡": "静岡県", "廣島": "広島県", "德島": "徳島県", "鹿兒島": "鹿児島県", "沖繩": "沖縄県"}
    for p in n:
        if p["k"] != "craft" or not p.get("h"):
            continue
        key = p["h"][2:].strip("/")
        if key in d and d[key].get("c"):
            continue
        r = parse(get("https://kougeihin.jp/craft/" + key + "/")) or {}
        time.sleep(0.8)
        pref = ZH.get(p["p"]) or next((x for x in PREF if x.startswith(p["p"])), "")
        a = r.get("a", "")
        if a:
            a = {"上佐々木町梅ノ木48": "愛知県岡崎市上佐々木町梅ノ木48"}.get(a, a)
            q = a if any(a.startswith(x) for x in PREF) else pref + a
            q = re.sub(r"[ 　].*$", "", q) if re.search(r"\d", q.split(" ")[0]) else q.replace(" ", "")
            try:
                f = json.loads(get("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + urllib.parse.quote(q)) or "[]")
            except ValueError:
                f = []
            time.sleep(0.3)
            num = {PREF[i]: f"{i + 1:02d}" for i in range(47)}
            want = num[next((x for x in PREF if q.startswith(x)), pref)]
            for g in f[:5]:
                ac = str(g["properties"].get("addressCode") or "")
                t = g["properties"].get("title", "")
                if (ac and ac.zfill(5)[:2] != want) or not finer(t, q):
                    continue
                lon, lat = g["geometry"]["coordinates"]
                r["c"] = [round(lat, 5), round(lon, 5)]; r["t"] = t
                break
            r["q"] = q
        d[key] = r
        if len(d) % 25 == 0:
            OUT.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8"); print(len(d), flush=True)
    OUT.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    print("完成", len(d), "地址", sum(bool(x.get("a")) for x in d.values()), "座標", sum("c" in x for x in d.values()))


if __name__ == "__main__":
    main()
