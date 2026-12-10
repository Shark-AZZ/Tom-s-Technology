# Tom-s-Technology
These are from Tom's technology.

## 夜棋 · Night Chess

手机浏览器国际象棋，支持四位房间码好友联机、完整走法、复盘、悔棋申请、求和与认输。

游戏入口（GitHub Pages 部署成功后）：https://shark-azz.github.io/Tom-s-Technology/

前端由 GitHub Pages 托管；联机服务运行于本机 E 盘，通过 HTTPS 隧道连接。
临时隧道重启后地址可能改变，可在游戏“联机服务器设置”中填写新地址。

部署和玩法见 [DEPLOYMENT.md](./DEPLOYMENT.md)。

## 本机完整部署与管理面板

源码包含前端、后端、管理面板、自动化测试和 Pages 工作流。GitHub 托管构建后的客户端，本机同时保留完整前后端。

安装 Node.js 22.12 或更新版本，在仓库目录打开 PowerShell：

```powershell
powershell -File .\deploy\windows\setup.ps1 -Destination E:\ChessServer
```

安装后双击 `E:\ChessServer\NightChessPanel.exe`（或 `启动管理面板.cmd`），打开 Windows 原生管理窗口，可查看本机 / GitHub 客户端状态、连接数和入口链接，并启动/停止服务及公网通道。仅本机管理接口监听 31881 端口。

本机完整客户端：http://127.0.0.1:31880 。其他内网穿透软件选择 HTTP 服务，将目标设置为 `127.0.0.1:31880`，需支持 HTTPS 与 WebSocket。管理面板只绑定回环地址，请保持仅在本机访问。

升级时先停止服务再运行安装脚本；脚本保留 `data` 中的棋局和 `runtime.env`。首次安装内置通道程序来自 Cloudflare 官方发行页。无需内置通道时可用其他软件转发本机棋局服务。

对局计时为累计思考用时，无倒计时判负；申请处理和终局暂停棋手计时，刷新和离线保留期内继续累计。棋谱附每步用时，悔棋同步回退记录和计时。旧版棋谱未记录用时的步骤显示“—”。

点击对方头像可发送表情和不超过 200 字的消息。发送先本地显示，失败可重试；棋局操作先显示反馈，再由服务器确认。将死/终局弹窗支持双方同意再来一局，离开房间须点击两次确认。

身份使用保存在浏览器 localStorage 的随机凭证，不以公网 IP 认人。双方离线后保留房间 60 秒，原浏览器可恢复；其他身份输入保留中的四位码会看到剩余读秒，到期后释放房间和对应存档。

总用时显示于棋盘顶部模式标签旁；联机从房间创建成功开始，同屏 / AI 从第一步落子后开始，刷新不重置。表情和文字消息在发送者头像右侧显示 5 秒气泡。

## 原生 EXE 与 AI 对战

网页“AI 对战”旁有“AI 设置”，可填自己的 API URL、模型和 Key。自己的 Key 优先，留在当前页面内存，刷新即清除；API 直接请求供应商，需允许浏览器跨域。默认未填 Key 时基础 AI 完全在浏览器计算，不需要后端或公网通道。只有勾选“使用 EXE 面板配置”才连接后端使用面板 API。连接出错可点击“改用基础 AI”。

运行 E:\ChessServer\NightChessPanel.exe，打开 Windows 原生管理窗口，可选择公网方式、填写 API 地址 / 模型 / 自己的 API Key，并测试接口。Key 仅保存在本机 data/ai-settings.json，不上传仓库。填写新 Key 保存后优先启用用户 API，关闭 API 时使用基础本地 AI。

预填火山引擎 Ark Base URL `https://ark.cn-beijing.volces.com/api/v3`、模型 `doubao-seed-2-1-lite-260915`。API Key 留空。前端选择“AI 对战”后你执白，AI 执黑。真实 API 连接需由用户填写有效 Key 后测试。

原生面板源码与复现方式见 desktop/README.md。棋子 PNG 来源是本项目原创矢量，`npm run assets` 可重新生成。

AI 对战中显示三个难度按钮，提供简单、正常、困难，可在对局中随时更换，不重置棋局或计时。基础 AI 正常档按初学者风格设定，基础 AI 带随机思考时间；外接 API 通过难度指令控制，实际棋力依模型而异。将死弹窗可点“查看棋盘”收起，支持终局复盘，再点“查看结果”返回。

难度按钮与 AI 设置只在 AI 对战中显示；顶部模式栏显示内置 / 外置 AI 来源。
