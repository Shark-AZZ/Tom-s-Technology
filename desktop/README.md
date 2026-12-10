# Windows 原生 EXE 面板

先按 deploy/windows/setup.ps1 部署前后端（需要 Node.js 22.12 或更新版本），然后执行 `npm run desktop:build`，用 Windows 自带的 .NET Framework 编译器生成 E:\ChessServer\NightChessPanel.exe。

这是 Windows Forms 原生窗口，不是浏览器标签页，也没有浏览器运行时。将 EXE 放到 ChessServer 程序目录，双击后启动本地程序；窗口中选择临时通道、外部穿透软件或仅局域网。

窗口关闭时停止由该 EXE 启动的管理程序及子进程；连接已运行的外部管理程序时保留其运行状态。棋局保存在 data 文件夹。
