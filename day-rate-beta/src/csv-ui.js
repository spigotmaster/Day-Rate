import {$,today} from './util.js';
import {t as _} from './i18n.js';
import {E,save,setE,status} from './state.js';
import {allTags,tagList,TAG_ALIASES_EN} from './tags.js';
import {renderData} from './data.js';
import {applyPlan,detectDateOrder,guessMapping,parseCsv,plan} from './csvimport.js';

/* Data > Import from CSV: choose a file, check the column mapping, read the preview, then import. Nothing changes until Import.
   Every file value is shown with textContent only. Days already on the device are kept unless "Replace" is chosen, and the whole
   import can be undone with Data > Undo last import (same snapshot as the backup import). */
const S={name:'',parsed:null,map:null,order:'ymd',sure:true,conflict:'keep'};
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
let back=null;
const FIELDS=[['date','csv.col_date',true],['m','csv.col_m',true],['p','csv.col_p',true],['c','csv.col_c',true],['note','csv.col_note',false],['tags','csv.col_tags',false]];
const errText=p=>p.errorKey?_(p.errorKey,p.errorParams&&p.errorParams.what?{what:p.errorParams.what==='date'?_('csv.f_date'):_('dim.l_'+p.errorParams.what)}:p.errorParams):p.error;
const reasonText=x=>x.rk?_(x.rk,x.rp&&x.rp.d?{...x.rp,what:_('dim.l_'+x.rp.d)}:x.rp):x.reason;

function close(){const o=$('#csvimp');o.hidden=true;document.removeEventListener('keydown',onKey,true);S.parsed=null;try{back&&back.focus&&back.focus({preventScroll:true})}catch(e){}}
function onKey(e){
 if($('#csvimp').hidden)return;
 if(e.key==='Escape'){e.preventDefault();close()}
 else if(e.key==='Tab'){
  const f=[...$('#csvimp').querySelectorAll('button,select')].filter(b=>!b.disabled&&b.offsetParent!==null);if(!f.length)return;
  const i=f.indexOf(document.activeElement);
  if(i<0){e.preventDefault();f[e.shiftKey?f.length-1:0].focus();return}
  if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}
 }
}
const labels=()=>Object.fromEntries(allTags().map(x=>[x[0],x[1]]));
const run=()=>plan(S.parsed,S.map,{order:S.order,conflict:S.conflict,today:today(),existing:E,tagLabels:labels(),tagOrder:tagList(Object.keys(labels())),tagAliases:TAG_ALIASES_EN});
const sel=(label,opts,val,fn,id)=>{const l=mk('label','fsel',label),s=document.createElement('select');if(id)s.id=id;opts.forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;s.appendChild(o)});s.value=val;s.onchange=()=>fn(s.value);l.appendChild(s);return l};

function drawPreview(){
 const box=$('#csvPrev'),btn=$('#csvGo');box.replaceChildren();
 const p=run();
 if(p.error){box.appendChild(mk('p','obnote',errText(p)));btn.disabled=true;btn.textContent=_('ui.csvGo');return}
 const c=mk('div','wkcard');
 c.appendChild(mk('h3',null,p.ready.length?_('csv.h_ready',{n:p.ready.length}):_('csv.h_none')));
 const add=t=>c.appendChild(mk('p',null,t));
 if(p.ready.length){add(_('csv.ready_line',{n:p.newCount,rep:p.replaceCount?_('csv.rep',{n:p.replaceCount}):'',a:p.first,b:p.last}))}
 if(p.keptCount)add(_('csv.kept',{n:p.keptCount}));
 if(p.dupes)add(_('csv.dupes',{n:p.dupes}));
 if(p.unknownTags.length)add(_('csv.unk',{list:p.unknownTags.join(', ')}));
 p.ready.slice(0,5).forEach(r=>c.appendChild(mk('div','csvrow',r.date+' \u00b7 '+_('rv.sr3',{m:r.m,p:r.p,c:r.c})+(r.note?' \u00b7 '+r.note.slice(0,40):''))));
 if(p.ready.length>5)add(_('csv.more',{n:p.ready.length-5}));
 if(p.skipped.length){
  const d=mk('details','fcw');d.appendChild(mk('summary',null,_('csv.skipped',{n:p.skipped.length})));
  p.skipped.slice(0,10).forEach(x=>d.appendChild(mk('p',null,_('csv.row',{row:x.row,reason:reasonText(x)}))));
  if(p.skipped.length>10)d.appendChild(mk('p',null,_('csv.more',{n:p.skipped.length-10})));
  c.appendChild(d);
 }
 box.appendChild(c);
 btn.disabled=!p.ready.length;btn.textContent=p.ready.length?_('csv.btn_n',{n:p.ready.length}):_('ui.csvGo');
}
function drawForm(){
 const body=$('#csvBody');body.replaceChildren();
 body.appendChild(mk('p',null,_('csv.rows',{name:S.name,n:S.parsed.rows.length})));
 body.appendChild(mk('p','obnote',_('csv.hint')));
 const cols=[['-1',_('csv.choose')]].concat(S.parsed.headers.map((h,i)=>[String(i),h||_('csv.col_n',{n:i+1})]));
 const opt=[['-1',_('csv.none')]].concat(cols.slice(1));
 FIELDS.forEach(([k,lab,req])=>body.appendChild(sel(_(lab),req?cols:opt,String(S.map[k]),v=>{S.map[k]=+v;drawPreview()})));
 body.appendChild(sel(_('csv.f_fmt'),[['ymd',_('csv.fmt_ymd')],['dmy',_('csv.fmt_dmy')],['mdy',_('csv.fmt_mdy')]],S.order,v=>{S.order=v;drawPreview()},'csvOrder'));
 if(!S.sure)body.appendChild(mk('p','obnote',_('csv.amb')));
 body.appendChild(sel(_('csv.f_conf'),[['keep',_('csv.c_keep')],['replace',_('csv.c_replace')]],S.conflict,v=>{S.conflict=v;drawPreview()},'csvConf'));
 const pv=mk('div');pv.id='csvPrev';body.appendChild(pv);
 drawPreview();
}
async function load(f){
 if(!f)return;
 if(status.demo)return alert(_('data.demo_first'));
 if(status.readOnly)return alert(_('csv.a_newer'));
 if(f.size>5e6)return alert(_('csv.a_big'));
 let t;try{t=await f.text()}catch(e){return alert(_('csv.a_read'))}
 const p=parseCsv(t);
 if(p.error)return alert(errText(p)+' '+_('csv.nothing'));
 const map=guessMapping(p.headers),d=detectDateOrder(map.date>=0?p.rows.map(r=>r[map.date]):[]);
 Object.assign(S,{name:f.name,parsed:p,map,order:d.order,sure:d.sure,conflict:'keep'});
 back=document.activeElement;$('#csvimp').hidden=false;document.addEventListener('keydown',onKey,true);
 drawForm();$('#csvT').focus({preventScroll:true});
}
$('#csvOpen').onclick=()=>$('#csvFile').click();
$('#csvFile').onchange=e=>{const f=e.target.files[0];e.target.value='';load(f)};
$('#csvCancel').onclick=close;$('#csvX').onclick=close;
$('#csvGo').onclick=()=>{
 if(status.demo||status.readOnly||!S.parsed)return;
 const p=run();if(p.error||!p.ready.length)return;
 if(p.replaceCount&&!confirm(_('csv.q_replace',{n:p.replaceCount})))return;
 let snap=true;try{localStorage.setItem('dayrate:snap',JSON.stringify(E))}catch(e){snap=false}
 if(!snap&&!confirm(_('csv.q_snap')))return;
 setE(applyPlan(E,p.ready,Date.now()));save();close();renderData();
 alert(_('csv.done',{n:p.ready.length,new:p.newCount,rep:p.replaceCount?_('csv.done_rep',{n:p.replaceCount}):''}));
};
