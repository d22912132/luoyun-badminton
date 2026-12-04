# 落雲宗羽球團：AI 共編交接

更新日期：2026-12-04。

請接手「落雲宗羽球團」專案，協助我後續共編。使用繁體中文與台灣常用詞彙回覆，優先做最小、完整且可維護的修改，保留現有仙俠風格。

以下版本是本文件建立前的核對基準；本文件本身的提交也會讓 Git HEAD 前進。接手時以目前檔案與最新檢查結果為準，不要把交接快照當成永久現況。

## 工作位置與文件

專案根目錄：

    E:\專案資料夾\落雲宗羽球團

- [GitHub 專案](https://github.com/d22912132/luoyun-badminton)
- [正式站](https://luoyun-badminton.luoyun-badminton.workers.dev/console.html)

開始前先閱讀根目錄的 [AGENTS.md](AGENTS.md)、[README.md](README.md)，再核對 Git 狀態。

原位置 C:\Users\A_Xin\Documents\ChatGPT\落雲宗羽球團 已改為指向 E 槽的 Junction。兩個路徑是同一份工作目錄，不能當成兩份獨立專案。

## 交接基準與專案現況

- 本機分支：codex/complete-app，追蹤 origin/main；GitHub 主線為 main。
- 本文件建立前，本機與 GitHub main 同為 4b39370f86f7684633fd306d481fdc22089af8d9。
- 4b39370 只新增 AGENTS.md 共編說明；本文件也屬純文件變更，不需要另行部署網站。
- 最近一次正式站程式部署對應 851240a；Cloudflare 部署 ID 為 dec8a499-8731-4183-8fc5-75760938736d。
- 最近一次核對中，正式站管理頁、進場頁、19 個公開靜態資產與 Service Worker 均與本機版本相符，正式 API 正常。
- 從 E 槽執行的 68 項測試與 Cloudflare dry-run 均通過；測試數量可能隨後續開發改變，請回報實際結果。
- 搬移時完整保留 Git、設定、依賴、本機資料與測試紀錄，並完成 2,479 個檔案校驗與 26 個 SQLite 完整性檢查。
- 本文件整理時，另有既有未追蹤檔案 docs/visual-refresh-prompt.md；該檔未納入本次文件提交。接手時重新確認它的狀態與來源，保留其他人的工作。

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

1. 保留仙俠風格、深淺色模式及目前手機版排版。
2. 名單支援整場暱稱搜尋、狀態篩選、翻頁與段落捷徑；清除搜尋後焦點會回到輸入框，可直接續打。
3. 未開團日期提供整格原生按鈕，支援 Enter／空白鍵選取與取消，包含焦點框、當日及選取狀態；日期門禁捷徑會帶入選取日期。
4. 免費取消時間以 cancellationDeadline 欄位為準，活動頁與傳訊符中的既有取消時間文案保持一致，不硬寫某場活動的期限。
5. 「更新陣列」由伺服器比對前後名單，記錄新增誰、移除誰、出席狀態及人員資料變更，並保留時間、操作者與活動。細節可搜尋與匯出 CSV，保留最近 400 筆；舊空白紀錄不可猜測補寫。
6. PWA 會在開啟、回到前景、恢復連線時檢查新版，支援手動檢查；有表單或未儲存內容時不可強制更新。
7. Service Worker 不快取活動名單、登入狀態或資料寫入，也不排隊重送離線修改。
8. 登入視窗副標目前是「異動皆記於你名下」，320px 畫面可一行顯示。
9. 門禁日期推算、場館綁定及效期邏輯，修改前先讀實作與測試；球館閘門實際掃碼尚未驗證。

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

    Set-Location 'E:\專案資料夾\落雲宗羽球團'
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

來源尚未確認，有時整輪檢查不會出現，當時目標視窗操作仍正常。若要處理，先重現並取得來源／堆疊，不要直接認定是網站或瀏覽器造成。

實體手機 VoiceOver／TalkBack 與球館閘門掃碼尚未完成驗收，回報時清楚區分瀏覽器手機尺寸測試與實機測試。

遷移時保留的還原備份位於：

    C:\Users\A_Xin\AppData\Local\Temp\luoyun-project-migration-20261204\original-content-backup

它不是目前共編目錄，不要拿來覆蓋 E 槽專案；本次接手不包含備份清理或還原。

## 接手時先做的事

先閱讀文件並完成接手核對，簡短回報：

1. 實際工作路徑、分支、HEAD 與 Git 狀態。
2. 本機與 GitHub 是否一致，是否有其他人的未完成修改。
3. 開發環境是否可用，以及需要留意的事項。

目前沒有新的功能修改或部署任務。完成核對後，接續等待我的下一個需求。

之後每次交付請簡短說明：改了什麼、如何驗證、提交／部署結果，以及尚未測試或未解決的範圍。
