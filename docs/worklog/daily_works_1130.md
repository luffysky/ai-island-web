# 工作日誌 · 2026-11-30

> 摘要：待辦清單可直接做的工程項目一輪 + 升級盤點 + 商業模式重擬。分支 `claude/ai-island-project-upgrade-0abf6c`。

## 📊 先查線上數據（影響後面所有判斷）

會員 18、近 30 天新註冊 0、近 30 天活躍 2、近 30 天完成課程 0、已付款訂單 0、近 30 天 Agent 任務 0；辭典 2,583 條、機會 42 個。
→ 功能很多但幾乎沒有使用者，升級與商業模式都改成「先分發、再收費」。

## 🛠️ 待辦完成

- **A3.1 首頁關卡地圖接真實進度**：`components/home/StageProgressMap.tsx`（client）打既有 `/api/me/chapter-progress`，依每章完成課數算 done / current；純函式 `lib/stage-progress.ts` + `tests/stage-progress.test.ts`。首頁維持 ISR，未登入照舊（第 1 關 current）。
- **A2.1.1 Widget 齒輪設定**：`components/widgets/WidgetSettings.tsx`，依 zod schema（`editableConfigFields`）自動產表單 → 既有 `PATCH /api/widgets/[id]`；存檔合併原 config（陣列等通用表單不處理的欄位保留）。`config-fields.ts` 補 showSeconds/sides/count 標籤。編輯模式每個 widget 多一顆 ⚙️。
- **A1.9 後台對外 API Key 管理**：`/admin/api-keys`（列表、搜尋、停用/啟用、調每月額度、本月用量歸零）+ `PATCH /api/admin/api-keys`（`requireAdmin`、寫 `audit_logs`）。nav「風控 & 審核」加入口。輪替＝停用舊 key、使用者自己到 `/me/api-keys` 生新的（明文只給本人一次）。
- **A5.2（部分）機會島截止日加行事曆**：`lib/ics.ts`（RFC 5545、UTF-8 折行、全天事件、前 3/1 天提醒、Google 日曆範本連結）+ `GET /api/opportunities/[id]/ics` + 詳情頁兩顆按鈕；`tests/ics.test.ts`。
- **A1.8 法律頁**：條款加「分身島 Agent 與外部帳號」「機會島資訊」、金流商更正為 Stripe/綠界/藍新；Cookie 頁改成實際 cookie（`ai_mode`/`ai_theme`/`ai_bg`/`LOCALE`）；隱私頁補保存期限。
- **A1.17 `docs/setup/cron-setup.md`** 改寫成 Vercel Schedules（14 條）+ cron-job.org（8 條）現況。
- **A1.7（部分）**：`content.ts` 的 `getChapterMetas` / `getNavChapters` 把 `chapters.select('*')` 改明確欄位（欄位已對線上 DB 驗證）。
- **Dependabot**：`.github/dependabot.yml`（每週 minor/patch 合併一個 PR、major 不自動開、rollup 排除）。

## ⬆️ 升級

- **Sitemap 補辭典 + 機會島**（新發現）：原本完全沒有 `/dictionary/*`（2,583 頁）與 `/opportunities/*`；辭典用 `.range()` 分頁避開 1000 筆截斷，機會用 `last_verified_at`/`created_at`（`opportunities` 沒有 `updated_at`）。
- 移除 `icon.tsx` / `apple-icon.tsx` 的 `runtime = "edge"`（Edge runtime 已棄用）。
- 升級路線圖：`docs/upgrade/upgrade_plan_1130.md`（P0 分發/SEO → P1 TS7 / Next 16 / zod 4〔⚠️ config-fields 讀 zod 內部、升級會壞〕/ BotID → P2 其他 major → P3 凍結周邊功能）。

## 💼 商業模式重擬

`docs/business/business_model_1130.md`（不參考 0812 舊版）：免費課程+辭典負責流量；付費只留「機會報名包 NT$490」「Pro NT$199/月」「教室版 B2B」+ Z 幣補超額；90 天驗證計畫與停損條件；對 5 個 🧭 拍板項目給建議答案。定價待林董拍板才動 code。

## ✅ 驗證

`tsc --noEmit` ✅、`vitest run` ✅ 37 檔 267 測試、`next build` ✅。DB：本輪**沒有** migration、沒有要跑的腳本（新功能都用既有表：`api_keys_v1`、`widget_instances`、`opportunities`、`lesson_progress`、`audit_logs`）。

## ⬜ 待辦（需林董）

- 部署後到 Google Search Console 重新提交 `sitemap.xml`。
- 拍板：新商業模式的方案與定價；`robots.ts` 要不要讓 AI 爬蟲讀 `/dictionary`。

---

# 同日續：上線 + 實測 + 全站課程審查

## 🚀 上線
第一批（`ba76a3f8`）fast-forward 合併 `main` → Vercel 已上線；正式站 sitemap 實測含 2,583 條辭典、`.ics` 回 `text/calendar`。

## 🧪 測試帳號 + 登入後實測（localhost production build、接正式 DB）
- 建測試帳號 `claude-qa@ai-island.test`（無密碼，用 service role 產 magic link 登入），`profiles.role = admin`。
- ✅ 首頁關卡地圖：塞第 1 關 160 課進度 → Stage 1 顯示 ✓、Stage 2 變 current（測完已刪進度）。
- ✅ Widget 齒輪設定：關「農曆」→ 存檔 → DB `config.showLunar=false`。
- ✅ `/admin/api-keys`：建測試 key → 停用、額度改 500 → DB 已更新、`audit_logs` 2 筆。

## 🐞 實測抓到的 bug（已修）
- **Ch00「環境準備」永遠記不了進度**：`lesson_progress.chapter_id` CHECK 是 `>= 1`，第一章 id=0 → `/api/me/lesson-reward` 回 500。migration `supabase/lesson_progress_allow_ch0_migration.sql`（放寬成 0–200）**已執行**。
- 同類：`chapter-progress`（`!cid` 把 Ch00 進度丟掉）、`notify-lesson`、`quiz/chapter/submit`、`admin/quiz/generate|save` 都把 chapterId=0 當成沒填 → 改成整數判斷。

## 📚 全站課程審查 → `docs/content/content_audit_1130.md`
腳本全量掃描 + 4 組分段人工閱讀。最嚴重：程式碼 `<…>` 被吃掉（8.2 等 11 課，git 歷史也沒有完整版）、爬蟲章教繞過驗證碼/反爬、台灣個資法罰款等法律內容錯誤、`eval()` LLM 輸出、模型價格表過時、多題測驗正解錯誤、約 45 組重複課。
- ✅ **測驗答案偏斜**（a 683 / b 496 / c 49 / d 12）：打散 672 題（只動解析沒提字母的）→ a 496 / b 379 / c 189 / d 176；章節小測、複習頁加 A–D 標示。
- ⚠️ JSON 已改、**DB 尚未同步**：`node scripts/import_chapters_to_db.mjs`（本次被權限擋下，待林董跑或授權）。同步前兩邊各自一致、不會判錯。

## 📣 SEO / 宣傳 → `docs/business/seo_growth_plan_1130.md`

---

# 同日續（晚）：課程批次 A + B 修正、i18n、主題光暈

## 📚 課程修正（51 章、約 370 處欄位；JSON 已改，DB 同步見下）
分 11 組平行修，每組只碰自己的章節檔；每個版本 / 指令 / 網址都要查官方來源，關鍵說法（AI SDK v7 `isStepCount`、OpenAI/Gemini 型號、Assistants API 關閉日、PostgreSQL 19、Node 26 LTS、actions v7…）另外抽查官方頁確認。
- **批次 A（高風險）**
  - 被吃掉 `<…>` 的程式碼重建：5.1、5.7、6.5、6.7、6.10、6.13、6.14、8.1–8.11、8.14–8.16、8.18、3.13、3.18、10.15、29.6、31.21、31.22（含 playground）。
  - 爬蟲章（28–30）移除繞過驗證碼 / 偽造指紋 / 反偵測 / 蝦皮目標，改成「認得訊號 → 停 → 走官方 API / 開放資料 / 練習站」；刪除查無實據的「2020 蝦皮爬蟲案（爬公開資料無罪）」；28.7 改用 books.toscrape.com；hiQ v. LinkedIn 描述更正。
  - 法律：57.1（Allen 案、prompt 不足以成為作者）、57.5 / 67.1（個資法現行罰則）、67.3（OWASP Top 10:2025）、67.5（通報對象）、46.25（美國 AI 行政命令）。
  - AI 程式碼：46.16 / 49.3 的 `eval` 換安全計算、49.25 agent 迴圈與人工確認 / prompt injection、49.12 Assistants API（已關閉）→ Responses API、AI SDK v4→v7、63.3 各家 SDK 參數。
  - 錯誤測驗：4.2、4.6、4.10、4.18、4.23、7.5、7.6、7.22、17.5、17.6、17.15、17.18、62.3、75.5、76.7、76.21、76.22 等。
- **批次 B（過時 / 安裝教學 / 外部資料）**：ch00 安裝教學逐步對照官網（Git、GitHub 登入、VS Code、Node LTS）；Next 16 / Nuxt 4 / React 19 / Vue 3.5 / Vite 8 / Angular 21 / TS 7 / Node 26 / Python 3.14 / pandas 3 / Java 25 / .NET 10 / Laravel 13 / PostgreSQL 19；停用服務（LINE Notify、Google Domains、Glitch、Google Podcasts、Papers with Code、next-pwa、csurf、Codeium…）；ch69 資源庫逐條查證、刪除約 20 個查無實據或已關閉的資源；全站 Zeabur 推薦 / 「AI 島在 Zeabur」改正。
- 驗證：51 檔 json 正常、課 id / 課數不變、所有測驗 answer 對得到選項、格式與 `json.dumps(indent=2)` 逐字一致。
- ⚠️ **DB 尚未同步**：需跑 `node scripts/import_chapters_to_db.mjs`。

## 🌏 i18n：選繁體、章節側欄顯示簡體
`/api/nav` 依 LOCALE cookie 回不同語言，但網址相同、`Cache-Control: private, max-age=30` 沒有 `Vary: Cookie` → 切 简→繁 後瀏覽器拿到快取的簡體。修：SideNav 網址帶 `?hl=語言`、`/api/nav` 與 `/api/forum/threads` 加 `Vary: Cookie`。（伺服器端實測：zh 回繁體、zh-CN 回簡體，正確。）

## 🎨 換主題還有綠色光暈
首頁 CTA 陰影寫死 `rgba(80,250,123)`（舊的預設綠）。改成跟 `--color-accent`：Hero CTA、`pulse-glow` keyframe、星點、BackgroundBeams、AI 用量長條圖。關卡顏色、彩帶、色盤「森」的色票是刻意固定，不動。
