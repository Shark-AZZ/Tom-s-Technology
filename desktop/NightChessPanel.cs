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
 readonly string root; readonly string endpoint="http://127.0.0.1:31881";
 readonly JavaScriptSerializer json=new JavaScriptSerializer();
 readonly Color background=Color.FromArgb(16,30,36),card=Color.FromArgb(27,48,57),mint=Color.FromArgb(143,228,187),muted=Color.FromArgb(151,177,184);
 readonly Label discoveryStatus=new Label();
 readonly Label serviceStatus=new Label(),tunnelStatus=new Label(),connections=new Label(),feedback=new Label(),localState=new Label(),githubState=new Label();
 readonly TextBox localLink=new TextBox(),githubLink=new TextBox(),publicLink=new TextBox(),externalLink=new TextBox(),logs=new TextBox();
 readonly CheckBox aiEnabled=new CheckBox();readonly TextBox aiUrl=new TextBox(),aiModel=new TextBox(),aiKey=new TextBox();bool aiDirty=false;readonly ComboBox modes=new ComboBox(); readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 Process manager; bool busy=false,refreshing=false,settingsDirty=false,closing=false;
 public NightChessPanel(string directory){
  root=directory;Text="夜棋 · 本机管理面板";Size=new Size(1040,860);MinimumSize=new Size(800,680);StartPosition=FormStartPosition.CenterScreen;BackColor=background;ForeColor=Color.FromArgb(223,238,235);Font=new Font("Microsoft YaHei UI",10);AutoScaleMode=AutoScaleMode.Dpi;
  var page=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(26)};Controls.Add(page);
  page.Controls.Add(Title("夜棋 · 本机管理面板",23,50));page.Controls.Add(Title("本机运行前后端 · 选择连接方式 · 分享客户端链接",10,30));
  var clients=Card("客户端入口",245);page.Controls.Add(clients);LinkRow(clients,"本机客户端",localLink,localState,52);LinkRow(clients,"GitHub 客户端",githubLink,githubState,108);connections.SetBounds(22,166,850,28);connections.ForeColor=muted;clients.Controls.Add(connections);discoveryStatus.SetBounds(22,201,850,28);discoveryStatus.ForeColor=muted;clients.Controls.Add(discoveryStatus);
  var services=Card("服务与公网连接",330);page.Controls.Add(services);
  serviceStatus.SetBounds(22,48,420,32);serviceStatus.Font=new Font(Font.FontFamily,14,FontStyle.Bold);services.Controls.Add(serviceStatus);
  tunnelStatus.SetBounds(470,48,420,32);tunnelStatus.Font=new Font(Font.FontFamily,14,FontStyle.Bold);services.Controls.Add(tunnelStatus);
  Button(services,"启动服务",22,92,110,async()=>await Action("start-server"));Button(services,"停止服务",144,92,110,async()=>await Stop("stop-server"));Button(services,"启动内置通道",470,92,140,async()=>await Action("start-tunnel"));Button(services,"停止通道",622,92,110,async()=>await Stop("stop-tunnel"));
  services.Controls.Add(LabelAt("公网方式",22,154,110));modes.SetBounds(140,149,360,32);modes.DropDownStyle=ComboBoxStyle.DropDownList;modes.Items.AddRange(new object[]{"内置 Cloudflare 临时通道","其他穿透软件 / 固定公网服务器","仅本机与局域网","内置备用通道（免账号）"});modes.SelectedIndex=0;services.Controls.Add(modes);
  modes.SelectedIndexChanged+=(s,e)=>settingsDirty=true;
  services.Controls.Add(LabelAt("外部 HTTPS 地址",22,201,140));Input(externalLink,services,170,195,540,false);externalLink.TextChanged+=(s,e)=>{if(externalLink.Focused)settingsDirty=true;};Button(services,"应用方式",732,194,130,async()=>await SaveMode());
  services.Controls.Add(LabelAt("当前公网后端",22,249,140));Input(publicLink,services,170,243,540,true);Button(services,"复制地址",732,242,130,()=>Copy(publicLink.Text));
  var help=Title("其他穿透软件：HTTP 目标 127.0.0.1:31880，启用 WebSocket。管理端口 31881 仅供本机。",10,27);help.SetBounds(22,292,860,27);services.Controls.Add(help);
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
  Shown+=async(s,e)=>{await EnsureManager();await RefreshStatus();timer.Interval=2000;timer.Tick+=async(a,b)=>await RefreshStatus();timer.Start();};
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
  try{await Request("/api/status",null);feedback.Text="已连接正在运行的本机服务";return;}catch{}
  try{
   string node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");if(!File.Exists(node))node="node.exe";
   var start=new ProcessStartInfo(node,"admin/index.js"){WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden};start.EnvironmentVariables["NIGHT_AUTO_START"]="1";start.EnvironmentVariables["NIGHT_AUTO_TUNNEL"]="1";manager=Process.Start(start);
   for(int i=0;i<30;i++){await Task.Delay(200);try{await Request("/api/status",null);feedback.Text="本机程序已启动";return;}catch{}}
   throw new Exception("管理服务启动超时，请检查 Node.js 和 logs 文件夹。");
  }catch(Exception e){feedback.Text="启动失败："+e.Message;}
 }
 async Task RefreshStatus(){if(refreshing||closing)return;refreshing=true;try{
   var d=await Request("/api/status",null);serviceStatus.Text=Flag(d,"healthy")?"棋局服务 · 正在运行":"棋局服务 · 已停止";serviceStatus.ForeColor=Flag(d,"healthy")?mint:muted;tunnelStatus.Text="内置通道 · "+Value(d,"tunnelStatusText");tunnelStatus.ForeColor=Flag(d,"tunnelConnected")?mint:muted;
   localLink.Text=Value(d,"localUrl");githubLink.Text=Value(d,"pagesUrl");publicLink.Text=Value(d,"publicUrl");localState.Text=Flag(d,"healthy")?"可访问":"已停止";githubState.Text=!Flag(d,"githubAvailable")?"检查超时":Flag(d,"onlineAvailable")?"联机可用":"等待通道";discoveryStatus.Text=Value(d,"discoveryStatusText");connections.Text="当前客户端连接 "+Value(d,"connections")+" 个 · 在线棋手 "+Value(d,"onlinePlayers")+" 人 · 已保存房间 "+Value(d,"roomCount")+" 个";
   if(!settingsDirty){var mode=Value(d,"publicMode");modes.SelectedIndex=mode=="external"?1:mode=="lan"?2:mode=="localhost"?3:0;externalLink.Text=Value(d,"externalUrl");settingsDirty=false;}
   if(!aiDirty&&d.ContainsKey("ai")){var ai=(Dictionary<string,object>)d["ai"];aiEnabled.Checked=Flag(ai,"enabled");aiUrl.Text=Value(ai,"baseUrl");aiModel.Text=Value(ai,"model");}
   var log=Value(d,"logs");if(logs.Text!=log)logs.Text=log;if(Value(d,"lastError")!="")feedback.Text=Value(d,"lastError");
  }catch(Exception e){feedback.Text="本机连接失败："+e.Message;}finally{refreshing=false;}}
 async Task Action(string action){if(busy)return;busy=true;try{var d=await Request("/api/action",new{action=action});feedback.Text=d.ContainsKey("error")?Value(d,"error"):"操作已执行";}catch(Exception e){feedback.Text=e.Message;}finally{busy=false;}await RefreshStatus();}
 async Task Stop(string action){if(MessageBox.Show(this,"停止会中断当前连接，确认继续？","夜棋",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)==DialogResult.OK)await Action(action);}
 async Task SaveMode(){if(busy)return;busy=true;try{var d=await Request("/api/action",new{action="configure-public",publicMode=modes.SelectedIndex==1?"external":modes.SelectedIndex==2?"lan":modes.SelectedIndex==3?"localhost":"cloudflare",externalUrl=externalLink.Text.Trim()});if(d.ContainsKey("error"))feedback.Text=Value(d,"error");else{settingsDirty=false;feedback.Text="连接方式已保存";}}catch(Exception e){feedback.Text=e.Message;}finally{busy=false;}await RefreshStatus();}
 async Task SaveAi(){if(busy)return;busy=true;try{var d=await Request("/api/action",new{action="configure-ai",enabled=aiEnabled.Checked,baseUrl=aiUrl.Text.Trim(),model=aiModel.Text.Trim(),apiKey=aiKey.Text});feedback.Text=d.ContainsKey("error")?Value(d,"error"):"AI 设置已保存";if(!d.ContainsKey("error")){aiDirty=false;aiKey.Text="";}}catch(Exception e){feedback.Text=e.Message;}finally{busy=false;}await RefreshStatus();}
 async void OnClosing(object sender,FormClosingEventArgs e){if(closing)return;timer.Stop();if(manager!=null&&!manager.HasExited){e.Cancel=true;closing=true;try{await Request("/api/action",new{action="shutdown-panel"});}catch{}try{if(!manager.HasExited)manager.Kill();}catch{}Close();}else closing=true;}
 [STAThread] static void Main(string[] args){Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);string directory=args.Length>0?args[0]:AppDomain.CurrentDomain.BaseDirectory;Application.Run(new NightChessPanel(directory));}
}
