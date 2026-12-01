import {$,rolloverHour} from './util.js';
import {t as _} from './i18n.js';
import {META,errorLog,saveMeta,status} from './state.js';
import {PUSH} from './config.js';

/* Real notifications: the browser's push service wakes the service worker at the chosen time (see sw.js). The reminder server
   (server/) is told only: the push address, the reminder time, the time zone, and which days were already rated. */
const isiOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export const configured=()=>!!(PUSH.url&&PUSH.key);
export function support(){
 if(!configured())return {ok:false,why:'unconfigured'};
 if(isiOS&&!standalone())return {ok:false,why:'ios-install'};
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return {ok:false,why:'unsupported'};
 return {ok:true,why:''};
}
const tz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch(e){return 'UTC'}};
const weeklyOn=()=>!!(META.notify&&META.notify.weekly);
const timeVal=()=>($('#rtime')&&$('#rtime').value)||META.remind||'20:00';
function keyBytes(){
 const s=PUSH.key.replace(/-/g,'+').replace(/_/g,'/'),b=atob(s+'='.repeat((4-s.length%4)%4)),a=new Uint8Array(b.length);
 for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;
}
async function post(path,body){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
 try{
  const r=await fetch(PUSH.url+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:c.signal});
  if(!r.ok)throw new Error('server '+r.status);
 }finally{clearTimeout(t)}
}
function sameKey(sub){
 try{
  const k=sub.options&&sub.options.applicationServerKey;if(!k)return true;
  const a=new Uint8Array(k),b=keyBytes();return a.length===b.length&&a.every((v,i)=>v===b[i]);
 }catch(e){return true}
}
async function registration(){
 return Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(new Error('service worker not ready')),6000))]);
}
/* Notification.permission is the simple answer, but the Permissions API is more reliable where both exist, so ask it and remember the result. */
let perm='Notification' in window?Notification.permission:'default';
async function syncPerm(){
 try{const q=await navigator.permissions.query({name:'notifications'});perm={granted:'granted',denied:'denied',prompt:'default'}[q.state]||perm;q.onchange=()=>{syncPerm().then(renderNotify)}}catch(e){}
 return perm;
}
let msg='',msgT=0;
function say(t,ms){msg=t;clearTimeout(msgT);if(ms)msgT=setTimeout(()=>{msg='';renderNotify()},ms);renderNotify()}

export async function enable(){
 if(status.demo)return;
 const sp=support();if(!sp.ok)return renderNotify();
 try{
  const res=await Notification.requestPermission();            // first await, so it still counts as the tap
  await syncPerm();
  if(res!=='granted'&&perm!=='granted')return say(res==='denied'||perm==='denied'?'denied':_('ntf.not_allowed'),6000);
  const reg=await registration();
  let sub=await reg.pushManager.getSubscription();
  /* a subscription made with a different key (config.js changed) can never receive our pushes: replace it */
  if(sub&&!sameKey(sub)){try{await sub.unsubscribe()}catch(e){}sub=null}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes()});
  await post('/subscribe',{endpoint:sub.endpoint,time:timeVal(),tz:tz(),weekly:weeklyOn(),rollover:rolloverHour()});
  META.notify={on:true,since:Date.now(),weekly:weeklyOn()};saveMeta();say('',0);
 }catch(e){errorLog.add('notify',e,'enable');say(_('ntf.err_on'),8000)}
}
export async function disable(){
 try{
  const reg=await registration(),sub=await reg.pushManager.getSubscription();
  if(sub){try{await post('/unsubscribe',{endpoint:sub.endpoint})}catch(e){errorLog.add('notify',e,'unsubscribe')}await sub.unsubscribe()}
 }catch(e){errorLog.add('notify',e,'disable')}
 META.notify={on:false};saveMeta();say('',0);
}
/* Sunday weekly grade: the server only learns this on/off flag. The grade itself is worked out on the phone. */
export async function setWeekly(on){
 if(status.demo||!(META.notify&&META.notify.on))return;
 META.notify.weekly=!!on;saveMeta();
 try{
  const sub=await (await registration()).pushManager.getSubscription();
  if(sub)await post('/subscribe',{endpoint:sub.endpoint,time:timeVal(),tz:tz(),weekly:!!on,rollover:rolloverHour()});
  say(_(on?'ntf.weekly_on':'ntf.weekly_off'),3000);
 }catch(e){errorLog.add('notify',e,'weekly');say(_('ntf.err_weekly'),6000)}
}
export async function timeChanged(quiet){
 if(!(META.notify&&META.notify.on)||status.demo)return;
 try{
  const sub=await (await registration()).pushManager.getSubscription();
  if(!sub)return renderNotify();
  await post('/subscribe',{endpoint:sub.endpoint,time:timeVal(),tz:tz(),weekly:weeklyOn(),rollover:rolloverHour()});if(!quiet)say(_('ntf.time_updated'),3000);
 }catch(e){errorLog.add('notify',e,'time');say(_('ntf.err_time'),6000)}
}
/* Tell the server today is already rated so no reminder goes out. Fire and forget; the reminder just arrives if this fails. */
export async function skipToday(date){
 if(!(META.notify&&META.notify.on)||status.demo||!configured())return;
 try{
  const sub=await (await registration()).pushManager.getSubscription();
  if(sub)await post('/skip',{endpoint:sub.endpoint,date});
 }catch(e){errorLog.add('notify',e,'skip')}
}
/* On every launch: keep the server's copy fresh (time zone changes with travel) and notice if this phone lost its permission. */
export async function refresh(){
 if(!(META.notify&&META.notify.on)||status.demo||!support().ok)return;
 try{
  const sub=await (await registration()).pushManager.getSubscription();
  await syncPerm();
  if(sub&&!sameKey(sub)){META.notify={on:true,lost:true,weekly:weeklyOn()};saveMeta();return renderNotify()}
  if(!sub||perm!=='granted'){META.notify={on:true,lost:true,weekly:weeklyOn()};saveMeta();return renderNotify()}
  if(META.notify.lost){META.notify={on:true,since:META.notify.since,weekly:weeklyOn()};saveMeta()}
  await post('/subscribe',{endpoint:sub.endpoint,time:META.remind||'20:00',tz:tz(),weekly:weeklyOn(),rollover:rolloverHour()});
 }catch(e){errorLog.add('notify',e,'refresh')}
}
export async function testNow(){
 if(status.demo)return;
 try{
  await syncPerm();
  if(perm!=='granted'&&(await Notification.requestPermission())!=='granted'&&(await syncPerm())!=='granted')return say('denied');
  const reg=await registration();
  await reg.showNotification('Day Rate',{body:_('ntf.test_body'),tag:'dayrate-test',icon:'icon-192.png',badge:'icon-192.png',data:{url:'./#rate'}});
  say(_('ntf.test_sent'),7000);
 }catch(e){errorLog.add('notify',e,'test');say(_('ntf.err_test'),6000)}
}

export function renderNotify(){
 const st=$('#nStatus');if(!st)return;
 const sp=support(),on=!!(META.notify&&META.notify.on),btn=$('#nOn'),test=$('#nTest'),fine=$('#nFine'),dm=status.demo;
 let text='',showBtn=sp.ok;
 if(sp.why==='unconfigured')text=_('ntf.unconfigured');
 else if(sp.why==='ios-install')text=_('ntf.ios');
 else if(sp.why==='unsupported')text=_('ntf.unsupported');
 else if(msg==='denied'||(perm==='denied'&&!on))text=_('ntf.blocked');
 else if(on&&META.notify.lost)text=_('ntf.lost');
 else if(on)text=_('ntf.on',{time:timeVal()});
 else text=_('ntf.off');
 if(msg&&msg!=='denied')text=msg;
 st.textContent=dm?_('ntf.demo'):text.trim();
 const lost=on&&META.notify.lost;
 btn.hidden=!showBtn;btn.textContent=on&&!lost?_('ntf.btn_off'):_('ui.nOn');btn.disabled=dm;
 test.hidden=!(sp.ok&&on&&!lost);test.disabled=dm;
 const wk=$('#nWeeklyRow'),wc=$('#nWeekly');if(wk){wk.hidden=!(sp.ok&&on&&!lost);wc.checked=weeklyOn();wc.disabled=dm}
 fine.textContent=sp.ok?_(on&&!lost?'ntf.fine_on':'ntf.fine_off'):'';
}
$('#nOn').onclick=()=>{const on=!!(META.notify&&META.notify.on&&!META.notify.lost);return on?disable():enable()};
$('#nTest').onclick=testNow;
if($('#nWeekly'))$('#nWeekly').onchange=e=>setWeekly(e.target.checked);
syncPerm().then(renderNotify);
