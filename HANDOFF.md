# 落雲宗羽球團：AI 共編交接

更新日期：2026-12-07。

請接手「落雲宗羽球團」專案，協助我後續共編。使用繁體中文與台灣常用詞彙回覆，優先做最小、完整且可維護的修改，保留現有仙俠風格。

以下版本是本次文件更新前的核對基準；本文件本身的提交也會讓 Git HEAD 前進。接手時以目前檔案與最新檢查結果為準，不要把交接快照當成永久現況。

## 工作位置與文件

專案根目錄：

    E:\專案資料夾\落雲宗羽球團

- [GitHub 專案](https://github.com/d22912132/luoyun-badminton)
- [正式站](https://luoyun-badminton.luoyun-badminton.workers.dev/console.html)

開始前先閱讀根目錄的 [AGENTS.md](AGENTS.md)、[README.md](README.md)，再核對 Git 狀態。

2026-12-07 已核對，Codex 側邊欄的「落雲宗羽球團」專案只保留上述 E 槽資料夾。本聊天的工作目錄與 Git 根目錄也都直接指向 E 槽。新聊天、編輯器、其他 AI 與終端機請直接開啟這個資料夾。

原 C 槽位置的資料夾連結（Junction）指向同一份 E 槽專案，供既有舊路徑相容。歷史遷移報告保留當時的來源與備份路徑。

## 交接基準與專案現況

- 本機分支：codex/complete-app，追蹤 origin/main；GitHub 主線為 main。
- 本輪活動介面更新保留首頁儀式，門禁 QR 從第一幀顯示靜態原圖，劍光只在框外。活動日有可用圖片時強調「出示門禁」。長老的「納入散修」和「生成傳訊符」位於點將旁的「更多」。手機日期與名單在同一欄，桌機右側是可捲動的摘要、地點及門規。
- 名單寫入成功時，伺服器從剛存妥的日誌產生 rosterNotice，回傳第一筆異動與總筆數。無須為提示再抓完整日誌。搜尋清除鍵保留篩選與焦點，零結果的「顯示全部」一次清除兩種條件。篩選按鈕顯示全場人數。
- Lucide 本站供應改動前，本機與 GitHub main 同為 6561a07fa299debf2669026a80aec75850048a3f，沒有領先或落後的提交。既有的 .claude/ 設定只保存在本機。
- b7ec2b5 是視覺改版：語意配色／動效 token、手機底部分頁列、活動頁工具列與段落捷徑、開團表單分區、名冊篩選、靈氣特效分級，以及 WebP 背景（附 JPG 備援）。規格與分階段說明在 [docs/visual-refresh-prompt.md](docs/visual-refresh-prompt.md)，已隨該提交納入版控。
- 4d5de33 是視覺改版補完：換頁過場、活動頁縮小標題、儀式結束淡出、開團／額滿儀式每台裝置每場只播一次、圖示統一為 14／16／20、載入骨架貼合實際版面，以及已登入裝置載入時預留分頁列位置。
- fc7825c 把頁首品牌改回「落雲宗羽球團」，英文副標改為「LUOYUN BADMINTON」（見下方既有行為第 1 點）。
- 正式站版本 0ff92865-c48e-4531-b423-9126f0a1e336 下架公開動效展示頁及專用樣式，並從專案移除兩張 9 月門禁 QR 圖。79 項測試與 Cloudflare dry-run 通過。正式站確認展示頁與舊圖路徑回傳 404，現行門禁圖、QR 腳本及公開資料與部署前一致。瀏覽器以手機尺寸確認門禁日期、劍陣顯示、增亮及 PWA 檢查更新。
- 正式站版本 623aa1d5-6ff5-45e0-a41f-d8315f88c27f 為管理頁加入部署版號 ETag。同版條件請求回傳 304 且無 HTML，首次及新版的完整回應支援 gzip。81 項測試、Cloudflare dry-run 與本機 Worker 整合驗收通過。隔離瀏覽器驗證 320／375／390px 直向、844×390 橫向、更新阻擋未儲存表單及確認離開表單後換版。正式站已核對 ETag、gzip、API 快取設定、PWA 版本、公開資料及 390px 的「檢查更新」。使用者已在正式站的 iPhone Safari 與從主畫面開啟的 PWA 實測。兩種模式在同版本重開時都不會重抓整份頁面，有新版可正常更新，有未儲存內容時會先阻擋更新並保留輸入。
- 正式站版本 4861ac8e-f98c-48ca-948a-2dbda97d6cd9 新增弟子名冊複製與 CSV 匯出。78 項測試與 Cloudflare dry-run 通過。隔離瀏覽器在名冊第 2 頁成功複製、下載全部 12 筆符合篩選的測試資料，並確認私人備註未包含。檢查 320／375／390px 直向與 844×390 橫向的深淺色版面，並在正式站登入後唯讀確認 320／390px 的按鈕。正式站公開資料與部署前一致。使用者已在正式站的 iPhone Safari 與從主畫面開啟的 PWA 實測。兩種模式篩選後使用「複製名冊」和「匯出 CSV」，都能完整帶出所有符合條件的跨頁資料，CSV 中文顯示正常。
- 正式站版本 e232506d-99e4-42eb-88a6-84feab8a9c23 改為依版本下載後台資料，宗門日誌分開載入。77 項測試、Cloudflare dry-run 與本機 Worker 整合驗收通過。兩個隔離瀏覽器工作階段驗證長老寫入、掌門同步、舊表單衝突拒絕、日誌自動更新及登出。日誌以 320／375／390px 直向與 844×390 橫向檢查深淺色版面。正式站比對管理頁、版本與 Service Worker，訪客日誌及後台狀態仍回傳 401，公開資料與部署前一致。使用者已在 iPhone Safari 和從主畫面開啟的 PWA 實測，兩種模式在版本未變時都不會重抓完整後台資料，其他長老修改後會同步，點開「宗門日誌」時才載入完整日誌。
- 正式站版本 8da2dffb-6c7c-4f49-a442-ee1ada1a707a 修正展示頁快速重播或切速時動畫提早消失。每次播放會取消上一段的特效與震屏計時，關閉特效也會立即停止震屏。75 項測試與 Cloudflare dry-run 通過。瀏覽器複測 320／375／390px 直向與 844×390 橫向的快速重播與切速。正式站 390px 複測中，連按後最後一次慢速特效正常保留約 2.2 秒才清除。使用者已在 iPhone Safari 實測正式站展示頁，快速連按「重播法術」或來回切換 1× 和 0.5× 後，最後一次動畫都能完整播完。
- 正式站版本 b3fc28fb-6d94-46c3-854e-cb6313e6daba 的動效展示頁改從本站載入預先編譯的 Tailwind 3.4.17，窄螢幕的四個分頁按鈕排為兩欄。73 項測試與 Cloudflare dry-run 通過。瀏覽器以 320／375／390px 直向及 844×390 橫向檢查四個分頁與深淺色，並驗證四種轉場、慢速及重播。正式站也驗證了 390px 的淺色與洞府轉場，展示頁與 CSS 和本機相符。
- 正式站版本 c6bb09ac-35f8-470a-bc5c-f8869e1bcbb2 改由本站供應 Three.js、GSAP 與 jsQR。「自名冊點將」開啟時先聚焦關閉按鈕，讓手機可直接勾選，點搜尋欄才進入輸入。72 項測試與 Cloudflare dry-run 通過。隔離瀏覽器檢查深淺色的 320／375／390px 直向與 844×390 橫向，並驗證點將初始焦點、勾選寫入測試活動、手動搜尋、入殿依賴載入及門禁 QR 劍陣畫布。正式站網頁、資產、PWA 版本與 Service Worker 已比對，公開資料與部署前一致。390px 瀏覽器的正式站「檢查更新」回報已是最新版。使用者已在 iPhone Safari 和從主畫面開啟的 PWA 實測。兩種模式開啟「自名冊點將」時都可直接勾選人員，點搜尋欄才會跳出鍵盤。
- Lucide 本站供應的 Cloudflare 版本 ID 為 bfb04aeb-6aa8-4e75-80a9-25f175b481ee。72 項測試與 Cloudflare dry-run 通過。隔離瀏覽器檢查深淺色的 320／375／390px 直向與 844×390 橫向，並驗證頁首圖示、門禁、掌門登入與管理分頁。正式站核對主畫面、展示頁、Lucide 檔案與授權、PWA 安裝清單與 Service Worker，公開資料與部署前一致。390px 的正式站瀏覽器畫面已確認圖示及「檢查更新」正常。此次未在實體手機上重新安裝 PWA。
- React／ReactDOM 本站供應對應 6561a07，Cloudflare 版本 ID 為 b0f1c9d1-6659-43fd-936e-d3445cd14176。當時 72 項測試、Cloudflare dry-run、手機尺寸驗收與 PWA 檢查更新均通過。
- 掌門備份提醒對應 e5d6961，Cloudflare 版本 ID 為 ec16ea70-42a7-4a8d-8016-96a38e9d8465。71 項測試與 Cloudflare dry-run 通過。隔離瀏覽器驗證掌門提醒、略過今日、實際下載 JSON 和長老權限，並檢查深淺色手機版面。正式站公開資料與發布前相同，且訪客無法取得備份。
- 30 天保持登入與密碼管理員自動填寫對應 c1a0116，Cloudflare 版本 ID 為 8e71a108-efa3-4e4f-af53-cad24190bf72。當時 70 項測試、Cloudflare dry-run 及手機尺寸的登入、重新整理與登出均通過。
- 正式站手機 PWA 已由使用者實測。勾選保持登入後，關閉 PWA 再開啟仍維持登入。登出後重開登入視窗，手機可自動填寫已儲存的帳號與密碼。
- 上一版正式站停用休息名單寫入，Cloudflare 版本 ID 為 f460dc36-cf80-4016-9306-73fe9d757e25，對應 5f0554c。當時部署後確認舊入口回傳 403、公開資料保留，健康檢查、管理頁及 PWA 版本正常。
- 2026-12-07 再次通過 68 項測試與 Cloudflare dry-run，並唯讀比對正式站管理頁、進場頁、23 個靜態資產及 Service Worker，均符合 E 槽現有程式；/health、/api/public、根目錄轉址及 PWA 版本／禁止快取設定正常。結果存於本機 .codex-qa-data/sync-check-20261207/sync-report.json；本輪未重新驗收手機操作或部署程式。
- 搬移時完整保留 Git、設定、依賴、本機資料與測試紀錄，並完成 2,479 個檔案校驗與 26 個 SQLite 完整性檢查。

本機資料庫與正式站雲端資料各自獨立；GitHub 不保存正式資料庫。不要為了「同步」而拿本機資料覆蓋正式站。

## 程式結構

- console.html：React 管理介面及主要公開活動頁。
- club.mjs：本機與 Cloudflare 共用的 API、驗證、權限、交易及異動紀錄。
- server.mjs：本機 Node.js／SQLite 伺服器。
- worker.mjs：Cloudflare Worker 與 Durable Object。
- wrangler.jsonc：Cloudflare 部署設定。
- public/：網站靜態資產，包含 PWA 與門禁 QR 程式。
- public/vendor/：本站供應的 React／ReactDOM 18.3.1 與 Lucide 1.41.0 正式版 UMD 及原始授權。檔案取自官方 npm 套件，與原 CDN 檔逐位元相同。版本檔名可長期快取，更新時用新檔名，同步調整 console.html、server.mjs 的資產清單與測試雜湊。
- pwa.mjs、service-worker.js：版本資訊與更新／離線機制。
- test/：自動化測試。
- data/：既有本機資料，必須保留。
- .codex-qa-data/、test-results/：歷史測試資料與驗收紀錄，不要隨意清除或提交。

## 必須保留的既有行為

1. 頁首品牌一律顯示「落雲宗羽球團」，英文副標為「LUOYUN BADMINTON」（與網址、專案名 luoyun-badminton 一致）並接中文同步狀態（使用者 2026-12-04 要求從「落雲宗／FALLING CLOUD SECT」改回全名並選定這個英文）；副標在 767px 以下隱藏，389px 以下品牌改成「落雲宗」「羽球團」上下兩行，避免擠出右側按鈕。
2. 保留仙俠風格、深淺色模式及目前手機版排版：767px 以下登入後為固定底部分頁列，頁首往下捲收起、往上捲出現（844×390 等矮畫面同樣收起）；活動頁段落捷徑會貼頂並標示目前段落，主標題捲到段落列後方時在列首顯示縮小標題（520px 以下捷徑只留圖示，按鈕名稱仍給讀屏）；選單靠近畫面底部時往上開。
3. 名單支援整場暱稱搜尋、狀態篩選、翻頁與段落捷徑；清除搜尋後焦點會回到輸入框，可直接續打。
4. 未開團日期提供整格原生按鈕，支援 Enter／空白鍵選取與取消，包含焦點框、當日及選取狀態；日期門禁捷徑會帶入選取日期。
5. 免費取消時間以 cancellationDeadline 欄位為準，活動頁與傳訊符中的既有取消時間文案保持一致，不硬寫某場活動的期限。傳訊符的門禁連結（&gate=1）會貼進 LINE，舊訊息要能繼續點開，參數名稱不可更改；活動結束後不出示過期的碼。
6. 「更新陣列」由伺服器比對前後名單，記錄新增誰、移除誰、出席狀態及人員資料變更，並保留時間、操作者與活動。細節可搜尋與匯出 CSV，保留最近 400 筆；舊空白紀錄不可猜測補寫。
7. PWA 會在開啟、回到前景、恢復連線時檢查新版，支援手動檢查；有表單或未儲存內容時不可強制更新。
8. Service Worker 不快取活動名單、登入狀態或資料寫入，也不排隊重送離線修改。
9. 登入視窗副標為「異動皆記於你名下」。預設登入期限為 12 小時，長老可勾選「在此裝置保持登入 30 天」。表單支援系統密碼管理員自動填寫，網站使用 HttpOnly Cookie 維持登入。登出、改密碼與掌門救援都沿用既有的登入撤銷流程。
10. 門禁日期推算、場館綁定及效期邏輯，修改前先讀實作與測試；球館閘門實際掃碼已由使用者到場實測正確（2026-12-04）。
11. 「更多工具」的靈氣特效分完整／精簡／關閉，存在 localStorage 的 luoyun-fx；系統要求減少動態時優先關閉，即使先前選過完整特效也一樣。自動入宗禮只在即將開打的首頁播放，活動連結、歷史、草稿與後台分頁直接顯示內容。開場儀式與入殿劍陣在完整模式下每台裝置每天只播一次；開團與額滿儀式每場活動在同一台裝置只播一次（luoyun-ceremony 只存儀式代號，最多 60 筆）。所有儀式可按 Esc 或點擊略過，結束時淡出 150ms。切換分頁不播全螢幕特效，改用 View Transitions 讓舊畫面 120ms 淡出（特效關閉或減少動態時直接切換，連點以最後一次為準）。three.js／GSAP 只在要播儀式時載入。
12. 新樣式使用 console.html `:root` 與淺色主題的語意 token（文字、主色、狀態、動效時間），不要再寫死色碼。public/tailwind.css 是預先編譯的，新的 Tailwind 任意值 class 不會生效，請寫進 console.html 的 `<style>`。新增背景圖需同步加入 server.mjs 的 bgNames 與 test/server.test.mjs。圖示只用 14／16／20 三級（暫停中的戰術排位除外，大型裝飾圖示可例外）。
13. 載入骨架依網址畫成列表或活動頁的實際尺寸；localStorage 的 luoyun-signed-in 只記「上次是否登入」，讓桌機頁首先保留分頁列高度。改動頁首、活動卡或活動頁主卡的高度時，請同步調整 `.skel-*` 尺寸。

## UI／UX 設計參考

調整網站介面時，依需求查閱以下收藏。公開頁可參考導覽、內容層次與局部動效，管理後台可參考儀表板、篩選與操作回饋。採用時沿用落雲宗的仙俠風格與深淺色設計，優先確認手機操作、載入效能與減少動態設定。引用第三方程式碼或素材前，先確認適用授權。

- 3D 與捲動互動網站案例：[Scrolltide](https://scrolltide.co/)
- 導覽列與分頁靈感：[Navbar Gallery](https://navbar.gallery/)
- 動畫元件與操作回饋：[Scrolltide Components](https://scrolltide.co/components)
- Shader 與動態背景：[Scrolltide Shaders](https://scrolltide.co/shaders)
- 儀表板與應用程式介面：[Scrolltide UI](https://scrolltide.co/ui)
- 網站範例：[Sprig](https://scrolltide.co/templates/sprig)、[Coldfront](https://scrolltide.co/templates/coldfront)、[Glazier](https://scrolltide.co/templates/glazier)、[Swayline](https://scrolltide.co/templates/swayline)

## 共編注意事項

- 先確認其他 AI／使用者有沒有未提交、未追蹤或已暫存的變更，保留它們。
- 同時作業先協調檔案分工；需要獨立並行修改時使用不同 Git worktree。單純在同一目錄切換分支，不會隔離彼此的修改。
- 不要用 git reset --hard、git clean 或 force push 覆蓋他人的工作。
- 提交時只納入本次已審核的檔案，不要順手提交資料庫、金鑰、歷史測試資料或其他 AI 的修改。
- 程式與工具使用專案相對路徑。歷史 QA 腳本可能寫死舊路徑、提交或部署 ID，重用前必須檢查。
- 正式站已有資料與帳號，維持既有初始化狀態。
- Cloudflare 的 CLUB 綁定、Club 類別與 luoyun 物件識別名稱不可任意更換，以免切到另一份儲存空間。
- 已明確授權的工作，在必要檢查完成後直接執行，不要重複索取相同確認；沒有發布授權時，不自行推送或部署。

## 本機開發與測試

環境為 Windows／PowerShell，使用 npm.cmd、npx.cmd。Node.js 最低版本依 package.json，目前已驗證 v22.20.0。

基本核對：

    Set-Location -LiteralPath 'E:\專案資料夾\落雲宗羽球團'
    git status --short
    git branch -vv
    git rev-parse HEAD
    git fetch origin main
    git rev-list --left-right --count HEAD...origin/main

遇到分歧先檢查，不要直接覆蓋或強制同步。

一般本機啟動：

    npm.cmd start

預設使用專案 data/，有既有資料。需要進行瀏覽器寫入測試時，另外指定新的暫存 DATA_DIR、未使用的 PORT，建立本機測試帳號；不要使用正式站測試新增、移除或狀態變更。測試後只關閉自己啟動的服務。

功能修改後執行：

    npm.cmd test

涉及發布／Cloudflare 的檢查：

    npm.cmd run check:cloud

純文件變更依影響範圍檢查 diff，不需要為文件重新部署網站。

手機 UI 驗收至少涵蓋：

- 320／375／390px 直向。
- 844×390 橫向。
- 深色與淺色模式。
- 實際點選、輸入、清除、翻頁及視窗關閉。
- 涉及無障礙時，檢查標籤、鍵盤焦點與操作狀態。

使用暫存資料與測試帳號實際操作，保存能證明結果的截圖；不要只靠程式碼推測正常。

## 提交、推送與正式部署

只有在我的任務明確包含相應動作時才執行。

發布前：

- 檢查 git diff、git diff --check、工作目錄及提交範圍。
- 完成適用測試，以及 npm.cmd run check:cloud。
- 確認 wrangler.jsonc 與正式資料識別設定保持正確。

正式部署：

    npm.cmd run deploy

推送 GitHub 主線的既有方式：

    git push origin HEAD:main

推送前確認不會夾帶未授權提交；遠端若已更新，先安全整合，不要 force push。

部署後：

- 保存並核對這次 Cloudflare 部署 ID。
- 檢查 /health、/api/public、/app-version.json、/sw.js。
- 核對線上頁面及資產與這次提交相符；HTML 比對需依 worker.mjs／pwa.mjs 的版本注入與 snapshot 清空規則處理。
- 確認原有雲端資料保留，不建立正式測試資料。
- 實際複驗本次變更涉及的手機操作。
- Git 提交 SHA 與 Cloudflare 部署 ID 是不同識別，不要混用。

## Cloudflare 還原流程

日常備份由掌門在網站下載 JSON。掌門登入後，這個瀏覽器或 PWA 沒有下載紀錄，或距最後一次下載已滿 7 個台灣日曆日，就會顯示備份提醒。「今天先略過」只延到下一個台灣日曆日。兩個下載入口共用同一份提醒紀錄，紀錄依掌門帳號與瀏覽器保存。瀏覽器收到下載請求後會更新紀錄，請掌門確認檔案已儲存到只有授權人員可讀取的位置。

正式站是 SQLite Durable Object。JSON 供查閱與資料轉移，缺少密碼雜湊及登入憑證。本專案目前沒有 JSON 一鍵還原功能。需要整個資料庫回復時，使用 [Cloudflare Durable Object PITR](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#pitr-point-in-time-recovery-api)，可回復到前 30 天內的時間點。PITR 須在實際部署的 Durable Object 內進行，本機 Wrangler 開發環境不支援。程式版本回滾與資料還原是分開的操作。

1. **確認目標並暫停正式寫入。** 由 Cloudflare 管理者核對 Worker `luoyun-badminton`、`CLUB` 綁定、`Club` 類別及 `idFromName('luoyun')`。不變更綁定或建立同名替代物件。記下事故時間、時區、要回復的時間與目前 Worker 版本。保留事故後需要補登的異動；若仍可登入，先下載當下的 JSON。維護期間暫停名單、管理資料及登入相關寫入。
2. **準備受限維護操作。** 目前正式站沒有還原介面。需要還原時，先在獨立的雲端測試 Worker／SQLite 物件演練下列步驟，再由授權管理者在同一個正式 `Club` 物件內執行經審核的臨時維護操作。還原操作應只對授權管理者開放，結束後移除；維護憑證交由 Cloudflare Secret 管理。
3. **定位並保留書籤。** 在正式物件內用 `await ctx.storage.getCurrentBookmark()` 取得目前書籤，再用 `await ctx.storage.getBookmarkForTime(targetTime)` 找到目標書籤。`targetTime` 是以已核對的 UTC 時間建立的 `Date` 或 Unix 毫秒時間戳。將目前及目標書籤存於物件外的私有維護紀錄，核對時間與物件識別後才開始還原。
4. **套用還原。** 對確認的目標執行 `await ctx.storage.onNextSessionRestoreBookmark(目標書籤)`，將回傳的撤銷書籤另存於物件外，再依 [Cloudflare 指引](https://developers.cloudflare.com/durable-objects/api/state/#abort) 以 `ctx.abort()` 重啟該物件。回復會將整個 SQLite 資料庫帶回同一時間點，包括帳號、密碼資料、登入憑證與異動紀錄。若需要撤銷，保持維護狀態，使用回傳的撤銷書籤重做還原與重啟。
5. **復查後恢復服務。** 先核對名冊、場次、活動名單、日誌與掌門帳號。檢查事故前後的權限與密碼變更，撤銷還原帶回的舊登入憑證，再讓管理者重新登入與重新整理頁面。完成唯讀驗證、移除臨時維護操作後恢復寫入，最後按紀錄補登必要的後續異動。

若超過 PITR 保留期，先保留現有正式資料，再用獨立環境檢視歷史 JSON，評估人工補回範圍。不要用本機 SQLite 或未審核的 JSON 直接覆蓋正式資料。

## 已知待確認事項

驗收瀏覽器曾偶發：

    Uncaught TypeError: Failed to execute 'observe' on 'MutationObserver': parameter 1 is not of type 'Node'.

2026-12-04 已核對：網站程式、pwa.js、sword-qr.js、入宗禮頁，以及 React、ReactDOM、lucide、three.js、GSAP 都沒有呼叫 MutationObserver，判定來自驗收瀏覽器注入的腳本，不是網站問題。之後若在一般瀏覽器（無擴充功能）重現，再取得堆疊追查。

手機 PWA 的保持登入與帳密自動填寫，以及球館閘門掃碼，均已有使用者實測結果。其餘手機流程與 VoiceOver／TalkBack 讀屏仍待完整實機驗收。回報時請區分瀏覽器手機尺寸測試與實機測試。

視覺改版補完（4d5de33，已部署）的驗收與剩餘事項：

- 部署前在本機實際驗到：Edge 無頭模式強制「減少動態」時 data-fx 為 off、無環境微塵與入宗禮；入殿劍陣、開團儀式、額滿儀式都實際播放並淡出；重新整理後同一場重新額滿不會重播；骨架與實際版面在 375／496／1280px 誤差 1px 內；320／375／390、844×390、深淺色無水平溢出。
- 做法不同：系統要求減少動態時，即使選「完整」動畫仍會關閉。
- 待觀察：入殿劍陣在 496×609 的窄視窗中途畫面，劍陣看起來偏右；只在內建瀏覽器截圖看到，尚未在實機確認。
- Claude 桌面版內建瀏覽器在本機 http://127.0.0.1 無法註冊 Service Worker（sw.js 可正常取得），正式站 https 可正常註冊；本機看到這則錯誤不代表網站壞掉。

排位暫停期間已停用舊的休息名單寫入入口。既有排位資料保留，長老仍可維護活動名單。測試涵蓋停用後資料與版本不變，以及長老新增和移除人員仍會留下異動紀錄。

2026-12-04 整體檢查提出的其餘加強建議：

1. 長老口令與登入失敗限制的強化暫緩，依使用者決定沿用現有規則與救援流程。
2. 管理頁的 React、ReactDOM、Lucide、Three.js r128、GSAP 3.12.5 及 jsQR 1.4.0 均由本站供應。Three.js、GSAP 與 jsQR 取自官方 npm 套件，與原 CDN 檔案逐位元相同，並保留延遲載入。更新 jsQR 時也要更新 `public/sword-qr.js` 的路徑與 `console.html` 內載入該檔的版本參數。
3. 後台每 5 秒用 `/api/session` 比對帳號與資料版本，版本相同時略過完整狀態。新版頁面的狀態及寫入回應使用 `?logs=0`，首頁僅載入最近 4 筆日誌，完整日誌在「宗門日誌」分頁另行取得。舊版未帶參數的 API 回應及掌門備份仍包含日誌。
4. 弟子名冊已加入「複製名冊」及「匯出 CSV」。依目前搜尋與篩選匯出所有符合條件的頁次，包含道號、性別、境界與程度。私人備註保留在後台。CSV 使用含 BOM 的 UTF-8。
5. `console.html` 已使用 `Cache-Control: private, no-cache, no-transform` 和部署版號 ETag。相同版本回傳 304 且無本文，首次下載或版本不同才回傳 HTML。正式站由 Worker 提供 gzip，保留 ETag。Service Worker 導覽使用 HTTP 重新驗證，離線時仍顯示離線提示頁。登入、API 資料與 PWA 版本查詢維持 `no-store`。
6. 已移除公開展示頁、展示頁專用樣式及根目錄的 `qrcode_20260925.png`、`qrcode_20260928.png`。現行門禁圖是 `public/gate-qr.png`，自訂門禁圖由場館或活動資料供應。
7. wrangler 從 4.130 升級。

使用者決定不做：場邊排位工具第 5 階段（語音唸名、場數 +1／−1、場上比分、隊伍與標籤），以及預先加入 2028 年行事曆。不要主動提出，除非使用者再要求。

遷移時保留的還原備份位於：

    C:\Users\A_Xin\AppData\Local\Temp\luoyun-project-migration-20261204\original-content-backup

它不是目前共編目錄，不要拿來覆蓋 E 槽專案。2026-12-04 使用者同意清理，但移到資源回收筒被系統拒絕（SHFileOperation 回傳 120），永久刪除指令也在權限確認時被拒絕，所以備份仍在；其中只有測試用的 junction-source-probe 連結（指向同資料夾的 junction-target-probe）已移除。之後要刪除時，先確認資料夾內沒有其他連結點，再由使用者決定刪除方式。

## 接手時先做的事

先閱讀文件並完成接手核對，簡短回報：

1. 實際工作路徑、分支、HEAD 與 Git 狀態。
2. 本機與 GitHub 是否一致，是否有其他人的未完成修改。
3. 開發環境是否可用，以及需要留意的事項。

目前沒有新的功能修改或部署任務。完成核對後，接續等待我的下一個需求。

之後每次交付請簡短說明：改了什麼、如何驗證、提交／部署結果，以及尚未測試或未解決的範圍。
