import {E,META,save,saveMeta} from './state.js';
import {t as _} from './i18n.js';

/* Tags: seven built in, plus up to 12 of your own (META.ctags = [{id, name}]).
   A day stores tag ids. Built-in ids are two letters; your own are 'x' + letters/digits, so renaming a tag never touches your days.
   This is a leaf module (it imports only state) so every screen can use it without import cycles. */
/* built-in names follow the chosen language (a getter), while ids never change */
const built=(id,key)=>{const a=[id];Object.defineProperty(a,1,{get:()=>_(key),enumerable:true});return a};
export const TAGS=[built('sl','tag.sl'),built('ex','tag.ex'),built('ou','tag.ou'),built('so','tag.so'),built('al','tag.al'),built('ld','tag.ld'),built('un','tag.un')];
/* English names, so a CSV made in English still matches when the app is in another language */
export const TAG_ALIASES_EN={'slept well':'sl','exercise':'ex','outdoors':'ou','social':'so','alcohol':'al','heavy workload':'ld','unwell':'un'};
export const MAX_CUSTOM=12,MAX_LEN=24;
export const CID=/^x[a-z0-9]{1,12}$/;
export const customTags=()=>(Array.isArray(META.ctags)?META.ctags:[]).filter(x=>x&&CID.test(x.id)&&typeof x.name==='string'&&x.name.trim());
export const allTags=()=>TAGS.concat(customTags().map(x=>[x.id,x.name]));
/* live label lookup: TAGLBL[id] works for built-in and custom ids alike */
export const TAGLBL=new Proxy({},{
 get(_,k){if(typeof k!=='string')return undefined;const b=TAGS.find(x=>x[0]===k);if(b)return b[1];const c=customTags().find(x=>x.id===k);return c?c.name:undefined},
 has(_,k){return typeof k==='string'&&(TAGS.some(x=>x[0]===k)||customTags().some(x=>x.id===k))}
});
export const tagList=a=>allTags().map(x=>x[0]).filter(id=>a.includes(id));
export const tagNames=()=>Object.fromEntries(customTags().map(x=>[x.id,x.name]));
export const usesOf=id=>Object.keys(E).filter(k=>(E[k].tags||[]).includes(id)).length;

const clean=s=>String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,MAX_LEN);
const taken=(name,exceptId)=>allTags().some(([id,n])=>id!==exceptId&&n.toLowerCase()===name.toLowerCase());
/* each returns {id,name} on success or {err} with words for the person */
export function addCustomTag(raw){
 const name=clean(raw);
 if(!name)return {err:_('tag.err_name')};
 if(taken(name))return {err:_('tag.err_dup')};
 if(customTags().length>=MAX_CUSTOM)return {err:_('tag.max_first',{n:MAX_CUSTOM})};
 let id='x'+Date.now().toString(36);while(allTags().some(x=>x[0]===id))id+='a';
 id=id.slice(0,13);
 META.ctags=customTags().concat({id,name});saveMeta();
 return {id,name};
}
export function renameCustomTag(id,raw){
 const name=clean(raw),list=customTags(),t=list.find(x=>x.id===id);
 if(!t)return {err:_('tag.err_gone')};
 if(!name)return {err:_('tag.err_need')};
 if(taken(name,id))return {err:_('tag.err_dup')};
 t.name=name;META.ctags=list;saveMeta();
 return {id,name};
}
/* removes the tag and takes it off every day that had it */
export function removeCustomTag(id){
 META.ctags=customTags().filter(x=>x.id!==id);
 for(const k of Object.keys(E)){
  const t=E[k].tags;
  if(t&&t.includes(id)){const nx=t.filter(x=>x!==id);if(nx.length)E[k].tags=nx;else delete E[k].tags}
 }
 save();saveMeta();
}
