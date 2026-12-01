import {$,today} from './util.js';
import {t as _} from './i18n.js';
import {E,H,META,buzz,paint,reduce,save,saveMeta,status,tOf,tick} from './state.js';
import {show} from './nav.js';
import {showResult} from './result.js';
import {home,milestone,setPendingMile} from './history.js';
import {celebrate} from './celebrate.js';
import {skipToday} from './notify.js';
import {achSync} from './ach-ui.js';
import {TAGLBL,TAGS,addCustomTag,allTags,tagList,MAX_LEN,customTags,MAX_CUSTOM} from './tags.js';
export {TAGLBL,TAGS,tagList};

/* rating flow */
export const DIM=[
 {k:'m',q:'rate.q_m',d:'rate.d_m'},
 {k:'p',q:'rate.q_p',d:'rate.d_p'},
 {k:'c',q:'rate.q_c',d:'rate.d_c'}
];
export let step=0,vals=[5,5,5],target=null,down=false,startY=0,startV=5,lastY=0,holdT=0,raf=0;
export const C=289;
export function startRate(date){target=date;const e=E[date];vals=e?[e.m,e.p,e.c]:[5,5,5];step=0;renderStep();show('rate')}
export function renderStep(){
 const d=DIM[step];
 $('#q').textContent=_(d.q);$('#def').textContent=_(d.d);
 $('#back').textContent=step?_('rate.btn_back'):_('rate.btn_cancel');
 [...$('#dots').children].forEach((x,i)=>x.classList.toggle('on',i<=step));
 $('#ringc').style.strokeDashoffset=C;
 renderNum();
}
export function renderNum(){
 const v=vals[step];
 $('#num').textContent=v;
 $('#num').setAttribute('aria-valuenow',v);
 $('#num').setAttribute('aria-valuetext',DIM[step].k==='m'?_('rate.vt_m',{v}):DIM[step].k==='p'?_('rate.vt_p',{v}):_('rate.vt_c',{v}));
 paint($('#st'),(v-1)/9);
}
export function setVal(v){v=Math.max(1,Math.min(10,v));if(v!==vals[step]){vals[step]=v;tick();renderNum()}}
export function loop(t){
 if(!down)return;
 const p=Math.min(1,(t-holdT)/600);
 $('#ringc').style.strokeDashoffset=C*(1-p);
 if(p>=1){down=false;lock();return}
 raf=requestAnimationFrame(loop);
}
export const st=$('#st');
st.addEventListener('pointerdown',e=>{
 if(e.target.closest('button'))return;
 down=true;startY=lastY=e.clientY;startV=vals[step];holdT=performance.now();
 try{st.setPointerCapture(e.pointerId)}catch(x){}
 cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
});
st.addEventListener('pointermove',e=>{
 if(!down)return;
 setVal(Math.round(startV+(startY-e.clientY)/(innerHeight*.08)));
 if(Math.abs(e.clientY-lastY)>3){lastY=e.clientY;holdT=performance.now();$('#ringc').style.strokeDashoffset=C}
});
['pointerup','pointercancel'].forEach(ev=>st.addEventListener(ev,()=>{down=false;$('#ringc').style.strokeDashoffset=C}));
$('#minus').onclick=()=>setVal(vals[step]-1);
$('#plus').onclick=()=>setVal(vals[step]+1);
$('#lock').onclick=()=>lock();
$('#num').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowRight'){e.preventDefault();setVal(vals[step]+1)}if(e.key==='ArrowDown'||e.key==='ArrowLeft'){e.preventDefault();setVal(vals[step]-1)}});
$('#back').onclick=()=>{if(step>0){step--;renderStep()}else home()};
export function renderTags(date,box){
 box=box||$('#tags');box.innerHTML='';
 const l=document.createElement('div');l.className='lbl';l.textContent=date===today()?_('rate.tags_today'):_('rate.tags_day');box.appendChild(l);
 for(const [id,name] of allTags()){
  const b=document.createElement('button'),set=on=>{b.setAttribute('aria-pressed',on);b.textContent=(on?'\u2713 ':'')+name};
  b.type='button';set((E[date].tags||[]).includes(id));
  b.onclick=()=>{const cur=E[date].tags||[],nx=tagList(cur.includes(id)?cur.filter(x=>x!==id):cur.concat(id));if(nx.length)E[date].tags=nx;else delete E[date].tags;save();set(nx.includes(id));buzz(1)};
  box.appendChild(b);
 }
 const add=document.createElement('button');add.type='button';add.textContent=_('rate.own_btn');add.setAttribute('aria-label',_('rate.own_aria'));
 add.onclick=()=>ownTag(date,box,add);box.appendChild(add);
}
/* inline "add your own tag": a small field in place of the button. Adds the tag and switches it on for this day. */
function ownTag(date,box,btn){
 const row=document.createElement('form'),inp=document.createElement('input'),go=document.createElement('button'),no=document.createElement('button'),msg=document.createElement('div');
 row.className='ownrow';inp.type='text';inp.maxLength=MAX_LEN;inp.placeholder=_('rate.own_ph');inp.setAttribute('aria-label',_('rate.own_name_aria'));inp.autocomplete='off';
 go.type='submit';go.textContent=_('rate.own_add');no.type='button';no.textContent=_('rate.own_cancel');msg.className='ownmsg';msg.setAttribute('role','status');
 if(customTags().length>=MAX_CUSTOM){msg.textContent=_('tag.max_data',{n:MAX_CUSTOM});row.replaceChildren(msg,no)}
 else row.append(inp,go,no,msg);
 no.onclick=()=>{row.replaceWith(btn);btn.focus()};
 row.onsubmit=ev=>{
  ev.preventDefault();
  const r=addCustomTag(inp.value);
  if(r.err){msg.textContent=r.err;inp.focus();return}
  const cur=E[date].tags||[];E[date].tags=tagList(cur.concat(r.id));save();buzz(1);
  renderTags(date,box);
 };
 btn.replaceWith(row);if(inp.isConnected)inp.focus();
}
export function lock(){
 down=false;
 if(!reduce)st.animate([{transform:'scale(1)'},{transform:'scale(1.03)'},{transform:'scale(1)'}],{duration:400,easing:'ease-in-out'});
 if(step<2){buzz(1);step++;renderStep();return}
 const old=E[target]||{},isNew=!E[target];
 const e={m:vals[0],p:vals[1],c:vals[2],note:old.note||'',created:old.created||Date.now(),updated:Date.now()};
 if(old.tags&&old.tags.length)e.tags=old.tags.slice();
 E[target]=e;save();
 if(isNew){const m=milestone(Object.keys(E).length);if(m){META.mile=m;saveMeta();setPendingMile(m)}}
 const t=tOf(H(e));buzz(t<.33?1:t<.66?2:3);
 showResult(target);
 if(target===today()&&!status.demo)skipToday(target);
 if(!status.demo)try{const f=achSync();if(f.length)setTimeout(()=>celebrate(f),700)}catch(x){}
}

