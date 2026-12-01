export const $=s=>document.querySelector(s);
export const pad=n=>String(n).padStart(2,'0');
export const ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
/* The day changes at a chosen hour (default 4 am, set in Data > Settings), so rating at 1 am can still count for the day before. */
let ROLL=4;
export const setRollover=h=>{ROLL=Number.isInteger(h)&&h>=0&&h<=6?h:4};
export const rolloverHour=()=>ROLL;
export const today=()=>ds(new Date(Date.now()-ROLL*36e5));
