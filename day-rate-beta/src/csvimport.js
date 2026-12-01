/* CSV import maths for Data > Import from CSV. Pure: no DOM, no storage.
   Flow: parseCsv -> guessMapping -> plan (what would happen, nothing written) -> applyPlan (new entries object). */
export const MAX_ROWS = 20000, MAX_NOTE = 140;
/* accents are folded away, so "ánimo" matches "animo" */
const norm = (h) => String(h == null ? '' : h).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function pickDelim(line) {
  const n = { ',': 0, ';': 0, '\t': 0 }; let q = false;
  for (const c of line) { if (c === '"') q = !q; else if (!q && c in n) n[c]++; }
  const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  return n[best] ? best : ',';
}
/* RFC 4180 style: quotes, doubled quotes, CRLF or LF, a leading byte-order mark, and , ; or tab as the separator. */
export function parseCsv(text) {
  let s = String(text == null ? '' : text);
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  const delim = pickDelim(s.split(/\r\n|\n|\r/, 1)[0] || '');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && cur === '') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\r' && s[i + 1] === '\n') continue;
    else if (c === '\n' || c === '\r') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (q) return { error: 'A quoted value in the file is never closed, so it cannot be read safely.', errorKey: 'csv.e_quote' };
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  const keep = rows.filter((r) => r.some((x) => x.trim() !== ''));
  if (keep.length < 2) return { error: 'The file needs a header row and at least one row of days.', errorKey: 'csv.e_short' };
  if (keep.length - 1 > MAX_ROWS) return { error: 'That file has more than ' + MAX_ROWS + ' rows. Split it and import in parts.', errorKey: 'csv.e_rows', errorParams: { n: MAX_ROWS } };
  return { delimiter: delim, headers: keep[0].map((h) => h.trim()), rows: keep.slice(1) };
}

const WORDS = {
  date: ['date', 'day', 'when', 'timestamp', 'fecha', 'dia'],
  m: ['mood', 'm', 'happiness', 'feeling', 'feel', 'animo', 'estado de animo'],
  p: ['productivity', 'productive', 'p', 'prod', 'productividad', 'productivo'],
  c: ['connection', 'connected', 'c', 'conn', 'social', 'conexion', 'conectado'],
  note: ['note', 'notes', 'comment', 'comments', 'journal', 'text', 'nota', 'notas', 'comentario', 'comentarios', 'diario'],
  tags: ['tags', 'tag', 'labels', 'activities', 'etiquetas', 'etiqueta'],
};
const DERIVED = /\b(pts|points|score|avg|average)\b/;
/* column index for each field, or -1. A column is never used twice. */
export function guessMapping(headers) {
  const h = headers.map(norm), used = new Set(), out = {};
  for (const k of ['date', 'm', 'p', 'c', 'note', 'tags']) {
    let at = h.findIndex((x, i) => !used.has(i) && WORDS[k].includes(x));
    if (at < 0) at = h.findIndex((x, i) => !used.has(i) && !DERIVED.test(x) && WORDS[k].some((w) => w.length > 1 && (x.startsWith(w + ' ') || x.endsWith(' ' + w))));
    out[k] = at; if (at >= 0) used.add(at);
  }
  return out;
}

/* Date order for slashes, dots and dashes with the year last. 'ymd' for 2026-03-04. sure=false when both readings fit. */
export function detectDateOrder(values) {
  const v = values.map((x) => String(x || '').trim().split(/[ T]/)[0]).filter(Boolean);
  if (!v.length || v.every((x) => /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(x))) return { order: 'ymd', sure: true };
  let a = false, b = false;
  for (const x of v) { const m = x.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}$/); if (m) { if (+m[1] > 12) a = true; if (+m[2] > 12) b = true; } }
  if (a && !b) return { order: 'dmy', sure: true };
  if (b && !a) return { order: 'mdy', sure: true };
  return { order: 'dmy', sure: false };
}
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const iso = (y, m, d) => (y >= 1900 && real(y, m, d) ? y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') : null);
export function parseDate(s, order) {
  const t = String(s == null ? '' : s).trim().split(/[ T]/)[0];
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (!m) return null;
  return order === 'mdy' ? iso(+m[3], +m[1], +m[2]) : iso(+m[3], +m[2], +m[1]);
}
/* {v} for a whole number 1 to 10 (also "7.0" and "7/10"), {blank:true}, or {bad:true} */
export function parseRating(s) {
  const t = String(s == null ? '' : s).trim();
  if (t === '') return { blank: true };
  const m = t.match(/^(\d{1,2})(?:\.0+)?(?:\s*\/\s*10)?$/);
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 10 ? { v: n } : { bad: true };
}
/* undo the apostrophe the app's own CSV export puts in front of notes that start with = + - @ */
const unguard = (t) => (/^'[=+\-@\t\r]/.test(t) ? t.slice(1) : t);
const clip = (x) => (x.length > 12 ? x.slice(0, 12) + '...' : x);
const NAMES = { m: 'mood', p: 'productivity', c: 'connection' };

/* parsed: result of parseCsv. map: {date,m,p,c,note,tags} column indexes (-1 = none).
   opts: { order, conflict:'keep'|'replace', today, existing, tagLabels:{id:label}, tagOrder:[ids] }.
   Returns { error } or { ready:[{date,m,p,c,note?,tags?,exists}], newCount, replaceCount, keptCount, skipped:[{row,reason}], dupes, unknownTags:[], first, last } */
export function plan(parsed, map, opts) {
  const o = Object.assign({ order: 'ymd', conflict: 'keep', today: '9999-12-31', existing: {}, tagLabels: {}, tagOrder: [] }, opts);
  for (const k of ['date', 'm', 'p', 'c']) if (!(map[k] >= 0)) return { error: 'Choose a column for ' + (k === 'date' ? 'the date' : NAMES[k]) + '.', errorKey: 'csv.e_col', errorParams: { what: k } };
  const ids = Object.assign({}, o.tagAliases); for (const id of Object.keys(o.tagLabels)) ids[String(o.tagLabels[id]).toLowerCase()] = id;
  const byDate = new Map(), skipped = [], unknown = new Set(); let dupes = 0;
  parsed.rows.forEach((r, i) => {
    const row = i + 1, date = parseDate(r[map.date], o.order);
    if (!date) return skipped.push({ row, reason: 'the date "' + clip(String(r[map.date] || '').trim()) + '" was not understood', rk: 'csv.r_date', rp: { v: clip(String(r[map.date] || '').trim()) } });
    if (date > o.today) return skipped.push({ row, reason: date + ' has not happened yet', rk: 'csv.r_future', rp: { d: date } });
    const it = { date };
    for (const k of ['m', 'p', 'c']) {
      const x = parseRating(r[map[k]]);
      if (x.v == null) { skipped.push({ row, reason: x.blank ? NAMES[k] + ' is empty' : NAMES[k] + ' is "' + clip(String(r[map[k]]).trim()) + '" (needs a whole number 1 to 10)', rk: x.blank ? 'csv.r_empty' : 'csv.r_bad', rp: { d: k, v: clip(String(r[map[k]]).trim()) } }); return; }
      it[k] = x.v;
    }
    if (map.note >= 0) it.note = unguard(String(r[map.note] || '').trim()).slice(0, MAX_NOTE);
    if (map.tags >= 0) {
      const got = new Set();
      String(r[map.tags] || '').split(/[;,|]/).map((x) => x.trim()).filter(Boolean).forEach((x) => { const id = ids[x.toLowerCase()]; if (id) got.add(id); else unknown.add(x); });
      it.tags = o.tagOrder.length ? o.tagOrder.filter((id) => got.has(id)) : [...got];
    }
    if (byDate.has(date)) dupes++;
    byDate.set(date, it);
  });
  const ready = []; let kept = 0;
  for (const date of [...byDate.keys()].sort()) {
    const it = byDate.get(date), exists = !!o.existing[date];
    if (exists && o.conflict !== 'replace') { kept++; continue; }
    ready.push({ ...it, exists });
  }
  return { ready, newCount: ready.filter((x) => !x.exists).length, replaceCount: ready.filter((x) => x.exists).length, keptCount: kept, skipped, dupes,
    unknownTags: [...unknown].slice(0, 10), first: ready.length ? ready[0].date : null, last: ready.length ? ready[ready.length - 1].date : null };
}

/* New entries object: the existing days plus the planned ones. Never mutates its input. A replaced day keeps its created time,
   and keeps its note or tags when the file had no such column. */
export function applyPlan(existing, ready, now = Date.now()) {
  const out = { ...existing };
  for (const r of ready) {
    const base = existing[r.date], e = { m: r.m, p: r.p, c: r.c, note: r.note !== undefined ? r.note : (base && base.note) || '',
      created: base && Number.isFinite(base.created) ? base.created : Date.parse(r.date + 'T12:00:00Z'), updated: now };
    const tags = r.tags !== undefined ? r.tags : base && base.tags;
    if (tags && tags.length) e.tags = tags.slice();
    out[r.date] = e;
  }
  return out;
}
