"""四市旅遊資料原始包：第一階段全量入庫（可續跑）。

用法：python -X utf8 ingest_four_cities.py <原始包資料夾> <輸出資料夾> [--reset]
輸出：ingest.sqlite、inventory.csv、issues.jsonl、progress.json
每個來源檔登記路徑、來源網址、SHA-256（核對打包清單）、擷取時間、授權、格式、讀取狀態與錯誤；
每筆可解析的原始列／頁面／要素寫入 records，原始欄位以 JSON 保存。
"""
import csv, gzip, hashlib, io, json, os, re, sqlite3, sys, time, zipfile
from datetime import datetime, timezone

SRC, OUT = sys.argv[1], sys.argv[2]
RESET = "--reset" in sys.argv
os.makedirs(OUT, exist_ok=True)
DB = os.path.join(OUT, "ingest.sqlite")
if RESET and os.path.exists(DB):
    os.remove(DB)
con = sqlite3.connect(DB)
con.executescript("""
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS files(
 path TEXT PRIMARY KEY, city TEXT, source_group TEXT, format TEXT, bytes INTEGER,
 sha256_expected TEXT, sha256_actual TEXT, sha256_ok INTEGER, page_html_sha256 TEXT,
 source_url TEXT, source_page TEXT, license TEXT, retrieved_at TEXT, label TEXT,
 status TEXT, raw_rows INTEGER DEFAULT 0, parsed INTEGER DEFAULT 0, failed INTEGER DEFAULT 0, error TEXT, ingested_at TEXT);
CREATE TABLE IF NOT EXISTS records(
 id INTEGER PRIMARY KEY, file TEXT, city TEXT, source_group TEXT, kind TEXT, sheet TEXT, row_no INTEGER,
 raw_id TEXT, url TEXT, title TEXT, lat REAL, lng REAL, coord_basis TEXT, data TEXT, text TEXT, retrieved_at TEXT);
CREATE INDEX IF NOT EXISTS rec_file ON records(file);
CREATE INDEX IF NOT EXISTS rec_group ON records(city, source_group);
""")
ISSUES = open(os.path.join(OUT, "issues.jsonl"), "a", encoding="utf-8", buffering=1)
def issue(path, reason, **kw):
    ISSUES.write(json.dumps({"file": path, "reason": reason, **kw, "at": datetime.now(timezone.utc).isoformat()}, ensure_ascii=False) + "\n")

# ---------- 中繼資料 ----------
ROOT = "原始來源匯入-2026-12-10"
pack = json.load(open(os.path.join(SRC, "打包清單.json"), encoding="utf-8"))
expected = {f["path"]: f for f in pack["files"]}
meta = {}
for m in ["food-source-manifest.json", "places-source-manifest.json", "osaka-prefecture-source-manifest.json",
          "kobe-nowspot-source-manifest.json", "toreta-source-manifest.json", "osaka-mapnavi-catalog-manifest.json"]:
    for it in json.load(open(os.path.join(SRC, ROOT, m), encoding="utf-8")):
        meta[ROOT + "/" + it["local_path"]] = {"source_url": it.get("download_url"), "source_page": it.get("source_page") or it.get("source_repo"),
            "license": it.get("license"), "retrieved_at": it.get("retrieved_at_utc"), "label": it.get("label") or it.get("note")}
PAGE_LICENSE = {"kyoto": "京都市観光協会 網站（著作權歸原網站，僅供查證引用）", "osaka": "大阪観光局 網站（著作權歸原網站）",
                "nagoya": "名古屋観光文化交流局 網站（著作權歸原網站）", "kobe": "神戸観光局 網站（著作權歸原網站）"}
for dirpath, _, names in os.walk(os.path.join(SRC, ROOT)):
    for n in names:
        if not (n.startswith("import-log") and n.endswith(".jsonl")):
            continue
        rel_dir = os.path.relpath(dirpath, os.path.join(SRC, ROOT)).replace("\\", "/")
        group = rel_dir.split("/")[-1]
        for line in open(os.path.join(dirpath, n), encoding="utf-8"):
            try:
                x = json.loads(line)
            except Exception:
                continue
            lp = x.get("local_path")
            if not lp:
                continue
            if "/" not in lp:
                lp = rel_dir + "/" + lp
            city = lp.split("/")[0]
            meta[ROOT + "/" + lp] = {"source_url": x.get("resolved_url") or x.get("url"), "source_page": x.get("url"),
                "license": PAGE_LICENSE.get(city, "原網站著作權；僅供查證引用"), "retrieved_at": x.get("retrieved_at_utc"),
                "page_sha": x.get("sha256"), "label": x.get("title")}

def classify(rel):
    parts = rel.split("/")
    if parts[0] == ROOT:
        if len(parts) == 2:
            return "all", "meta"
        if parts[1] in ("kyoto", "osaka", "nagoya", "kobe"):
            return parts[1], parts[2] if len(parts) > 3 else "meta"
        return "all", parts[1]
    if parts[0].startswith("日本在地餐飲候選"):
        return "all", "retty_candidates"
    return "all", "handoff"

def fmt(rel):
    n = rel.lower()
    for ext in (".html.gz", ".geojson", ".jsonl", ".json", ".csv", ".xlsx", ".pdf", ".xml", ".kmz", ".zip", ".md", ".txt"):
        if n.endswith(ext):
            return ext[1:]
    if n.endswith("/restaurants"):
        return "csv"
    return "other"

# ---------- 解析器 ----------
def decode(b):
    if b[:2] in (b"\xff\xfe", b"\xfe\xff") or b[:200].count(b"\x00") > 20:
        try:
            return b.decode("utf-16"), "utf-16"
        except UnicodeDecodeError:
            pass
    for enc in ("utf-8-sig", "cp932", "euc_jp"):
        try:
            return b.decode(enc), enc
        except UnicodeDecodeError:
            pass
    return b.decode("utf-8", "replace"), "utf-8-replace"

def header_row(rows):
    for i, r in enumerate(rows[:15]):
        cells = [str(c).strip() for c in r if c not in (None, "")]
        if len(cells) >= 3 and sum(not re.fullmatch(r"[\d.,\-/: ]+", c) for c in cells) >= max(2, len(cells) * 0.6):
            return i
    return 0

def to_dicts(rows):
    rows = [list(r) for r in rows]
    if not rows:
        return [], []
    h = header_row(rows)
    head, seen = [], {}
    for j, c in enumerate(rows[h]):
        k = str(c).strip() if c not in (None, "") else f"col{j+1}"
        if k in seen:
            seen[k] += 1; k = f"{k}_{seen[k]}"
        else:
            seen[k] = 1
        head.append(k)
    out = []
    for i, r in enumerate(rows[h + 1:], start=h + 2):
        if not any(c not in (None, "") for c in r):
            continue
        d = {}
        for j, c in enumerate(r):
            k = head[j] if j < len(head) else f"col{j+1}"
            if c not in (None, ""):
                d[k] = c if isinstance(c, (int, float, str)) else str(c)
        out.append((i, d))
    return head, out

LATK = re.compile(r"^(緯度|lat|latitude|y座標|Y)([（(].*)?$", re.I)
LNGK = re.compile(r"^(経度|lng|lon|long|longitude|x座標|X)([（(].*)?$", re.I)
NAMEK = re.compile(r"(名称|施設名|店舗名|屋号|営業所名称|name|名前|タイトル|title)", re.I)
IDK = re.compile(r"^(ID|id|番号|No|NO|許可番号|管理番号|施設ID|_id)$")
def coord_from(d):
    lat = lng = None
    for k, v in d.items():
        ks = str(k).strip()
        try:
            f = float(str(v).strip())
        except Exception:
            continue
        if LATK.match(ks):
            lat = f
        elif LNGK.match(ks):
            lng = f
    if lat and lng and lat > 100 and 20 < lng < 50:
        lat, lng = lng, lat  # 原檔緯度／經度欄名對調（例：大阪市許可資料）
    return (lat, lng) if lat and lng and 20 < lat < 50 and 120 < lng < 155 else (None, None)

def name_from(d):
    for k, v in d.items():
        if NAMEK.search(str(k)) and isinstance(v, str) and v.strip():
            return v.strip()[:200]
    return None

def id_from(d):
    for k, v in d.items():
        if IDK.match(str(k).strip()):
            return str(v)[:120]
    return None

def rows_csv(b):
    text, enc = decode(b)
    sample = text[:5000]
    delim = "\t" if sample.count("\t") > sample.count(",") else ","
    rows = list(csv.reader(io.StringIO(text, newline=""), delimiter=delim))
    head, out = to_dicts(rows)
    return [("row", None, i, d) for i, d in out], {"encoding": enc, "header": head, "raw_rows": max(0, len(rows) - 1)}

def rows_xlsx(b):
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(b), read_only=True, data_only=True)
    recs, raw = [], 0
    for ws in wb.worksheets:
        rows = list(ws.iter_rows(values_only=True))
        raw += max(0, len(rows) - 1)
        head, out = to_dicts(rows)
        recs += [("row", ws.title, i, d) for i, d in out]
    return recs, {"sheets": wb.sheetnames, "raw_rows": raw}

def rows_pdf(b):
    # 京都的許可 PDF 與同月 XLSX 內容相同；PDF 以文字行入庫（快），表格欄位以 XLSX 為準。
    from pypdf import PdfReader
    recs, raw = [], 0
    for pn, page in enumerate(PdfReader(io.BytesIO(b)).pages, start=1):
        t = page.extract_text() or ""
        recs.append(("pdf_page", f"p{pn}", pn, {"text": t}))
        for ln, line in enumerate(t.splitlines(), 1):
            if line.strip():
                raw += 1
                recs.append(("pdf_line", f"p{pn}", ln, {"line": line.strip()}))
    return recs, {"raw_rows": raw}

def rows_pdf_tables(b):
    import pdfplumber
    recs, raw = [], 0
    with pdfplumber.open(io.BytesIO(b)) as pdf:
        header = None
        for pn, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables()
            if not tables:
                t = page.extract_text() or ""
                if t.strip():
                    recs.append(("pdf_page", f"p{pn}", pn, {"text": t}))
                continue
            for tb in tables:
                for ri, r in enumerate(tb):
                    raw += 1
                    cells = [(c or "").replace("\n", " ").strip() for c in r]
                    if not any(cells):
                        continue
                    if header is None or (cells == header):
                        if header is None and sum(bool(c) for c in cells) >= 3:
                            header = cells
                        continue
                    d = {(header[j] if header and j < len(header) and header[j] else f"col{j+1}"): c for j, c in enumerate(cells) if c}
                    recs.append(("row", f"p{pn}", ri + 1, d))
    return recs, {"raw_rows": raw}

def items_json(obj):
    if isinstance(obj, dict) and obj.get("type") == "FeatureCollection":
        for i, f in enumerate(obj.get("features", []), 1):
            yield "feature", i, f
    elif isinstance(obj, dict) and isinstance(obj.get("elements"), list):
        for i, e in enumerate(obj["elements"], 1):
            yield "osm_element", i, e
    elif isinstance(obj, list):
        for i, x in enumerate(obj, 1):
            yield "json_item", i, x
    elif isinstance(obj, dict):
        lists = [(k, v) for k, v in obj.items() if isinstance(v, list) and v and isinstance(v[0], dict)]
        if lists:
            k, v = max(lists, key=lambda kv: len(kv[1]))
            for i, x in enumerate(v, 1):
                yield "json_item", i, x
        else:
            yield "json_doc", 1, obj

def feature_coord(kind, x):
    try:
        if kind == "feature" and x.get("geometry", {}).get("type") == "Point":
            lng, lat = x["geometry"]["coordinates"][:2]; return float(lat), float(lng), "geojson"
        if kind == "osm_element":
            if "lat" in x:
                return x["lat"], x["lon"], "osm_node"
            if "center" in x:
                return x["center"]["lat"], x["center"]["lon"], "osm_center"
        if isinstance(x, dict):
            lat, lng = x.get("lat"), x.get("lng") or x.get("lon")
            if isinstance(lat, (int, float)) and isinstance(lng, (int, float)):
                return lat, lng, "json"
            la, ln = coord_from(x)
            if la:
                return la, ln, "json_fields"
    except Exception:
        pass
    return None, None, None

def item_name(kind, x):
    if not isinstance(x, dict):
        return None
    if kind == "feature":
        return name_from(x.get("properties") or {})
    if kind == "osm_element":
        t = x.get("tags") or {}
        return t.get("name") or t.get("name:ja")
    return x.get("name_ja") or x.get("title") or x.get("name") or name_from(x)

def item_id(kind, x):
    if not isinstance(x, dict):
        return None
    if kind == "osm_element":
        return f"{x.get('type')}/{x.get('id')}"
    return str(x.get("id") or x.get("@id") or x.get("url") or "")[:200] or None

# ---------- 網頁 ----------
from lxml import html as LH
def clean(s):
    return re.sub(r"\s+", " ", s or "").strip()

def page_extract(h, url):
    doc = LH.fromstring(h)
    for bad in doc.xpath("//script[not(@type='application/ld+json')]|//style|//noscript"):
        bad.drop_tree()
    og = doc.xpath("string(//meta[@property='og:title']/@content)")
    h1 = clean(doc.xpath("string((//h1)[1])"))
    title = clean(doc.xpath("string(//title)"))
    desc = doc.xpath("string(//meta[@name='description']/@content)")
    pairs = []
    for dl in doc.xpath("//dl"):
        for dt in dl.xpath("./dt|./div/dt"):
            dd = dt.getnext()
            if dd is not None and dd.tag == "dd":
                k, v = clean(dt.text_content()), clean(dd.text_content())
                if k and v and len(k) <= 30:
                    pairs.append([k, v[:600]])
    for tr in doc.xpath("//tr"):
        th, td = tr.xpath("./th"), tr.xpath("./td")
        if len(th) == 1 and len(td) >= 1:
            k, v = clean(th[0].text_content()), clean(" ".join(t.text_content() for t in td))
            if k and v and len(k) <= 30:
                pairs.append([k, v[:600]])
    ld = []
    for s in doc.xpath("//script[@type='application/ld+json']/text()"):
        try:
            o = json.loads(s)
            ld += o if isinstance(o, list) else [o]
        except Exception:
            pass
    ld = [o for o in ld if isinstance(o, dict) and o.get("@type") != "BreadcrumbList"]
    crumbs = [clean(x) for x in doc.xpath("//*[contains(@class,'breadcrumb') or @id='breadcrumb']//li//text()") if clean(x)]
    main = doc.xpath("//main") or doc.xpath("//article") or doc.xpath("//*[@id='main' or @id='content' or contains(@class,'main')]") or [doc]
    text = clean(main[0].text_content())[:6000]
    return {"og_title": og, "h1": h1, "title": title, "description": desc, "pairs": pairs, "jsonld": ld, "breadcrumbs": crumbs[:12]}, text, (h1 or og or title)

COORD_RES = [
    ("jsonld", re.compile(r'"latitude"\s*:\s*"?(3[3-6]\.\d{3,})"?\s*,\s*"longitude"\s*:\s*"?(13[4-8]\.\d{3,})')),
    ("map_q", re.compile(r'[?&;](?:q|ll|center|daddr|destination)=(3[3-6]\.\d{4,})\s*,\s*(13[4-8]\.\d{4,})')),
    ("gmap_embed", re.compile(r'!2d(13[4-8]\.\d{4,})!3d(3[3-6]\.\d{4,})')),
    ("data_attr", re.compile(r'data-lat(?:itude)?="(3[3-6]\.\d{4,})"[^>]*data-(?:lng|lon|longitude)="(13[4-8]\.\d{4,})"')),
    ("latlng_js", re.compile(r'LatLng\(\s*(3[3-6]\.\d{4,})\s*,\s*(13[4-8]\.\d{4,})')),
]
def page_coords(h):
    found = []
    for basis, rx in COORD_RES:
        for m in rx.finditer(h):
            a, b = m.groups()
            lat, lng = (float(b), float(a)) if basis == "gmap_embed" else (float(a), float(b))
            found.append((round(lat, 6), round(lng, 6), basis))
    uniq = []
    for f in found:
        if not any(abs(f[0] - u[0]) < 1e-5 and abs(f[1] - u[1]) < 1e-5 for u in uniq):
            uniq.append(f)
    return uniq

# ---------- 主流程 ----------
def sha(b):
    return hashlib.sha256(b).hexdigest()

def insert(rel, city, group, kind, sheet, row_no, raw_id, url, title, lat, lng, basis, data, text, ret):
    con.execute("INSERT INTO records(file,city,source_group,kind,sheet,row_no,raw_id,url,title,lat,lng,coord_basis,data,text,retrieved_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (rel, city, group, kind, sheet, row_no, raw_id, url, title, lat, lng, basis, json.dumps(data, ensure_ascii=False, default=str) if data is not None else None, text, ret))

def ingest(rel, path):
    city, group = classify(rel)
    f = fmt(rel)
    m = meta.get(rel, {})
    b = open(path, "rb").read()
    exp = expected.get(rel, {})
    actual = sha(b)
    row = dict(path=rel, city=city, source_group=group, format=f, bytes=len(b), sha256_expected=exp.get("sha256"), sha256_actual=actual,
               sha256_ok=None if not exp else int(exp.get("sha256") == actual), page_html_sha256=m.get("page_sha"),
               source_url=m.get("source_url"), source_page=m.get("source_page"), license=m.get("license"), retrieved_at=m.get("retrieved_at"), label=m.get("label"))
    if exp and exp.get("sha256") != actual:
        issue(rel, "sha256 與打包清單不符", expected=exp.get("sha256"), actual=actual)
    ret = m.get("retrieved_at")
    con.execute("DELETE FROM records WHERE file=?", (rel,))
    parsed = failed = raw = 0
    info = {}
    try:
        if f == "html.gz":
            raw = 1
            hb = gzip.decompress(b)
            if m.get("page_sha") and sha(hb) != m["page_sha"]:
                issue(rel, "解壓後 HTML 的 SHA-256 與擷取日誌不符")
            h, enc = decode(hb)
            data, text, title = page_extract(h, m.get("source_url"))
            coords = page_coords(h)
            data["coords_found"] = coords
            lat, lng, basis = coords[0] if len(coords) == 1 else (coords[0] if coords else (None, None, None))
            if len(coords) > 1:
                basis = (basis or "") + f"|multiple:{len(coords)}"
            insert(rel, city, group, "page", None, None, None, m.get("source_url"), title, lat, lng, basis, data, text, ret)
            parsed = 1
        elif f == "csv":
            recs, info = rows_csv(b); raw = info["raw_rows"]
            for kind, sheet, rn, d in recs:
                lat, lng = coord_from(d)
                insert(rel, city, group, kind, sheet, rn, id_from(d), None, name_from(d), lat, lng, "source_fields" if lat else None, d, None, ret); parsed += 1
        elif f == "xlsx":
            recs, info = rows_xlsx(b); raw = info["raw_rows"]
            for kind, sheet, rn, d in recs:
                lat, lng = coord_from(d)
                insert(rel, city, group, kind, sheet, rn, id_from(d), None, name_from(d), lat, lng, "source_fields" if lat else None, d, None, ret); parsed += 1
        elif f == "pdf":
            recs, info = rows_pdf(b); raw = info["raw_rows"] or len(recs)
            for kind, sheet, rn, d in recs:
                insert(rel, city, group, kind, sheet, rn, None, None, None, None, None, None, d if kind != "pdf_page" else None, d.get("text") if kind == "pdf_page" else None, ret); parsed += 1
        elif f in ("json", "geojson"):
            obj = json.loads(decode(b)[0])
            for kind, i, x in items_json(obj):
                raw += 1
                lat, lng, basis = feature_coord(kind, x)
                insert(rel, city, group, kind, None, i, item_id(kind, x), (x.get("url") if isinstance(x, dict) else None), item_name(kind, x), lat, lng, basis, x, None, ret); parsed += 1
        elif f == "jsonl":
            for i, line in enumerate(decode(b)[0].splitlines(), 1):
                if not line.strip():
                    continue
                raw += 1
                try:
                    x = json.loads(line)
                except Exception as e:
                    failed += 1; issue(rel, "JSONL 行無法解析", line=i, error=str(e)); continue
                insert(rel, city, group, "log_line", None, i, None, x.get("url") if isinstance(x, dict) else None, None, None, None, None, x, None, ret); parsed += 1
        elif f == "xml":
            t = decode(b)[0]
            for i, loc in enumerate(re.findall(r"<loc>\s*([^<]+?)\s*</loc>", t), 1):
                raw += 1
                insert(rel, city, group, "sitemap_url", None, i, None, loc, None, None, None, None, None, None, ret); parsed += 1
        elif f == "kmz":
            z = zipfile.ZipFile(io.BytesIO(b))
            for n in z.namelist():
                if n.lower().endswith(".kml"):
                    k = z.read(n).decode("utf-8", "replace")
                    for i, pm in enumerate(re.findall(r"<Placemark>(.*?)</Placemark>", k, re.S), 1):
                        raw += 1
                        nm = re.search(r"<name>(.*?)</name>", pm, re.S)
                        co = re.search(r"<coordinates>\s*([\d.\-]+),([\d.\-]+)", pm)
                        insert(rel, city, group, "kml_placemark", n, i, None, None, clean(nm.group(1)) if nm else None,
                               float(co.group(2)) if co else None, float(co.group(1)) if co else None, "kml" if co else None, {"kml": pm[:4000]}, None, ret); parsed += 1
        elif f == "zip":
            z = zipfile.ZipFile(io.BytesIO(b))
            for n in z.namelist():
                if n.endswith("/"):
                    continue
                if n.lower().endswith(".json"):
                    try:
                        obj = json.loads(z.read(n).decode("utf-8-sig"))
                    except Exception as e:
                        failed += 1; issue(rel, "壓縮檔內 JSON 無法解析", inner=n, error=str(e)); continue
                    for kind, i, x in items_json(obj):
                        raw += 1
                        lat, lng, basis = feature_coord(kind, x)
                        insert(rel, city, group, kind, n, i, item_id(kind, x), None, item_name(kind, x), lat, lng, basis, x, None, ret); parsed += 1
                else:
                    raw += 1
                    insert(rel, city, group, "zip_member", n, None, None, None, n, None, None, None, {"bytes": z.getinfo(n).file_size}, None, ret); parsed += 1
        elif f in ("md", "txt"):
            raw = 1
            insert(rel, city, group, "document", None, None, None, None, os.path.basename(rel), None, None, None, None, decode(b)[0], ret); parsed = 1
        else:
            raw = 1; failed = 1; issue(rel, "未支援的格式")
        status = "done" if not failed else ("partial" if parsed else "failed")
    except Exception as e:
        con.execute("DELETE FROM records WHERE file=?", (rel,))
        status, failed, parsed = "failed", max(1, raw), 0
        row["error"] = f"{type(e).__name__}: {e}"[:500]
        issue(rel, "解析失敗", error=row["error"])
    row.update(status=status, raw_rows=raw, parsed=parsed, failed=failed, ingested_at=datetime.now(timezone.utc).isoformat())
    row.setdefault("error", None)
    if info.get("encoding"):
        row["label"] = (row["label"] or "") + f" [{info['encoding']}]"
    con.execute("INSERT OR REPLACE INTO files(" + ",".join(row) + ") VALUES(" + ",".join("?" * len(row)) + ")", list(row.values()))

done = {r[0] for r in con.execute("SELECT path FROM files WHERE status IN ('done','partial')")}
all_files = []
for dirpath, _, names in os.walk(SRC):
    for n in names:
        rel = os.path.relpath(os.path.join(dirpath, n), SRC).replace("\\", "/")
        if rel == "打包清單.json":
            continue
        all_files.append(rel)
all_files.sort()
missing = sorted(set(expected) - set(all_files))
for rel in missing:
    issue(rel, "打包清單有列但壓縮包中找不到")
t0 = time.time(); n = 0
for rel in all_files:
    if rel in done:
        continue
    ingest(rel, os.path.join(SRC, rel)); n += 1
    if n % 200 == 0:
        con.commit()
        json.dump({"updated_at": datetime.now(timezone.utc).isoformat(), "files_total": len(all_files), "files_done": len(done) + n, "last_file": rel}, open(os.path.join(OUT, "progress.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"{len(done)+n}/{len(all_files)} {time.time()-t0:.0f}s", flush=True)
con.commit()

# ---------- 盤點 ----------
inv = con.execute("""SELECT city, source_group, format, COUNT(*), SUM(raw_rows), SUM(parsed), SUM(failed),
 SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END), SUM(CASE WHEN sha256_ok=0 THEN 1 ELSE 0 END) FROM files GROUP BY 1,2,3 ORDER BY 1,2,3""").fetchall()
with open(os.path.join(OUT, "inventory.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["城市", "來源", "格式", "掃描檔數", "原始列數", "成功解析數", "失敗數", "失敗檔數", "SHA不符檔數"])
    w.writerows(inv)
tot = con.execute("SELECT COUNT(*), SUM(raw_rows), SUM(parsed), SUM(failed), SUM(status='failed'), SUM(sha256_ok=0) FROM files").fetchone()
json.dump({"updated_at": datetime.now(timezone.utc).isoformat(), "stage": "phase1_ingest_complete", "files_total": len(all_files), "files_in_manifest": len(expected),
           "files_missing_from_pack": len(missing), "files_done": tot[0], "raw_rows": tot[1], "parsed_records": tot[2], "failed_records": tot[3], "failed_files": tot[4], "sha_mismatch": tot[5]},
          open(os.path.join(OUT, "progress.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("files", tot[0], "raw", tot[1], "parsed", tot[2], "failed", tot[3], "failed_files", tot[4], "sha_mismatch", tot[5], "missing", len(missing))
