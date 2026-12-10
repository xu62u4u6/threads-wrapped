# Threads Wrapped

把 Threads 貼文和洞察數字整理成可翻頁的年度回顧。手機左右滑、桌面按方向鍵，最後下載分享圖卡或複製摘要。

內附虛構示範資料，可以先看成品，再換上自己的內容。

- [開啟線上示範](https://dionic.xyz/threads-wrapped/)
- [觀看或下載 35 秒示範影片](https://dionic.xyz/threads-wrapped/docs/demo.mp4)

<img src="docs/preview-mobile.png" width="260" alt="手機代表作頁">

![桌面分享頁](docs/preview-desktop.png)

## 開始使用

1. 下載專案，在資料夾中執行 `python -m http.server 8000 --bind 127.0.0.1`。
2. 開啟 `http://127.0.0.1:8000`。
3. 把這份版型、`data.example.json` 和自己的資料交給 AI，用 [填資料 prompt](prompts/fill-recap.md) 取得回顧 JSON。
4. 存成 `recap.local.json`，按右上角「載入資料」選取檔案。

JSON 由瀏覽器讀取。重新整理後，頁面會回到示範回顧。

要發布自己的版本，將資料存入 `data.example.json`，並把 `sample` 設為 `false`。本機使用的 `*.local.json` 已加入 `.gitignore`。

## 資料怎麼填

以 [data.example.json](data.example.json) 為範本。

| 欄位 | 填什麼 |
| --- | --- |
| `profile` | 顯示名稱與帳號 |
| `year`、`period` | 回顧年份、統計起訖日期 |
| `totals` | 統計期間內的總瀏覽、讚、回覆、轉發與引用 |
| `coverLine` | 封面一句話，可留空 |
| `nonFollowerViews` | 非追蹤者瀏覽數，未知填 `null` |
| `monthlyLikes` | 每月讚數，缺少的月份省略 |
| `featuredPosts` | 代表作標題、入選原因、逐字原文、日期、數字與 `highlights` |
| `moments` | 其他貼文的日期、標題與短評 |
| `observation` | 看完這些貼文後的一段觀察，可留空 |
| `audience` | 追蹤者年齡、地區等百分比分布 |
| `motion` | 動態風格、貼文出場間隔、結語停頓，設定方式見下方 |
| `shareCaption`、`shareHint` | 分享文案與建議發布的地方，填空字串可隱藏 |

在 `text` 保留原文分行，用 `\n` 表示換行。未知數字填 `null`，確定為零才填 `0`。空陣列填 `[]`，對應章節會自動省略。日期使用 `YYYY-MM-DD`。

## 閱讀與分享

回顧依序呈現封面、總成績、瀏覽來源、每月讚數、代表作、其他貼文、追蹤者輪廓與分享。頁數隨資料調整。

代表作直接列原文，前面放一句入選理由。`highlights` 指定要強調的數字，最多兩項，順序就是登場順序。例如 `["likes", "reposts"]` 先帶出愛心，再帶出轉發；`["views"]` 強調瀏覽數。也可填 `replies` 或 `quotes`，沒有要強調的指標就填 `[]`。指定的指標須在該篇 `metrics` 有數字。

其他貼文依序彈出，回晃後停穩，最後接一段觀察。手機滑到項目時才播放，列表重訪時保留內容；重點數字每次進頁都會重新亮起。開啟「減少動態效果」時直接顯示，重點數字仍有顏色與字重區別。

### 讓 AI 調整動態

修改 JSON 即可沿用動態，不必改動畫程式：

```json
"motion": {"style": "playful", "staggerMs": 220, "summaryDelayMs": 300}
```

- `style`：`playful` 有彈性、`calm` 淡入、`off` 關閉。
- `staggerMs`：其他貼文的出場間隔，80–250 毫秒。
- `summaryDelayMs`：最後一篇落定後的停頓，0–600 毫秒。

省略 `motion` 時使用上方設定。每篇文章的 `highlights` 和分享文案都能分開調整。動畫由 [motion.js](motion.js) 處理，換資料與快速翻頁時會結束上一段動畫。

圖卡是深色的 1080 × 1350 PNG，預覽、系統分享與下載共用同一張圖。支援檔案分享的瀏覽器顯示「分享圖卡」，其他瀏覽器顯示「下載圖卡」。轉發與引用都有數字時顯示合計，缺一項則顯示「—」。複製文案失敗時，頁面會展開文字供手動複製。

## 踩過的雷

原文被摘要取代、圖表柱高失真、Safari 工具列擠壓內容、分享頁排版和 skill 執行狀態，都整理在 [實作紀錄](docs/lessons-learned.md)，附上問題與修法。

網頁使用 HTML、CSS、JavaScript，資料放在 JSON。採用 [MIT 授權](LICENSE)。
