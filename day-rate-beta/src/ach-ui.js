import {$,parse,today} from './util.js';
import {t as _,loc} from './i18n.js';
import {E,META,saveMeta} from './state.js';
import {mkEl,msgCard} from './insights-ui.js';

/* achievements */
export const ROM=['I','II','III','IV','V'];
export const dfmt=k=>parse(k).toLocaleDateString(loc(),{day:'numeric',month:'short',year:'numeric'});
export function achSync(){
 if(typeof DayRateAchievements==='undefined')return [];
 const td=today(),r=DayRateAchievements.evaluate(E,td,{bday:META.bday});
 const first=!META.achInit,from=first?0:(META.achV||1);
 META.ach=META.ach||{};META.achNew=META.achNew||[];
 const fresh=[];
 r.forEach(a=>{
  a.multi=a.tiers.length>1;
  a.tiers.forEach(t=>{
   const key=a.id+'#'+t.i;
   t.label=a.multi?a.name+' '+ROM[t.i]:a.name;
   if(t.date&&!META.ach[key]){META.ach[key]=t.date;/* first run, or an achievement added since the last sync that was earned before today: backfill quietly */if(!(first||(a.group==='grades'&&META.grades===false)||((a.v||1)>from&&t.date<td))){META.achNew.push(key);fresh.push({key,title:t.label,desc:t.desc,date:t.date,level:t.i+1,levels:a.tiers.length})}}
   t.date=META.ach[key]||null;
   t.isNew=META.achNew.indexOf(key)>=0;
  });
  a.next=a.tiers.find(t=>!t.date)||null;
 });
 META.achInit=true;META.achV=DayRateAchievements.CFG.v||1;saveMeta();
 achSync.last=r;
 pip();
 return fresh;
}
export function pip(){const p=$('#achPip');if(p)p.hidden=!(META.achNew&&META.achNew.length)}
export let achF='all';
/* ---------- detail view, share card ---------- */
const HOW={
 count:'ach.how_count',streak:'ach.how_streak',calendar:'ach.how_calendar',once:'ach.how_once'
};
const SO={count:'ach.so_count',streak:'ach.so_streak',calendar:'ach.so_count'};
const AG={highs:'ag.highs',streaks:'ag.streaks',growth:'ag.growth',balance:'ag.balance',bw:'ag.bw',grades:'ag.grades',habit:'ag.habit',fun:'ag.fun',seasons:'ag.seasons'};
const agName=g=>AG[g[0]]?_(AG[g[0]]):g[1];
let detBack=null;
function detKey(e){
 const o=$('#achd');if(o.hidden)return;
 if(e.key==='Escape'){e.preventDefault();closeDetail()}
 else if(e.key==='Tab'){
  const f=[...o.querySelectorAll('button')].filter(b=>!b.disabled&&b.offsetParent!==null);if(!f.length)return;
  const i=f.indexOf(document.activeElement);
  if(i<0){e.preventDefault();f[e.shiftKey?f.length-1:0].focus();return}
  if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}
 }
}
export function closeDetail(){const o=$('#achd');o.hidden=true;document.removeEventListener('keydown',detKey,true);try{detBack&&detBack.focus&&detBack.focus({preventScroll:true})}catch(e){}}
export function openDetail(a,opener){
 const o=$('#achd'),body=$('#achdBody'),g=DayRateAchievements.GROUPS.find(x=>x[0]===a.group);
 detBack=opener||document.activeElement;body.replaceChildren();
 $('#achdT').textContent=a.name;$('#achdG').textContent=g?agName(g):'';
 body.appendChild(mkEl('p',null,_(HOW[a.kind]||HOW.count)));
 if(a.kind!=='once')body.appendChild(mkEl('p','obnote',_(SO[a.kind]||SO.count)+a.have+'.'));
 a.tiers.forEach(t=>{
  const c=mkEl('div','wkcard');
  c.appendChild(mkEl('h3',null,(a.multi?_('cele.level',{l:t.i+1,n:a.tiers.length}):'')+t.desc));
  if(t.date){
   c.appendChild(mkEl('p',null,_('cele.earned',{d:dfmt(t.date)})));
   const b=mkEl('button','btn',_('ui.celShare'));b.type='button';b.setAttribute('aria-label',_('ach.save_aria',{label:t.label}));
   b.onclick=()=>shareAch({title:t.label,desc:t.desc,date:t.date,level:t.i+1,levels:a.tiers.length});c.appendChild(b);
  }else if(t.need>1){
   const have=Math.min(a.have,t.need),tr=mkEl('div','track');tr.setAttribute('role','progressbar');tr.setAttribute('aria-label',_('ach.progress_aria',{label:t.label}));
   tr.setAttribute('aria-valuemin','0');tr.setAttribute('aria-valuemax',t.need);tr.setAttribute('aria-valuenow',have);
   const f=mkEl('div','fill');f.style.width=Math.min(100,have/t.need*100)+'%';tr.appendChild(f);c.appendChild(tr);
   c.appendChild(mkEl('p',null,_('ach.progress',{have,need:t.need,left:t.need-have})));
  }else c.appendChild(mkEl('p',null,_('ach.not_yet')));
  body.appendChild(c);
 });
 body.appendChild(mkEl('p','fine',_('ach.footer')));
 o.hidden=false;document.addEventListener('keydown',detKey,true);$('#achdT').focus({preventScroll:true});
}
$('#achdX').onclick=closeDetail;
function wrapText(x,text,max){
 const out=[];let line='';
 for(const w of String(text).split(/\s+/)){const t=line?line+' '+w:w;if(line&&x.measureText(t).width>max){out.push(line);line=w}else line=t}
 if(line)out.push(line);return out;
}
/* A 1080x1350 card drawn on the device: the achievement, its level and the date. Never any ratings or notes. */
export function shareAch(it){
 const W=1080,Hh=1350,c=document.createElement('canvas');c.width=W;c.height=Hh;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,W,Hh);g.addColorStop(0,'#2e2a6e');g.addColorStop(.6,'#1f7a8c');g.addColorStop(1,'#e8a23a');x.fillStyle=g;x.fillRect(0,0,W,Hh);
 x.fillStyle='rgba(255,255,255,.08)';x.beginPath();x.arc(W-120,160,260,0,7);x.fill();
 const F='system-ui,-apple-system,"Segoe UI",sans-serif';x.fillStyle='#fff';x.textAlign='left';
 x.font='600 40px '+F;x.globalAlpha=.85;x.fillText('Day Rate',80,120);x.globalAlpha=1;
 try{const p=new Path2D('M7.5 3.5h9v6a4.5 4.5 0 0 1-9 0zM7.5 5.5h-3v1.5a3.5 3.5 0 0 0 3.5 3.5M16.5 5.5h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8.5 20.5h7M9.5 17.5h5');
  x.save();x.translate(W/2-240,150);x.scale(20,20);x.lineWidth=.55;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#f5c84c';x.fillStyle='rgba(245,200,76,.25)';x.fill(new Path2D('M7.5 3.5h9v6a4.5 4.5 0 0 1-9 0z'));x.stroke(p);x.restore()}catch(e){}
 x.textAlign='center';x.fillStyle='#fff';
 x.font='700 38px '+F;x.globalAlpha=.9;x.fillText(_('ach.img_k'),W/2,770);x.globalAlpha=1;
 x.font='800 112px '+F;let y=900;
 wrapText(x,it.title,W-160).slice(0,2).forEach(l=>{x.fillText(l,W/2,y);y+=124});
 if(it.levels>1){x.font='600 46px '+F;x.fillText(_('ach.level_chip',{l:it.level,n:it.levels}),W/2,y);y+=76}
 x.font='500 46px '+F;x.globalAlpha=.95;
 wrapText(x,it.desc,W-200).slice(0,4).forEach(l=>{x.fillText(l,W/2,y);y+=62});
 x.globalAlpha=.9;x.font='600 44px '+F;x.fillText(_('cele.earned',{d:dfmt(it.date)}),W/2,Math.min(y+50,1230));
 x.globalAlpha=.75;x.font='500 34px '+F;x.fillText(_('ach.img_foot'),W/2,1290);
 c.toBlob(async blob=>{
  if(!blob)return;const name='day-rate-'+String(it.title).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.png',f=new File([blob],name,{type:'image/png'});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:it.title});return}}catch(e){if(e&&e.name==='AbortError')return}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
 },'image/png');
}
$('#achF').onclick=e=>{const b=e.target.closest('button');if(!b)return;achF=b.dataset.f;renderAch(true)};
export function renderAch(keep){
 const body=$('#achBody');body.innerHTML='';
 if(typeof DayRateAchievements==='undefined'){body.appendChild(msgCard(_('ach.err_load_t'),_('ach.err_load')));return}
 let r;try{achSync();r=achSync.last.filter(a=>!(a.group==='grades'&&META.grades===false))}catch(e){body.appendChild(msgCard(_('ach.err_t'),_('ach.err')));return}
 [...$('#achF').children].forEach(b=>{const on=b.dataset.f===achF;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 const all=r.reduce((n,a)=>n+a.tiers.length,0),got=r.reduce((n,a)=>n+a.tiers.filter(t=>t.date).length,0);
 $('#achSub').textContent=_('ach.sub',{got,all});
 if(!keep&&achF==='all'){
  const rec=[];r.forEach(a=>a.tiers.forEach(t=>{if(t.date)rec.push({t,a})}));
  rec.sort((x,y)=>x.t.date<y.t.date?1:x.t.date>y.t.date?-1:0);
  if(rec.length){
   body.appendChild(mkEl('h3','grp',_('ach.latest')));
   rec.slice(0,3).forEach(x=>{const c=mkEl('div','card ach');const h=mkEl('h2',null,x.t.label+' ');if(x.t.isNew)h.appendChild(mkEl('span','chip new',_('ach.new')));c.appendChild(h);c.appendChild(mkEl('p',null,x.t.desc));c.appendChild(mkEl('p','meta',_('cele.earned',{d:dfmt(x.t.date)})));const d=mkEl('button','btn',_('ach.details'));d.type='button';d.setAttribute('aria-label',_('ach.details_aria',{name:x.a.name}));d.onclick=()=>openDetail(x.a,d);c.appendChild(d);body.appendChild(c)});
  }
 }
 if(!keep&&achF==='all'){
  const nu=DayRateAchievements.nextUp(r,3);
  if(nu.length){
   body.appendChild(mkEl('h3','grp',_('ach.nextup')));
   nu.forEach(x=>{
    const a=r.find(z=>z.id===x.id),b=mkEl('button','hl');b.type='button';
    b.appendChild(mkEl('b',null,a.multi?a.name+' '+ROM[x.tier]:a.name));b.appendChild(mkEl('span',null,x.desc));
    const tr=mkEl('span','track'),f=mkEl('span','fill');f.style.width=x.pct+'%';tr.appendChild(f);b.appendChild(tr);
    b.appendChild(mkEl('span',null,_('ach.progress',{have:x.have,need:x.need,left:x.left})));
    b.onclick=()=>openDetail(a,b);body.appendChild(b);
   });
  }
 }
 DayRateAchievements.GROUPS.forEach(g=>{
  const items=r.filter(a=>a.group===g[0]).filter(a=>achF==='all'||(achF==='earned'?a.tiers.some(t=>t.date):!!a.next));
  if(!items.length)return;
  body.appendChild(mkEl('h3','grp',agName(g)));
  items.forEach(a=>{
   const earned=a.tiers.filter(t=>t.date),c=mkEl('div','card ach'+(earned.length?'':' lock'));
   const h=mkEl('h2',null,a.name+' ');
   if(a.multi)h.appendChild(mkEl('span','chip'+(a.next?'':' ok'),a.next?_('ach.level_chip',{l:a.next.i+1,n:a.tiers.length}):_('ach.chip_all',{n:a.tiers.length})));
   else if(!a.next)h.appendChild(mkEl('span','chip ok',_('ach.chip_earned')));
   if(a.tiers.some(t=>t.isNew))h.appendChild(mkEl('span','chip new',_('ach.new')));
   c.appendChild(h);
   if(a.next){
    c.appendChild(mkEl('p',null,a.next.desc));
    if(a.next.need>1){
     const tr=mkEl('div','track');tr.setAttribute('role','progressbar');tr.setAttribute('aria-valuemin','0');tr.setAttribute('aria-valuemax',a.next.need);tr.setAttribute('aria-valuenow',Math.min(a.have,a.next.need));
     const f=mkEl('div','fill');f.style.width=Math.min(100,a.have/a.next.need*100)+'%';tr.appendChild(f);c.appendChild(tr);
     c.appendChild(mkEl('div','prog',_('ach.progress',{have:Math.min(a.have,a.next.need),need:a.next.need,left:a.next.need-Math.min(a.have,a.next.need)}).split(' \u00b7 ')[0]));
    }
   }
   earned.forEach(t=>{const row=mkEl('div','earned');row.appendChild(mkEl('span',null,(a.multi?ROM[t.i]+' \u00b7 ':'')+t.desc));row.appendChild(mkEl('span',null,dfmt(t.date)));c.appendChild(row)});
   const d=mkEl('button','btn',_('ach.details'));d.type='button';d.setAttribute('aria-label',_('ach.details_aria',{name:a.name}));d.onclick=()=>openDetail(a,d);c.appendChild(d);
   body.appendChild(c);
  });
 });
 if(!body.children.length)body.appendChild(msgCard(_('ach.empty_t'),achF==='earned'?_('ach.empty_earned'):_('ach.empty_all')));
 if(!keep&&META.achNew&&META.achNew.length){META.achNew=[];saveMeta();pip()}
}

