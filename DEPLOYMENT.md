# 夜棋 · Night Chess

参考用户提供的深色棋盘，使用原创圆润 SVG 棋子。完整可运行项目：前端 Vite + 原生 JavaScript，后端 Node.js + Socket.IO，规则引擎 chess.js。棋子和字体无需外部 CDN。

## 本机运行

安装 Node.js 22.12 或更新版本，打开项目文件夹的终端：

```powershell
npm ci
npm run build
npm start
```

浏览器打开 http://localhost:3000 。不要双击 index.html，页面需要构建并通过 HTTP 打开。

手机与电脑连接同一 Wi-Fi，在电脑执行 `ipconfig`，查找无线网卡 IPv4 地址，例如 `192.168.1.20`，手机打开 `http://192.168.1.20:3000`。Windows 防火墙如询问，仅允许家庭专用网络。这里的地址是示例，替换为电脑实际 IP；localhost 在手机上代表手机自身。

开发时开两个终端，分别运行 `npm start` 和 `npm run dev`，打开 Vite 提供的 5173 地址。

## 怎么玩

- 直接点棋盘是同屏练习，白方先行。点击棋子，再点击目标格。
- 联机：两个人打开同一个网站，输入相同四位数字（包括开头的 0），第一人创建房间，第二人加入。最多两人，执色随机分配，双方点击“准备好了”后开局。
- 任意一方只要未准备就可选择辅助偏好；双方均勾选“关闭辅助提示”，才会同时关闭合法落点、吃子圈、上一步高亮。选中放大和将军提示保留。
- 上一步、下一步和棋谱记录仅用于复盘；复盘中无法落子，点击“回到当前棋局”继续。
- 悔棋需对方同意，撤回到申请方最近一次落子之前（1 或 2 步）；请求处理期间暂停落子。发送方可撤回申请。
- 更多里有求和、认输、规则申和和 PGN 导出。同屏模式由对方拿手机确认申请。
- 完整走法包含王车易位、吃过路兵、兵升变（后/车/象/马）、牵制、将军解围和将死判断。不能把自己的王留在攻击中；解将可以移王、挡住攻击或吃掉攻击棋子，按合法局面决定。
- 无子可动、子力不足自动和棋。当前局面达到三次重复或五十回合条件可点“规则申和”，五次重复或七十五回合自动和棋，将死优先。没有计时钟、超时判负或线下比赛裁判流程。
- 手机采用触点操作、16px 输入字体、防误缩放点击、safe-area 和 svh 高度约束；矮屏/横屏缩小棋盘，保留完整边框。设置与棋谱可向下滚动。

## 上传到 GitHub

1. 登录 GitHub，点击右上角 **+ → New repository**，名字填 `night-chess`。要使用通常的免费 Pages，选 Public。不勾选初始化 README，创建空仓库。
2. 在本项目目录执行以下命令。把 `YOUR_NAME` 换为自己的 GitHub 用户名：

```powershell
git init
git add .
git commit -m "Build Night Chess"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/night-chess.git
git push -u origin main
```

如 Git 要求登录，按官方登录提示完成；不要把密码或访问令牌写进源码。如果已存在 origin，用 `git remote set-url origin ...` 更新。

3. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。项目已包含 `.github/workflows/pages.yml`，会安装依赖、测试、构建并发布前端。
4. 如第一次 push 时 Pages 还未启用，到 **Actions → Deploy chess frontend → Run workflow** 重新运行。
5. 成功后 Pages 设置页会显示链接，通常为 `https://YOUR_NAME.github.io/night-chess/`。打开就能同屏练习。

**GitHub Pages 只托管静态网页，无法运行 Node.js 联机服务器。要让两部手机输入相同四位码后对弈，还需要下面的后端部署。**

部署完后端后，推荐在仓库 **Settings → Secrets and variables → Actions → Variables → New repository variable** 添加：

```text
Name: VITE_SERVER_URL
Value: https://你的联机服务器域名
```

然后重新运行 Pages 工作流。也可以临时在网页“联机服务器设置”里填写 HTTPS 后端地址，双方必须填写同一服务器。该设置是公开地址，不是密码。

GitHub 官方说明：https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 云服务器部署：页面与联机一起托管

这种部署只要一个域名，一个链接即可玩全部功能，也不必使用 Pages。以下以安装了 Git、Docker Compose 和 Caddy 的 Linux 云服务器为例。

```bash
git clone https://github.com/YOUR_NAME/night-chess.git
cd night-chess
docker compose up -d --build
curl http://127.0.0.1:3000/health
```

健康检查应该返回 `{"ok":true}`。Compose 已将 3000 端口绑定到服务器本地，数据保存在 Docker 命名卷 `chess-data`。**不要用 `docker compose down -v`，这会删除存档卷。**

把域名 A 记录指向服务器公网 IP，云防火墙开放 TCP 80 和 443。将下面内容放入服务器 `/etc/caddy/Caddyfile`，替换真实域名：

```caddyfile
chess.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy 提供 HTTPS 和 WebSocket 反向代理。域名 DNS 生效、证书成功签发后，把 `https://chess.example.com` 发给朋友即可。不能把示例域名直接当游戏链接使用。

更新代码：

```bash
git pull
docker compose up -d --build
```

另一个选择是支持常驻 Node.js/WebSocket 的托管平台：关联 GitHub 仓库，构建命令 `npm ci && npm run build`，启动命令 `npm start`；平台传入 PORT 即可。要跨重部署保留棋局，挂载持久化磁盘并设置 `DATA_DIR` 到挂载路径。平台是否收费、是否休眠以其当前配置为准。

## 配置与运行范围

| 变量 | 默认 | 用途 |
| --- | --- | --- |
| PORT | 3000 | 后端监听端口 |
| DATA_DIR | 项目下 data | 存档目录，必须可写，不要上传 GitHub |
| ALLOWED_ORIGINS | 同源 | Pages 跨域时填页面来源，如 `https://YOUR_NAME.github.io`，多个来源用逗号分隔，无末尾斜杠 |
| VITE_SERVER_URL | 页面当前来源 | 构建时默认联机服务器 URL |

同站部署不需要改变量。Pages 跨域部署时，给后端配置 `ALLOWED_ORIGINS=https://YOUR_NAME.github.io`，给前端配置 `VITE_SERVER_URL=https://chess.example.com`。

房间四位码是便捷加入码，不是身份验证密码。房间满两人后拒绝其他人加入；身份凭证保存在当前浏览器 localStorage。同一浏览器关闭网页后重开，保留期内输入原房间码可找回座位；换设备、换浏览器或清除存储后不能保证找回。网络断开期间暂停落子并自动尝试重连，主动离开进行中的棋局按认输处理。

当前为单 Node 进程、单实例好友对弈版本；不要同时开多个实例共享同一文件。棋谱和身份信息存到 DATA_DIR/rooms.json；服务器重启可恢复。双方离线后保留 1 分钟，到期释放房间码；其他用户输入保留中的房间码可看到剩余秒数，已结束房间可换新码开局。若要大规模公开运营，再接数据库、账号、入口限流与多实例消息适配器。

## 验证

```bash
npm test
npm run build
npm audit
```

测试覆盖标准初始局面 depth-3 的 8902 个合法节点、易位、吃过路兵、升变、被将军与牵制、终局规则，以及两个真实 Socket.IO 客户端的匹配、准备、禁辅助、越权/非法走子拦截、悔棋、重连、存档恢复与求和。浏览器检查包含 390px 和 360px 视口；仍应在自己的 iPhone Safari 和 Android Chrome 真机验证网络及触感。

规则库：https://github.com/jhlywa/chess.js
