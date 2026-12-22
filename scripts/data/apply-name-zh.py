"""把日文（含假名）地點名換成繁中名，原名留在日文欄位。

對照表：research/geodata/name-zh.json（{日文原名: 繁中名}，翻譯整理而成，可手動修正後重跑）。
作用檔：public/assets/extra.json（t 換中文；j 本來就是日文）、public/assets/national.json（t 換中文，原名存 j）、
        public/assets/city/*.json（title 換中文，japanese 留原名）。
可重複執行：以 j（原名）為準查表。build-extra.py、build-national.py 重跑後要再跑本檔。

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
        if p["k"] == "rilanowa": continue
        ja = p.get("j") or p["t"]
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
    left = sum(1 for p in x["places"] if KANA.search(p["t"])) + sum(1 for p in nat if p["k"] != "rilanowa" and KANA.search(p["t"]))
    print("extra 換名", n1, "national 換名", n2, "四市換名", n3, "extra/national 仍含假名", left)


if __name__ == "__main__":
    main()
