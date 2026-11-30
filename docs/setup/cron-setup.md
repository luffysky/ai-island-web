# 排程設定（2026-11-30 現況）

> 部署平台：**Vercel**（2026-11-09 從 Zeabur 遷移）。排程分兩邊跑：
> 1. **Vercel Schedules**（`vercel.json` 的 `schedules`）— 主力，14 條，2026-11-13 起。
> 2. **cron-job.org** — 舊排程，還沒搬進 Vercel 的那幾條。
>
> GitHub Actions 的 workflow 只保留**手動觸發**（`workflow_dispatch`），因為 Actions 排程實測延遲好幾小時。

---

## 認證：`verifyCronAuth`（`src/lib/cron-auth.ts`）

所有 `/api/cron/*` 都過 `verifyCronAuth(req)`，接受兩種寫法：

| 寫法 | 誰用 |
|---|---|
| `Authorization: Bearer <CRON_SECRET>` | **Vercel Schedules 自動帶**（不用設定） |
| `?secret=<CRON_SECRET>` | cron-job.org 免費版（不能加 header） |

- `CRON_SECRET` 放在 **Vercel 專案環境變數**。改了之後要 **redeploy** 才生效，cron-job.org 上的 URL 也要一起換。
- Vercel Schedules **失敗不重試** → 每支路由要自己冪等（例：`daily-brief`、`fortune-daily` 都有「台北當日已送過就跳過」）。

---

## 1. Vercel Schedules（`vercel.json`，時間皆 UTC）

| 名稱 | 排程（UTC） | 台灣時間 | 路徑 |
|---|---|---|---|
| agent-reaper | `*/15 * * * *` | 每 15 分 | `/api/cron/agent-reaper?minutes=20` |
| anomaly-check | `*/30 * * * *` | 每 30 分 | `/api/cron/anomaly-check` |
| ops-alerts | `*/30 * * * *` | 每 30 分 | `/api/cron/ops-alerts` |
| forum-ai-residents | `15 * * * *` | 每小時 :15 | `/api/cron/forum-ai-residents?limit=3` |
| translate-content | `0 */3 * * *` | 每 3 小時 | `/api/cron/translate-content?limit=12` |
| line-daily | `0 1 * * *` | 09:00 | `/api/cron/line-daily?period=daily` |
| line-weekly | `0 14 * * *` | 22:00 | `/api/cron/line-daily?period=weekly` |
| kpi-email-daily | `5 1 * * *` | 09:05 | `/api/cron/kpi-email?period=daily` |
| kpi-email-weekly | `10 1 * * 1` | 週一 09:10 | `/api/cron/kpi-email?period=weekly` |
| creator-daily-pairing | `0 2 * * *` | 10:00 | `/api/cron/creator-daily-pairing` |
| idea-weekly-connection | `0 1 * * 1` | 週一 09:00 | `/api/cron/idea-weekly-connection` |
| learning-coach | `0 1 * * 1` | 週一 09:00 | `/api/cron/learning-coach` |
| model-health | `17 3 * * *` | 11:17 | `/api/cron/model-health` |
| streak-reminder | `0 12 * * *` | 20:00 | `/api/cron/streak-reminder` |

### 新增 / 修改
1. 在 `vercel.json` 的 `schedules` 加一條（`path` + `requestMethod: "GET"` + UTC `schedule`）。
2. **名稱不要改**：改名＝刪掉重建，執行紀錄歸零。
3. 不要再用舊的 `crons` 欄位（兩者並存會重複執行）。
4. push `main` 部署後生效。

### 查詢 / 手動觸發（Vercel CLI）
```bash
vercel schedules list
vercel schedules invoke agent-reaper
vercel schedules executions list agent-reaper
```

---

## 2. cron-job.org（還沒搬的）

共用：`<SITE>` = `https://ai-island-web.snowrealm.pet`、`<SECRET>` = Vercel env 的 `CRON_SECRET`。

| Job | URL | 排程（cron-job.org 用 UTC） | 備註 |
|---|---|---|---|
| keep-warm | `<SITE>/api/cron/keep-warm?secret=<SECRET>` | `*/4 * * * *` | 防 Discord interaction 冷啟動 >3 秒；建議關掉成功通知 |
| fortune-daily | `<SITE>/api/cron/fortune-daily?secret=<SECRET>` | 每天早上 | 運勢推播；同日防重送 |
| daily-brief | `<SITE>/api/cron/daily-brief?secret=<SECRET>` | `30 0 * * *`（08:30） | 晨報「今天 3 件事」；同日防重送 |
| agent-schedules | `<SITE>/api/cron/agent-schedules?secret=<SECRET>` | `*/15 * * * *` | 分身島排程任務 |
| opportunity-deadlines | `<SITE>/api/cron/opportunity-deadlines?secret=<SECRET>` | `0 1 * * *`（09:00） | 機會島截止提醒 |
| opportunity-radar | `<SITE>/api/cron/opportunity-radar?secret=<SECRET>` | `0 23 * * *`（07:00） | RSS 抓候選進**待審佇列**、不自動上線 |
| ga4-sync | `<SITE>/api/admin/ga4/sync?secret=<SECRET>` | `0 17 * * *`（01:00） | GA4 報表同步 |
| student-daily-review | `<SITE>/api/cron/student-daily-review?secret=<SECRET>` | `0 12 * * *`（20:00） | 學員晚間 LINE 推播（請確認仍在跑） |

### 常見問題
- **job 被自動停用**：URL 沒帶 `?secret=` → 401 → 連續失敗超過門檻，cron-job.org 會自動 disable。補上 secret 後重新 enable。
- **改了 `CRON_SECRET`**：Vercel redeploy + 這裡每條 URL 都要換。

### 搬進 Vercel Schedules（待辦 A1.15，可選）
逐條：**先在 cron-job.org 停掉** → 在 `vercel.json` 加對應 schedule → 部署 → `vercel schedules executions list <name>` 確認有跑。順序反過來會兩邊各打一次。

---

## 3. GitHub Actions（只剩手動）

`.github/workflows/*.yml` 的排程已移除，只留 `workflow_dispatch`，需要時到 Actions 頁手動跑。CI（`ci.yml`）、E2E、smoke 照常跟著 push / PR 跑。
