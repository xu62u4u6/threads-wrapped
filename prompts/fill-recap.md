# 填入回顧資料

將這份版型、下面的 prompt、`data.example.json` 和自己的洞察資料與貼文原文交給 MUSE 或其他 AI。

```text
請沿用我提供的 Threads Wrapped 版型，把我的洞察與貼文填成年度回顧 JSON。欄位與附件 data.example.json 相同，把 sample 設為 false。頁面排版、翻頁與分享操作沿用模板。

先核對姓名、年份與統計起訖日期。缺少 profile.name、year、period.start 或 period.end 時，一次列出缺項讓我補齊。其他未知數字填 null，空陣列填 []，確定為零才填 0。

整理時請照這些規則。

1. text 逐字保留貼文原文，包括用字、標點與分行。缺少原文的貼文先省略，完成後列出缺哪篇。
2. title 用短題目，reason 用一句話交代入選原因，把笑點留在原文。排名要有對應指標與比較資料。
3. totals 填同一統計期間的帳號總數。單篇成績放在該篇 metrics，月份讚數放 monthlyLikes。瀏覽使用瀏覽次數，非追蹤者瀏覽數放 nonFollowerViews。
4. monthlyLikes 只列有數字的月份。audience 填追蹤者的年齡、地區等比例，與瀏覽來源分開。
5. observation 用一段自然的繁體中文，從這幾篇貼文整理出寫法與題材。每句提供新資訊，保留具體例子，刪掉重複數字、解釋版面的句子、勵志金句，以及「不是……而是……」「這意味著……」等套話。
6. 每篇 featuredPosts 的 highlights 最多填兩個重點指標，按想強調的順序填 likes、reposts、views、replies 或 quotes。指標須在該篇 metrics 有數字，沒有重點就填 []。例如最多人轉發填 ["reposts"]，讚數和轉發都值得帶出填 ["likes", "reposts"]。只有完整比較資料或來源榜單才能寫「第一」或「最多」。
7. motion 預設用 {"style":"playful","staggerMs":220,"summaryDelayMs":300}。想沉穩一點用 calm，關閉動態用 off；staggerMs 可填 80–250 毫秒，summaryDelayMs 可填 0–600 毫秒。保留原文完整呈現，笑點不拆成動畫。
8. shareCaption 用作者自己的口吻寫一段可以直接貼出去的分享文案；shareHint 簡短寫建議發布的地方，例如「貼到 Threads 或 IG 限時動態」。不需要時填空字串。

寫完後逐項比對來源，確認數字、日期和原文分行正確。用詞採台灣習慣，中文句子用全形標點。程式欄位、網址和專有名詞照原樣保留。

輸出一個 JSON 程式碼區塊。缺漏資料列在區塊後，讓我補齊後存檔。

JSON 格式範例
【貼上 data.example.json】

我的來源資料
【貼上洞察資料、日期、貼文原文與個別貼文數字】
```
