# 落雲宗羽球團

保留原本墨玉風格的羽球開團網站，現在可獨立運作，不需要 Claude Artifact。

- **網站入口**：<https://luoyun-badminton.luoyun-badminton.workers.dev/>（會直接進入管理介面）
- **試煉佈告／管理後台**：<https://luoyun-badminton.luoyun-badminton.workers.dev/console.html>

- **網站入口** `/`：自動轉到 `/console.html`。
- **試煉佈告／管理後台** `/console.html`：未登入者只能閱讀試煉佈告與名單；登入後可開團、維護弟子名冊、加入散修、切換入陣／觀望／候補、複製 LINE 通知。
- **掌門殿**：管理長老、變更密碼、檢視操作日誌、下載資料備份。
- **名單異動紀錄**：「更新陣列」會由伺服器比對前後名單，記下新增、移除、狀態與人員資料變更，並保留操作者、時間和活動名稱；細節可搜尋及複製 CSV。保留最近 400 筆，舊的空白紀錄不推測補寫。
- **戰術排位暫停公開**：頂部入口與活動內戰術分頁已隱藏；`?tab=board` 回到佈告，`/board.html`、`/court.html` 舊網址導回 `/console.html`。舊的休息名單寫入入口 `POST /api/rest` 暫停使用，已儲存的排位資料繼續保留。長老仍可維護活動名單，增刪與狀態異動照常記錄。
- **多人同步**：所有管理者使用同一個 SQLite 資料庫；衝突時拒絕舊版本寫入，請關閉編輯視窗、依最新資料重做。
- **後台輪詢與日誌**：登入後每 5 秒從 `/api/session` 確認帳號與資料版本，版本更新時才下載 `/api/state?logs=0`。首頁從 `/api/logs?limit=4` 載入最近共編異動，「宗門日誌」開啟時才從 `/api/logs` 載入完整紀錄，資料更新時會重新抓取目前顯示的日誌。
- **弟子名冊複製與匯出**：登入後可在弟子名冊複製純文字或下載 CSV。兩種方式都涵蓋符合目前搜尋與篩選的所有頁次，欄位包括道號、性別、境界與程度，私人備註保留在後台。
- **修仙玩法**：公開頁每日靈籤、宗門活躍榜、修仙稱號、靈力與席位統計；後台名冊同步顯示弟子稱號與入陣次數。
- **公開頁僅供查看**：訪客可查看開團資訊、名單與席位狀態；只有登入的長老／管理員能新增活動、安排人員或變更出席狀態。
- **手機查詢與捷徑**：公開頁首保留宗門首頁、門禁、工具與登入，管理分頁僅登入後顯示。活動提供名單／地點／門規捷徑；名單可依暱稱搜尋整場活動並搭配出席狀態篩選，搜尋或切換狀態會回到第一頁，不影響傳訊符與原始名單。
- **活動畫面** 首頁突出最近一場。活動當天且有可用的門禁圖時，優先顯示「出示門禁」。點活動連結直接進入名單頁。寬螢幕左側顯示名單，右側可獨立捲動摘要、地點與門規。手機保留單欄，活動摘要僅顯示一次超額警示。
- **名單操作** 「自名冊點將」旁的「更多」可納入散修或生成傳訊符。篩選列保留全場各狀態人數，搜尋結果另計。清除鍵只清文字並保留焦點，查無結果時可按「顯示全部」重設文字與狀態。異動成功後會顯示伺服器確認的人員異動，手機宗門日誌優先展示異動細節。
- **查詢焦點與日期無障礙**：清除名單搜尋後會回到輸入框，可直接繼續輸入；未開團日期提供整格按鈕，可用 Enter 或空白鍵選取／取消選取，並標示當日與選取狀態。
- **洞府場館**：常用球館建檔（地址、導航、停車、設施、預設面數與費用），開團時一鍵帶入；舊活動的地點會自動轉成場館資料。
- **活動分類與分享**：新活動可選擇公開或草稿（複製活動預設草稿）；舊活動維持公開。草稿不會出現在公開 API，即使知道網址也無法由訪客查看。已結束場次自動列在「歷史活動」，不刪除名單。活動網址使用 `/console.html?event=<id>`，歷史列表可加 `list=history`，支援重新整理與上一頁。
- **表單保護**：開團、弟子、場館、點將、散修及門禁效期表單有未儲存修改時，關閉或返回會顯示頁內確認；重新整理／關閉分頁由瀏覽器提醒。此功能不會把表單內容或密碼存到 localStorage。
- **兩種期限**：開團表單可各別設定報名截止與免費取消期限（台灣時間，均不可晚於開打）；報名截止後顯示「報名已截止」，管理者仍可手動維護名單。免費取消期限僅供規則告知，不會自動計費。複製場次時清空日期及兩種期限。
- **傳訊符門禁連結**：傳訊符除了活動連結，另附 `?event=活動代號&gate=1` 的門禁連結，點開直接出示該場門禁 QR，不需登入。活動結束後同一個連結只顯示活動頁。
- **取消期限一致性**：已設定免費取消期限時，補充事項中「日期時間＋前可免費取消」的舊文案會以該欄位的台灣時間顯示，活動頁與傳訊符一致；不改寫原始備註，未設定期限的活動仍保留原文。
- **門禁適用性**：內建 QR 仍只有指定球館的 `2026-10` 公用碼，沒有串接場館自動換期。自訂 QR 以 `gateQrVenue` 綁定場館（無場館 ID 時綁定地點文字），`gateQrFrom`／`gateQrDate` 為有效起迄日，須同時涵蓋今天與活動日期；不適用的自訂圖片不傳給公開頁。舊門禁日期沿用為單日效期，不自行延長。更換活動場館會清除舊門禁設定；場館預設圖的效期可一併帶入新活動。

## 九劍破界開場

- 首頁在「完整」特效下每天自動播放一次，可點擊畫面或按 Esc 跳過，也可以從「更多工具 → 重溫動畫」重播。開啟系統的「減少動態效果」時會停用。直接開啟活動連結會略過開場。
- 動畫為 2.5 秒、60 fps 的無聲 MP4，直式和橫式只載入其中一支。`index.html` 的播放器將同一格內的彩色畫面與灰階遮罩合成，讓破裂處透出實際首頁。直式遮罩在右半，橫式遮罩在下半。影片末段第 122 格開始碎裂，第 142 格起透明（從 0 計算）。
- 素材放在 `public/assets/rite-nine-*-v1.mp4`。更新畫面時請更換檔名版本，同步調整 `index.html`、`rite-video.mjs` 與相關測試，避免舊的 HTTP 快取。Node 與 Worker 共用影片區間讀取，驗收時請確認 `Range: bytes=0-1` 回傳 206 和 2 個位元組。

## 安裝成手機 App（PWA）

- 在正式站右上「更多工具」選擇「安裝 App」。支援安裝提示的瀏覽器會開啟安裝流程；iPhone 可在 Safari 分享選單選擇「加入主畫面」。
- 電腦繼續修改同一份程式並以 `npm run deploy` 部署。正式站直接使用 Cloudflare 部署 ID 作為版本，不需要手動維護版本號。
- App 開啟、從背景回到前景或恢復網路時會檢查新版；也可從「更多工具 → 檢查更新」手動檢查。按「立即更新」才會重新載入，其他分頁更新不會強制重整目前分頁。
- 有未儲存內容、表單尚未關閉或操作正在儲存時，更新會被阻擋。原有離開確認也會保留；這不等於自動儲存草稿，手機系統強制關閉 App 前仍應先儲存。
- Service worker 只快取離線提示頁與圖示。活動名單、登入狀態、版本資訊與所有資料寫入都走網路，離線時不會顯示快取名單或排隊寫入。
- `/console.html` 使用部署版本作為 ETag。每次開啟時向伺服器重新確認，瀏覽器已有同版頁面時收到 304 並沿用本機 HTML，首次開啟或版本不同才傳送頁面內容。
- PWA 入口為 `/console.html`，安裝設定在 `public/manifest.webmanifest`。`/app-version.json`、`/sw.js` 與頁面的版本資訊由 Worker 產生，維持一致且禁止快取；本機 Node 伺服器也支援相同路徑。

## 本機啟動

本機共編的專案根目錄統一為 `E:\專案資料夾\落雲宗羽球團`。其他 AI 請直接開啟此資料夾，先閱讀 [AGENTS.md](AGENTS.md) 與 [HANDOFF.md](HANDOFF.md)。程式、測試與部署腳本維持使用專案相對路徑，方便在其他電腦使用。

Windows／PowerShell 先切換至專案目錄，再執行指令：

```powershell
Set-Location -LiteralPath 'E:\專案資料夾\落雲宗羽球團'
npm.cmd start
```

需要 Node.js **22.13 以上**（本機已以 22.20 測試）；沒有伺服器端第三方相依套件，不需 `npm install` 或建置。

```sh
npm start
```

打開 [網站入口](http://localhost:3000/) 或直接開啟 [試煉佈告／管理後台](http://localhost:3000/console.html)。

第一次啟動會：

1. 在 `data/club.sqlite` 建立資料庫。
2. 從原始 `index.html` 的快照匯入兩場既有活動，以及依暱稱去重的弟子名冊。只有首次空資料庫才會匯入，重新啟動不覆蓋資料。
3. 產生 `data/setup-token.txt`。用文字編輯器開啟，將金鑰填入管理後台的「開始設定」，自行設定掌門帳號與密碼。

沒有預設帳號。口令可使用 4–8 位數 PIN，或 8–128 個字元密碼；正式掌門建議使用長密碼。初始化金鑰只在尚無帳號時有效，完成後可移除該檔案。若設定 `SETUP_TOKEN` 環境變數，改用該值且不產生金鑰檔。

資料儲存在主機，清除瀏覽器資料不會刪除名冊。登入預設 12 小時到期，勾選「在此裝置保持登入 30 天」會延長這次登入的期限。共用裝置建議保持未勾選，用完登出。帳號與密碼可由瀏覽器或手機的密碼管理員儲存及自動填寫。網站以 HttpOnly Cookie 維持登入，正式站透過 HTTPS 傳送。登出會撤銷當次登入，變更密碼會撤銷該帳號的所有登入。只有掌門能冊封或革除長老；系統會保留至少一位掌門。

## 免費上線（Cloudflare，建議）

專案已附上 Workers + SQLite Durable Object 部署設定，可使用 **Workers Free** 方案，不必自備主機或購買網域。首次需要你持有的 Cloudflare 免費帳號，網址使用平台提供的 `workers.dev` 子網域。

```sh
npm install
npx wrangler login --scopes account:read user:read workers_scripts:write workers_tail:read
npm run check:cloud
npm run deploy
npx wrangler secret put SETUP_TOKEN
```

最後一個命令會要求輸入初始化金鑰，可使用本機 `data/setup-token.txt` 內隨機產生的值。金鑰設好後，開啟部署輸出的網址，加上 `/console.html`，建立自己的掌門帳號。設好金鑰前初始化 API 不會允許任何人建立帳號。**不要把金鑰放在 wrangler.jsonc 或 GitHub。**

公開名單與後台使用同一個網址、同一份雲端資料，每 5 秒同步。背景分頁會暫停更新以節省請求。部署會從 repo 快照建立新的雲端名單，**不會上傳本機測試帳號或本機 SQLite**；後續部署保留雲端資料。Cloudflare 設定中的 `CLUB` 綁定、`Club` 類別及 `luoyun` 物件識別名稱不可任意變更，否則會切到另一份儲存空間。

截至 2026-09-09，免費額度包含每日 10 萬次請求、500 萬筆資料列讀取、10 萬筆寫入、共 5 GB 儲存；還有 CPU 與執行時間限制。超額時免費服務會回傳錯誤，不會自動升級。這些額度由帳號內的專案共用，未來以官方公告為準：[Workers 定價](https://developers.cloudflare.com/workers/platform/pricing/)、[Durable Objects 定價](https://developers.cloudflare.com/durable-objects/platform/pricing/)。

例如 50 位團員每天各開啟名單 30 分鐘，按每 5 秒查一次粗估約 18,000 次公開名單請求，另加管理操作，仍低於每日 10 萬次。這是估算，不代表無限免費；圖片上傳、影片與外部 AI 服務要另外評估。

雲端 API 的 SQLite 交易、帳號與登入失敗限制都儲存在 Durable Object，程式休眠或重新部署不會遺失。雲端備份可先由掌門下載 JSON；完整雲端災難復原可使用平台的 SQLite Durable Object PITR 功能，與下方本機檔案備份方式不同。

本機驗證 Cloudflare 執行環境（使用獨立的 `.wrangler/` 測試資料）：

```sh
npx wrangler dev --port 8787 --var SETUP_TOKEN:local-worker-test
# 另一個終端執行
npm run test:cloud
```

**此測試金鑰與測試帳號僅限本機。** `test:cloud` 固定連線到 `127.0.0.1:8787`，不會操作正式網站。

## 自備主機上線（替代方式）

**GitHub Pages 無法執行此後端。** 直接開 HTML 或使用 Pages 時，公開頁只顯示舊快照；後台會提示需要啟動伺服器。完整網站需要可執行 Node.js 或 Docker、提供持久磁碟的主機。

可直接在 VPS / NAS 執行 `npm start`，或使用附帶的 Dockerfile：

```sh
docker build -t luoyun-badminton .
docker volume create luoyun-data
docker run -d --name luoyun --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  -e PUBLIC_ORIGIN=https://badminton.example.com \
  -v luoyun-data:/app/data \
  luoyun-badminton
```

以上為 Linux shell 範例；將網址換成自己的網域，以 Caddy / Nginx 等反向代理提供 HTTPS 並轉發到 3000。`PUBLIC_ORIGIN` 必須是使用者實際瀏覽的完整來源，不含結尾斜線或路徑，例如 `https://badminton.example.com`。HTTPS 設定會啟用 Secure Cookie。請以網域根目錄部署，非 `/repo/` 子路徑。

Docker 初始化金鑰可在主機執行 `docker exec luoyun cat /app/data/setup-token.txt` 取得。請勿將金鑰或資料庫放進 Git；已在 `.gitignore` 及 `.dockerignore` 排除。完成建置後可先用 `/health` 驗證程序健康，再測試公開名單及登入。

| 環境變數 | 預設 | 用途 |
|---|---|---|
| `PORT` | `3000` | 服務連接埠 |
| `HOST` | `127.0.0.1` | Docker 內預設改為 `0.0.0.0` |
| `DATA_DIR` | 專案 `data/` | 必須可寫、持久保存的資料目錄 |
| `PUBLIC_ORIGIN` | 請求的 HTTP 來源 | 正式部署設定為對外 HTTPS 來源 |
| `SETUP_TOKEN` | 自動產生檔案 | 首次初始化金鑰，可選 |

此版本適合單一羽球團及少量管理者；自備主機時部署為**單一服務實例**。資料與版本一起以 SQLite 交易寫入；目前每次管理操作保存完整名冊狀態，最多保留 400 筆日誌、每場最多 500 筆報名。大量使用者或多球團時再拆分資料表與服務。

## 備份與搬家

掌門可在「掌門殿 → 長老名冊 → 下載資料備份」下載 JSON，包含名冊、活動、長老基本資料及最近 400 筆日誌，**不含密碼雜湊或登入憑證**，供檢閱與資料轉移使用。掌門登入後，若此裝置沒有下載紀錄或距上次下載已滿 7 天，頁面會顯示備份提醒。可先略過當天，隔天登入時再提醒。提醒紀錄依帳號與瀏覽器分開保存，請在下載後確認檔案已存妥。

JSON 目前沒有一鍵還原功能。正式站的完整資料庫回復使用 Cloudflare Durable Object 的 PITR，請見 [HANDOFF.md 的 Cloudflare 還原流程](HANDOFF.md#cloudflare-還原流程)。

完整災難復原請備份 SQLite：**先停止服務**，複製整個 `DATA_DIR`（含可能存在的 `club.sqlite-wal` / `club.sqlite-shm`），再重新啟動。還原時停止服務，保留原資料目錄作為回復點，再將備份目錄設為 `DATA_DIR`。完整備份含帳號雜湊與登入工作階段，請存放在私有位置。

原 Claude Artifact 私有資料庫與各瀏覽器的 localStorage 不會自動搬入；本版已帶入 GitHub 上可取得的兩場快照。如果私有版本有較新的資料，需要另行匯出後再核對遷移。

## 忘記掌門密碼

掌門密碼只存 scrypt 雜湊，**無法反推**。唯一救援路徑是初始化金鑰：帶著金鑰重新呼叫 `/api/setup`，可重設**既有掌門**的密碼，不會新增帳號、不會動到名冊與活動，並且會踢掉該帳號所有舊登入。

金鑰在雲端是 Cloudflare Secret `SETUP_TOKEN`，本機／自備主機則是 `DATA_DIR/setup-token.txt`。忘記或外流時先換一組新的：

```sh
# Cloudflare：輸入新金鑰
npx wrangler secret put SETUP_TOKEN

# 重設密碼（account 換成要救的掌門帳號）
curl -X POST https://<你的網址>/api/setup \
  -H 'Content-Type: application/json' -H 'Origin: https://<你的網址>' \
  -d '{"token":"<新金鑰>","account":"master","name":"掌門","pin":"<新密碼>"}'
```

密碼規則為 4–8 位數 PIN 或 8–128 字元。金鑰等同最高權限，救援完成後建議再 `wrangler secret put SETUP_TOKEN` 換掉。

## 驗證

```sh
npm test
```

使用 Node.js 內建測試器啟動臨時資料庫與 HTTP 服務，涵蓋初始化、登入、權限、公開資料隔離、重複報名、欄位驗證、併發衝突、交易回滾、密碼變更、重啟持久化與限流，不會更動正式名單。

## 檔案與技術

- `club.mjs`：兩種部署共用的 API、交易、密碼雜湊與 Cookie 工作階段。
- `server.mjs`：本機／自備主機 HTTP 與 SQLite。
- `worker.mjs`、`wrangler.jsonc`：Cloudflare 免費雲端執行與持久儲存。
- `console.html`：React 18.3.1 UMD 管理介面，透過共用 API 運作。React 與 ReactDOM 從本站的 `public/vendor/` 供應，隨專案提供原始 MIT 授權。
- `public/vendor/`：本站也供應 Lucide 1.41.0 圖示腳本，供管理頁及展示頁使用，並附上原始 ISC 與 Feather 圖示的 MIT 授權。
- `index.html`：零 JavaScript 相依套件的公開名單；伺服器注入即時資料模式。
- 門禁 QR 從第一幀即顯示原圖，完整特效只在圖外播放劍光。點擊圖像、以鍵盤操作或按「螢幕增亮」可切換白底增亮並停止外框動效。原本的圖像來源、場館綁定與效期規則沿用現有程式。
- `test/server.test.mjs`：API 整合測試，GitHub Actions 自動執行。
- `Dockerfile`：單容器部署，資料放在獨立持久磁碟。

入殿等儀式需要時從本站延遲載入 Three.js r128 與 GSAP 3.12.5。三份動畫與 QR 依賴的授權資訊放在 `public/vendor/`。管理頁的 Tailwind 由本站供應，Google Fonts 載入失敗時會退回系統字型。每面場以 7 人計，超額報名會警示，候補轉正由管理者決定。
