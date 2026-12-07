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
- 2026-12-07 已重新 fetch。本次文件更新前，本機與 GitHub main 同為 3d014a57dbfd01e7291f318c11d18efab53ce799，沒有領先或落後的提交。既有的 .claude/ 設定只保存在本機。
- b7ec2b5 是視覺改版：語意配色／動效 token、手機底部分頁列、活動頁工具列與段落捷徑、開團表單分區、名冊篩選、靈氣特效分級，以及 WebP 背景（附 JPG 備援）。規格與分階段說明在 [docs/visual-refresh-prompt.md](docs/visual-refresh-prompt.md)，已隨該提交納入版控。
- 4d5de33 是視覺改版補完：換頁過場、活動頁縮小標題、儀式結束淡出、開團／額滿儀式每台裝置每場只播一次、圖示統一為 14／16／20、載入骨架貼合實際版面，以及已登入裝置載入時預留分頁列位置。
- fc7825c 把頁首品牌改回「落雲宗羽球團」，英文副標改為「LUOYUN BADMINTON」（見下方既有行為第 1 點）。
- 本文件更新屬純文件變更，不需要另行部署網站。
- 最近一次正式站程式部署對應 fc7825c；Cloudflare 部署 ID 為 d96cbf7d-7770-4d90-870f-c6679245d7d9（前一版為 f5ed213a-9731-4647-b972-9bc7cfeda764，對應 4d5de33）。
- 部署後核對：正式站管理頁、進場頁及 23 個公開靜態資產與本機提交逐位元相符（public/_headers 為 Cloudflare 設定檔，不對外提供），/health、/api/public、/app-version.json 正常，/sw.js 帶新版本號；正式站頁首實際顯示新名稱與英文副標，無錯誤訊息。Service Worker 註冊在 b7ec2b5 部署時已用瀏覽器確認，之後的提交沒有改動 PWA 程式。
- 68 項測試與 Cloudflare dry-run 均通過；測試數量可能隨後續開發改變，請回報實際結果。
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
- pwa.mjs、service-worker.js：版本資訊與更新／離線機制。
- test/：自動化測試。
- data/：既有本機資料，必須保留。
- .codex-qa-data/、test-results/：歷史測試資料與驗收紀錄，不要隨意清除或提交。

## 必須保留的既有行為

1. 頁首品牌一律顯示「落雲宗羽球團」，英文副標為「LUOYUN BADMINTON」（與網址、專案名 luoyun-badminton 一致）並接中文同步狀態（使用者 2026-12-04 要求從「落雲宗／FALLING CLOUD SECT」改回全名並選定這個英文）；副標在 767px 以下隱藏，389px 以下品牌改成「落雲宗」「羽球團」上下兩行，避免擠出右側按鈕。
2. 保留仙俠風格、深淺色模式及目前手機版排版：767px 以下登入後為固定底部分頁列，頁首往下捲收起、往上捲出現（844×390 等矮畫面同樣收起）；活動頁段落捷徑會貼頂並標示目前段落，主標題捲到段落列後方時在列首顯示縮小標題（520px 以下捷徑只留圖示，按鈕名稱仍給讀屏）；選單靠近畫面底部時往上開。
3. 名單支援整場暱稱搜尋、狀態篩選、翻頁與段落捷徑；清除搜尋後焦點會回到輸入框，可直接續打。
4. 未開團日期提供整格原生按鈕，支援 Enter／空白鍵選取與取消，包含焦點框、當日及選取狀態；日期門禁捷徑會帶入選取日期。
5. 免費取消時間以 cancellationDeadline 欄位為準，活動頁與傳訊符中的既有取消時間文案保持一致，不硬寫某場活動的期限。
6. 「更新陣列」由伺服器比對前後名單，記錄新增誰、移除誰、出席狀態及人員資料變更，並保留時間、操作者與活動。細節可搜尋與匯出 CSV，保留最近 400 筆；舊空白紀錄不可猜測補寫。
7. PWA 會在開啟、回到前景、恢復連線時檢查新版，支援手動檢查；有表單或未儲存內容時不可強制更新。
8. Service Worker 不快取活動名單、登入狀態或資料寫入，也不排隊重送離線修改。
9. 登入視窗副標目前是「異動皆記於你名下」，320px 畫面可一行顯示。
10. 門禁日期推算、場館綁定及效期邏輯，修改前先讀實作與測試；球館閘門實際掃碼已由使用者到場實測正確（2026-12-04）。
11. 「更多工具」的靈氣特效分完整／精簡／關閉，存在 localStorage 的 luoyun-fx；未選擇且系統要求減少動態時預設關閉。開場儀式與入殿劍陣在完整模式下每台裝置每天只播一次；開團與額滿儀式每場活動在同一台裝置只播一次（luoyun-ceremony 只存儀式代號，最多 60 筆）。所有儀式可按 Esc 或點擊略過，結束時淡出 150ms。切換分頁不播全螢幕特效，改用 View Transitions 讓舊畫面 120ms 淡出（特效關閉或減少動態時直接切換，連點以最後一次為準）。three.js／GSAP 只在要播儀式時載入。
12. 新樣式使用 console.html `:root` 與淺色主題的語意 token（文字、主色、狀態、動效時間），不要再寫死色碼。public/tailwind.css 是預先編譯的，新的 Tailwind 任意值 class 不會生效，請寫進 console.html 的 `<style>`。新增背景圖需同步加入 server.mjs 的 bgNames 與 test/server.test.mjs。圖示只用 14／16／20 三級（暫停中的戰術排位除外，大型裝飾圖示可例外）。
13. 載入骨架依網址畫成列表或活動頁的實際尺寸；localStorage 的 luoyun-signed-in 只記「上次是否登入」，讓桌機頁首先保留分頁列高度。改動頁首、活動卡或活動頁主卡的高度時，請同步調整 `.skel-*` 尺寸。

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

## 已知待確認事項

驗收瀏覽器曾偶發：

    Uncaught TypeError: Failed to execute 'observe' on 'MutationObserver': parameter 1 is not of type 'Node'.

2026-12-04 已核對：網站程式、pwa.js、sword-qr.js、入宗禮頁，以及 React、ReactDOM、lucide、three.js、GSAP 都沒有呼叫 MutationObserver，判定來自驗收瀏覽器注入的腳本，不是網站問題。之後若在一般瀏覽器（無擴充功能）重現，再取得堆疊追查。

實體手機操作與 VoiceOver／TalkBack 讀屏尚未驗收，需要使用者用手機實測；回報時清楚區分瀏覽器手機尺寸測試與實機測試。球館閘門掃碼已由使用者實測正確。

視覺改版補完（4d5de33，已部署）的驗收與剩餘事項：

- 部署前在本機實際驗到：Edge 無頭模式強制「減少動態」時 data-fx 為 off、無環境微塵與入宗禮；入殿劍陣、開團儀式、額滿儀式都實際播放並淡出；重新整理後同一場重新額滿不會重播；骨架與實際版面在 375／496／1280px 誤差 1px 內；320／375／390、844×390、深淺色無水平溢出。
- 做法不同：系統要求減少動態時，即使選「完整」動畫仍會關閉。
- 待觀察：入殿劍陣在 496×609 的窄視窗中途畫面，劍陣看起來偏右；只在內建瀏覽器截圖看到，尚未在實機確認。
- Claude 桌面版內建瀏覽器在本機 http://127.0.0.1 無法註冊 Service Worker（sw.js 可正常取得），正式站 https 可正常註冊；本機看到這則錯誤不代表網站壞掉。

2026-12-04 整體檢查提出的加強建議（尚未動工，等使用者挑選）：

1. 排位暫停期間關閉不需登入的 /api/rest，或改為需登入；目前任何人都能改休息名單，並讓長老編輯時出現版本衝突。
2. 長老口令最少改為 6 位數或延長連續失敗的鎖定；目前允許 4 位數 PIN。
3. React、lucide、three.js、GSAP 改由自己的網站提供（目前從 cdnjs、jsDelivr 載入，沒有完整性檢查）。
4. 後台每 5 秒抓完整 /api/state（正式站約 71KB，日誌約佔一半）；改成版本沒變就不重抓，日誌另外載入。
5. 弟子名冊加「複製名冊／匯出 CSV」。
6. 定期備份提醒或自動備份，並寫清楚雲端還原步驟。
7. console.html 目前 no-store，每次開都重新下載；可改為有新版才下載。
8. 移除公開的 public/demo-tabs.html 與根目錄兩張 9 月 QR 圖。
9. wrangler 從 4.130 升級。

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
