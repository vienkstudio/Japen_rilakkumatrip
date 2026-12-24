"""各縣代表料理：文字為本站整理，照片取自日文維基百科條目主圖（維基共享資源，保留作者與授權）。
輸出 public/assets/dishes.json。用法：python fetch-dishes.py"""
import html, json, re, time, urllib.parse, urllib.request
from pathlib import Path
OUT = Path(__file__).resolve().parents[2] / "public/assets/dishes.json"
# 縣｜中文｜日文（食べログ搜尋用）｜一句話｜維基條目（空白＝同日文）
SRC = """北海道｜成吉思汗烤羊肉｜ジンギスカン｜鐵盤中間凸起，羊肉配洋蔥豆芽｜ジンギスカン (料理)
北海道｜湯咖哩｜スープカレー｜札幌發明，整支雞腿加大塊蔬菜｜
北海道｜味噌拉麵｜味噌ラーメン｜札幌的濃味噌配奶油玉米｜札幌ラーメン
北海道｜海鮮丼｜海鮮丼｜早市現選海膽、鮭魚卵｜
青森｜煎餅湯｜せんべい汁｜南部煎餅煮進雞湯裡，口感像麵疙瘩｜
岩手｜盛岡冷麵｜盛岡冷麺｜彈牙透明麵條，配西瓜或水梨｜
岩手｜碗子蕎麥｜わんこそば｜一口一碗，吃到你蓋上碗蓋為止｜
宮城｜牛舌｜牛タン｜厚切炭烤，配麥飯與牛尾湯｜
宮城｜毛豆麻糬｜ずんだ餅｜毛豆泥做的甜餡，仙台車站就有｜ずんだ
秋田｜米棒鍋｜きりたんぽ鍋｜烤米棒加比內地雞鍋｜きりたんぽ
秋田｜稻庭烏龍麵｜稲庭うどん｜手延細麵，滑順像絲｜
山形｜芋煮｜芋煮｜秋天河邊大鍋煮芋頭牛肉｜芋煮会
福島｜喜多方拉麵｜喜多方ラーメン｜早上就開賣的扁捲麵｜
茨城｜鮟鱇鍋｜あんこう鍋｜冬天限定，魚肝融進味噌湯｜
栃木｜宇都宮餃子｜宇都宮餃子｜一人三盤起跳，煎的水餃都要｜宇都宮の餃子
群馬｜水澤烏龍麵｜水沢うどん｜伊香保溫泉旁的 Q 彈冷麵｜
埼玉｜鰻魚飯｜うな重｜川越、浦和的老鋪｜うな丼
千葉｜竹筴魚生魚泥｜なめろう｜漁夫在船上剁的味噌魚泥｜
東京｜江戶前壽司｜江戸前寿司｜醃漬、煮汁都是師傅的功夫｜江戸前寿司
東京｜文字燒｜もんじゃ焼き｜月島一條街，用小鐵鏟刮著吃｜
東京｜深川飯｜深川めし｜蛤蜊味噌湯汁拌飯｜深川丼
神奈川｜家系拉麵｜家系ラーメン｜橫濱起源，豚骨醬油配海苔｜
神奈川｜魩仔魚丼｜しらす丼｜江之島，春到秋才有生魩仔魚｜しらす丼
新潟｜片木盒蕎麥麵｜へぎそば｜加了海藻，一口大小捲好擺盤｜
新潟｜醬汁豬排丼｜タレカツ丼｜薄豬排浸甜醬油，沒有蛋｜新潟カツ丼
富山｜鱒魚壽司｜ますのすし｜圓木盒，用竹葉包著切｜鱒寿司
石川｜治部煮｜治部煮｜鴨肉裹粉煮，金澤的宴客菜｜
石川｜金澤咖哩｜金沢カレー｜黑褐色濃醬，用叉子吃｜
福井｜越前蟹｜越前がに｜11 月解禁，全日本最貴的松葉蟹之一｜ズワイガニ
福井｜蘿蔔泥蕎麥麵｜越前おろしそば｜辣蘿蔔泥直接淋上去｜越前そば
山梨｜餺飥鍋｜ほうとう｜寬麵條與南瓜煮成一鍋｜
長野｜信州蕎麥麵｜信州そば｜戶隱、松本都是產地｜
長野｜信州烤餅｜おやき｜包野澤菜的烤餅｜
岐阜｜朴葉味噌｜朴葉味噌｜木蘭葉上烤味噌配飛驒牛｜
靜岡｜富士宮炒麵｜富士宮やきそば｜硬麵條撒魚粉｜
靜岡｜鰻魚｜うなぎ｜濱名湖養鰻發源地｜蒲焼
愛知｜鰻魚飯三吃｜ひつまぶし｜原味、加佐料、泡高湯｜
愛知｜味噌豬排｜味噌カツ｜八丁味噌醬，甜鹹濃厚｜
三重｜伊勢烏龍麵｜伊勢うどん｜超軟粗麵，黑醬油拌著吃｜
滋賀｜近江牛｜近江牛｜日本最早有品牌的和牛｜
京都｜湯豆腐｜湯豆腐｜南禪寺一帶的冬天｜
京都｜鯡魚蕎麥麵｜にしんそば｜甘露煮鯡魚放在熱湯麵上｜
大阪｜章魚燒｜たこ焼き｜外酥內軟，站著吃最好｜
大阪｜大阪燒｜お好み焼き｜店員幫你煎，或自己動手｜
大阪｜炸串｜串カツ｜新世界，醬汁只能沾一次｜
兵庫｜明石燒｜明石焼き｜蛋多、沾高湯的章魚燒祖先｜
兵庫｜神戶牛｜神戸ビーフ｜鐵板現煎｜神戸ビーフ
奈良｜柿葉壽司｜柿の葉寿司｜鯖魚、鮭魚包柿子葉｜
和歌山｜和歌山拉麵｜和歌山ラーメン｜豚骨醬油，桌上有鯖魚壽司｜
鳥取｜松葉蟹｜松葉ガニ｜11 月到 3 月｜カニ料理
島根｜出雲蕎麥麵｜出雲そば｜三層圓漆盒，醬汁直接淋｜
岡山｜散壽司｜ばら寿司｜瀨戶內海鮮鋪滿｜ばら寿司
廣島｜廣島燒｜広島風お好み焼き｜一層一層疊，中間有麵｜広島風お好み焼き
廣島｜牡蠣｜牡蠣｜宮島現烤，冬天最肥｜カキフライ
山口｜河豚生魚片｜ふぐ刺し｜下關，薄到看得見盤子｜ふぐ料理
德島｜德島拉麵｜徳島ラーメン｜甜鹹豬五花加生蛋｜
香川｜讚岐烏龍麵｜讃岐うどん｜早上六點就開門，一碗幾百圓｜
愛媛｜鯛魚飯｜鯛めし｜宇和島吃生的，松山吃炊的｜
高知｜炙燒鰹魚｜カツオのたたき｜稻草大火燒，配大蒜與鹽｜鰹のタタキ
福岡｜博多拉麵｜博多ラーメン｜細麵加麵文化的起點｜
福岡｜牛腸鍋｜もつ鍋｜韭菜高麗菜堆成山｜
福岡｜水炊鍋｜水炊き｜雞骨熬到乳白，先喝湯｜
佐賀｜呼子烏賊｜呼子のイカ｜端上桌還是透明的｜イカ
長崎｜強棒麵｜ちゃんぽん｜海鮮蔬菜一鍋煮｜
長崎｜長崎蛋糕｜カステラ｜底部有粗糖粒｜
熊本｜馬肉生魚片｜馬刺し｜配甜醬油與薑蒜｜
熊本｜太平燕｜太平燕｜冬粉湯，福建傳來的｜
大分｜雞肉天婦羅｜とり天｜沾柚子醋加黃芥末｜
宮崎｜南蠻雞｜チキン南蛮｜炸雞泡甜醋，淋塔塔醬｜
鹿兒島｜黑豬肉涮涮鍋｜黒豚しゃぶしゃぶ｜油脂清爽的黑豬｜豚しゃぶ
鹿兒島｜白熊冰｜白熊｜煉乳刨冰堆水果｜白熊 (氷菓)
沖繩｜沖繩麵｜沖縄そば｜鰹魚豬骨湯，配三層肉｜
沖繩｜苦瓜炒豆腐｜ゴーヤーチャンプルー｜每家食堂都有｜"""
# 條目主圖不適合（店面、生食材）或沒有主圖時，指定同條目的其他照片
FILE = {"タレカツ丼": "TareKatsudon Matsuriya.jpg", "白熊": "Tenmonkan Mujaki Shirokuma Kagoshima City.JPG", "ばら寿司": "Momo-tarou no matsuri-zushi 1.jpg", "牛タン": "Sedaigyutantei200607.jpg", "和歌山ラーメン": "Ide Shouten chuka 20240415.jpg", "広島風お好み焼き": "広島風お好み焼き.jpg", "ちゃんぽん": "Shikairo Nagasaki Japan05s.jpg", "太平燕": "Taipien by woinary in Kumamoto.jpg", "鯛めし": "Taimeshi.jpg", "宇都宮餃子": "健太餃子 宇都宮 (55140006497).jpg", "越前がに": "Boiled Echizen crab (snow crab) male and female.jpg", "松葉ガニ": "Matsuba brandtag.jpg"}
def api(host, **q):
    q.update(format="json", formatversion=2)
    r = urllib.request.Request(f"https://{host}/w/api.php?" + urllib.parse.urlencode(q), headers={"User-Agent": "travel-atlas-data/1.0"})
    for n in range(4):
        try: d = json.load(urllib.request.urlopen(r, timeout=60)); time.sleep(1.2); return d
        except Exception as e: print("重試", str(e)[:60], flush=True); time.sleep(15 * (n + 1))
    return {}
rows = [[c.strip() for c in l.split("｜")] for l in SRC.splitlines()]
titles = [r[4] or r[2] for r in rows]; img = {}
for i in range(0, len(titles), 40):
    d = api("ja.wikipedia.org", action="query", titles="|".join(dict.fromkeys(titles[i:i + 40])), prop="pageimages", piprop="name", pilicense="free", redirects=1, pilimit=50).get("query", {})
    back = {}
    for k in ("normalized", "redirects"):
        for x in d.get(k, []): back[x["from"]] = x["to"]
    pi = {p["title"]: p.get("pageimage") for p in d.get("pages", [])}
    for t in titles[i:i + 40]:
        u = t
        for _ in range(3): u = back.get(u, u)
        img[t] = pi.get(u)
pick = {r[2]: FILE.get(r[2]) or img.get(r[4] or r[2]) for r in rows}
files = sorted({f.replace("_", " ") for f in pick.values() if f}); info = {}
for i in range(0, len(files), 40):
    d = api("commons.wikimedia.org", action="query", titles="|".join("File:" + f for f in files[i:i + 40]), prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=500).get("query", {})
    nm = {x["to"]: x["from"] for x in d.get("normalized", [])}
    for p in d.get("pages", []):
        if p.get("imageinfo"): info[nm.get(p["title"], p["title"])[5:]] = p["imageinfo"][0]
out = []
for (pref, zh, ja, line, wiki) in rows:
    f = (pick[ja] or "").replace("_", " "); x = info.get(f) if f else None; m = (x or {}).get("extmetadata", {}); v = lambda k: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.get(k, {}).get("value", "")))).strip()
    e = {"pref": pref, "zh": zh, "ja": ja, "line": line}
    if x: e.update(img=x["thumburl"], page=x["descriptionurl"], by=v("Artist")[:60] or "維基共享資源", lic=v("LicenseShortName"), licUrl=v("LicenseUrl"))
    else: print("沒有照片", pref, ja)
    out.append(e)
OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(out), sum("img" in e for e in out), "張照片")
