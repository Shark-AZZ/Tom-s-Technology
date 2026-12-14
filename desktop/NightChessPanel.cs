using System;
using System.IO;
using System.Net;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Threading.Tasks;

public sealed class NightChessPanel : Form {
 readonly string root; readonly string endpoint="http://127.0.0.1:42881";
 readonly JavaScriptSerializer json=new JavaScriptSerializer();
 readonly Color background=Color.FromArgb(16,30,36),card=Color.FromArgb(27,48,57),mint=Color.FromArgb(143,228,187),muted=Color.FromArgb(151,177,184);
 readonly Label discoveryStatus=new Label();
 readonly TextBox cloudHost=new TextBox(),cloudPort=new TextBox(),cloudUser=new TextBox(),cloudPassword=new TextBox(),cloudFingerprint=new TextBox(),cloudUrl=new TextBox(),endpointName=new TextBox(),endpointUrl=new TextBox();
 bool cloudLoaded=false;
 readonly Label cloudState=new Label(),channelList=new Label();
 readonly TextBox diagnostics=new TextBox();readonly CheckBox recovery=new CheckBox();bool portsReleased=false,updatingRecovery=false;int managerFailures=0;DateTime lastManagerRetry=DateTime.MinValue;string lastReportedError="";
 readonly Label serviceStatus=new Label(),tunnelStatus=new Label(),connections=new Label(),feedback=new Label(),localState=new Label(),githubState=new Label();
 readonly TextBox localLink=new TextBox(),githubLink=new TextBox(),publicLink=new TextBox(),externalLink=new TextBox(),logs=new TextBox();
 readonly CheckBox aiEnabled=new CheckBox();readonly TextBox aiUrl=new TextBox(),aiModel=new TextBox(),aiKey=new TextBox();bool aiDirty=false;readonly ComboBox modes=new ComboBox(); readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 Process manager; bool busy=false,refreshing=false,settingsDirty=false,closing=false;
 public NightChessPanel(string directory){
  root=directory;Text="夜棋 · 本机管理面板";Size=new Size(1040,860);MinimumSize=new Size(1040,720);StartPosition=FormStartPosition.CenterScreen;BackColor=background;ForeColor=Color.FromArgb(223,238,235);Font=new Font("Microsoft YaHei UI",10);AutoScaleMode=AutoScaleMode.Dpi;
  var page=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(26)};var tabs=new TabControl{Dock=DockStyle.Fill};Controls.Add(tabs);
  var home=new TabPage("本机服务"){BackColor=background};var networking=new TabPage("内网穿透"){BackColor=background};var cloudPage=new TabPage("云服务器"){BackColor=background};tabs.TabPages.AddRange(new[]{home,networking,cloudPage});home.Controls.Add(page);
  var networkFlow=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(26)};networking.Controls.Add(networkFlow);
  var cloudFlow=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(26)};cloudPage.Controls.Add(cloudFlow);
  page.Controls.Add(Title("夜棋 · 本机管理面板",23,50));page.Controls.Add(Title("本机运行前后端 · 选择连接方式 · 分享客户端链接",10,30));
  var clients=Card("客户端入口",245);page.Controls.Add(clients);LinkRow(clients,"本机客户端",localLink,localState,52);LinkRow(clients,"GitHub 客户端",githubLink,githubState,108);connections.SetBounds(22,166,850,28);connections.ForeColor=muted;clients.Controls.Add(connections);discoveryStatus.SetBounds(22,201,850,28);discoveryStatus.ForeColor=muted;clients.Controls.Add(discoveryStatus);
  var services=Card("服务与公网连接",330);networkFlow.Controls.Add(services);
  serviceStatus.SetBounds(22,48,420,32);serviceStatus.Font=new Font(Font.FontFamily,14,FontStyle.Bold);services.Controls.Add(serviceStatus);
  tunnelStatus.SetBounds(470,48,420,32);tunnelStatus.Font=new Font(Font.FontFamily,14,FontStyle.Bold);services.Controls.Add(tunnelStatus);
  Button(services,"启动服务",22,92,110,async()=>await Action("start-server"));Button(services,"停止服务",144,92,110,async()=>await Stop("stop-server"));Button(services,"启动内置通道",470,92,140,async()=>await Action("start-tunnel"));Button(services,"停止通道",622,92,110,async()=>await Stop("stop-tunnel"));
  services.Controls.Add(LabelAt("公网方式",22,154,110));modes.SetBounds(140,149,360,32);modes.DropDownStyle=ComboBoxStyle.DropDownList;modes.Items.AddRange(new object[]{"内置 Cloudflare 临时通道","其他穿透软件 / 固定公网服务器","仅本机与局域网","内置备用通道（免账号）"});modes.SelectedIndex=0;services.Controls.Add(modes);
  modes.SelectedIndexChanged+=(s,e)=>settingsDirty=true;
  services.Controls.Add(LabelAt("外部 HTTPS 地址",22,201,140));Input(externalLink,services,170,195,540,false);externalLink.TextChanged+=(s,e)=>{if(externalLink.Focused)settingsDirty=true;};Button(services,"应用方式",732,194,130,async()=>await SaveMode());
  services.Controls.Add(LabelAt("当前公网后端",22,249,140));Input(publicLink,services,170,243,540,true);Button(services,"复制地址",732,242,130,()=>Copy(publicLink.Text));
  var help=Title("其他穿透软件：HTTP 目标 127.0.0.1:42880，启用 WebSocket。管理端口 42881 仅供本机。",10,27);help.SetBounds(22,292,860,27);services.Controls.Add(help);
  var parallel=Card("独立通道 · 可同时运行",245);networkFlow.Controls.Add(parallel);
  Button(parallel,"启动 Cloudflare",22,50,180,async()=>await Channel("channel-start","cloudflare"));Button(parallel,"停止 Cloudflare",214,50,180,async()=>await Channel("channel-stop","cloudflare"));
  Button(parallel,"启动备用通道",410,50,180,async()=>await Channel("channel-start","localhost"));Button(parallel,"停止备用通道",602,50,180,async()=>await Channel("channel-stop","localhost"));
  channelList.SetBounds(22,100,850,130);channelList.ForeColor=muted;parallel.Controls.Add(channelList);
  var custom=Card("其他穿透入口",210);networkFlow.Controls.Add(custom);Input(endpointName,custom,22,52,210,false);Input(endpointUrl,custom,245,52,600,false);endpointName.Text="自定义通道";
  Button(custom,"保存入口",22,105,140,async()=>await SaveEndpoint());Button(custom,"检测全部入口",175,105,160,async()=>await Action("check-endpoints"));custom.Controls.Add(LabelAt("可同时转发 127.0.0.1:42880；各入口连接同一个棋局服务。",22,155,850));
  var cloudCard=Card("云服务器 · 部署与更新",510);cloudFlow.Controls.Add(cloudCard);
  cloudCard.Controls.Add(LabelAt("服务器 IP / 主机",22,55,160));Input(cloudHost,cloudCard,190,50,660,false);
  cloudCard.Controls.Add(LabelAt("SSH 端口",22,102,160));Input(cloudPort,cloudCard,190,97,210,false);cloudPort.Text="22";
  cloudCard.Controls.Add(LabelAt("登录用户",430,102,120));Input(cloudUser,cloudCard,560,97,290,false);cloudUser.Text="root";
  cloudCard.Controls.Add(LabelAt("密码",22,149,160));Input(cloudPassword,cloudCard,190,144,660,false);cloudPassword.UseSystemPasswordChar=true;
  cloudCard.Controls.Add(LabelAt("服务器指纹",22,196,160));Input(cloudFingerprint,cloudCard,190,191,660,true);
  Button(cloudCard,"获取服务器指纹",190,237,190,async()=>await InspectCloud());Button(cloudCard,"信任指纹并部署 / 更新",394,237,270,async()=>await DeployCloud());
  cloudState.SetBounds(22,290,830,55);cloudState.ForeColor=mint;cloudCard.Controls.Add(cloudState);
  cloudCard.Controls.Add(LabelAt("访问网址",22,360,160));Input(cloudUrl,cloudCard,190,355,500,true);Button(cloudCard,"打开",705,355,75,()=>Open(cloudUrl.Text));Button(cloudCard,"复制",790,355,75,()=>Copy(cloudUrl.Text));
  cloudCard.Controls.Add(LabelAt("适用 Debian / Ubuntu，需 root 权限。安全组放行 TCP 42880。",22,410,850));
  cloudCard.Controls.Add(LabelAt("密码仅用于本次连接；更新保留服务器对局数据，失败时恢复上一版本。",22,449,850));
  cloudHost.TextChanged+=(a,b)=>cloudFingerprint.Clear();cloudPort.TextChanged+=(a,b)=>cloudFingerprint.Clear();
  var check=Card("自检与修复",260);page.Controls.Add(check);
  Button(check,"端口自检",22,51,125,async()=>await PortCheck(false));Button(check,"运行自检",159,51,125,async()=>await Action("self-check"));Button(check,"自检并重连",296,51,160,async()=>await Repair());Button(check,"释放夜棋端口",468,51,165,async()=>await PortCheck(true));
  recovery.Text="故障自动重连";recovery.Checked=true;recovery.SetBounds(654,54,210,28);check.Controls.Add(recovery);recovery.CheckedChanged+=async(a,b)=>{if(!updatingRecovery&&recovery.Focused)try{await Request("/api/action",new{action="configure-recovery",enabled=recovery.Checked});}catch(Exception ex){feedback.Text=ex.Message;}};
  diagnostics.Multiline=true;diagnostics.ReadOnly=true;diagnostics.ScrollBars=ScrollBars.Vertical;diagnostics.SetBounds(22,103,850,135);diagnostics.BackColor=background;diagnostics.ForeColor=muted;check.Controls.Add(diagnostics);
  var ai=Card("AI 对战 · 火山引擎 / OpenAI 兼容接口",290);page.Controls.Add(ai);
  aiEnabled.Text="启用外部 API（关闭则使用本地基础 AI）";aiEnabled.SetBounds(22,48,700,28);ai.Controls.Add(aiEnabled);aiEnabled.CheckedChanged+=(a,b)=>{if(aiEnabled.Focused)aiDirty=true;};
  ai.Controls.Add(LabelAt("API Base URL",22,91,140));Input(aiUrl,ai,170,86,690,false);aiUrl.Text="https://ark.cn-beijing.volces.com/api/v3";
  ai.Controls.Add(LabelAt("模型名称",22,137,140));Input(aiModel,ai,170,132,690,false);aiModel.Text="doubao-seed-2-1-lite-260915";
  ai.Controls.Add(LabelAt("API Key",22,183,140));Input(aiKey,ai,170,178,540,false);aiKey.UseSystemPasswordChar=true;
  foreach(var field in new[]{aiUrl,aiModel,aiKey})field.TextChanged+=(a,b)=>{if(field.Focused)aiDirty=true;};
  Button(ai,"保存 AI 设置",170,228,150,async()=>await SaveAi());Button(ai,"测试 API 连接",338,228,150,async()=>await Action("test-ai"));ai.Controls.Add(LabelAt("密钥仅保存在本机；留空保留已有密钥。开启后游戏访客可调用。",22,266,850));
  var details=Card("运行信息",190);page.Controls.Add(details);logs.Multiline=true;logs.ReadOnly=true;logs.ScrollBars=ScrollBars.Vertical;logs.WordWrap=false;logs.SetBounds(22,48,850,115);logs.BackColor=background;logs.ForeColor=muted;logs.Font=new Font("Consolas",9);details.Controls.Add(logs);
  feedback.Size=new Size(900,42);feedback.ForeColor=mint;page.Controls.Add(feedback);
  page.Resize+=(s,e)=>{foreach(Control child in page.Controls)child.Width=Math.Max(700,page.ClientSize.Width-65);};
  Shown+=async(s,e)=>{await PortCheck(false);await EnsureManager();await RefreshStatus();timer.Interval=2000;timer.Tick+=async(a,b)=>await RefreshStatus();timer.Start();};
  FormClosing+=OnClosing;
 }
 Label Title(string text,float size,int height){return new Label{Text=text,AutoSize=false,Size=new Size(900,height),Font=new Font("Microsoft YaHei UI",size,size>16?FontStyle.Bold:FontStyle.Regular),ForeColor=size>16?ForeColor:muted};}
 Panel Card(string title,int height){var p=new Panel{Size=new Size(900,height),BackColor=card,Margin=new Padding(0,8,0,10)};var l=LabelAt(title,22,16,650);l.Font=new Font(Font.FontFamily,12,FontStyle.Bold);p.Controls.Add(l);return p;}
 Label LabelAt(string text,int x,int y,int width){return new Label{Text=text,Location=new Point(x,y),Size=new Size(width,28),ForeColor=ForeColor};}
 void Input(TextBox text,Control parent,int x,int y,int width,bool readOnly){text.SetBounds(x,y,width,30);text.ReadOnly=readOnly;text.BackColor=background;text.ForeColor=ForeColor;text.BorderStyle=BorderStyle.FixedSingle;parent.Controls.Add(text);}
 void Button(Control parent,string text,int x,int y,int width,Action click){var b=new Button{Text=text,Location=new Point(x,y),Size=new Size(width,34),FlatStyle=FlatStyle.Flat,BackColor=mint,ForeColor=background,Cursor=Cursors.Hand};b.FlatAppearance.BorderSize=0;b.Click+=(s,e)=>click();parent.Controls.Add(b);}
 void LinkRow(Panel p,string title,TextBox text,Label status,int y){p.Controls.Add(LabelAt(title,22,y,120));Input(text,p,150,y-3,480,true);status.SetBounds(650,y,100,28);status.ForeColor=muted;p.Controls.Add(status);Button(p,"打开",750,y-4,75,()=>Open(text.Text));Button(p,"复制",835,y-4,65,()=>Copy(text.Text));}
 void Open(string url){try{if(url.StartsWith("https://")||url.StartsWith("http://"))Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}catch(Exception e){feedback.Text=e.Message;}}
 void Copy(string value){if(String.IsNullOrEmpty(value))return;try{Clipboard.SetText(value);feedback.Text="已复制";}catch(Exception e){feedback.Text=e.Message;}}
 async Task<Dictionary<string,object>> Request(string route,object body){return await Task.Run(()=>{
   var request=(HttpWebRequest)WebRequest.Create(endpoint+route);request.Proxy=null;request.Timeout=25000;request.ReadWriteTimeout=25000;
   if(body!=null){request.Method="POST";request.ContentType="application/json";request.Headers["Origin"]=endpoint;byte[] bytes=Encoding.UTF8.GetBytes(json.Serialize(body));using(var stream=request.GetRequestStream())stream.Write(bytes,0,bytes.Length);}
   try{using(var response=request.GetResponse())using(var reader=new StreamReader(response.GetResponseStream()))return json.Deserialize<Dictionary<string,object>>(reader.ReadToEnd());}
   catch(WebException e){if(e.Response!=null)using(var reader=new StreamReader(e.Response.GetResponseStream()))return json.Deserialize<Dictionary<string,object>>(reader.ReadToEnd());throw;}
  });}
 bool Flag(Dictionary<string,object> d,string key){return d.ContainsKey(key)&&Convert.ToBoolean(d[key]);}
 string Value(Dictionary<string,object> d,string key){return d.ContainsKey(key)&&d[key]!=null?Convert.ToString(d[key]):"";}
 async Task EnsureManager(){
  try{var existing=await Request("/api/status",null);if(Value(existing,"service")=="night-chess-panel"){portsReleased=false;feedback.Text="已连接正在运行的本机服务";return;}}catch{}
  try{
   var portReport=await ReadPorts(false);foreach(var entry in (System.Collections.IEnumerable)portReport["ports"]){var portEntry=(Dictionary<string,object>)entry;if(Value(portEntry,"port")=="42881"&&Value(portEntry,"state")=="listening")throw new Exception("42881 被 "+Value(portEntry,"name")+"（PID "+Value(portEntry,"pid")+"）占用，请先查看端口自检。");}
   string node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");if(!File.Exists(node))node="node.exe";
   string proxyOption=File.ReadAllText(Path.Combine(root,"runtime.env")).Contains("NODE_USE_ENV_PROXY=1")?"--use-env-proxy ":"";
   var start=new ProcessStartInfo(node,proxyOption+"--env-file=\""+Path.Combine(root,"runtime.env")+"\" \""+Path.Combine(root,"admin","index.js")+"\""){WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden};start.EnvironmentVariables["NIGHT_AUTO_START"]="1";start.EnvironmentVariables["NIGHT_AUTO_TUNNEL"]="1";manager=Process.Start(start);
   for(int i=0;i<30;i++){await Task.Delay(200);try{await Request("/api/status",null);portsReleased=false;feedback.Text="本机程序已启动";return;}catch{}}
   throw new Exception("管理服务启动超时，请检查 Node.js 和 logs 文件夹。");
  }catch(Exception e){feedback.Text="启动失败："+e.Message;}
 }
 async Task RefreshStatus(){if(refreshing||closing||portsReleased)return;refreshing=true;bool reconnect=false;try{
   var d=await Request("/api/status",null);managerFailures=0;updatingRecovery=true;recovery.Checked=Flag(d,"autoReconnect");updatingRecovery=false;if(d.ContainsKey("maintenance")){var report=(Dictionary<string,object>)d["maintenance"];if(Flag(report,"running")||report["finishedAt"]!=null)diagnostics.Text=Value(report,"text").Replace("\n",Environment.NewLine);}serviceStatus.Text=Flag(d,"healthy")?"棋局服务 · 正在运行":"棋局服务 · 已停止";serviceStatus.ForeColor=Flag(d,"healthy")?mint:muted;tunnelStatus.Text="内置通道 · "+Value(d,"tunnelStatusText");tunnelStatus.ForeColor=Flag(d,"tunnelConnected")?mint:muted;
   if(d.ContainsKey("cloud")){var c=(Dictionary<string,object>)d["cloud"];cloudState.Text=Value(c,"text")+(c.ContainsKey("error")?" · "+Value(c,"error"):"");cloudUrl.Text=Value(c,"url");if(!cloudLoaded&&c.ContainsKey("profile")){var profile=(Dictionary<string,object>)c["profile"];cloudHost.Text=Value(profile,"host");cloudPort.Text=Value(profile,"port");cloudUser.Text=Value(profile,"user");cloudFingerprint.Text=Value(profile,"fingerprint");cloudLoaded=true;}}
   var channelLines=new List<string>();if(d.ContainsKey("channels"))foreach(var raw in (System.Collections.IEnumerable)d["channels"]){var c=(Dictionary<string,object>)raw;channelLines.Add(Value(c,"provider")+" · "+Value(c,"text")+" · "+Value(c,"url"));}if(d.ContainsKey("endpoints"))foreach(var raw in (System.Collections.IEnumerable)d["endpoints"]){var c=(Dictionary<string,object>)raw;channelLines.Add(Value(c,"name")+" · "+Value(c,"url")+(Flag(c,"available")?" · 可访问":""));}channelList.Text=String.Join(Environment.NewLine,channelLines.ToArray());
   localLink.Text=Value(d,"localUrl");githubLink.Text=Value(d,"pagesUrl");publicLink.Text=Value(d,"publicUrl");localState.Text=Flag(d,"healthy")?"可访问":"已停止";githubState.Text=!Flag(d,"githubAvailable")?"检查超时":Flag(d,"onlineAvailable")?"联机可用":"等待通道";discoveryStatus.Text=Value(d,"discoveryStatusText");connections.Text="当前客户端连接 "+Value(d,"connections")+" 个 · 在线棋手 "+Value(d,"onlinePlayers")+" 人 · 已保存房间 "+Value(d,"roomCount")+" 个";
   if(!settingsDirty){var mode=Value(d,"publicMode");modes.SelectedIndex=mode=="external"?1:mode=="lan"?2:mode=="localhost"?3:0;externalLink.Text=Value(d,"externalUrl");settingsDirty=false;}
   if(!aiDirty&&d.ContainsKey("ai")){var ai=(Dictionary<string,object>)d["ai"];aiEnabled.Checked=Flag(ai,"enabled");aiUrl.Text=Value(ai,"baseUrl");aiModel.Text=Value(ai,"model");}
   var log=Value(d,"logs");if(logs.Text!=log)logs.Text=log;var currentError=Value(d,"lastError");if(currentError!="")feedback.Text=currentError;else if(lastReportedError!=""&&feedback.Text==lastReportedError)feedback.Text="服务已恢复";lastReportedError=currentError;
  }catch(Exception e){feedback.Text="本机连接失败："+e.Message;if(++managerFailures>=3&&recovery.Checked&&!busy&&(DateTime.UtcNow-lastManagerRetry).TotalSeconds>=30){lastManagerRetry=DateTime.UtcNow;reconnect=true;}}finally{refreshing=false;}if(reconnect)await EnsureManager();}
 async Task Action(string action){if(busy)return;busy=true;try{if(portsReleased)await EnsureManager();var d=await Request("/api/action",new{action=action});feedback.Text=d.ContainsKey("error")?Value(d,"error"):"操作已执行";}catch(Exception e){feedback.Text=e.Message;}finally{busy=false;}await RefreshStatus();}
 async Task<Dictionary<string,object>> ReadPorts(bool release){return await Task.Run(()=>{string shell=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"System32","WindowsPowerShell","v1.0","powershell.exe");var start=new ProcessStartInfo(shell,"-NoProfile -File \""+Path.Combine(root,"admin","ports.ps1")+"\" -Mode "+(release?"Release":"Inspect")){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};using(var process=Process.Start(start)){string output=process.StandardOutput.ReadToEnd(),errors=process.StandardError.ReadToEnd();process.WaitForExit();if(process.ExitCode!=0)throw new Exception(errors);return json.Deserialize<Dictionary<string,object>>(output.TrimStart('\uFEFF'));}});}
 string PortText(Dictionary<string,object> report){var lines=new List<string>();foreach(var entry in (System.Collections.IEnumerable)report["ports"]){var p=(Dictionary<string,object>)entry;lines.Add(Value(p,"port")+"："+(Value(p,"state")=="free"?"空闲":Value(p,"name")+" · PID "+Value(p,"pid")+" · "+(Flag(p,"owned")?"夜棋进程":"其他程序（保留）")));}return String.Join(Environment.NewLine,lines.ToArray());}
 async Task PortCheck(bool release){if(busy)return;if(release&&MessageBox.Show(this,"将停止夜棋服务并释放其端口，当前连接会中断。其他程序不会被关闭。","释放夜棋端口",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)!=DialogResult.OK)return;busy=true;try{if(release){try{var current=await Request("/api/status",null);if(Value(current,"service")=="night-chess-panel")await Request("/api/action",new{action="shutdown-panel"});}catch{}await Task.Delay(400);}var report=await ReadPorts(release);diagnostics.Text=PortText(report);if(release){portsReleased=true;var after=await ReadPorts(false);diagnostics.Text="释放完成，点击“自检并重连”恢复。"+Environment.NewLine+PortText(after);serviceStatus.Text="棋局服务 · 已停止";tunnelStatus.Text="通道 · 已停止";}feedback.Text=release?"已处理夜棋占用的端口，其他程序保持运行":"端口自检完成";}catch(Exception ex){feedback.Text=ex.Message;}finally{busy=false;}}
 async Task Repair(){if(busy)return;busy=true;try{portsReleased=false;await EnsureManager();var d=await Request("/api/action",new{action="repair"});feedback.Text=d.ContainsKey("error")?Value(d,"error"):"正在自检并重连";}catch(Exception ex){feedback.Text=ex.Message;}finally{busy=false;}await RefreshStatus();}
 async Task Stop(string action){if(MessageBox.Show(this,"停止会中断当前连接，确认继续？","夜棋",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)==DialogResult.OK)await Action(action);}
 async Task SaveMode(){if(busy)return;busy=true;try{var d=await Request("/api/action",new{action="configure-public",publicMode=modes.SelectedIndex==1?"external":modes.SelectedIndex==2?"lan":modes.SelectedIndex==3?"localhost":"cloudflare",externalUrl=externalLink.Text.Trim()});if(d.ContainsKey("error"))feedback.Text=Value(d,"error");else{settingsDirty=false;feedback.Text="连接方式已保存";}}catch(Exception e){feedback.Text=e.Message;}finally{busy=false;}await RefreshStatus();}
 async Task Channel(string action,string provider){try{await Request("/api/action",new{action=action,provider=provider});await RefreshStatus();}catch(Exception e){feedback.Text=e.Message;}}
 async Task SaveEndpoint(){try{var r=await Request("/api/action",new{action="save-endpoint",name=endpointName.Text,url=endpointUrl.Text});feedback.Text=r.ContainsKey("error")?Value(r,"error"):"入口已保存";await RefreshStatus();}catch(Exception e){feedback.Text=e.Message;}}
 async Task InspectCloud(){try{cloudState.Text="正在获取指纹";var r=await Request("/api/action",new{action="cloud-inspect",host=cloudHost.Text.Trim(),port=cloudPort.Text,user=cloudUser.Text});cloudFingerprint.Text=Value(r,"fingerprint");cloudState.Text=r.ContainsKey("error")?Value(r,"error"):"请与服务器控制台中的 SSH 指纹核对。";}catch(Exception e){cloudState.Text=e.Message;}}
 async Task DeployCloud(){try{var r=await Request("/api/action",new{action="cloud-deploy",host=cloudHost.Text.Trim(),port=cloudPort.Text,user=cloudUser.Text,password=cloudPassword.Text,fingerprint=cloudFingerprint.Text});cloudPassword.Clear();cloudState.Text=r.ContainsKey("error")?Value(r,"error"):"部署任务已启动";}catch(Exception e){cloudPassword.Clear();cloudState.Text=e.Message;}}
 async Task SaveAi(){if(busy)return;busy=true;try{var d=await Request("/api/action",new{action="configure-ai",enabled=aiEnabled.Checked,baseUrl=aiUrl.Text.Trim(),model=aiModel.Text.Trim(),apiKey=aiKey.Text});feedback.Text=d.ContainsKey("error")?Value(d,"error"):"AI 设置已保存";if(!d.ContainsKey("error")){aiDirty=false;aiKey.Text="";}}catch(Exception e){feedback.Text=e.Message;}finally{busy=false;}await RefreshStatus();}
 async void OnClosing(object sender,FormClosingEventArgs e){if(closing)return;timer.Stop();if(manager!=null&&!manager.HasExited){e.Cancel=true;closing=true;try{await Request("/api/action",new{action="shutdown-panel"});}catch{}try{if(!manager.HasExited)manager.Kill();}catch{}Close();}else closing=true;}
 [STAThread] static void Main(string[] args){Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);string directory=args.Length>0?args[0]:AppDomain.CurrentDomain.BaseDirectory;Application.Run(new NightChessPanel(directory));}
}
