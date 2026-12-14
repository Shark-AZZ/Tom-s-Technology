using System;
using System.Collections.Generic;

public sealed class PanelFeedback {
 public long Version {get;private set;}
 public string Message {get;private set;}
 public string Pending {get;private set;}
 string initial;
 public long Begin(string title){Version++;Pending=null;initial="正在处理："+title;Message=initial;return Version;}
 public string Finish(long version,string title,string displayed){if(version!=Version)return Message;if(Pending!=null)return Message;Message=String.IsNullOrEmpty(displayed)||displayed==initial?"已完成："+title:displayed;return Message;}
 public string Fail(string message){Pending=null;Message=message;return Message;}
 public string Watch(string domain,Dictionary<string,object> report){Pending=domain;return Apply(report);}
 public bool Poll(long version,string domain,Dictionary<string,object> report){if(version!=Version||Pending!=domain)return false;Apply(report);return true;}
 string Apply(Dictionary<string,object> report){
  bool running=report.ContainsKey("running")&&Convert.ToBoolean(report["running"]);
  string error=Text(report,"error"),text=Text(report,"summary");if(text=="")text=Text(report,"text");
  if(error!="")Message="操作失败："+error;else Message=text!=""?text:(running?"任务进行中":"任务已完成");
  if(!running)Pending=null;return Message;
 }
 static string Text(Dictionary<string,object> report,string key){return report.ContainsKey(key)&&report[key]!=null?Convert.ToString(report[key]):"";}
}
