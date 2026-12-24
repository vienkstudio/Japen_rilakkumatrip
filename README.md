# 日本拉拉熊旅遊圖鑑

公開互動App：https://japan-rilakkuma-travel-atlas.vienk.chatgpt.site/

繁體中文日本旅遊規劃App：探索、買物、活動、美食與多日行程。旅行起訖、人數、目前日期與搜尋城市共用；行程按日保存，跨城市不會刪除原安排。Google Maps提供外部導航，食べログ與San-X／主辦頁保留第一方查核入口。底圖可切國土地理院、OpenStreetMap，搭配N02鐵路及車站圖層。

## 開發與建置

Node22.13以上，npm install後以npm run dev預覽。npm run build會先同步public/atlas.html到伺服器根路由，再由官方Sites Vinext流程產出Worker與靜態資產；不再從舊dist/index.html維護。主要原始碼為public/assets、app、lib與db。D1結構在drizzle，公開Site仍用原project_id；不另建立網站。

Windows目前原生workerd發生存取違例。本次本機互動測試採D槽Node HTTP＋SQLite轉接，同用lib/live-sources的來源更新邏輯。此轉接不代表Cloudflare部署、MCP身分或排程已驗證；正式結果另列qa。

## 內容與功能

- 44個可辨識商品／具名款式、48筆線上或特定現場公開價；未公開品番不製造SKU。已核販售分店、日期、限購與優惠資格另列，沒有全SKU即時庫存。
- 採購保留原始報價通路、來源、查核時間與單價快照；可填採買日、人數、附加費及狀態，取消和範圍外列不計本趟合計。未知附加費的0欄位不能視為免費。
- 17家餐廳、52份菜單，按同一適用餐期與已知必要費用篩選。每盤價不當人均整餐費。預約、取消、放位與臨時營業變動仍須官方確認。
- 4座古蹟深讀、6條動漫關聯方案及14個實際點位；分票區、原構與重建、作品官方關係及御朱印分列。有限主題收集與參訪紀錄保存在此瀏覽器。
- 16組活動／場館時間規則與406個查核時的有日期場次。祇園角冬季／跨年停演、睡魔普通與團體時段各自處理。已公布時刻不等於空位。
- 活動可選日期與場次帶入行程，行程顯示來源、推算結束、交通與排隊預留、衝突、未知費用及範圍外記錄。只匯出有起訖的有效範圍內ICS，亦可匯出完整CSV。
- San-X新聞、新品、門市、PDF與5個太鼓分館為9組固定官方更新來源。D1保存成功快照、變動及錯誤，失敗保留上次成功；MCP更新工具另驗證擁有者身分及固定報價來源。背景排程需依正式連線結果判定，開著網頁重新整理不等於網站關閉後仍更新。

### 定位與「幫你決定」（2026-12-24）

給還沒決定去哪、什麼時候去的人用；評論、導航、訂位交給 Google 地圖、食べログ與旅行社，本站只放連結。

- 主選單：靈感／當季／跟團／收藏／行程。買物、美食、體驗從靈感首頁進入。
- `decide.js`（畫面）＋`season-data.js`（月份、目的地、氣象廳 1991–2020 平年值）：首頁選月份、天數、喜好 → 目的地；`when` 月份比較；`tours` 跟團比價；美食第一頁為各縣代表料理。
- 跟團：新魅力、世邦、山富、良友的公開頁面。新魅力只公開總機位，網站只標可報名／候補。良友沒有公開完整清單，只收官網頁面列出的約 15 個行程。燦星的查詢介面被 robots.txt 禁止、喜鴻與巨匠取不到內容，只放連結。其他旅行社不提供自動查價，只放官網連結。只賣機票的商品不計入團費。
- 演唱會：八個大型場館的公開行事曆。角色活動：collabo-cafe.com，只存名稱、日期、地點與連結。
- 更新資料（約 40 分鐘）：`scripts/data/` 依序執行 `fetch-tours.py`、`fetch-tour-flights.py`、`fetch-lives.py`、`build-travel-feed.py`，再把 `decide.js` 的 `VER` 與 `atlas.html` 內的 `decide.js?v=` 各加 1。價格與機位不會自動更新，建議每週跑一次。
- 料理照片：`fetch-dishes.py`（維基共享資源，附作者與授權）。

## 照片與資料

34張本機實景／舊照均保留作者、拍攝年份、來源與授權，能在站內放大。新增6張逐張授權及畫面核對見research/media-manifest-2026-11-21.json。區域照不冒充店照，舊照不冒充當期商品。餐廳受限圖不轉存；可用影片只用官方YouTube播放器並標示教學內容，不能當本店現場。遠端官方商品圖載入失敗保留原頁入口，不宣稱已取得獨立重製授權。

四市官方來源點位（京都・大阪・名古屋・神戶，2026-12-12 現況）：3,301筆（大阪約190筆誤抓分類名者已改回正式店名並去重）可信點位與可排程活動放在public/assets/city/<府縣>.json（共約1.5 MB），首頁畫好、瀏覽器閒置時才分市抓取，載完重畫清單；分享連結指向這批地點時會先抓再開詳情，收藏與行程不受延遲影響。中文顯示名由scripts/data/zh-name.mjs保守轉換（新字體→繁體、少數通用詞、漢字間「の」→「之」），含假名而無法轉者保留日文，詳情頁另列日文原名，不另造店名。資料停在2026-12-10擷取，營業現況未逐店重新確認；街區分組只用直線450 m。重產：node scripts/data/export-city-places.mjs <四市入庫資料夾>（入庫資料在E:\06_日本旅遊\資料，不提交）。

活動頁併入全國32場煙火（public/assets/fireworks-data.js，原始檔research/fireworks-2026-12-12.json，多數引自Walkerplus），可依類型、月份、尺寸、狀態、地區與旅行日期篩選；2027日期僅2場公布。買物卡列實體店、線上價、販售期間與限購。美食搜尋可接Google評分推薦（google-places.js），需在public/assets/config.js或頁面自填金鑰（限制HTTP referrer）；目前金鑰留空，只以模擬資料測過，真實金鑰未測。推送main會自動發布GitHub Pages。

研究原稿在research，原始材料與所有執行檔只存E:\06_日本旅遊。public/assets/leaflet-LICENSE.txt為Leaflet授權。收藏、採購、行程與進度仍在localStorage，未做跨裝置帳號同步。

## 驗證與仍待完成

qa/acceptance-v10-local.json為九種旅客的代表任務21項檢查與55個逐日日期控制，qa/mcp-business-v10.json為9項隔離商業／協定測試。這些不等於九種角色全量完成，也不代表完成預約、下單、庫存或所有地區資料。完整獨立對抗結果由「日本旅遊 App｜對抗評測與替代原型」另行判定，不能由少數功能檢查代替。

對抗第9版修正：第10版候選按實際渠道列近藤15%加價，未知費用另計；動漫逐站停留與開放規則不再借整線時長。官方發表日、首次收錄與核對分開，欄位補正不當新公告推送。更新操作依research/UPDATE-WORKFLOW.md，正式MCP已實際更新及讀回355條來源與報價記錄，排程是否已儲存另看Site狀態。

全日本店家庫：533,343間餐飲店（大阪壽司2,102間），來源Overture Maps Places 2026-11-18.0（CDLA-Permissive-2.0，含Foursquare Apache-2.0），放在public/assets/shops/<縣碼>/<料理>.json（共約52 MB），選到地區與料理才下載該檔。沒有星等、價位與照片，頁面只連到Google評論與食べログ；分類、位置、營業狀態未逐店核對。重產：scripts/data/fetch-shops.py→build-shops.py（原始檔在E:\06_日本旅遊\資料\全日本餐飲-2026-12-12，不提交）。首頁改為「想做什麼／想去哪裡」入口，地區選單與搜尋同列。

全國主題資料（2026-12-22）：public/assets/national.json（約 1.5 MB，與四市資料一起在首頁閒置時載入）收錄日本遺產構成文化財 4,639、傳統工藝品 252、手作與參觀／文化體驗 63、鄉土料理 1,365、RilaNowa 認證店 61、拉拉熊動態 13；來源為 12/16 研究檔（E:\06_日本旅遊\設計規劃\資料研究\2026-12-16\原串\geo.json）。座標由 scripts/data/geocode-national.py 查國土地理院（快取 research/geodata/national-geocode-2026-12-22.json）；文化財只查到市町村者不放圖釘。外站圖片授權未確認，只放來源連結。重產：python -I -X utf8 scripts/data/build-national.py <geo.json>（同時補 fireworks-data.js 6 場花火與片貝 2027 日期）。

Wikidata 擴充（2026-12-22）：public/assets/extra.json（約 2 MB，與四市、全國資料一起閒置載入）。各都道府縣依 Wikidata 語言版本數取觀光類項目，新增 6,950 個景點（6,028 個附 Wikimedia Commons 照片），每縣至少 76 個有座標的點；四市官方點位與日本遺產文化財依日文名稱比對 Wikidata，補照片與座標 2,423 筆。照片只收 CC0／CC BY／CC BY-SA／Public domain，詳情頁列作者與授權，圖檔直接由 Commons 載入。重產：scripts/data/fetch-wikidata-prefs.py、match-wikidata-labels.py → build-extra.py（中間檔在 research/geodata/）。

景點詳細資料（2026-12-22）：public/assets/details/<縣碼>.json（47 檔、共約 4.7 MB，看到該縣才載入）收錄 9,461 個地點：維基百科中文簡介 2,008、日文簡介 6,996（CC BY-SA 4.0，頁面標示出處與有刪節）、開放時間 657、費用 327、電話 522、網站 3,186、背景資料 8,108。下載用 scripts/data/fetch-place-details.py（可續傳；參數 extracts 只抓簡介、osm 只抓 OpenStreetMap），合併用 scripts/data/build-details.py；先跑 build-extra.py 再跑它。改資料後要把 general.js 的 DETAIL_VER／EXTRA_VER 加一。

日文名稱中文化（2026-12-22）：research/geodata/name-zh.json 收錄約 5,200 個「日文原名 → 繁中名」（AI 翻譯，冷僻鄉土料理與片假名專名為音義推測，可手動修正）。scripts/data/apply-name-zh.py 把 extra.json、national.json、city/*.json 的名稱換成中文，原名留在日文欄位，Google 地圖查詢仍用日文原名。重跑 build-extra.py、build-national.py 或四市建置後要再跑它，再跑 build-details.py，並把 general.js 的 EXTRA_VER／NATIONAL_VER／CITY_VER／DETAIL_VER 加一。拉拉熊門市店名保留日文。

地圖（2026-12-22）：預設底圖為 OpenFreeMap 向量圖磚（OpenStreetMap，ODbL），樣式在 public/assets/map-style.js，標籤優先顯示繁體中文；MapLibre GL 放在 public/assets/vendor/。載入前先墊地理院淡色圖，瀏覽器不支援 WebGL 時改用它。全國視角顯示八個地區，放大依序為縣市、有名稱的熱門景點與小圓點。介面版面在 public/assets/ui.css（最後載入）。

介面（2026-12-22）：首頁為全寬照片首屏＋六個入口（看地圖、找餐廳、煙火活動、買物、體驗、排行程）＋照片橫列；其餘頁為左清單右地圖，活動頁為全寬日期卡。樣式集中在 public/assets/ui.css。官方資料中的飯店依名稱歸「住宿」類（general.js isHotel）。搜尋字含縣市名時自動切換到該縣市。

座標與名稱（2026-12-23）：日本遺產構成文化財座標取自日本遺產官方頁內的地圖（fetch-heritage-coords.py），傳統工藝標示產地組合所在地（fetch-craft-coords.py），由 apply-coords.py 寫入；官方未標位置者前端顯示「無固定地點」。繁中名由 name-zh.json 經 apply-name-zh.py 套用，並輸出 name-fixes.js 給首頁直接載入的地點；小吃店等個別店名保留日文。build-national.py、build-extra.py 重跑後要依序再跑 apply-name-zh.py、apply-coords.py。

篩選與排序（2026-12-23）：`public/assets/finder.js` 負責探索頁篩選面板、推薦分數與並排比較；`shops.js` 負責店家的車站、步行時間與排序。欄位由 `python -I -X utf8 scripts/data/build-facets.py` 產生 `facets.json`、`stations.json`，在 build-details、apply-coords、build-shops 之後重跑，並調高 finder.js 的 `VER`。評分算法見「評分」一段。市區由店家地址投票推定，步行時間由直線距離推估。

圖示與地圖（2026-12-23）：圖示集中在 `public/assets/icons.js`，由 `node scripts/build-icons.mjs` 產生（Lucide，ISC 授權；鳥居、佛堂、天守、五重塔、高塔、溫泉、拉拉熊自繪）。地點圖示用 `ATLAS_KINDS.iconOf(p)` 依類型與名稱決定。向量底圖就緒後，鐵路線色、線名與站名改用 N02 資料畫在 MapLibre；`pinbox` 圖層把圖釘範圍留空，底圖文字會自動讓位。路線色表在 `map.js` 的 `LINE_COLORS`。清單跟著地圖時，拖到別的縣市會自動切換縣市。

安裝成 APP（2026-12-23）：`public/manifest.webmanifest`、`public/sw.js`（離線快取）、`public/assets/install.js`（安裝按鈕與各瀏覽器步驟）。APP 圖示由 `node scripts/build-app-icon.mjs` 產生 `app-icon*`；改圖後調高 `atlas.html` 的 `?v=`。JS／CSS 改動仍要調高 `?v=`，帶版本的檔案會直接用快取。快取格式有變時才改 `sw.js` 的 `CACHE` 名稱。

返回（2026-12-23）：`public/assets/back.js` 把分頁、縣市、搜尋、詳情、地圖、視窗記成一步步的瀏覽紀錄，瀏覽器返回、手機返回鍵與畫面「返回 ○○」走同一條路，回去時還原捲動、篩選與地圖位置；重新整理會回到原畫面。畫面狀態由 `app.js` 的 `snapView()`／`showView()` 存取；新增會換畫面的功能時，要把它加進 `snapView()` 的 `k`，並在畫面更新後呼叫 `ATLAS_BACK.touch()`。

評分（2026-12-23）：`finder.js` 的「值得去」0–100＝名氣百分位（全國 60%、同類 40%），文化財級別與公認名單只加分；交通、票價、資料多寡不計。85 以上必去、72 很推薦、55 值得順路、35 有興趣再去。篩選面板「推薦順序看重」可另外加權。查不到依據就不給分。名氣來源是維基媒體官方每小時瀏覽統計（CC0），名單取自日文維基分類：`fetch-fame.py` → `build-fame.py` → `public/assets/fame.json`，更新後調高 finder.js 的 `VER`。這不是遊客評分；使用者自己的星等存在 `visitLog`，景點與店家都能評。遊客評論仍要在 `config.js` 填 Google 金鑰。

買物（2026-12-23）：第一頁是「逛街」（商店街、百貨、暢貨、伴手禮與連鎖店地圖連結），拉拉熊商品改為第二頁；商品詳情先列哪裡買、價格、期間、限購。店家搜尋的專有料理（湯咖哩、沾麵、內臟鍋…）在 `shops.js` 的 `DISH`。

Google 金鑰與用量（2026-12-23）：`public/assets/google-usage.js` 提供申請教學（資料頁「Google 評論」、美食頁「怎麼申請金鑰」）與用量計數。次數只記在該瀏覽器，80%、95% 各跳一次通知，到上限先暫停，使用者選「繼續使用」才會再查。免費額度與單價寫在 `KINDS`，Google 調價時要改。只用模擬資料測過，未用真實金鑰驗證。

滑著逛與換縣市（2026-12-23）：`public/assets/reel.js` 是滿版圖片／短影片瀏覽，上下滑換景點、左右滑或方向鍵換縣市，每天換一次順序；首頁頂端輪播、首頁與縣市頁的直式卡片列也由它產生。影片清單在 `public/assets/videos.json`，只收維基共享資源上自由授權的實景影片，直接連到原站播放、靜音，畫面標示作者與授權；清單由 `scripts/data/fetch-videos.py` 收集、`scripts/data/build-videos.py` 對到地點並經人工看過縮圖。沒有影片的地點用照片做緩慢運鏡。換縣市時地圖用飛行轉場（`map.js` 的 `glide`），清單依縣市南北順序左右滑入；系統設定減少動態效果時全部關閉。評論與更多照片一律連到 Google 地圖與食べログ，由使用者自己看，短影片另連 YouTube 搜尋，本站不轉載；食べログ搜尋連結因該站擋自動瀏覽，未能自動驗證。
