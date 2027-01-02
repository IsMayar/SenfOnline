// Capture actual browser screenshots of the 21 approved student layouts in both themes.
// Start the web development server first; preview routes are dev-only.
// Chrome/Chromium must be installed. No browser automation dependency is needed.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const origin=process.env.SENF_VISUAL_ORIGIN||'http://127.0.0.1:3000';
const chrome=process.env.CHROME_PATH||'google-chrome';
const output=process.env.SENF_VISUAL_OUTPUT||'student-design-screenshots';
const profile=await mkdtemp(join(tmpdir(),'senf-chrome-'));
const browser=spawn(chrome,['--headless','--disable-gpu','--hide-scrollbars','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
let spawnError;
browser.once('error',e=>{spawnError=e;});
const targets=[
 [
  "01_Dashboard",
  "/student-design-preview/dashboard",
  1400,
  1827,
  "Welcome back, Faisal!"
 ],
 [
  "02_My_Courses",
  "/student-design-preview/my-courses",
  1174,
  1480,
  "My courses"
 ],
 [
  "03_Course_Detail",
  "/student-design-preview/course-detail",
  1307,
  1440,
  "English for Beginners"
 ],
 [
  "04_Private_Lessons",
  "/student-design-preview/private-lessons",
  1360,
  1374,
  "Private lessons"
 ],
 [
  "05_Lesson_Detail",
  "/student-design-preview/lesson-detail",
  1200,
  1227,
  "Mathematics tutoring"
 ],
 [
  "06_Calendar",
  "/student-design-preview/calendar",
  1134,
  1254,
  "Class calendar"
 ],
 [
  "07_Recordings",
  "/student-design-preview/recordings",
  1280,
  1667,
  "Session recordings"
 ],
 [
  "08_Recording_Player",
  "/student-design-preview/recording-player",
  1200,
  1000,
  "Everyday conversations"
 ],
 [
  "09_Messages",
  "/student-design-preview/messages",
  1134,
  947,
  "Messages"
 ],
 [
  "10_Conversation",
  "/student-design-preview/conversation",
  1134,
  1200,
  "Conversation"
 ],
 [
  "11_Favorites",
  "/student-design-preview/favorites",
  1174,
  1387,
  "Saved teachers & courses"
 ],
 [
  "12_Purchases",
  "/student-design-preview/purchases",
  1134,
  1054,
  "Purchase history"
 ],
 [
  "13_Purchase_Detail",
  "/student-design-preview/purchase-detail",
  1067,
  1054,
  "Purchase details"
 ],
 [
  "14_Notifications",
  "/student-design-preview/notifications",
  1134,
  1167,
  "Notifications"
 ],
 [
  "15_Profile",
  "/student-design-preview/profile",
  1227,
  1267,
  "My profile"
 ],
 [
  "16_Preferences",
  "/student-design-preview/preferences",
  1400,
  1400,
  "Preferences"
 ],
 [
  "17_Security",
  "/student-design-preview/security",
  1294,
  1334,
  "Account & security"
 ],
 [
  "18_Support",
  "/student-design-preview/support",
  1067,
  974,
  "Help & support"
 ],
 [
  "19_Reschedule",
  "/student-design-preview/reschedule",
  1200,
  1187,
  "Request a new time"
 ],
 [
  "20_Empty_Learning",
  "/student-design-preview/empty-learning",
  1067,
  947,
  "My courses"
 ],
 [
  "21_Workspace_Menu",
  "/student-design-preview/workspace-menu",
  1200,
  1240,
  "Workspace menu"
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
 for(const [device,width] of [['Desktop',1920],['Mobile',520]])for(const theme of ['Light','Dark']){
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
    try{ready=await evaluate('document.readyState === "complete" && document.querySelector("h1")?.textContent.includes('+JSON.stringify(heading)+') && document.documentElement.dataset.theme === '+JSON.stringify(theme.toLowerCase()));}catch{}
    if(ready)break;
    await sleep(125);
   }
   assert.ok(ready,'Page not ready: '+path+' '+theme);
   await evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))).then(()=>true)');
   const info=await evaluate('({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerWidth,footer:document.querySelector(".student-bottom")?.getBoundingClientRect().top,heading:document.querySelector("h1")?.textContent,background:getComputedStyle(document.querySelector(".student-shell")).backgroundColor})');
   assert.ok(info.width<=width+1,'Horizontal overflow: '+path+' '+device+' '+JSON.stringify(info));
   const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.max(height,info.height),scale:1}});
   const file='SenfOnline_'+'Student'+'_'+device+'_'+theme+'_'+filename+'.png';
   await writeFile(join(output,file),Buffer.from(shot.data,'base64'));
   metrics.push({file,referenceHeight:height,...info});
   console.log(file,info.height);
  }
 }
 await writeFile(join(output,'metrics.json'),JSON.stringify(metrics,null,2));
 assert.equal(metrics.length,targets.length*4);
}finally{
 ws?.close();
 browser.kill();
 await sleep(200);
 await rm(profile,{recursive:true,force:true}).catch(()=>{});
}
