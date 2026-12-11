# 夜棋部署与复现

需要 Node.js 22.12 或更新版本。源码目录运行 `npm ci`、`npm test`、`npm run build`、`npm start`，然后打开 http://localhost:3000 。GitHub Pages 由仓库的 Actions 工作流测试、构建并发布前端。

## Windows 原生面板

```powershell
powershell -File .\deploy\windows\setup.ps1 -Destination E:\BoardGamesNext\app
```

安装后双击运行目录的 NightChessPanel.exe。新版棋局端口为 42880，管理接口仅在回环地址 42881 监听，可与旧版 E:\ChessServer 分开运行。

面板可选择内置公网通道，或将其他穿透软件的 HTTP 目标设为 127.0.0.1:42880 并启用 WebSocket。GitHub Pages 使用 HTTPS，因此公网后端也应提供有效的 HTTPS 入口。临时通道可能限流、掉线或更换地址；面板提供状态检查、自检和自动重连。

面板验证公网地址后签名发布，网页打开或刷新会读取并验证最新地址。安装脚本生成本机签名身份并更新源码中的 shared/discovery-config.json 公共配置；自行安装后须将对应的公共配置发布到自己的 Pages。data/discovery-key.json 是私钥，不可上传或分享。

升级时先在面板停止服务，更新程序文件后启动；保留 data、runtime.env、panel-config.json。服务器保存房间、计时、提示额度和随机布局记录；双方均离线后房间保留一分钟。不要公开 data。

## AI

内置 AI 无需 API Key。网页 AI 设置支持自己的 URL、模型和 Key，用户 Key 优先，Key 只保留在当前页面内存。直接请求的 API 需支持跨域。选择面板 AI 时使用本机面板配置，Key 存于 data/ai-settings.json，不可上传。

国际象棋使用 Stockfish，其他棋种使用本地搜索。提示使用满级；暗子 AI 仅根据可见信息估计，不读取真实布局。

## 玩法

五个棋种支持同屏练习、同屏对战、AI 对战、AI 对抗和好友联机。更多菜单包含当前规则、主题、辅助提示、揭棋或翻棋；联机更换棋种及玩法需双方同意并重新开始。

儿童翻翻棋使用独立棋盘：象棋 4×8 半盘、斗兽棋 4×4、军棋简化版 5×10、国际象棋自定义版 4×8；五子棋保留暗子玩法。具体大小及特殊吃子规则见当前玩法的规则教学。简化和自定义玩法不代表赛事标准；象棋友谊规则不包含完整的长将长捉裁定。

同屏练习及 AI 对战可开启新手规则提示，通过点线浮窗学习棋子的走法和吃法。四档 AI 为简单、正常、困难、满级。
