"""把 tours-raw / tours-flights / lives-raw 整理成網站用的 public/assets/tours.json 與 feed.json。
順序：fetch-tours.py → fetch-tour-flights.py、fetch-lives.py → 本檔。改完資料記得把 decide.js 的 VER 加 1。"""
import html, json, re, datetime, statistics, unicodedata
from collections import defaultdict
from pathlib import Path
R = Path(__file__).resolve().parents[2]; G = R / "research/geodata"; A = R / "public/assets"
rd = lambda p: json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
raw, fl, lv = rd(G / "tours-raw.json"), rd(G / "tours-flights.json"), rd(G / "lives-raw.json")
today = datetime.date.today().isoformat(); BASE = datetime.date.today().replace(day=1)
nf = lambda s: unicodedata.normalize("NFKC", html.unescape(html.unescape(str(s or "")))).strip()

# ---------- 跟團 ----------
AG = [["新魅力旅遊", "https://www.newamazing.com.tw/"], ["世邦旅遊", "https://www.4p.com.tw/"], ["山富旅遊", "https://www.travel4u.com.tw/"], ["良友旅行社", "https://www.ftstour.com.tw/"]]
REG = ["北海道", "東北", "關東", "中部北陸", "關西", "中國四國", "九州", "沖繩"]
CODE = {"CTS": 0, "SPK": 0, "HKD": 0, "AKJ": 0, "OBO": 0, "KUH": 0, "MMB": 0, "AOJ": 1, "SDJ": 1, "HNA": 1, "AXT": 1, "GAJ": 1, "FKS": 1, "TYO": 2, "NRT": 2, "HND": 2, "IBR": 2, "KIJ": 3, "NGO": 3, "KMQ": 3, "TOY": 3, "FSZ": 3, "MMJ": 3, "OSA": 4, "KIX": 4, "UKB": 4, "TAK": 5, "MYJ": 5, "HIJ": 5, "OKJ": 5, "YGJ": 5, "TKS": 5, "KCZ": 5, "FUK": 6, "KMJ": 6, "KOJ": 6, "KMI": 6, "OIT": 6, "HSG": 6, "NGS": 6, "KKJ": 6, "OKA": 7, "ISG": 7, "MMY": 7, "SHI": 7}
def region(code, title):
    c = re.sub(r"^M(?=[A-Z]{3})", "", re.match(r"[A-Z]+", code)[0])[:3]
    if c not in CODE: return None
    r = CODE[c]
    if r == 4 and re.search("山陰|山陽|四國|小豆島|鳥取|出雲", title): r = 5
    if r in (2, 4) and re.search("立山|黑部|合掌村|白川鄉", title) and not re.search("東京|京都", title): r = 3
    return REG[r]
TAG = [("溫泉", "溫泉|泡湯"), ("玩雪", "玩雪|雪樂園|雪盆|滑雪|雪上"), ("樹冰", "樹冰"), ("破冰船・流冰", "破冰|流冰"), ("賞櫻", "櫻(?!之馬場|城彩苑)"), ("賞楓", "賞楓|楓紅|紅葉"), ("雪牆・立山黑部", "雪牆|雪壁|立山黑部"), ("花海", "薰衣草|芝櫻|花海|粉蝶花|鬱金香|紫藤"), ("螃蟹大餐", "蟹"), ("和牛", "和牛|神戶牛|飛驒牛|近江牛|松阪牛"), ("採水果", "採.{0,4}(草莓|果|葡萄|蘋果|櫻桃)|草莓.{0,2}放題"), ("主題樂園", "環球|迪士尼|樂高|豪斯登堡|吉卜力|哈利波特|主題樂園|富士急"), ("動物・水族館", "動物園|水族館|狐狸村|海洋世界|海洋公園|貓島|鹿"), ("觀光列車", "鐵道(?!館)|列車|小火車|萌熊電車"), ("遊船", "遊船|遊覽船|觀光船|搖船|水上巴士"), ("合掌村", "合掌村|白川鄉"), ("世界遺產", "世界遺產|世界文化遺產|姬路城|嚴島神社|清水寺|金閣寺|日光東照宮"), ("和服・手作體驗", "和服|DIY|手作|手拉|(?:染|製作|壽司|菓子|陶|茶道|忍者).{0,4}體驗"), ("半自助・機加酒", r"半自[由助]|自由行|機\+?酒"), ("只有機票", "計[劃畫](?:旅遊)?(?:機)?票|(?<!不含)機票"), ("不進免稅店", "不進免稅|無購物|不進店|NO ?SHOPPING"), ("親子", "親子|童趣")]
AIR = {"星宇": "星宇航空", "長榮": "長榮航空", "華航": "中華航空", "國泰": "國泰航空", "酷航": "酷航", "亞航": "亞洲航空", "泰越捷": "泰越捷航空", "台虎": "台灣虎航", "虎航": "台灣虎航", "中虎": "台灣虎航", "樂桃": "樂桃航空", "捷星": "捷星航空", "泰獅": "泰國獅航"}
def port(s):
    for k, v in (("桃園", "桃園"), ("松山", "台北松山"), ("清泉岡", "台中"), ("台中", "台中"), ("小港", "高雄"), ("高雄", "高雄"), ("台南", "台南"), ("花蓮", "花蓮")):
        if k in s: return v
    return ""
air = lambda s: next((v for k, v in AIR.items() if k in s), s if s.endswith("航空") else "")
off = lambda d: (datetime.date.fromisoformat(d) - BASE).days
its = {}      # (旅行社, 行程) → 行程
def add(ag, key, title, line, days, reg, prt, al, text, url, mn, dep):
    if not reg or dep[0] < today or not dep[1]: return
    x = its.setdefault((ag, key), dict(ag=ag, title=title, line=line, days=days, reg=reg, port=prt, air=al, text=text, url=url, min=mn, dep={}))
    o = x["dep"].get(dep[0])
    if not o or (dep[3], -dep[1]) > (o[3], -o[1]): x["dep"][dep[0]] = dep
nz = raw["newamazing"]["rows"]; flight = {}
for r in nz:
    if r["code"] in fl: flight[r["title"]] = fl[r["code"]]
for r in sorted(nz, key=lambda r: r["date"]):
    if "包團" in r["btn"]: continue
    t = nf(r["title"]); a = flight.get(r["title"], ["", ""]); ok = "報名" in r["btn"] and "滿" not in r["tags"]
    add(0, t, t, "", r["days"], region(r["code"], t), port(a[1]) or port(t), air(a[0]) or air(t), t, "https://www.newamazing.com.tw/EW/GO/GroupDetail.asp?prodCd=" + r["code"], 0, (r["date"].replace("/", "-"), r["price"], -1, int(ok)))
for r in raw["spunk"]["rows"]:
    m = re.search(r"/可售/(\d+)", r["text"]); n = int(m[1]) if m else -1; t = nf(r["title"])
    add(1, t + r["air"], t, "", r["days"], region(r["code"], t), port(r["port"]), air(r["air"]) or r["air"], t, f"https://www.4p.com.tw/products/group/detail?id={r['code']}&sacct_no=23420481", 0, (r["date"].replace("/", "-"), r["price"], n, int(n != 0)))
for r in raw["richmond"]["rows"]:
    c = r["crumb"][-1]; h = r["head"].rsplit("/" + c, 1)[-1]; p = [nf(x) for x in h.split("/") if x.strip()]; line = re.sub(r"^[\s\-~～〜－–:、.]+", "", p[0]) if p else ""
    m = re.search(r"(\d+)[日天]", nf(c)); d = int(m[1]) if m else int(re.match(r"[A-Z]+(\d\d)", r["code"])[1])
    for (dt, seat, price) in r["dep"]: add(2, r["code"], re.sub(r"[-－]?(台北|台中|高雄|台南)出發$", "", nf(c)), line, d, region(r["code"], c + line), port(r["port"]), air(r["air"]) or r["air"], c + line + r["kw"], r["url"], r["min"], (dt, price, seat, int(seat > 0)))
AREA = {"北陸": "中部北陸", "四國": "中國四國", "東京": "關東"}
for r in raw.get("fts", {}).get("rows", []):      # 良友：只有官網頁面列出的行程
    t = re.sub(r"^\[策略聯盟\]", "", nf(r["title"])); m = re.match(r"(.*?\d日)(.*)", t); reg = AREA.get(r["area"], r["area"])
    if reg not in REG: print("良友地區不明", r["code"], r["area"]); continue
    for (dt, seat, price) in r["dep"]: add(3, r["code"], m[1] if m else t, re.sub(r"^\([^)]*\)", "", m[2]).strip() if m else "", r["days"], reg, port(r["port"]), air(r["air"]) or r["air"], t, r["url"], 0, (dt, price, seat, int(seat > 0)))
# 沒有標出發地又查不到的不猜
tags = [t for t, _ in TAG]; AIRONLY = tags.index("只有機票"); rows = []
for x in its.values():
    dep = sorted(x["dep"].values()); x["tagx"] = [i for i, (_, p) in enumerate(TAG) if re.search(p, nf(x["text"]))]
    rows.append([x["ag"], x["title"], x["line"][:90], x["days"], x["reg"], x["port"], x["air"], x["tagx"], x["url"], x["min"], [v for d in dep for v in (off(d[0]), d[1], d[2], d[3])]])
stat = {}
for reg in ["全部"] + REG:
    by = defaultdict(list)
    for x in its.values():
        if reg != "全部" and x["reg"] != reg or AIRONLY in x["tagx"]: continue      # 只賣機票的不算進團費
        m = defaultdict(list)
        for d in x["dep"].values():
            if d[3]: m[int(d[0][5:7])].append(d[1])
        for k, v in m.items(): by[k].append(min(v))
    stat[reg] = {k: [min(v), int(statistics.median(v)), len(v)] for k, v in sorted(by.items()) if len(v) >= (5 if reg == "全部" else 1)}
pick = [[reg, *min(((m, s[0], s[2]) for m, s in stat[reg].items()), key=lambda z: z[1])] for reg in REG if stat[reg]]
chk = max(v["checked"] for v in raw.values() if v.get("checked"))
(A / "tours.json").write_text(json.dumps(dict(base=BASE.isoformat(), checked=chk, note="新魅力沒有公開剩餘名額，只標可報名或候補；良友只收官網頁面列出的行程。", agencies=AG, regions=[r for r in REG if stat[r]], tags=tags, rows=rows), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# ---------- 演唱會 ----------
PREF = {"東京ドーム": "東京", "京セラドーム大阪": "大阪", "大阪城ホール": "大阪", "日本武道館": "東京", "東京ガーデンシアター": "東京", "有明アリーナ": "東京", "幕張メッセ": "千葉", "横浜アリーナ": "神奈川"}
VZH = {"東京ドーム": "東京巨蛋", "京セラドーム大阪": "京瓷巨蛋大阪", "大阪城ホール": "大阪城音樂廳", "日本武道館": "日本武道館", "東京ガーデンシアター": "東京花園劇院", "有明アリーナ": "有明體育館", "幕張メッセ": "幕張展覽館", "横浜アリーナ": "橫濱體育館"}
LIVE = {"コンサート", "音楽・芸能", "一般", "コンサート・ショー", "音楽イベント"}
HOME = {"東京ドーム": "https://www.tokyo-dome.co.jp/dome/event/schedule.html", "京セラドーム大阪": "https://www.kyoceradome-osaka.jp/schedule/", "大阪城ホール": "https://www.osaka-johall.com/", "日本武道館": "https://www.nipponbudokan.or.jp/", "横浜アリーナ": "https://www.yokohama-arena.co.jp/"}
sh = []
for x in lv["venues"]:
    ti, ar = nf(x["title"]), nf(x["artist"])
    if x["kind"] not in LIVE and not re.search(r"LIVE|TOUR|CONCERT|コンサート", ti, re.I) or re.search("成人|二十歳|入学式|卒業式|式典|追悼|Private", ti): continue
    if ti.startswith("出演者"): ti, ar = ar, ti.split(":", 1)[-1].strip()
    sh.append((x["venue"], ti, ar if ar != ti else "", x["date"], x.get("end") or x["date"], x["url"], nf(x["price"])))
for k, v in lv.items():
    if k.startswith("yokohama_"):
        for x in v:
            if str(x.get("category")) == "1": sh.append(("横浜アリーナ", nf(x["title"]), nf(x["artist"] or ""), x["date1"], x["date2"] or x["date1"], x["url"] or "https://www.yokohama-arena.co.jp" + x["path"], ""))
grp = {}
for s in sorted(sh, key=lambda s: s[3]):
    k = (s[0], re.sub(r"\W|day\d", "", s[1].lower())); g = grp.get(k)
    if g and (datetime.date.fromisoformat(s[3]) - datetime.date.fromisoformat(g["days"][-1])).days <= 10:
        if s[3] != g["days"][-1]: g["days"].append(s[3])
        g["e"] = max(g["e"], s[4]); continue
    grp[k if not g else k + (s[3],)] = dict(t="concert", n=s[1], a=s[2], v=VZH[s[0]], vj=s[0], p=[PREF[s[0]]], s=s[3], e=s[4], u=s[5] or HOME.get(s[0], ""), days=[s[3]])
lives = [g for g in grp.values() if g["e"] >= today]
for g in lives: g["d"] = len(g.pop("days"))

# ---------- 動漫・角色 ----------
WORK = [l.split("=") for l in """リラックマ=拉拉熊
すみっコ=角落小夥伴
ちいかわ=吉伊卡哇
鬼滅の刃=鬼滅之刃
呪術廻戦=咒術迴戰
ヒーローアカデミア|ヒロアカ=我的英雄學院
SPY×FAMILY|スパイファミリー=SPY×FAMILY 間諜家家酒
名探偵コナン|青山剛昌=名偵探柯南
ワンピース|ONE PIECE=航海王
ポケモン|ポケットモンスター=寶可夢
ハイキュー=排球少年!!
ブルーロック=藍色監獄
WIND BREAKER=防風少年
東京リベンジャーズ|東リベ=東京復仇者
Dr.STONE|ドクスト=Dr.STONE 新石紀
転生したらスライム|転スラ=轉生史萊姆
薬屋のひとりごと=藥師少女的獨語
銀魂=銀魂
黒執事=黑執事
黒子のバスケ=影子籃球員
刀剣乱舞=刀劍亂舞
にじさんじ|NIJISANJI=彩虹社 NIJISANJI
ホロライブ|hololive=hololive
アイドルマスター|アイマス|学マス=偶像大師
アイドリッシュセブン|アイナナ=IDOLiSH7
あんさんぶるスターズ|あんスタ=偶像夢幻祭
ヒプノシスマイク|ヒプマイ=催眠麥克風
ラブライブ=LoveLive!
初音ミク|プロセカ|プロジェクトセカイ=初音未來・世界計畫
ウマ娘=賽馬娘
まどか☆?マギカ|まどマギ=魔法少女小圓
プリキュア|ぷちきゅあ=光之美少女
セーラームーン=美少女戰士
シンフォギア=戰姬絕唱
コードギアス=Code Geass 反叛的魯路修
攻殻機動隊=攻殼機動隊
ガンダム=機動戰士鋼彈
エヴァンゲリオン=福音戰士
仮面ライダー|KAMEN RIDER=假面騎士
CITY HUNTER|シティーハンター=城市獵人
COBRA=眼鏡蛇 COBRA
遊☆?戯☆?王=遊戲王
五等分の花嫁=五等分的新娘
桃源暗鬼=桃源暗鬼
ワールドトリガー=境界觸發者
メダリスト=金牌得主
日本三國=日本三國
忍たま=忍者亂太郎
フルーツバスケット|フルバ=魔法水果籃
ダンガンロンパ=槍彈辯駁
ドラゴンクエスト|ドラクエ=勇者鬥惡龍
ファイナルファンタジー|FINAL FANTASY=Final Fantasy
第五人格|Identity V=第五人格
レイトン=雷頓教授
MY MELODY|マイメロ=美樂蒂
クロミ=酷洛米
シナモロール=大耳狗喜拿
サンリオ=三麗鷗
シルバニア=森林家族
カピバラさん=水豚君
スヌーピー|PEANUTS|SNOOPY=史努比
ミッフィー|miffy=米飛兔
ムーミン=嚕嚕米
パンどろぼう=麵包小偷
ドラえもん=哆啦A夢
クレヨンしんちゃん=蠟筆小新
ドラゴンボール=七龍珠
ジョジョ=JoJo 的奇妙冒險
進撃の巨人=進擊的巨人
チェンソーマン=鏈鋸人
推しの子=我推的孩子
フリーレン=葬送的芙莉蓮
ぼっち・ざ・ろっく=孤獨搖滾！
ダンダダン=膽大黨
怪獣8号=怪獸 8 號
ゴールデンカムイ=黃金神威
文豪ストレイドッグス|文スト=文豪野犬
テニスの王子様|テニプリ=網球王子
SLAM DUNK|スラムダンク=灌籃高手
NARUTO|ナルト=火影忍者
HUNTER×HUNTER=獵人
BLEACH=死神
ジブリ=吉卜力
星のカービィ|カービィ=星之卡比
スーパーマリオ|マリオ=瑪利歐
ゼルダ=薩爾達傳說
どうぶつの森=動物森友會
モンスターハンター|モンハン=魔物獵人
ブルーアーカイブ|ブルアカ=蔚藍檔案
崩壊:スターレイル|スターレイル=崩壞：星穹鐵道
原神=原神
アークナイツ=明日方舟
アベンジャーズ|MARVEL|マーベル=漫威
ディズニー|Disney=迪士尼
らんま=亂馬 1/2
うる星やつら=福星小子
キングダム=王者天下
夏目友人帳=夏目友人帳
カードキャプターさくら=庫洛魔法使
たまごっち=塔麻可吉
KING OF PRISM|キンプリ ×=KING OF PRISM
BEYBLADE|ベイブレード=戰鬥陀螺
ハズビン=地獄旅館
Helluva Boss=極惡老大
デジモン=數碼寶貝
Doraemon=哆啦A夢
SAKAMOTO DAYS=坂本日常
おさるのジョージ=好奇猴喬治
レイアース=魔法騎士雷阿斯
モブサイコ=路人超能 100
ユーリ!!! on ICE=冰上的尤里
うたの☆プリンスさまっ=歌之王子殿下
ツキウタ=月歌。
結界師=結界師
グノーシア=GNOSIA
シマエナガ=銀喉長尾山雀
ゴジラ=哥吉拉
鉄腕アトム=原子小金剛
アンパンマン=麵包超人
ミニオン=小小兵
たべっ子どうぶつ=愉快動物餅乾
リトルツインスターズ|LittleTwinStars=雙星仙子
牧場物語=牧場物語
狼と香辛料=狼與辛香料
超かぐや姫=超時空輝耀姬！
吸血鬼すぐ死ぬ|ロナルド吸血鬼=吸血鬼馬上死
勝利の女神=勝利女神：妮姬
乱太郎とめぐる=忍者亂太郎
鋼の錬金術師=鋼之鍊金術師
黄泉のツガイ=黃泉使者
ヒットマンREBORN=家庭教師 HITMAN REBORN!
俺だけレベルアップ=我獨自升級
カプコン=卡普空
LYCORIS RECOIL|リコリス・リコイル=莉可麗絲 Lycoris Recoil
ガールズ&パンツァー=少女與戰車
千本桜=千本櫻
鬼灯の冷徹=鬼燈的冷徹
終末のワルキューレ=終末的女武神
アズールレーン=碧藍航線
明治ミルクチョコレート=明治牛奶巧克力
ガチャガチャ展=扭蛋展
妖怪学校の先生=妖怪學校的菜鳥老師！
ブラッククローバー=黑色五葉草
死亡遊戯で飯を食う=靠死亡遊戲混飯吃。
魔法使いの夜=魔法使之夜
涼宮ハルヒ=涼宮春日
ポムポムプリン=布丁狗
東方Project=東方 Project
ミルキー☆サブウェイ=銀河特急 Milky☆Subway
衛宮さんち=衛宮家今天的餐桌風景
ナガノマーケット=吉伊卡哇作者 Nagano
魔法使いの約束=魔法使的約定
シャフト50=SHAFT 動畫公司
ヘタリア=義呆利
とんがり帽子のアトリエ=尖帽子的魔法工房
魔都精兵のスレイブ=魔都精兵的奴隸
にゃんこ大戦争=貓咪大戰爭
探偵はもう、?死んでいる=偵探已經，死了。
彼女、?お借りします=出租女友
松井優征=松井優征（暗殺教室作者）
あかね噺=朱音落語
アイカツ=偶像學園
お隣の天使様=鄰家天使
TIGER & BUNNY=TIGER & BUNNY
BanG Dream=BanG Dream!
寄生獣=寄生獸
鬼太郎=鬼太郎
ひゃくえむ=百米。
アオのハコ=青春之箱
蓮ノ空=LoveLive! 蓮之空
ちびまる子=櫻桃小丸子
デート・ア・ライブ=約會大作戰
青春ブタ野郎=青春豬頭少年
ユーフォニアム=吹響吧！上低音號
池田理代子=池田理代子（凡爾賽玫瑰作者）
YOASOBI=YOASOBI""".splitlines()]
JP = ["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島", "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川", "新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知", "三重", "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山", "鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知", "福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄"]
ZH = {"静岡": "靜岡", "広島": "廣島", "徳島": "德島", "鹿児島": "鹿兒島", "沖縄": "沖繩"}
CITY = {"札幌": "北海道", "仙台": "宮城", "渋谷": "東京", "新宿": "東京", "池袋": "東京", "秋葉原": "東京", "有楽町": "東京", "原宿": "東京", "銀座": "東京", "お台場": "東京", "西麻布": "東京", "ソラマチ": "東京", "代々木": "東京", "上野": "東京", "横浜": "神奈川", "名古屋": "愛知", "梅田": "大阪", "なんば": "大阪", "心斎橋": "大阪", "堀江": "大阪", "あべの": "大阪", "神戸": "兵庫", "博多": "福岡", "天神": "福岡", "ジーストア・アキバ": "東京", "ユニバーサル・スタジオ": "大阪"}
def prefs(loc, name):
    out = []; names = []
    for l in loc if isinstance(loc, list) else [loc]:
        if not isinstance(l, dict): continue
        a = l.get("address"); a = " ".join(str(v) for v in a.values()) if isinstance(a, dict) else str(a or ""); n = nf(l.get("name")); names.append(n)
        # 「東京都」不可讓「京都」誤中
        s = a.replace("東京都", "東京"); hit = [p for p in JP if p in s]
        if not hit: hit = [v for k, v in CITY.items() if k in n + name]
        out += [ZH.get(p, p) for p in hit]
    return list(dict.fromkeys(out)), names
JPSET = re.compile("全国|全國")
def kind(n):
    if re.search(r"原画展|展覧会|展(?:$|[\s「〜~\-(in])|ミュージアム|ふるさと館|EXHIBITION", n, re.I): return "exhibit"
    if re.search(r"POP ?-?UP|ポップアップ|ストア|SHOP|STORE|ショップ|フェア", n, re.I) and not re.search(r"カフェ|CAFE", n, re.I): return "popup"
    if re.search(r"カフェ|CAFE|スイパラ|SWEETS|グラッテ|Gratte|COFFEE|珈琲|ドリンク|Dining|レストラン|茶屋|喫茶|FRUITS", n, re.I): return "cafe"
    if re.search(r"フェスタ|FESTIVAL|イベント|ワールド|WORLD|おふろ|ジョイポリス|遊園", n, re.I): return "exhibit"
    return "popup"
seen = {}
for x in lv["ip"]:
    s = str(x["start"] or "")[:10]; e = str(x["end"] or "")[:10]; n = nf(x["name"]); lt = nf(x["listTitle"])
    if not re.match(r"\d{4}-\d\d-\d\d$", s) or e and (e < today or e < s) or not e and s < (datetime.date.today() - datetime.timedelta(days=60)).isoformat(): continue
    if re.search("ローソン|ファミリーマート|セブン.?イレブン|オンライン|取り扱い店舗|銀だこ|上海|台北|香港", n + str(x["loc"])): continue      # 超商與網購活動不必特地去
    p, names = prefs(x["loc"], n + lt); w = " × ".join(list(dict.fromkeys(zh for pat, zh in WORK if re.search(pat, n + " " + lt, re.I)))[:2])
    key = (re.sub(r"\W", "", n), s, "".join(p))
    if key in seen: continue
    v = names[0] if names else ""
    if not p and re.search("全国|全店|各店|店舗", " ".join(names)): v = "全國多家分店"
    elif len(names) > 1: v += f" 等 {len(names)} 處"
    seen[key] = dict(t=kind(n + " " + lt), ip=1, n=n, w=w, v=v[:60], p=p, s=s, e=e, u=x["src"])
lives += seen.values(); lives.sort(key=lambda g: (g["s"], g["n"]))
feed = dict(lives=dict(checked=lv["checked"], rows=lives), tours=dict(checked=chk, agencies=AG, stat=stat, pick=pick))
(A / "feed.json").write_text(json.dumps(feed, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
from collections import Counter
print("行程", len(rows), "團", sum(len(r[10]) // 4 for r in rows), Counter(r[4] for r in rows), "出發地", Counter(r[5] for r in rows), "航空", Counter(r[6] for r in rows)); print(stat["全部"]); print(pick)
print("活動", Counter(g["t"] + ("*" if g.get("ip") else "") for g in lives), "無縣市", sum(not g["p"] for g in lives), "有中文名", sum(bool(g.get("w")) for g in lives))
for f in ("tours.json", "feed.json"): print(f, (A / f).stat().st_size // 1024, "KB")
if __import__("sys").argv[1:] == ["-v"]:
    for g in lives: print(g["t"], g["s"], g["e"], g["p"], g.get("w", ""), "|", g["n"], "|", g.get("a", ""), "|", g["v"], g.get("d", ""))
