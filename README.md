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
| `featuredPosts` | 代表作標題、入選原因、逐字原文、日期與數字 |
| `moments` | 其他貼文的日期、標題與短評 |
| `observation` | 看完這些貼文後的一段觀察，可留空 |
| `audience` | 追蹤者年齡、地區等百分比分布 |

在 `text` 保留原文分行，用 `\n` 表示換行。未知數字填 `null`，確定為零才填 `0`。空陣列填 `[]`，對應章節會自動省略。日期使用 `YYYY-MM-DD`。

## 閱讀與分享

回顧依序呈現封面、總成績、瀏覽來源、每月讚數、代表作、其他貼文、追蹤者輪廓與分享。頁數隨資料調整。

代表作直接列原文，前面放一句入選理由。觀察接在其他貼文後，滑到時才淡入，重訪時保留。開啟「減少動態效果」時直接顯示。

圖卡是深色的 1080 × 1350 PNG，預覽與下載共用同一張圖。轉發與引用都有數字時顯示合計，缺一項則顯示「—」。複製摘要失敗時，頁面會展開文字供手動複製。

## 踩過的雷

原文被摘要取代、圖表柱高失真、Safari 工具列擠壓內容、分享頁排版和 skill 執行狀態，都整理在 [實作紀錄](docs/lessons-learned.md)，附上問題與修法。

網頁使用 HTML、CSS、JavaScript，資料放在 JSON。採用 [MIT 授權](LICENSE)。
