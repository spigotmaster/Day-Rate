import {$,today} from './util.js';
import {setView} from './state.js';
import {renderHist} from './history.js';
import {renderTrend} from './trends.js';
import {renderInsights} from './insights-ui.js';
import {renderAch} from './ach-ui.js';
import {renderData} from './data.js';
import {updBanner} from './app.js';

export function show(name){
 setView(name);
 ['rate','today','res','hist','tr','ins','ach','data'].forEach(n=>$('#v'+n).classList.toggle('on',n===name));
 $('#nav').style.display=name==='rate'?'none':'flex';
 const tab={today:'nt',res:'nt',hist:'nh',tr:'ntr',ins:'ni',ach:'na',data:'nd'}[name];
 ['nt','nh','ntr','ni','na','nd'].forEach(i=>$('#'+i).classList.toggle('on',i===tab));
 if(name==='hist')renderHist();
 if(name==='tr')renderTrend();
 if(name==='ins')renderInsights();
 if(name==='ach')renderAch();
 if(name==='data')renderData();
 updBanner();
 /* move focus to the new screen's heading (or the rating slider) so keyboard and screen reader users start in the right place */
 const f={rate:'#num',today:'#vtoday .q',res:'#rdate',hist:'#vhist h1',tr:'#vtr h1',ins:'#vins h1',ach:'#vach h1',data:'#vdata h1'}[name],el=f&&$(f);
 if(el){if(!el.hasAttribute('tabindex'))el.tabIndex=-1;try{el.focus({preventScroll:true})}catch(e){}}
}

