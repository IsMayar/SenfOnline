// Capture actual browser screenshots of the 40 approved admin layouts in both themes.
// Start the web development server first; preview routes are dev-only.
// Chrome/Chromium must be installed. No browser automation dependency is needed.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const origin=process.env.SENF_VISUAL_ORIGIN||'http://127.0.0.1:3000';
const chrome=process.env.CHROME_PATH||'google-chrome';
const output=process.env.SENF_VISUAL_OUTPUT||'admin-design-screenshots';
const profile=await mkdtemp(join(tmpdir(),'senf-chrome-'));
const browser=spawn(chrome,['--headless','--disable-gpu','--hide-scrollbars','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
let spawnError;
browser.once('error',e=>{spawnError=e;});
const targets=[
 [
  "01_Dashboard",
  "/admin-design-preview/dashboard",
  1414,
  2280,
  "Platform overview"
 ],
 [
  "02_Analytics",
  "/admin-design-preview/analytics",
  1414,
  1494,
  "Platform analytics"
 ],
 [
  "03_Admin_Sign_In",
  "/admin-design-preview/admin-sign-in",
  1280,
  1120,
  "Administrator sign in"
 ],
 [
  "04_Admin_MFA",
  "/admin-design-preview/admin-mfa",
  1280,
  1040,
  "Verify administrator"
 ],
 [
  "05_Teacher_Applications",
  "/admin-design-preview/teacher-applications",
  1360,
  1347,
  "Teacher applications"
 ],
 [
  "06_Application_Review",
  "/admin-design-preview/application-review",
  1494,
  1680,
  "Review teacher application"
 ],
 [
  "07_Approve_Teacher",
  "/admin-design-preview/approve-teacher",
  1347,
  1134,
  "Confirm teacher approval"
 ],
 [
  "08_Request_Changes",
  "/admin-design-preview/request-changes",
  1387,
  1427,
  "Request changes or reject"
 ],
 [
  "09_Users",
  "/admin-design-preview/users",
  1347,
  1334,
  "User management"
 ],
 [
  "10_Student_Detail",
  "/admin-design-preview/student-detail",
  1347,
  1360,
  "Student account"
 ],
 [
  "11_Teacher_Detail",
  "/admin-design-preview/teacher-detail",
  1347,
  1360,
  "Teacher account"
 ],
 [
  "12_Restrict_Account",
  "/admin-design-preview/restrict-account",
  1347,
  1307,
  "Restrict account access"
 ],
 [
  "13_Live_Courses",
  "/admin-design-preview/live-courses",
  1347,
  1334,
  "Live course management"
 ],
 [
  "14_Course_Detail",
  "/admin-design-preview/course-detail",
  1347,
  1360,
  "Course moderation"
 ],
 [
  "15_Categories",
  "/admin-design-preview/categories",
  1347,
  1414,
  "Education categories"
 ],
 [
  "16_Category_Edit",
  "/admin-design-preview/category-edit",
  1414,
  1614,
  "Edit category"
 ],
 [
  "17_Live_Sessions",
  "/admin-design-preview/live-sessions",
  1347,
  1334,
  "Live session management"
 ],
 [
  "18_Session_Detail",
  "/admin-design-preview/session-detail",
  1347,
  1334,
  "Live session details"
 ],
 [
  "19_Recordings",
  "/admin-design-preview/recordings",
  1347,
  1334,
  "Recording management"
 ],
 [
  "20_Recording_Detail",
  "/admin-design-preview/recording-detail",
  1347,
  1374,
  "Recording consent review"
 ],
 [
  "21_Transactions",
  "/admin-design-preview/transactions",
  1360,
  1480,
  "Transactions"
 ],
 [
  "22_Transaction_Detail",
  "/admin-design-preview/transaction-detail",
  1347,
  1187,
  "Transaction details"
 ],
 [
  "23_Commissions",
  "/admin-design-preview/commissions",
  1347,
  1374,
  "Platform commissions"
 ],
 [
  "24_Payouts",
  "/admin-design-preview/payouts",
  1360,
  1400,
  "Payout management"
 ],
 [
  "25_Payout_Detail",
  "/admin-design-preview/payout-detail",
  1347,
  1120,
  "Teacher payout detail"
 ],
 [
  "26_Refunds_Disputes",
  "/admin-design-preview/refunds-disputes",
  1360,
  1400,
  "Refunds & disputes"
 ],
 [
  "27_Dispute_Detail",
  "/admin-design-preview/dispute-detail",
  1360,
  1387,
  "Refund & dispute case"
 ],
 [
  "28_Safety_Reports",
  "/admin-design-preview/safety-reports",
  1360,
  1400,
  "Safety report queue"
 ],
 [
  "29_Safety_Case",
  "/admin-design-preview/safety-case",
  1467,
  1614,
  "Restricted safety case"
 ],
 [
  "30_Support_Tickets",
  "/admin-design-preview/support-tickets",
  1347,
  1240,
  "Support tickets"
 ],
 [
  "31_Support_Ticket_Detail",
  "/admin-design-preview/support-ticket-detail",
  1360,
  1387,
  "Support ticket"
 ],
 [
  "32_Staff_Access",
  "/admin-design-preview/staff-access",
  1360,
  1440,
  "Staff & access"
 ],
 [
  "33_Invite_Staff",
  "/admin-design-preview/invite-staff",
  1400,
  1494,
  "Invite staff member"
 ],
 [
  "34_Role_Permissions",
  "/admin-design-preview/role-permissions",
  1400,
  1494,
  "Role permissions"
 ],
 [
  "35_Settings",
  "/admin-design-preview/settings",
  1507,
  1774,
  "System settings"
 ],
 [
  "36_Audit_Log",
  "/admin-design-preview/audit-log",
  1360,
  1347,
  "Audit log"
 ],
 [
  "37_Audit_Detail",
  "/admin-design-preview/audit-detail",
  1360,
  1280,
  "Audit event detail"
 ],
 [
  "38_Notifications",
  "/admin-design-preview/notifications",
  1347,
  1240,
  "Admin notifications"
 ],
 [
  "39_Access_Denied",
  "/admin-design-preview/access-denied",
  1347,
  974,
  "Access restricted"
 ],
 [
  "40_Admin_Menu",
  "/admin-design-preview/admin-menu",
  1467,
  1774,
  "Admin menu"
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
   const info=await evaluate('({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerWidth,footer:document.querySelector(".student-bottom")?.getBoundingClientRect().top,heading:document.querySelector("h1")?.textContent,background:getComputedStyle(document.querySelector(".admin-shell,.admin-auth")).backgroundColor})');
   assert.ok(info.width<=width+1,'Horizontal overflow: '+path+' '+device+' '+JSON.stringify(info));
   const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.max(height,info.height),scale:1}});
   const file='SenfOnline_'+'Admin'+'_'+device+'_'+theme+'_'+filename+'.png';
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
