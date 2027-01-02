// Capture actual browser screenshots of the 33 approved teacher layouts in both themes.
// Start the web development server first; preview routes are dev-only.
// Chrome/Chromium must be installed. No browser automation dependency is needed.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const origin=process.env.SENF_VISUAL_ORIGIN||'http://127.0.0.1:3000';
const chrome=process.env.CHROME_PATH||'google-chrome';
const output=process.env.SENF_VISUAL_OUTPUT||'teacher-design-screenshots';
const profile=await mkdtemp(join(tmpdir(),'senf-chrome-'));
const browser=spawn(chrome,['--headless','--disable-gpu','--hide-scrollbars','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
let spawnError;
browser.once('error',e=>{spawnError=e;});
const targets=[
 [
  "01_Dashboard",
  "/teacher-design-preview/dashboard",
  1400,
  2200,
  "Welcome back, Ahmad!"
 ],
 [
  "02_Courses",
  "/teacher-design-preview/courses",
  1334,
  1600,
  "Live group courses"
 ],
 [
  "03_Course_Setup",
  "/teacher-design-preview/course-setup",
  1374,
  1467,
  "Course basics"
 ],
 [
  "04_Course_Schedule",
  "/teacher-design-preview/course-schedule",
  1454,
  1667,
  "Course schedule"
 ],
 [
  "05_Course_Pricing",
  "/teacher-design-preview/course-pricing",
  1400,
  1440,
  "Pricing & capacity"
 ],
 [
  "06_Course_Review",
  "/teacher-design-preview/course-review",
  1334,
  1440,
  "Review and publish"
 ],
 [
  "07_Course_Detail",
  "/teacher-design-preview/course-detail",
  1227,
  1320,
  "English for Beginners"
 ],
 [
  "08_Private_Lessons",
  "/teacher-design-preview/private-lessons",
  1254,
  1334,
  "Private lessons"
 ],
 [
  "09_Private_Service",
  "/teacher-design-preview/private-service",
  1440,
  1574,
  "Edit private lesson"
 ],
 [
  "10_Booking_Detail",
  "/teacher-design-preview/booking-detail",
  1200,
  1174,
  "Booking details"
 ],
 [
  "11_Reschedule_Request",
  "/teacher-design-preview/reschedule-request",
  1307,
  1254,
  "Reschedule request"
 ],
 [
  "12_Availability",
  "/teacher-design-preview/availability",
  1480,
  1667,
  "Weekly availability"
 ],
 [
  "13_Calendar",
  "/teacher-design-preview/calendar",
  1200,
  1347,
  "Teaching calendar"
 ],
 [
  "14_Students",
  "/teacher-design-preview/students",
  1214,
  1254,
  "Students"
 ],
 [
  "15_Student_Detail",
  "/teacher-design-preview/student-detail",
  1160,
  1094,
  "Student details"
 ],
 [
  "16_Attendance",
  "/teacher-design-preview/attendance",
  1187,
  1134,
  "Session attendance"
 ],
 [
  "17_Recordings",
  "/teacher-design-preview/recordings",
  1200,
  1160,
  "Session recordings"
 ],
 [
  "18_Recording_Share",
  "/teacher-design-preview/recording-share",
  1414,
  1294,
  "Review & share recording"
 ],
 [
  "19_Messages",
  "/teacher-design-preview/messages",
  1200,
  987,
  "Messages"
 ],
 [
  "20_Conversation",
  "/teacher-design-preview/conversation",
  1200,
  1200,
  "Conversation"
 ],
 [
  "21_Earnings",
  "/teacher-design-preview/earnings",
  1494,
  1534,
  "Earnings overview"
 ],
 [
  "22_Transaction_Detail",
  "/teacher-design-preview/transaction-detail",
  1160,
  1107,
  "Transaction breakdown"
 ],
 [
  "23_Payouts",
  "/teacher-design-preview/payouts",
  1147,
  1134,
  "Payouts & withdrawals"
 ],
 [
  "24_Notifications",
  "/teacher-design-preview/notifications",
  1200,
  1160,
  "Notifications"
 ],
 [
  "25_Teacher_Profile",
  "/teacher-design-preview/teacher-profile",
  1467,
  1627,
  "Teacher profile"
 ],
 [
  "26_Preferences",
  "/teacher-design-preview/preferences",
  1400,
  1494,
  "Preferences"
 ],
 [
  "27_Security",
  "/teacher-design-preview/security",
  1387,
  1360,
  "Account & security"
 ],
 [
  "28_Support",
  "/teacher-design-preview/support",
  1134,
  1000,
  "Help & support"
 ],
 [
  "29_Approval_Required",
  "/teacher-design-preview/approval-required",
  1107,
  1134,
  "Teacher approval required"
 ],
 [
  "30_Workspace_Menu",
  "/teacher-design-preview/workspace-menu",
  1254,
  1334,
  "Workspace menu"
 ],
 [
  "31_Empty_Courses",
  "/teacher-design-preview/empty-courses",
  1107,
  1014,
  "Live group courses"
 ],
 [
  "32_Teaching_Analytics",
  "/teacher-design-preview/teaching-analytics",
  1334,
  1427,
  "Teaching analytics"
 ],
 [
  "33_Recording_Blocked",
  "/teacher-design-preview/recording-blocked",
  1134,
  1174,
  "Recording consent incomplete"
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
    try{ready=await evaluate('document.readyState === "complete" && document.querySelector("h1")?.textContent.includes('+JSON.stringify(heading)+') && document.documentElement.dataset.theme === '+JSON.stringify(theme.toLowerCase()));}catch{}
    if(ready)break;
    await sleep(125);
   }
   assert.ok(ready,'Page not ready: '+path+' '+theme);
   await evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))).then(()=>true)');
   const info=await evaluate('({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerWidth,footer:document.querySelector(".student-bottom")?.getBoundingClientRect().top,heading:document.querySelector("h1")?.textContent,background:getComputedStyle(document.querySelector(".student-shell")).backgroundColor})');
   assert.ok(info.width<=width+1,'Horizontal overflow: '+path+' '+device+' '+JSON.stringify(info));
   const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.max(height,info.height),scale:1}});
   const file='SenfOnline_'+'Teacher'+'_'+device+'_'+theme+'_'+filename+'.png';
   await writeFile(join(output,file),Buffer.from(shot.data,'base64'));
   metrics.push({file,referenceHeight:height,...info});
   console.log(file,info.height);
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
