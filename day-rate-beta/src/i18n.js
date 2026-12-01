import en from './lang/en.js';
import es from './lang/es.js';

/* Translations. en.js is the source of truth; another language only needs the keys it has translated, because a missing key falls
   back to English. A value is a string, or { one, other, ... } for plurals (chosen with the language's own plural rules from params.n).
   {name} in a string is replaced by params.name. Screens, buttons and help text are translated; the sentences the Insights,
   Achievements and Forecast engines write are still English. */
export const LANGS = { en, es };
export const LANG_CHOICES = ['auto', 'en', 'es'];
export const LANG_NAMES = [['en', 'English'], ['es', 'Español']]; // always written in their own language
let cur = 'en', samePhone = true;
const has = (l) => Object.prototype.hasOwnProperty.call(LANGS, l);
export const detect = (tag) => { const p = String(tag || '').toLowerCase().split(/[-_]/)[0]; return has(p) ? p : 'en'; };
export const resolve = (pref, tag) => (pref && pref !== 'auto' && has(pref) ? pref : detect(tag));
/* phoneTag: navigator.language. Dates and numbers follow the phone's own formats when the chosen language is the phone's language. */
export function setLang(l, phoneTag) { cur = has(l) ? l : 'en'; samePhone = phoneTag == null || detect(phoneTag) === cur; }
export const lang = () => cur;
export const loc = () => (samePhone ? undefined : cur);
const rules = {};
const plural = (l, n) => { try { return (rules[l] || (rules[l] = new Intl.PluralRules(l))).select(n); } catch { return n === 1 ? 'one' : 'other'; } };
export function t(key, p) {
  let v = LANGS[cur][key];
  if (v === undefined) v = en[key];
  if (v === undefined) return key;
  if (v && typeof v === 'object') { const c = plural(cur, p && p.n); v = v[c] !== undefined ? v[c] : v.other !== undefined ? v.other : v.one; }
  return p ? String(v).replace(/\{(\w+)\}/g, (m, k) => (p[k] !== undefined ? String(p[k]) : m)) : String(v);
}
/* a number with one decimal, in the language's own style (7.2 or 7,2) */
export const num1 = (v) => Number(v).toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/* Fills every element marked data-i18n="key" (its text) and data-i18n-attr="aria-label:key|title:key" (its attributes). */
export function applyStatic(root) {
  const r = root || document;
  r.querySelectorAll('[data-i18n]').forEach((e) => { e.textContent = t(e.getAttribute('data-i18n')); });
  r.querySelectorAll('[data-i18n-attr]').forEach((e) => {
    e.getAttribute('data-i18n-attr').split('|').forEach((p) => { const i = p.indexOf(':'); e.setAttribute(p.slice(0, i), t(p.slice(i + 1))); });
  });
}
