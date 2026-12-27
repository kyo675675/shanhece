# M03-01 主機與網路連線核心

發行版 V2.6.6-BAT-M03-01，基準 V2.6.5-BAT-M02-R1。

本階段提供真正的 WebSocket 主機與瀏覽器連線入口、密碼驗證、連線容量、協議版本檢查、心跳及本機主機管理。只完成傳輸與連線，不建立可操作的網路遊戲世界。玩家席位、世界同步、遊戲指令、回合及斷線接管屬於後續階段。主機的 gameAuthority/worldSync/commands 明確為 false；尚不得從多人連線頁進入遊戲世界。房主連線也計入五人上限。

既有遊戲核心與單人／同機存檔完全沿用 M02-R1；獨立的網路發行版與協議版本不改現有 localStorage 存檔鍵，不修改任何原始遊戲數值及玩法。後續 M03-02 等底層世界格式改版時，依正式規範另行建立新存檔。

## 閒置 Windows 電腦初次部署

1. 解壓完整 ZIP 到一般資料夾，不要在壓縮檔內執行。保留原版資料夾。
2. 安裝 Node.js 22 或更新的 LTS 版本（含 npm）：https://nodejs.org/
3. 執行 First_Setup.bat。首次需網路連線取得 ws 套件；所需套件不是瀏覽器端依賴。
4. 輸入自己目前的 GitHub Pages 遊戲完整 HTTPS 網址。主機只記錄來源網域，例如 https://example.github.io（實際網址請自行輸入），並自動產生主機密碼。若只使用 Cloudflare，LAN 問題選 N，主機綁定 127.0.0.1。若要區網直連才選 Y，並僅在可信任的私人網路允許 Windows 防火牆連入。
5. 執行 Start_Server.bat 保持主機視窗開啟。主機本地連線入口：http://127.0.0.1:8080/connect.html 。同一台電腦瀏覽器可開啟此入口，不需用 file:// 開啟多人頁面。其他區網電腦須使用主機實際區網 IP:8080，且主機有允許 LAN。
6. Stop_Server.bat 送出本機正常關閉請求；無須開放網路管理端點。可在主機視窗按 Ctrl+C。
7. Backup_Server.bat 只備份伺服器的 server/data/worlds，現在尚沒有伺服器世界存檔，因此會明確提示無存檔。單人存檔仍使用原遊戲存讀檔功能。

預設五條已驗證連線；不代表五個玩家已經取得遊戲席位。config.local.json 可修改 port、allowedOrigins 及密碼。maxPlayers 為設定欄位，底層不以玩家席位常數寫死；此階段不將調高上限視為可支援多人遊戲。主機密碼僅分享給可信任玩家，不公開。勿把私人資料夾上傳 GitHub。

## Cloudflare Tunnel 接入

本包不包含或自動安裝 Cloudflare 帳戶憑證。依 Cloudflare 官方 Tunnel 設定流程在房主電腦安裝 cloudflared、登入、建立 tunnel，再將公開 HTTPS hostname 指向 http://127.0.0.1:8080。房主保管 Cloudflare 憑證。正式固定域名通常須有可管理的網域並完成 Cloudflare 設定；若採臨時 tunnel，網址可能改變，不宜作為正式長期世界的固定入口。

玩家使用更新後的 GitHub Pages 遊戲網頁，按「多人連線」，輸入 Cloudflare 的 HTTPS 網址及房主密碼。GitHub 頁面從 HTTPS 連線時會使用 WSS；不允許從 HTTPS 頁面直接連未加密 ws://IP。區網直連請由主機 HTTP 網頁進入。GitHub Pages 只提供靜態遊戲頁，主機程式在 Windows 電腦運行。

若改用另一個 GitHub Pages 網域，修改 server/config.local.json 的 allowedOrigins 並重啟主機；只能填完整來源（例如 https://example.github.io），不含 repository 路徑。主機自己提供的同來源網頁可直接連線。不要設定萬用來源。Cloudflare 如果改寫 Host header，需把其公開 HTTPS 網域也加入 allowedOrigins。

只需將 index.html、connect.html、network、ui、styles、assets、battle 等遊戲公開檔案上傳 GitHub，或在 repo 設定僅公開這些檔案。不要公開 server/config.local.json、server/runtime、server/data、server/backups、Cloudflare 憑證。server/內部檔案不需上傳到 Pages；主機 HTTP 同樣不提供這些私人資料夾。

## 已預留而未啟用

- M03-02：正式入場、玩家身份與席位、房主開局設定。
- M03-03：主機世界資料與變動同步、權威存檔。
- M03-04：指令路由及村莊控制權。
- M03-05 以後：回合、重連及遊戲功能銜接。
- M05：非同步模式及持久世界，僅保留模式、協議能力與 world adapter 接口。1000 人為架構擴展方向，非本版可用能力。

本次依作者最高層級規範，未執行功能、完整性、回歸、語法、瀏覽器或連線測試；未啟動主機或安裝套件。原有測試資料僅作歷史保留，不代表本版驗收結果。
