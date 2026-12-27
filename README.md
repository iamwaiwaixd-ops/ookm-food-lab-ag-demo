# OOKM Food Lab — 公開靜態示範（Antigravity 版）

合成模擬｜零 API｜非真正認相｜唔好上載學生相

此 repo 僅供手機介面與互動流程示範（GitHub Pages 靜態託管）：
- 完全於瀏覽器本機執行，零付費 API、零外部網絡呼叫。
- 不連接 OOKM 正式網站或 Manus 服務；不含任何 API key、secret 或學生資料／相片。
- 辨識結果係按相片 SHA-256 hash 決定性生成嘅合成模擬資料，非真正認相；營養數字一律由固定版本化營養表按克數計算。
- 相片於瀏覽器本地先移除 EXIF 私隱欄位（GPS、時間、裝置序號、註解等），只保留焦距等數字 allowlist。
