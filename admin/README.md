# 本机管理面板

将 admin 文件夹放入 E:\ChessServer，运行 `node admin/index.js`，打开 http://127.0.0.1:31881 。
需要本地已有 runtime.env、服务程序及 tools/cloudflared.exe；面板管理的子进程会写入 logs。
服务监听端口 31880；面板监听端口 31881，仅限本机。其他内网穿透软件转发 127.0.0.1:31880，使用 HTTPS 并支持 WebSocket。
请保持面板程序运行；停止面板程序会停止由面板启动的棋局服务和通道。
