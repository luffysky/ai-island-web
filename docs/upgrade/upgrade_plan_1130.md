# AI 島升級盤點與路線圖（2026-11-30）

> 盤點方式：對照 `todo_list_1113.md`、`npm outdated`、程式碼掃描、**線上 DB 實際數據**。
> 這份回答兩件事：① 這一輪已經升級了什麼 ② 接下來值得升級什麼、順序為何。

---

## 0. 先講最重要的發現

| 指標（2026-11-30 查 DB） | 數值 |
|---|---|
| 註冊會員總數 | **18** |
| 近 30 天新註冊 | **0** |
| 近 7 / 30 天活躍 | **2 / 2** |
| 近 30 天完成課程數 | **0** |
| 已付款訂單 | **0**（訂單總數 3） |
| 近 30 天 Agent 任務 | **0** |
| 程式辭典條目 | 2,583 |
| 機會島機會 | 42 |

**結論：產品功能面已經非常大（80 章、辭典、分身島 Agent、機會島、創作者島、運勢、訊息軍師、求職包、Widget 首頁…），但幾乎沒有使用者。**
接下來最值錢的「升級」不是再加功能，而是：**讓人找得到（SEO / 分發）→ 讓人第一次用就有收穫（啟用）→ 再談收費**。
下面的工程升級也照這個優先順序排。新的商業模式見 `docs/business/business_model_1130.md`。

---

## 1. 這一輪已完成（2026-11-30）

| 項目 | 內容 | 待辦對應 |
|---|---|---|
| **Sitemap 補上辭典 + 機會島** | 原本 sitemap **完全沒有** `/dictionary/*`（2,583 頁）與 `/opportunities/*`。已加入（辭典用 `.range()` 分頁避開 1000 筆截斷）。這是目前最大的 SEO 資產，之前 Google 只能靠內鏈慢慢爬到。 | 新發現 |
| 首頁關卡地圖接真實進度 | `StageProgressMap`：登入者依每章完成課數算 done / current；純函式 `lib/stage-progress.ts` + 單元測試 | A3.1 |
| Widget 齒輪設定 | `WidgetSettings`：依 zod schema 自動產表單 → `PATCH /api/widgets/[id]`；保留表單不處理的欄位 | A2.1.1 |
| 後台對外 API Key 管理 | `/admin/api-keys`：全站 key 列表、停用/啟用、調額度、歸零用量，寫 `audit_logs` | A1.9 |
| 機會島截止日加行事曆 | `.ics` 下載（全天事件 + 前 3 天/前 1 天提醒）+ Google 日曆連結，免 OAuth；`lib/ics.ts` + 測試 | A5.2（部分） |
| 熱門查詢改明確欄位 | `getChapterMetas` / `getNavChapters` 的 `chapters.select('*')` → 明確欄位（每頁側欄與首頁都會打） | A1.7（部分） |
| 移除 Edge runtime | `icon.tsx` / `apple-icon.tsx` 拿掉 `runtime = "edge"`（Vercel 已棄用 Edge runtime；改 Node 後可在 build 時靜態產生） | 新發現 |
| Dependabot | `.github/dependabot.yml`：每週合併 minor/patch 成一個 PR、major 不自動開、rollup 釘版排除 | 🔴 安全帳號項的「要我加也行」 |
| 法律頁 | 條款加「分身島 Agent 與外部帳號」「機會島資訊」、金流商更正；Cookie 頁改成實際的 cookie 名稱；隱私頁補保存期限 | A1.8 |
| 排程文件 | `docs/setup/cron-setup.md` 改寫成「Vercel Schedules + cron-job.org」現況 | A1.17 |

---

## 2. 接下來的升級建議（依優先順序）

### P0 — 分發 / SEO（直接影響有沒有人來）

1. **讓 AI 爬蟲讀辭典**（需拍板 🧭）：`robots.ts` 的 `AI_ALLOW_PATHS` 目前只開 `/chapters`、`/courses`、`/blogs`。辭典是白話解釋、最容易被 ChatGPT / Perplexity / Google AI Overviews 引用的內容，建議加入 `/dictionary`（`tests/robots.test.ts` 要一起改）。
2. **Google Search Console 提交新 sitemap**（🔴 林董）：部署後到 GSC 重新提交 `sitemap.xml`，看辭典頁的索引數。
3. **辭典頁內鏈到課程**：每個辭典條目底下推「學這個概念的章節」（用 `related` + 章節關鍵字比對），把 SEO 流量導進學習主線。
4. **機會島詳情頁加 `Event` JSON-LD**（截止日、主辦），有機會出現在 Google 活動結果。

### P1 — 平台與框架（降低維運風險）

| 升級 | 現況 → 目標 | 為什麼 / 風險 |
|---|---|---|
| **TypeScript 7（原生 Go 版編譯器）** | 5.9 → 7.x | 型別檢查快數倍、記憶體低很多。現在 Vercel 建置因 tsc OOM 被迫跳過型別檢查（`next.config.mjs`），升級後有機會恢復建置時檢查。先在分支跑 `tsc --noEmit` 比對錯誤數。 |
| **Next.js 16** | 15.5.28 → 16.x | 照官方 migration guide + codemod，只動必要處；`next-intl` 同時升 4.x（API 有變：`getRequestConfig` 回傳 `locale`）。建議獨立一輪、獨立 PR、preview 部署驗過再合。 |
| **Node 24 / 26 LTS** | CI 與 Vercel 用 22 | Node 22 還在支援期，不急；升 Next 16 時一起調 `engines` 與 Vercel 專案設定。 |
| **zod 4** | 3.25 → 4.x | ⚠️ `lib/widgets/config-fields.ts` 直接讀 `_def.typeName` 內部結構，zod 4 改了內部表示，**一定會壞**。升級前先改用 zod 4 的公開 API（`schema.def` / `toJSONSchema`）。 |
| Turnstile → **Vercel BotID** | A1.6 卡在 Cloudflare site key | BotID 是 Vercel 原生、不用申請外部帳號，可先保護註冊 / 登入 / 留言 / AI 端點。 |
| CSP 轉正式 | Report-Only | 先看一週 Sentry / report-uri 的誤擋回報再切。 |
| cron-job.org 剩下 7 條 → Vercel Schedules | 兩邊跑 | 一處管理、有執行紀錄。照 `docs/setup/cron-setup.md` 的「先停舊再加新」。 |

### P2 — 其他 major 依賴（有空再做、各自獨立 PR）

`framer-motion 11→12`（套件改名 `motion`）、`lucide-react 0.x→1.x`（部分 icon 改名）、`recharts 2→3`、`tailwind-merge 2→3`（對應 Tailwind 4，已在用）、`react-markdown 9→10`、`stripe 22→23`、`vitest 4→5`、`eslint 9→10`。
Dependabot 只會自動開 minor/patch；major 照這份清單手動做。

### P3 — 產品面：**凍結周邊、收斂主線**

在有使用者之前，建議**暫停**擴充以下區塊（不刪、只是不再投入新功能）：
創作者島市集/KYC、Widget Phase B 資料串接、背景 Phase 4b、寵物照顧新區、Agent 多通路擴充（WhatsApp/Signal/Slack）、語言島。
把時間放在新商業模式選定的主線（學習主線 + 機會島），見商業模式文件。

---

## 3. 不建議現在做的

- **一次升全部 major**：80+ 頁、上千元件，一起升很難定位問題。一次一個、各自 preview 驗證。
- **再加新的島 / 新模式**：在 18 位會員的規模，新功能沒有人用就無法驗證，只會增加維護成本。
