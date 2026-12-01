import {$,parse,today} from './util.js';
import {t as _,loc,num1} from './i18n.js';
import {E,H,META,col,fmt,tOf} from './state.js';
import {TAGLBL as TAGLB,allTags} from './tags.js';
import {w1} from './result.js';
import {mkEl} from './insights-ui.js';
import {ROM} from './ach-ui.js';
import {renderHist,setHistMode,setSel} from './history.js';
import {badge,dayGrade,gpaFrom,grader,gradeChange,spoken} from './grade-ui.js';
import {periodBounds,recap,searchDays,shiftAnchor} from './review.js';

const WD=['wd.0','wd.1','wd.2','wd.3','wd.4','wd.5','wd.6'].map(k=>({toString:()=>_(k)}));
const dimEntry=(k,key)=>{const a=[k];Object.defineProperty(a,1,{get:()=>_(key),enumerable:true});return a};
const DIMS=[dimEntry('m','dim.m'),dimEntry('p','dim.p'),dimEntry('c','dim.c')];
const sdate=k=>parse(k).toLocaleDateString(loc(),{weekday:'short',day:'numeric',month:'short',year:'numeric'});

/* ---------- search ---------- */
const S={text:'',tags:[],dim:'any',band:'any',range:'all',shown:30};
let built=false,timer=0;
function field(text,opts,key,onchange){
 const l=mkEl('label','fsel',text),s=document.createElement('select');
 opts.forEach(o=>{const x=document.createElement('option');x.value=o[0];x.textContent=o[1];s.appendChild(x)});
 s.value=S[key];s.onchange=()=>{S[key]=s.value;S.shown=30;onchange()};l.appendChild(s);return l;
}
function marked(note,words){
 const f=document.createDocumentFragment(),low=note.toLowerCase(),r=[];
 words.forEach(w=>{let i=low.indexOf(w);while(i>=0){r.push([i,i+w.length]);i=low.indexOf(w,i+w.length)}});
 r.sort((a,b)=>a[0]-b[0]);const m=[];
 r.forEach(x=>{const p=m[m.length-1];if(p&&x[0]<=p[1])p[1]=Math.max(p[1],x[1]);else m.push(x.slice())});
 let at=0;m.forEach(([a,b])=>{if(a>at)f.appendChild(document.createTextNode(note.slice(at,a)));f.appendChild(mkEl('mark',null,note.slice(a,b)));at=b});
 if(at<note.length)f.appendChild(document.createTextNode(note.slice(at)));return f;
}
function updateSearch(){
 const words=S.text.toLowerCase().split(/\s+/).filter(Boolean),t=today();
 const keys=searchDays(E,{...S,today:t,labels:TAGLB}),res=$('#srres');
 res.replaceChildren();
 const any=Object.keys(E).length;
 $('#srcount').textContent=!any?_('rv.none_any'):keys.length?_('rv.found',{n:keys.length}):_('rv.none_match');
 keys.slice(0,S.shown).forEach(k=>{
  const e=E[k],b=mkEl('button','srrow'),dg=dayGrade(e);b.type='button';
  b.setAttribute('aria-label',sdate(k)+_('hist.a_score',{s:fmt(H(e))})+(dg?_('hist.a_grade',{g:spoken(dg.l)}):'')+_('rv.open'));
  const h=mkEl('div','sh'),d=mkEl('span',null,sdate(k)),sc=mkEl('span',null,fmt(H(e))+' / 15');
  if(dg)sc.appendChild(badge(dg));
  const dot=mkEl('i','sw');dot.style.background='rgb('+col(tOf(H(e)))+')';d.prepend(dot);h.append(d,sc);b.appendChild(h);
  b.appendChild(mkEl('div','sr3',_('rv.sr3',{m:e.m,p:e.p,c:e.c})+((e.tags||[]).length?' \u00b7 '+e.tags.map(x=>TAGLB[x]||x).join(', '):'')));
  if(e.note){const n=mkEl('div','sn');n.appendChild(marked(e.note,words));b.appendChild(n)}
  b.onclick=()=>{setSel(k);setHistMode('wk');renderHist()};
  res.appendChild(b);
 });
 if(keys.length>S.shown){const m=mkEl('button','btn',_('rv.more'));m.type='button';m.onclick=()=>{S.shown+=30;updateSearch()};res.appendChild(m)}
}
function buildSearch(box){
 box.replaceChildren();
 const q=document.createElement('input');q.type='search';q.id='srq';q.className='noteIn';q.placeholder=_('rv.q');q.autocomplete='off';q.setAttribute('aria-label',_('rv.q'));q.value=S.text;
 q.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{S.text=q.value;S.shown=30;updateSearch()},150)};
 box.appendChild(q);
 const tg=mkEl('div','tags');tg.setAttribute('role','group');tg.setAttribute('aria-label',_('rv.tags_aria'));
 allTags().forEach(([id,name])=>{const b=mkEl('button',null,name);b.type='button';b.setAttribute('aria-pressed',S.tags.includes(id));
  b.onclick=()=>{S.tags=S.tags.includes(id)?S.tags.filter(x=>x!==id):S.tags.concat(id);b.setAttribute('aria-pressed',S.tags.includes(id));S.shown=30;updateSearch()};tg.appendChild(b)});
 box.appendChild(tg);
 const row=mkEl('div','frow');
 row.append(field(_('rv.f_rating'),[['any',_('rv.any')],['high',_('rv.high')],['mid',_('rv.mid')],['low',_('rv.low')]],'band',updateSearch),
  field(_('rv.f_in'),[['any',_('rv.any_cat')],...DIMS],'dim',updateSearch),
  field(_('rv.f_when'),[['all',_('rv.all_time')],['30',_('rv.last30')],['90',_('rv.last90')],['365',_('rv.last_year')]],'range',updateSearch));
 box.appendChild(row);
 const c=mkEl('p','sum');c.id='srcount';c.setAttribute('aria-live','polite');box.appendChild(c);
 const r=mkEl('div');r.id='srres';box.appendChild(r);
}
let builtSig='';
export function renderSearch(){
 const box=$('#srw'),sig=allTags().map(x=>x[0]+':'+x[1]).join('|');
 if(!built||sig!==builtSig){S.tags=S.tags.filter(id=>allTags().some(x=>x[0]===id));buildSearch(box);built=true;builtSig=sig}
 updateSearch();
}

/* ---------- recap ---------- */
const R={kind:'month',anchor:null};
function achIn(a,z){
 try{
  const ev=DayRateAchievements.evaluate(E,today(),{bday:META.bday}),by={};ev.forEach(x=>{by[x.id]=x});
  const out=[];
  Object.entries(META.ach||{}).sort((p,q)=>p[1]<q[1]?-1:1).forEach(([key,d])=>{
   if(d<a||d>z)return;const[id,i]=key.split('#'),x=by[id];if(x)out.push(x.tiers.length>1?x.name+' '+ROM[+i]:x.name);
  });
  return out;
 }catch(e){return []}
}
function title(b){
 const d=parse(b.start);
 return b.kind==='month'?d.toLocaleDateString(loc(),{month:'long',year:'numeric'}):String(d.getFullYear());
}
function monthBars(vals){
 const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');
 s.setAttribute('viewBox','0 0 240 84');s.setAttribute('class','mbars');s.setAttribute('role','img');
 const ok=vals.map((v,i)=>v==null?null:new Date(2000,i,1).toLocaleDateString(loc(),{month:'short'})+' '+w1(v)).filter(Boolean);
 s.setAttribute('aria-label',_('rv.bars_aria',{list:ok.join(', ')||_('rv.nodata')}));
 vals.forEach((v,i)=>{
  const x=i*20+3,r=document.createElementNS(NS,'rect');
  const h=v==null?3:Math.max(3,(v-1)/9*60);r.setAttribute('x',x);r.setAttribute('width',14);r.setAttribute('y',64-h);r.setAttribute('height',h);r.setAttribute('rx',3);
  r.style.fill=v==null?'var(--line)':'rgb('+col((v-1)/9)+')';s.appendChild(r);
  const t=document.createElementNS(NS,'text');t.setAttribute('x',x+7);t.setAttribute('y',78);t.setAttribute('text-anchor','middle');t.style.fontSize='9px';t.style.fill='var(--mut)';
  t.textContent=new Date(2000,i,1).toLocaleDateString(loc(),{month:'narrow'});s.appendChild(t);
 });
 return s;
}
function shareImage(b,r){
 const W=1080,Hh=1350,c=document.createElement('canvas');c.width=W;c.height=Hh;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,W,Hh);g.addColorStop(0,'#2e2a6e');g.addColorStop(.6,'#1f7a8c');g.addColorStop(1,'#e8a23a');x.fillStyle=g;x.fillRect(0,0,W,Hh);
 x.fillStyle='rgba(255,255,255,.08)';x.beginPath();x.arc(W-120,160,260,0,7);x.fill();
 const F='system-ui,-apple-system,"Segoe UI",sans-serif';x.fillStyle='#fff';x.textAlign='left';
 x.font='600 40px '+F;x.globalAlpha=.85;x.fillText('Day Rate',80,120);x.globalAlpha=1;
 x.font='800 110px '+F;x.fillText(title(b),80,330);
 x.font='500 44px '+F;x.globalAlpha=.9;x.fillText(_(b.partial?'res.of_sofar':'res.of',{have:r.n,n:b.span}),80,400);x.globalAlpha=1;
 const ag=gpaFrom(r.gpa);
 if(ag){x.font='700 52px '+F;x.fillText(_('rv.img_grade',{l:ag.letter,g:num1(ag.gpa)}),80,500)}
 DIMS.forEach(([d,nm],i)=>{
  const cx=80+i*320;x.font='800 150px '+F;x.fillText(w1(r.avg[d]),cx,700);
  x.font='600 40px '+F;x.fillText(nm,cx,760);
  if(r.delta){const v=r.delta[d];x.globalAlpha=.85;x.font='500 36px '+F;x.fillText(Math.abs(v)<.3?_('grade.steady'):_(v>0?'rv.img_up':'rv.img_down',{v:w1(Math.abs(v))}),cx,812);x.globalAlpha=1}
 });
 x.font='600 46px '+F;let y=980;
 if(r.best){x.fillText(_('rv.img_best',{d:parse(r.best.k).toLocaleDateString(loc(),{weekday:'long',day:'numeric',month:'long'})}),80,y);y+=74}
 if(r.bestWeekday){x.fillText(_('rv.img_bwd',{d:String(WD[r.bestWeekday.wd])}),80,y);y+=74}
 if(r.longestRun>1){x.fillText(_('rv.img_run',{n:r.longestRun}),80,y)}
 x.globalAlpha=.8;x.font='500 36px '+F;x.fillText(_('rv.img_foot'),80,1270);
 c.toBlob(async blob=>{
  if(!blob)return;const name='day-rate-'+b.anchor+'.png',f=new File([blob],name,{type:'image/png'});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Day Rate '+title(b)});return}}catch(e){if(e&&e.name==='AbortError')return}
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
 },'image/png');
}
export function renderRecap(){
 const box=$('#rcw'),t=today();box.replaceChildren();
 if(!R.anchor)R.anchor=R.kind==='month'?t.slice(0,7):t.slice(0,4);
 const seg=mkEl('div','seg');seg.setAttribute('role','group');seg.setAttribute('aria-label',_('rv.len_aria'));
 [['month',_('ui.month')],['year',_('ui.year')]].forEach(([k,n])=>{const b=mkEl('button',null,n);b.type='button';b.classList.toggle('on',R.kind===k);b.setAttribute('aria-pressed',R.kind===k);
  b.onclick=()=>{R.kind=k;R.anchor=null;renderRecap()};seg.appendChild(b)});
 box.appendChild(seg);
 const b=periodBounds(R.kind,R.anchor,t),first=Object.keys(E).sort()[0];
 const nav=mkEl('div','rcnav'),prev=mkEl('button',null,'\u2039'),next=mkEl('button',null,'\u203a'),h=mkEl('h2',null,title(b));
 prev.type=next.type='button';prev.setAttribute('aria-label',R.kind==='month'?_('cal.prev'):_('rv.prev_year'));next.setAttribute('aria-label',R.kind==='month'?_('cal.next'):_('rv.next_year'));
 const pb=periodBounds(R.kind,shiftAnchor(R.kind,R.anchor,-1),t);prev.disabled=!first||!pb||pb.fullEnd<first;
 next.disabled=!periodBounds(R.kind,shiftAnchor(R.kind,R.anchor,1),t);
 prev.onclick=()=>{R.anchor=shiftAnchor(R.kind,R.anchor,-1);renderRecap()};next.onclick=()=>{R.anchor=shiftAnchor(R.kind,R.anchor,1);renderRecap()};
 nav.append(prev,h,next);box.appendChild(nav);
 const gf=grader()?e=>grader().overall(e):null,r=recap(E,b,gf),need=R.kind==='month'?5:14,card=mkEl('div','wkcard');
 card.appendChild(mkEl('h3',null,_(R.kind==='month'?(b.partial?'rv.t_month_sofar':'rv.t_month'):(b.partial?'rv.t_year_sofar':'rv.t_year'))+' \u00b7 '+_('res.of',{have:r.n,n:b.span})));
 const add=x=>{card.appendChild(mkEl('p',null,x))};
 if(r.n<need){add(_(R.kind==='month'?'rv.need_month':'rv.need_year',{n:need}));box.appendChild(card);return}
 const tri=mkEl('div','tri');
 DIMS.forEach(([d,nm])=>{const c=document.createElement('div'),v=r.delta?r.delta[d]:null;
  c.appendChild(mkEl('b',null,w1(r.avg[d])));c.appendChild(mkEl('small',null,v==null?_('res.tri_plain',{nm}):Math.abs(v)<.3?_('res.tri_steady',{nm}):_(v>0?'res.tri_up':'res.tri_down',{nm,v:w1(Math.abs(v))})));tri.appendChild(c)});
 card.appendChild(tri);
 {const ag=gpaFrom(r.gpa);
  if(ag){const pg=gpaFrom(r.prevGpa),ch=gradeChange(ag,pg),p=mkEl('p');p.append(_('rv.avg_grade'),badge({l:ag.letter}),_('res.wk_gpa',{g:num1(ag.gpa),c:ch?' \u00b7 '+ch:''}));card.appendChild(p)}}
 if(r.months){const wrap=mkEl('div');wrap.appendChild(monthBars(r.months));card.appendChild(wrap)}
 add(_('rv.best_low',{b:sdate(r.best.k),w:sdate(r.worst.k)}));
 if(r.best.note)add(_('rv.best_note',{n:r.best.note}));
 if(r.bestWeekday)add(r.worstWeekday?_('rv.wd2',{b:String(WD[r.bestWeekday.wd]),w:String(WD[r.worstWeekday.wd])}):_('rv.wd',{b:String(WD[r.bestWeekday.wd])}));
 if(r.longestRun>1)add(_('rv.run',{n:r.longestRun}));
 if(r.topTags.length)add(_('rv.tagged',{list:r.topTags.map(x=>(TAGLB[x.id]||x.id)+' ('+x.n+')').join(', ')}));
 const ac=achIn(b.start,b.end);
 if(ac.length)add(_('rv.ach',{list:ac.slice(0,5).join(', '),more:ac.length>5?_('rv.ach_more',{n:ac.length-5}):''}));
 if(r.delta)add(_(R.kind==='month'?(b.partial?'rv.cmp_pm_partial':'rv.cmp_pm'):(b.partial?'rv.cmp_py_partial':'rv.cmp_py')));
 const sv=mkEl('button','btn',_('ui.celShare'));sv.type='button';sv.onclick=()=>shareImage(b,r);card.appendChild(sv);
 card.appendChild(mkEl('p','fine',_('rv.img_note')));
 box.appendChild(card);
}
