// Capture actual browser screenshots of the 41 approved classroom layouts in both themes.
// Start the web development server first; preview routes are dev-only.
// Chrome/Chromium must be installed. No browser automation dependency is needed.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const origin=process.env.SENF_VISUAL_ORIGIN||'http://127.0.0.1:3000';
const chrome=process.env.CHROME_PATH||'google-chrome';
const output=process.env.SENF_VISUAL_OUTPUT||'classroom-design-screenshots';
const profile=await mkdtemp(join(tmpdir(),'senf-chrome-'));
const browser=spawn(chrome,['--headless','--disable-gpu','--hide-scrollbars','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
let spawnError;
browser.once('error',e=>{spawnError=e;});
const targets=[
 [
  "01_Teacher_Group_Lobby",
  "/classroom-design-preview/teacher-group-lobby",
  1200,
  1187,
  "teacher-group-lobby"
 ],
 [
  "02_Student_Group_Lobby",
  "/classroom-design-preview/student-group-lobby",
  1200,
  1187,
  "student-group-lobby"
 ],
 [
  "03_Teacher_Private_Lobby",
  "/classroom-design-preview/teacher-private-lobby",
  1200,
  1187,
  "teacher-private-lobby"
 ],
 [
  "04_Student_Private_Lobby",
  "/classroom-design-preview/student-private-lobby",
  1200,
  1187,
  "student-private-lobby"
 ],
 [
  "05_Waiting_Room",
  "/classroom-design-preview/waiting-room",
  1200,
  1227,
  "waiting-room"
 ],
 [
  "06_Admit_Student",
  "/classroom-design-preview/admit-student",
  1200,
  1126,
  "admit-student"
 ],
 [
  "07_Teacher_Group_Class",
  "/classroom-design-preview/teacher-group-class",
  1200,
  1126,
  "teacher-group-class"
 ],
 [
  "08_Student_Group_Class",
  "/classroom-design-preview/student-group-class",
  1200,
  1126,
  "student-group-class"
 ],
 [
  "09_Teacher_Private_Class",
  "/classroom-design-preview/teacher-private-class",
  1200,
  1126,
  "teacher-private-class"
 ],
 [
  "10_Student_Private_Class",
  "/classroom-design-preview/student-private-class",
  1200,
  1126,
  "student-private-class"
 ],
 [
  "11_Active_Speaker",
  "/classroom-design-preview/active-speaker",
  1200,
  1126,
  "active-speaker"
 ],
 [
  "12_Class_Chat",
  "/classroom-design-preview/class-chat",
  1200,
  1126,
  "class-chat"
 ],
 [
  "13_Participants",
  "/classroom-design-preview/participants",
  1200,
  1126,
  "participants"
 ],
 [
  "14_Raise_Hand",
  "/classroom-design-preview/raise-hand",
  1200,
  1126,
  "raise-hand"
 ],
 [
  "15_Hand_Queue",
  "/classroom-design-preview/hand-queue",
  1200,
  1126,
  "hand-queue"
 ],
 [
  "16_Share_Screen_Selection",
  "/classroom-design-preview/share-screen-selection",
  1200,
  1126,
  "share-screen-selection"
 ],
 [
  "17_Teacher_Screen_Sharing",
  "/classroom-design-preview/teacher-screen-sharing",
  1200,
  1126,
  "teacher-screen-sharing"
 ],
 [
  "18_Student_Screen_Sharing",
  "/classroom-design-preview/student-screen-sharing",
  1200,
  1126,
  "student-screen-sharing"
 ],
 [
  "19_Teacher_Whiteboard",
  "/classroom-design-preview/teacher-whiteboard",
  1200,
  1126,
  "teacher-whiteboard"
 ],
 [
  "20_Student_Whiteboard",
  "/classroom-design-preview/student-whiteboard",
  1200,
  1126,
  "student-whiteboard"
 ],
 [
  "21_Device_Settings",
  "/classroom-design-preview/device-settings",
  1200,
  1126,
  "device-settings"
 ],
 [
  "22_More_Controls",
  "/classroom-design-preview/more-controls",
  1200,
  1126,
  "more-controls"
 ],
 [
  "23_Request_Recording",
  "/classroom-design-preview/request-recording",
  1200,
  1126,
  "request-recording"
 ],
 [
  "24_Recording_Consent",
  "/classroom-design-preview/recording-consent",
  1200,
  1126,
  "recording-consent"
 ],
 [
  "25_Teacher_Recording",
  "/classroom-design-preview/teacher-recording",
  1200,
  1126,
  "teacher-recording"
 ],
 [
  "26_Student_Recording",
  "/classroom-design-preview/student-recording",
  1200,
  1126,
  "student-recording"
 ],
 [
  "27_Recording_Blocked",
  "/classroom-design-preview/recording-blocked",
  1200,
  1126,
  "recording-blocked"
 ],
 [
  "28_Withdraw_Consent",
  "/classroom-design-preview/withdraw-consent",
  1200,
  1126,
  "withdraw-consent"
 ],
 [
  "29_Low_Bandwidth",
  "/classroom-design-preview/low-bandwidth",
  1200,
  1126,
  "low-bandwidth"
 ],
 [
  "30_Reconnecting",
  "/classroom-design-preview/reconnecting",
  1200,
  1126,
  "reconnecting"
 ],
 [
  "31_Permission_Blocked",
  "/classroom-design-preview/permission-blocked",
  1200,
  1227,
  "permission-blocked"
 ],
 [
  "32_Report_Concern",
  "/classroom-design-preview/report-concern",
  1200,
  1200,
  "report-concern"
 ],
 [
  "33_End_Class",
  "/classroom-design-preview/end-class",
  1200,
  1126,
  "end-class"
 ],
 [
  "34_Leave_Class",
  "/classroom-design-preview/leave-class",
  1200,
  1126,
  "leave-class"
 ],
 [
  "35_Student_Summary",
  "/classroom-design-preview/student-summary",
  1200,
  1126,
  "student-summary"
 ],
 [
  "36_Teacher_Summary",
  "/classroom-design-preview/teacher-summary",
  1200,
  1126,
  "teacher-summary"
 ],
 [
  "37_Recording_Processing",
  "/classroom-design-preview/recording-processing",
  1200,
  1126,
  "recording-processing"
 ],
 [
  "38_Review_Recording",
  "/classroom-design-preview/review-recording",
  1294,
  1374,
  "review-recording"
 ],
 [
  "39_Student_Replay",
  "/classroom-design-preview/student-replay",
  1200,
  1134,
  "student-replay"
 ],
 [
  "40_Student_More_Controls",
  "/classroom-design-preview/student-more-controls",
  1200,
  1126,
  "student-more-controls"
 ],
 [
  "41_Session_Ended",
  "/classroom-design-preview/session-ended",
  1200,
  1126,
  "session-ended"
 ]
];
try {
 let port;
 for(let i=0;i<300;i++){
  if(spawnError)throw spawnError;
  try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}
 }
 assert.ok(port,'Chrome DevTools did not start');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const tab=tabs.find(t=>t.type==='page');
 assert.ok(tab);
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let sequence=0;
 const pending=new Map();
 ws.addEventListener('message',e=>{const data=JSON.parse(e.data);const entry=pending.get(data.id);if(entry){pending.delete(data.id);clearTimeout(entry.timer);if(data.error)entry.reject(new Error(JSON.stringify(data.error)));else entry.resolve(data.result);}});
 function call(method,params={}){
  return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Timeout '+method));},30000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
 }
 async function evaluate(expression){const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;}
 await call('Page.enable');
 await call('Runtime.enable');
 await mkdir(output,{recursive:true});
 const metrics=[];
 const devices=[['Desktop',1920],['Mobile',520]].filter(([name])=>!process.env.SENF_VISUAL_DEVICE||name===process.env.SENF_VISUAL_DEVICE);
 const themes=['Light','Dark'].filter(name=>!process.env.SENF_VISUAL_THEME||name===process.env.SENF_VISUAL_THEME);
 assert.ok(devices.length&&themes.length,'Invalid requested visual variant');
 for(const [device,width] of devices)for(const theme of themes){
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme.toLowerCase()}]});
  // Start from a fresh origin so no previous theme preference leaks into the screenshots.
  await call('Page.navigate',{url:origin});
  await sleep(250);
  await evaluate("localStorage.setItem('senfonline.preferences',JSON.stringify({locale:'en',theme:'"+theme.toUpperCase()+"'}))");
  for(const [filename,path,desktopHeight,mobileHeight,heading] of targets){
   const height=device==='Desktop'?desktopHeight:mobileHeight;
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
   await call('Page.navigate',{url:origin+path});
   let ready=false;
   for(let i=0;i<180;i++){
    try{ready=await evaluate('document.readyState === "complete" && document.querySelector("[data-classroom-screen]")?.dataset.classroomScreen === '+JSON.stringify(heading)+' && document.documentElement.dataset.theme === '+JSON.stringify(theme.toLowerCase()));}catch{}
    if(ready)break;
    await sleep(125);
   }
   assert.ok(ready,'Page not ready: '+path+' '+theme);
   await evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))).then(()=>true)');
   const info=await evaluate('({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerWidth,footer:document.querySelector(".cl-toolbar")?.getBoundingClientRect().bottom,heading:document.querySelector("h1")?.textContent,background:getComputedStyle(document.querySelector(".cl-shell")).backgroundColor})');
   assert.ok(info.width<=width+1,'Horizontal overflow: '+path+' '+device+' '+JSON.stringify(info));
   if(info.footer!==undefined)assert.ok(info.footer<=height+1 && info.height<=height+1,'Live classroom must fit the viewport: '+path+' '+device+' '+JSON.stringify(info));
   const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.max(height,info.height),scale:1}});
   const file='SenfOnline_'+'Classroom'+'_'+device+'_'+theme+'_'+filename+'.png';
   await writeFile(join(output,file),Buffer.from(shot.data,'base64'));
   metrics.push({file,referenceHeight:height,...info});
   console.log(file,info.height);
  }
 }
 // Regression coverage for real browser window sizes and SYSTEM preference.
 for(const [device,width,height] of [['Desktop',1920,838],['Mobile',390,780]].filter(([name])=>devices.some(([d])=>d===name))){
  for(const theme of themes){
   const appearance=theme.toLowerCase();
   await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:appearance}]});
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
   await evaluate("localStorage.setItem('senfonline.preferences',JSON.stringify({locale:'en',theme:'SYSTEM'}))");
   for(const screen of ['teacher-group-lobby','teacher-group-class','recording-consent','class-chat','teacher-whiteboard','teacher-summary']){
    await call('Page.navigate',{url:origin+'/classroom-design-preview/'+screen});
    let ready=false;
    for(let i=0;i<180;i++){
     try{ready=await evaluate('document.readyState === "complete" && document.querySelector("[data-classroom-screen]")?.dataset.classroomScreen === '+JSON.stringify(screen)+' && document.documentElement.dataset.theme === "system"');}catch{}
     if(ready)break;
     await sleep(125);
    }
    assert.ok(ready,'System-theme route did not load: '+screen);
    const state=await evaluate('(()=>{const shell=document.querySelector(".cl-shell"),header=document.querySelector(".cl-header"),toolbar=document.querySelector(".cl-toolbar"),modal=document.querySelector(".cl-modal");return {background:getComputedStyle(shell).backgroundColor,text:getComputedStyle(shell).color,surface:getComputedStyle(header).backgroundColor,modal:modal&&getComputedStyle(modal).backgroundColor,lightLogo:getComputedStyle(header.querySelector(".logo-light")).display,darkLogo:getComputedStyle(header.querySelector(".logo-dark")).display,toolbar:toolbar?.getBoundingClientRect().bottom,height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth}})()');
    const dark=theme==='Dark',expectedBg=dark?'rgb(13, 25, 40)':'rgb(255, 255, 255)',expectedSurface=dark?'rgb(19, 43, 64)':'rgb(255, 255, 255)',expectedText=dark?'rgb(241, 245, 249)':'rgb(16, 42, 67)';
    assert.equal(state.background,expectedBg,screen+' system '+theme+' background');
    assert.equal(state.surface,expectedSurface,screen+' system '+theme+' header');
    assert.equal(state.text,expectedText,screen+' system '+theme+' text');
    if(state.modal)assert.equal(state.modal,expectedSurface,screen+' system '+theme+' dialog');
    assert.equal(dark?state.lightLogo:state.darkLogo,'none',screen+' hidden logo');
    assert.notEqual(dark?state.darkLogo:state.lightLogo,'none',screen+' visible logo');
    assert.ok(state.width<=width+1,screen+' horizontal overflow');
    if(state.toolbar!==undefined)assert.ok(state.toolbar<=height+1&&state.height<=height+1,screen+' controls must fit the viewport');
   }
   console.log('System theme and viewport regression passed:',device,theme);
  }
 }
 await writeFile(join(output,'metrics.json'),JSON.stringify(metrics,null,2));
 assert.equal(metrics.length,targets.length*devices.length*themes.length);
}finally{
 ws?.close();
 browser.kill();
 await sleep(200);
 await rm(profile,{recursive:true,force:true}).catch(()=>{});
}
