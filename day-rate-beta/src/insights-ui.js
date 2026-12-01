import {$,parse,today} from './util.js';
import {t as _,num1} from './i18n.js';
import {E,H,META,col,paint,saveMeta} from './state.js';
import {show} from './nav.js';
import {st} from './rate.js';
import {addD,rng,w1} from './result.js';
import {forecastStatsCard} from './forecast-ui.js';
import {tagNames} from './tags.js';
import {home} from './history.js';
import {decide,pastLabel,rerun} from './experiments.js';

/* insights UI: all numbers come from insights.js; this block only draws them */
export let insTab='over',insPer=7;const insMore={obs:false,dis:false},INS_LIMIT=4;
export const mkEl=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
export const n1=v=>v==null?'\u2013':num1(Math.round(v*10)/10);
export const sg=v=>v==null?'\u2013':Math.abs(v)<.05?'0.0':(v>0?'+':'\u2212')+n1(Math.abs(v));
export const rate=v=>'rgb('+col((v-1)/9)+')';
export function insData(){return DayRateInsights.analyze(E,today(),{period:insPer,score:r=>E[r.date]?H(E[r.date])/100:null,tagNames:tagNames()})}
$('#insTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;insTab=b.dataset.t;renderInsights();$('#vins .pane').scrollTop=0};
$('#insPer').onclick=e=>{const b=e.target.closest('button');if(!b)return;insPer=+b.dataset.p;renderInsights()};
export function msgCard(title,text,extra){const c=mkEl('div','card');c.appendChild(mkEl('h2',null,title));c.appendChild(mkEl('p',null,text));if(extra)c.appendChild(extra);return c}
export function spark(series){
 const L=series.length,X=i=>L>1?i*100/(L-1):50,Y=v=>28-(v-1)/9*26;
 let g='',run=[];
 const flush=()=>{if(run.length>1)g+='<polyline points="'+run.join(' ')+'"/>';else if(run.length===1){const[x,y]=run[0].split(',');g+='<polyline points="'+x+','+y+' '+(+x+.01)+','+y+'"/>'}run=[]};
 series.forEach((p,i)=>{if(p.v==null)flush();else run.push(X(i).toFixed(1)+','+Y(p.v).toFixed(1))});flush();
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
 s.setAttribute('viewBox','0 0 100 30');s.setAttribute('preserveAspectRatio','none');s.setAttribute('aria-hidden','true');s.innerHTML=g;return s;
}
export function chartEl(ch){
 if(ch.type==='compare'){
  const g=mkEl('div','cmp');['',...ch.heads].forEach(t=>g.appendChild(mkEl('span','h',t)));
  ch.rows.forEach(r=>{g.appendChild(mkEl('span',null,r.label));g.appendChild(mkEl('b',null,n1(r.a)));g.appendChild(mkEl('span',null,n1(r.b)));g.appendChild(mkEl('span',null,sg(r.delta)))});
  return g;
 }
 if(ch.type==='bars'||ch.type==='corr'){
  const w=mkEl('div');
  ch.rows.forEach(r=>{
   const row=mkEl('div','brow');row.appendChild(mkEl('span',null,r.label));
   const tr=mkEl('div','track'+(ch.type==='corr'?' corr':'')),f=mkEl('div','fill');
   if(ch.type==='corr'){if(r.r!=null){const wd=Math.min(1,Math.abs(r.r))*50;f.style.width=wd+'%';f.style.left=r.r>=0?'50%':(50-wd)+'%'}}
   else f.style.width=Math.max(0,Math.min(100,(r.value||0)/ch.max*100))+'%';
   tr.appendChild(f);row.appendChild(mkEl('span','tx',r.text));row.appendChild(tr);w.appendChild(row);
  });
  return w;
 }
 if(ch.type==='dist'){
  const w=mkEl('div','dist'),mx=Math.max(...ch.rows.map(r=>r.n));
  ch.rows.forEach(r=>{
   const top=mkEl('div','dt',r.label);top.appendChild(mkEl('span',null,_('ins.days_pct',{n:r.n,pct:r.pct})));
   const tr=mkEl('div','track'),f=mkEl('div','fill');f.style.width=(r.n/mx*100)+'%';tr.appendChild(f);
   w.appendChild(top);w.appendChild(tr);w.appendChild(mkEl('div','d',r.desc));
  });
  return w;
 }
 if(ch.type==='days'){
  const w=mkEl('div','dd');
  ch.rows.forEach(r=>{
   const d=mkEl('div');d.appendChild(mkEl('b',null,r.tag));d.appendChild(mkEl('span',null,r.label));
   d.appendChild(mkEl('span',null,_('ins.dd',{m:r.m,p:r.p,c:r.c})));w.appendChild(d);
  });
  return w;
 }
 if(ch.type==='weekday'){
  const W=340,Hh=150,bw=(W-12)/7;let g='<line class="gl" x1="6" x2="334" y1="108" y2="108"/>';
  ch.rows.forEach((r,i)=>{
   const x=6+i*bw+bw*.15,w=bw*.7;
   if(r.value!=null){const hh=r.value/10*90,y=108-hh;
    g+='<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="4" fill="'+rate(r.value)+'" opacity="'+(r.solid?1:.35)+'" stroke="var(--line)" stroke-width="1"/>';
    if(r.solid)g+='<text class="v" x="'+(x+w/2).toFixed(1)+'" y="'+(y-4).toFixed(1)+'" text-anchor="middle">'+n1(r.value)+'</text>';
   }
   g+='<text x="'+(x+w/2).toFixed(1)+'" y="124" text-anchor="middle">'+r.label+'</text><text x="'+(x+w/2).toFixed(1)+'" y="137" text-anchor="middle">'+(r.n?'n='+r.n:'')+'</text>';
  });
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
  s.setAttribute('class','chart wk');s.setAttribute('viewBox','0 0 340 '+Hh);s.setAttribute('role','img');
  s.setAttribute('aria-label',_('ins.wd_aria',{list:ch.rows.filter(r=>r.value!=null).map(r=>r.label+' '+n1(r.value)+(r.solid?'':_('ins.few'))).join(', ')}));
  s.innerHTML=g;return s;
 }
 return null;
}
const DEC={keep:'ins.d_keep',change:'ins.d_change',drop:'ins.d_drop'};
const CONFW={low:'ins.conf_low',medium:'ins.conf_medium',high:'ins.conf_high'};
export function insCard(i){
 const c=mkEl('div','card ins');c.id='ins-'+i.id;
 const h=mkEl('h2',null,i.title);
 if(i.conf)h.appendChild(mkEl('span','chip conf',_(CONFW[i.conf.level])));
 if(i.prelim&&(!i.conf||i.conf.level!=='low'))h.appendChild(mkEl('span','chip',_('ins.prelim')));
 c.appendChild(h);
 c.appendChild(mkEl('p','find',i.finding));
 (i.lines||[]).forEach(l=>c.appendChild(mkEl('p',null,l)));
 if(i.chart){const ch=chartEl(i.chart);if(ch)c.appendChild(ch)}
 c.appendChild(mkEl('div','meta',[i.period,i.nLabel].filter(Boolean).join(' \u00b7 ')));
 if(i.why){const d=mkEl('details');d.appendChild(mkEl('summary',null,_('ins.why')));d.appendChild(mkEl('p',null,i.why));c.appendChild(d)}
 if(i.conf){const d=mkEl('details');d.appendChild(mkEl('summary',null,_('ins.how_conf')));d.appendChild(mkEl('p',null,i.conf.note));c.appendChild(d)}
 if(i.actionId){
  const t=mkEl('div','try');t.appendChild(mkEl('p',null,_('ins.try_opt',{t:i.actionText})));
  const b=mkEl('button','btn',_('ins.see_exp'));b.onclick=()=>{insTab='act';renderInsights();$('#vins .pane').scrollTop=0};t.appendChild(b);c.appendChild(t);
 }
 return c;
}
export const EXPLEN=7,EXPDIM={social:'c',priority:'p',enjoy:'m'},ovr=e=>(e.m+e.p+e.c)/3;
export const expRows=(from,n)=>{const a=[];for(let i=0;i<n;i++){const e=E[addD(from,i)];if(e)a.push(e)}return a};
export const expDay=x=>Math.min(EXPLEN,Math.round((parse(today())-parse(x.start))/864e5)+1);
export function expResult(x){
 const bs=expRows(addD(x.start,-EXPLEN),EXPLEN),as=expRows(x.start,EXPLEN),r={id:x.id,title:x.title,kind:x.kind,start:x.start,nb:bs.length,na:as.length};
 if(bs.length<3||as.length<3){r.head=_('ins.x_notenough');r.cav=[_('ins.x_cav3',{b:bs.length,a:as.length})];return r}
 const avg=(a,f)=>a.reduce((t,e)=>t+f(e),0)/a.length,pd=EXPDIM[x.kind]||'o',NM={m:_('dim.m'),p:_('dim.p'),c:_('dim.c'),o:_('ins.overall')};
 r.rows=['m','p','c','o'].map(d=>{const f=d==='o'?ovr:e=>e[d],b=avg(bs,f),a=avg(as,f);return [NM[d],b,a,a-b,d===pd]});
 const dl=r.rows.find(z=>z[4])[3],nm=pd==='o'?_('ins.nm_o'):_('dim.l_'+pd),all=Object.values(E).map(ovr);
 const mu=all.reduce((t,v)=>t+v,0)/all.length,sdv=all.length>=7?Math.sqrt(all.reduce((t,v)=>t+(v-mu)*(v-mu),0)/(all.length-1)):null;
 r.head=Math.abs(dl)>=.5?_('ins.x_head_diff',{nm,v:w1(Math.abs(dl)),dir:_(dl>0?'ins.higher':'ins.lower')}):_('ins.x_head_same',{nm});
 r.cav=[_('ins.x_cav1')];
 if(sdv!=null&&Math.abs(dl)<sdv)r.cav.push(_('ins.x_cav2'));
 r.cav.push(_('ins.x_cav4',{b:bs.length,a:as.length,few:bs.length<5||as.length<5?_('ins.x_few'):''}));
 return r;
}
export function expSync(){
 const x=META.exp;if(!x||today()<=addD(x.start,EXPLEN-1))return;
 META.expDone=[Object.assign(expResult(x),{new:true})].concat(META.expDone||[]).slice(0,10);META.exp=null;saveMeta();
}
export function expActiveCard(){
 const x=META.exp,n=expDay(x),got=expRows(x.start,EXPLEN).length,c=mkEl('div','card ins'),h=mkEl('h2',null,x.title);
 h.appendChild(mkEl('span','chip',_('ui.in_progress')));c.appendChild(h);c.appendChild(mkEl('p','find',x.text));
 const tr=mkEl('div','track'),f=mkEl('div','fill');f.style.width=(n/EXPLEN*100)+'%';tr.appendChild(f);c.appendChild(tr);
 c.appendChild(mkEl('div','meta',_('ins.x_meta',{day:n,len:EXPLEN,n:got,end:rng(addD(x.start,EXPLEN-1))})));
 c.appendChild(mkEl('p','fine',_('ins.x_rate')));
 const b=mkEl('button','btn',_('ins.x_stop'));b.onclick=()=>{META.exp=null;saveMeta();renderInsights()};c.appendChild(b);
 return c;
}
export function expResultCard(x){
 const c=mkEl('div','card ins'),h=mkEl('h2',null,x.title);h.appendChild(mkEl('span','chip',_('ins.result')));c.appendChild(h);c.appendChild(mkEl('p','find',x.head));
 if(x.rows){const g=mkEl('div','expt');['',_('ins.c_before'),_('ins.c_during'),_('ins.c_change')].forEach(t=>g.appendChild(mkEl('span','h',t)));
  x.rows.forEach(r=>[r[0],w1(r[1]),w1(r[2]),(r[3]>0?'+':r[3]<0?'\u2212':'')+w1(Math.abs(r[3]))].forEach(t=>g.appendChild(mkEl('span',r[4]?'pri':null,t))));c.appendChild(g)}
 x.cav.forEach(t=>c.appendChild(mkEl('p','fine',t)));
 c.appendChild(mkEl('div','meta',_('ins.x_to',{a:rng(x.start),b:rng(addD(x.start,EXPLEN-1))})));
 c.appendChild(mkEl('p','fine',_('ins.x_ask')));
 const pick=(txt,ch,fn)=>{const b=mkEl('button','btn',txt);b.type='button';b.onclick=()=>{META.expDone=decide(META.expDone,x.start,ch);if(fn)fn();saveMeta();renderInsights();$('#vins .pane').scrollTop=0};return b};
 c.appendChild(pick(_('ins.keep'),'keep',()=>{if(!META.exp)META.exp=rerun(x,today())}));
 c.appendChild(pick(_('ins.change'),'change'));
 c.appendChild(pick(_('ins.drop'),'drop'));
 const later=mkEl('button','btn',_('ins.later'));later.type='button';later.onclick=()=>{x.new=false;saveMeta();renderInsights()};c.appendChild(later);
 return c;
}
export function expCard(e){
 const c=mkEl('div','card ins');const h=mkEl('h2',null,e.title);h.appendChild(mkEl('span','chip',e.starter?_('ins.starter'):_('ins.experiment')));c.appendChild(h);
 c.appendChild(mkEl('p','find',e.text));
 c.appendChild(mkEl('p',null,_('ins.why_this',{b:e.because})));
 c.appendChild(mkEl('div','meta',e.when+_('ins.optional')));
 if(!META.exp){const b=mkEl('button','btn',_('ins.start7'));b.onclick=()=>{META.exp={id:e.id,kind:e.kind,title:e.title,text:e.text,start:today()};saveMeta();renderInsights()};c.appendChild(b)}
 return c;
}
export function cardList(body,items,key){
 const show=insMore[key]?items:items.slice(0,INS_LIMIT);
 show.forEach(i=>body.appendChild(insCard(i)));
 if(items.length>INS_LIMIT){
  const b=mkEl('button','btn more',insMore[key]?_('ins.fewer'):_('ins.more',{n:items.length-INS_LIMIT}));
  b.onclick=()=>{insMore[key]=!insMore[key];renderInsights()};body.appendChild(b);
 }
}
/* Patterns that cannot be worked out yet: what they need and how far along you are. Nothing to do, no deadline. */
export function askLater(body,r){
 if(!r.later||!r.later.length)return;
 body.appendChild(mkEl('h3','grp',_('ins.askh')));
 body.appendChild(mkEl('p','fine',_('ins.ask_p')));
 r.later.forEach(x=>{
  const c=mkEl('div','card ins'),h=mkEl('h2',null,x.title);h.appendChild(mkEl('span','chip',_('ins.askh')));c.appendChild(h);
  c.appendChild(mkEl('p',null,x.need));
  const tr=mkEl('div','track');tr.setAttribute('role','progressbar');tr.setAttribute('aria-label',_('ins.prog_aria',{t:x.title}));tr.setAttribute('aria-valuemin','0');tr.setAttribute('aria-valuemax',x.goal);tr.setAttribute('aria-valuenow',Math.min(x.have,x.goal));
  const f=mkEl('div','fill');f.style.width=Math.min(100,x.have/x.goal*100)+'%';tr.appendChild(f);c.appendChild(tr);
  c.appendChild(mkEl('div','meta',_('ins.so_far',{have:Math.min(x.have,x.goal),goal:x.goal})));
  body.appendChild(c);
 });
}
export function renderOver(body,r){
 const o=r.overview,sub=mkEl('p','sum',_('ins.ov_sub',{label:_('ins.last_n',{n:o.len}),have:o.daysRated,len:o.len}));
 if(o.prelim){sub.appendChild(document.createTextNode(' '));sub.appendChild(mkEl('span','chip',_('ins.prelim')))}
 body.appendChild(sub);
 body.appendChild(mkEl('p','lead',o.headline||_('ins.ov_none')));
 const tiles=mkEl('div','tiles');
 o.tiles.forEach(t=>{
  const el=mkEl('div','tile'+(t.mean==null?' none':''));
  if(t.mean!=null)paint(el,(t.mean-1)/9);
  el.appendChild(mkEl('div','nm',t.name));
  el.appendChild(mkEl('div','avg',n1(t.mean)));
  el.appendChild(mkEl('div','chg',t.mean==null?_('ins.t_need3'):t.delta==null?_('ins.t_noprev'):t.trend==='same'?_('ins.t_same',{p:n1(t.prevMean)}):_(t.delta>0?'ins.t_up':'ins.t_down',{v:n1(Math.abs(t.delta)),p:n1(t.prevMean)})));
  el.appendChild(spark(t.series));
  el.appendChild(mkEl('div','sub',_('ins.t_ratings',{n:t.n,len:o.len})));
  tiles.appendChild(el);
 });
 body.appendChild(tiles);
 const all=r.observe.concat(r.discover),hl=r.highlights.map(id=>all.find(i=>i.id===id)).filter(Boolean);
 if(hl.length){
  const hh=mkEl('h2',null,_('ins.worth'));hh.style.cssText='font-size:1.05rem;margin:4px 0 8px';body.appendChild(hh);
  hl.forEach(i=>{
   const b=mkEl('button','hl');b.appendChild(mkEl('b',null,i.title));b.appendChild(mkEl('span',null,i.finding));
   b.onclick=()=>{insTab=i.layer==='observe'?'obs':'dis';renderInsights();const t=document.getElementById('ins-'+i.id);if(t)t.scrollIntoView({block:'start'})};
   body.appendChild(b);
  });
 }
 if(r.empty.discover)body.appendChild(msgCard(_('ins.patterns_way'),r.empty.discover));
 body.appendChild(mkEl('p','fine',_('ins.ov_note')));
}
export function renderInsights(){
 const body=$('#insBody');body.innerHTML='';
 const tabs=$('#insTabs'),per=$('#insPer');
 let r=null;
 if(typeof DayRateInsights==='undefined'){tabs.style.display=per.style.display='none';$('#insSub').textContent='';body.appendChild(msgCard(_('ins.err_load_t'),_('ach.err_load')));return}
 try{r=insData()}catch(e){tabs.style.display=per.style.display='none';body.appendChild(msgCard(_('ins.err_t'),_('ach.err')));return}
 const st=r.status;
 $('#insSub').textContent=st.total?_('ins.sub',{n:st.total,c:st.complete})+(st.ready&&r.endsOn&&r.endsOn!==today()?_('ins.sub_y'):'')+(r.adjusted?_('ins.sub_w'):''):_('hist.sum_none');
 if(!st.ready){
  tabs.style.display=per.style.display='none';
  const tr=mkEl('div','track');tr.style.margin='0 0 10px';const f=mkEl('div','fill');f.style.width=Math.min(100,st.total/st.needTotal*100)+'%';tr.appendChild(f);
  const go=mkEl('button','btn',_('ui.rateNow'));go.onclick=home;
  const c=msgCard(_('ins.nr_t',{n:st.total,need:st.needTotal}),r.empty.all);c.insertBefore(tr,c.children[1]);c.appendChild(go);body.appendChild(c);return;
 }
 tabs.style.display='flex';
 [...tabs.children].forEach(b=>{const on=b.dataset.t===insTab;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 per.style.display=(insTab==='over'||insTab==='obs')?'flex':'none';
 [...per.children].forEach(b=>{const on=+b.dataset.p===insPer;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 if(insTab==='over')renderOver(body,r);
 else if(insTab==='obs'){
  body.appendChild(mkEl('p','fine',_('ins.obs_note')));
  if(r.observe.length)cardList(body,r.observe,'obs');else body.appendChild(msgCard(_('ins.obs_none_t'),_('ins.obs_none')));
  try{body.appendChild(forecastStatsCard(insPer))}catch(x){}
 }else if(insTab==='dis'){
  body.appendChild(mkEl('p','fine',_('ins.dis_note')));
  if(r.empty.discover){
   const tr=mkEl('div','track');tr.style.margin='0 0 10px';const f=mkEl('div','fill');f.style.width=Math.min(100,st.complete/st.needPairs*100)+'%';tr.appendChild(f);
   const c=msgCard(_('ins.dis_prog',{c:st.complete,need:st.needPairs}),r.empty.discover);c.insertBefore(tr,c.children[1]);body.appendChild(c);
  }else cardList(body,r.discover,'dis');
  askLater(body,r);
 }else{
  body.appendChild(mkEl('p','fine',_('ins.act_note')));
  expSync();
  (META.expDone||[]).filter(x=>x.new).forEach(x=>body.appendChild(expResultCard(x)));
  if(META.exp)body.appendChild(expActiveCard());
  r.act.filter(e=>!META.exp||e.id!==META.exp.id).forEach(e=>body.appendChild(expCard(e)));
  const past=(META.expDone||[]).filter(x=>!x.new).slice(0,5);
  if(past.length)body.appendChild(mkEl('p','fine',_('ins.past',{list:past.map(x=>x.title+' ('+rng(x.start)+(x.decision&&DEC[x.decision]?', '+_(DEC[x.decision]):'')+')').join(' \u00b7 ')})));
 }
}

