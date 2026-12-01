import {$,rolloverHour,setRollover,today} from './util.js';
import {t as _,setLang,resolve,applyStatic,LANG_NAMES} from './i18n.js';
import {META,label,saveMeta,setAccent,status} from './state.js';
import {timeChanged} from './notify.js';
import {PALETTES,ROLLOVERS,TEXTS,THEMES,WEEK_STARTS,cleanSettings} from './appearance.js';

/* Data > Settings: theme, text size, accent colour, week start and the hour the day changes. Choices live in META (theme, text, accent,
   weekStart, rollover), are checked by cleanSettings on every read, and are deliberately not part of backups (they belong to this phone). */
const COLOURS={light:'#f6f4fb',dark:'#12101f',contrast:'#000000'};
let metaOrig=null,applied=cleanSettings(null);
const TH={auto:'set.th_auto',light:'set.th_light',dark:'set.th_dark',contrast:'set.th_contrast'},TX={normal:'set.tx_normal',large:'set.tx_large',larger:'set.tx_larger'},AC={dusk:'set.ac_dusk',ocean:'set.ac_ocean',forest:'set.ac_forest',berry:'set.ac_berry',grey:'set.ac_grey'},WK={0:'wk.mon',6:'wk.sun',5:'wk.sat'};
const rollLabel=h=>h===0?_('set.r0'):_('set.rh',{h});
function applyLang(l){const L=resolve(l,navigator.language);setLang(L,navigator.language);document.documentElement.lang=L;applyStatic()}
/* the language is applied as soon as this file loads, from the small copy kept for the theme, so nothing flashes in the wrong language */
try{applyLang(JSON.parse(localStorage.getItem('dayrate:ui')||'{}').lang)}catch(e){}
const el=document.documentElement;
export function applySettings(){
 const s=cleanSettings(META);applied=s;applyLang(s.lang);
 if(s.theme==='auto')el.removeAttribute('data-theme');else el.setAttribute('data-theme',s.theme);
 if(s.text==='normal')el.removeAttribute('data-text');else el.setAttribute('data-text',s.text);
 setAccent(PALETTES[s.accent].stops);setRollover(s.rollover);
 const ms=[...document.querySelectorAll('meta[name="theme-color"]')];
 if(!metaOrig)metaOrig=ms.map(m=>m.getAttribute('content'));
 ms.forEach((m,i)=>m.setAttribute('content',s.theme==='auto'?metaOrig[i]:COLOURS[s.theme]));
 try{localStorage.setItem('dayrate:ui',JSON.stringify({theme:s.theme,text:s.text,lang:s.lang}))}catch(e){}
}
const fill=(id,list)=>{const s=$('#'+id);s.replaceChildren();list.forEach(([v,t])=>s.add(new Option(t,String(v))))};
const sw=a=>'linear-gradient(90deg,'+a.map(x=>'rgb('+x[1]+') '+Math.round(x[0]*100)+'%').join(',')+')';
export function renderSettings(){
 const dm=status.demo,s=dm?applied:cleanSettings(META);
 fill('setTheme',THEMES.map(([v])=>[v,_(TH[v])]));fill('setText',TEXTS.map(([v])=>[v,_(TX[v])]));fill('setAccent',Object.keys(PALETTES).map(k=>[k,_(AC[k])]));fill('setWeek',WEEK_STARTS.map(([v])=>[v,_(WK[v])]));fill('setRoll',ROLLOVERS.map(([v])=>[v,rollLabel(v)]));fill('setLang',[['auto',_('set.lang_auto')],...LANG_NAMES]);
 $('#setLang').value=s.lang;
 $('#setTheme').value=s.theme;$('#setText').value=s.text;$('#setAccent').value=s.accent;$('#setWeek').value=String(s.weekStart);$('#setRoll').value=String(s.rollover);
 $('#setSwatch').style.background=sw(PALETTES[s.accent].stops);
 ['setTheme','setText','setAccent','setWeek','setRoll','setLang'].forEach(id=>{$('#'+id).disabled=dm});
 $('#setNote').textContent=dm?_('set.demo')
  :_('set.note',{time:s.rollover===0?_('set.r0_l'):rollLabel(s.rollover),date:label(today())});
}
function set(key,val,after){
 if(status.demo)return;
 META[key]=val;saveMeta();applySettings();renderSettings();if(after)after();
}
$('#setLang').onchange=e=>set('lang',e.target.value,()=>document.dispatchEvent(new CustomEvent('dayrate:lang')));
$('#setTheme').onchange=e=>set('theme',e.target.value);
$('#setText').onchange=e=>set('text',e.target.value);
$('#setAccent').onchange=e=>set('accent',e.target.value);
$('#setWeek').onchange=e=>set('weekStart',+e.target.value);
$('#setRoll').onchange=e=>set('rollover',+e.target.value,()=>{if(rolloverHour()!==undefined)timeChanged(true)});
