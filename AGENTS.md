# AI 共編須知

- 使用繁體中文與台灣常用詞彙回覆。
- 以本檔所在資料夾為專案根目錄；開始前先讀 `README.md`，確認 `git status`、目前分支與 HEAD。程式與工具請使用相對路徑，避免綁定某台電腦的資料夾。
- 保留使用者及其他 AI 的未提交、未追蹤檔案。共同目錄先協調檔案分工；需要獨立並行修改時使用不同 Git worktree，避免互相切換共用工作目錄的分支。
- Windows／PowerShell 使用 `npm.cmd`、`npx.cmd`；Node.js 版本依 `package.json`。主要前端為 `console.html`，共用 API 為 `club.mjs`，本機入口為 `server.mjs`，Cloudflare 入口為 `worker.mjs`。
- 修正後執行適用的測試；發布前執行 `npm.cmd test` 與 `npm.cmd run check:cloud`。提交、推送及正式部署依使用者授權執行，不替其他 AI 提交未審核的修改。
- 正式站不得建立測試資料。瀏覽器寫入驗收使用本機暫存資料與測試帳號；保留 `data/`、`.codex-qa-data/` 及既有 SQLite 資料，不提交密碼、金鑰或本機資料庫。
- Cloudflare 設定以 `wrangler.jsonc` 為準，不任意更換 `CLUB` 綁定、`Club` 類別或 `luoyun` 物件識別名稱。名單異動必須保留伺服器端的人員增刪、狀態及操作者紀錄，詳見 `README.md`。
- 前端維持現有仙俠風格；涉及手機操作時，檢查 320／375／390px 直向、844×390 橫向及深淺色模式，實際操作後再回報結果。
