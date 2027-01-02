// Capture actual browser screenshots of the 13 approved public layouts in both themes.
// Start the web development server first; the three preview routes are dev-only.
// Chrome/Chromium must be installed. No browser automation dependency is needed.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const origin=process.env.SENF_VISUAL_ORIGIN||'http://127.0.0.1:3000';
const chrome=process.env.CHROME_PATH||'google-chrome';
const output=process.env.SENF_VISUAL_OUTPUT||'public-design-screenshots';
const profile=await mkdtemp(join(tmpdir(),'senf-chrome-'));
const browser=spawn(chrome,['--headless','--disable-gpu','--hide-scrollbars','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
let spawnError;
browser.once('error',e=>{spawnError=e;});
const core=process.env.SENF_VISUAL_CORE==='1';
const authDesign=process.env.SENF_VISUAL_AUTH==='1';
const informationTargets=[
 ['01_About_Us','/about-us',1720,1974,'Learning without'],
 ['02_Contact_Us','/contact-us',1494,1727,'Contact us'],
 ['03_Contact_Sent','/contact-sent',1094,1080,'Message sent'],
 ['04_Help_Center','/help-center',1640,2314,'How can we help?'],
 ['05_Help_Article','/help-center/join-a-live-class',1534,1627,'Join a live class'],
 ['06_FAQ','/faq',1667,2107,'Frequently asked questions'],
 ['07_Privacy_Policy','/privacy-policy',1800,2040,'Privacy policy'],
 ['08_Terms_of_Service','/terms-of-service',1800,2040,'Terms of service'],
 ['09_Community_Guidelines','/community-guidelines',1800,2040,'Community guidelines'],
 ['10_Cancellation_Refunds','/cancellation-refunds',1800,2040,'Cancellation & refunds'],
 ['11_Not_Found','/visual-nonexistent-page',1120,1120,'Page not found'],
 ['12_Server_Error','/server-error',1120,1120,'Something went wrong'],
 ['13_Maintenance','/maintenance',1120,1120,'We’ll be back soon']
];
const coreTargets=[
 ['Homepage','/design-preview/home',2534,3820,'Your classroom.'],
 ['Explore_Courses','/design-preview/explore-courses',1834,2634,'Explore live courses'],
 ['Find_Teachers','/design-preview/find-teachers',2000,2394,'Find your teacher'],
 ['Subject_Categories','/design-preview/subjects',1960,2494,'Explore subjects'],
 ['Course_Details','/design-preview/course-group',2056,2659,'English for Beginners'],
 ['Course_Details_Private','/design-preview/course-private',2056,2744,'Personal Mathematics Tutoring'],
 ['Teacher_Profile','/design-preview/teacher-private',1840,2238,'Omar K.'],
 ['Teacher_Profile_Group','/design-preview/teacher-group',1840,2151,'Ahmad R.'],
 ['Become_a_Teacher','/design-preview/become-a-teacher',2827,4040,'Share what you know.'],
 ['Subject_Category_Languages','/design-preview/languages',1627,2050,'Languages'],
];
const authTargets=[
 ['01_Sign_In','sign-in','Welcome back'],['02_Student_Registration','student-registration','Create an account'],['03_Teacher_Registration','teacher-registration','Create an account'],
 ['04_Verify_Email','verify-email','Verify your email'],['05_Forgot_Password','forgot-password','Forgot your password?'],['06_Recovery_Code','recovery-code','Enter recovery code'],
 ['07_Reset_Password','reset-password','Create a new password'],['08_Guardian_Path','guardian','Parent or guardian required'],
 ['09_Teacher_Profile','profile','Teaching profile'],['10_Teacher_Background','background','Teaching background'],['11_Review_Application','review','Review application'],
 ['12_Pending_Approval','pending','Application submitted'],['13_Changes_Requested','changes','Changes requested'],['14_Approved','approved','You’re approved!'],['15_Not_Approved','rejected','Application not approved']
].map(([name,screen,heading])=>[name,'/auth-design-preview/'+screen,1200,1200,heading]);
const targets=authDesign?authTargets:core?coreTargets:informationTargets;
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
   const info=await evaluate('({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerWidth,footer:document.querySelector(".pub-footer,.auth-footer")?.getBoundingClientRect().top,heading:document.querySelector("h1")?.textContent,background:getComputedStyle(document.querySelector(".pub-shell,.auth-shell")).backgroundColor})');
   assert.ok(info.width<=width+1,'Horizontal overflow: '+path+' '+device+' '+JSON.stringify(info));
   const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.max(height,info.height),scale:1}});
   const file='SenfOnline_'+(authDesign?'Authentication':'Public')+'_'+device+'_'+theme+'_'+filename+'.png';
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
