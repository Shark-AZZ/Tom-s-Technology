import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
test('native panel feedback finishes synchronous, asynchronous, cancelled and failed actions without stale progress',{skip:process.platform!=='win32'},()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'night-feedback-'));
 try{
  const testFile=path.join(temp,'FeedbackTest.cs'),exe=path.join(temp,'check.exe');
  fs.writeFileSync(testFile,`using System;using System.Collections.Generic;
class Check {
 static void Require(bool value){if(!value)throw new Exception("Feedback assertion failed");}
 static Dictionary<string,object> Report(bool running,string text){return new Dictionary<string,object>{{"running",running},{"text",text}};}
 static void Main(){var state=new PanelFeedback();
 var first=state.Begin("打开游戏");Require(state.Finish(first,"打开游戏",state.Message)=="已完成：打开游戏");
 var cloud=state.Begin("部署");state.Watch("cloud",Report(true,"正在上传"));Require(state.Finish(cloud,"部署",state.Message)=="正在上传");
 Require(state.Poll(cloud,"cloud",Report(false,"部署成功")));Require(state.Message=="部署成功"&&state.Pending==null);
 var repair=state.Begin("自检");state.Watch("maintenance",Report(true,"正在自检"));Require(!state.Poll(repair,"cloud",Report(false,"旧的云任务")));Require(state.Poll(repair,"maintenance",Report(false,"自检完成")));Require(state.Message=="自检完成");
 var cancel=state.Begin("停止服务");Require(state.Finish(cancel,"停止服务","已取消停止操作")=="已取消停止操作");
 var failed=state.Begin("部署");state.Watch("cloud",Report(true,"正在部署"));Require(state.Fail("连接失败")=="连接失败"&&state.Pending==null);Require(!state.Poll(failed,"cloud",Report(false,"旧成功")));
 var newer=state.Begin("保存");Require(!state.Poll(first,"cloud",Report(false,"旧响应")));Require(state.Finish(newer,"保存","设置已保存")=="设置已保存");Console.WriteLine("ok");
 }} `);
  execFileSync(path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),['/nologo','/codepage:65001','/target:exe','/out:'+exe,path.resolve('desktop/PanelFeedback.cs'),testFile],{cwd:path.resolve('.')});
  assert.match(execFileSync(exe,{encoding:'utf8'}),/ok/);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
