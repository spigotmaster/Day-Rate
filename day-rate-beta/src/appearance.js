/* Appearance and calendar settings: names, choices, validation, and small pure helpers. No DOM, no storage. */
export const THEMES = [['auto', 'Match my phone'], ['light', 'Light'], ['dark', 'Dark'], ['contrast', 'High contrast']];
export const TEXTS = [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Largest']];
/* week start as the number of days after Monday: Monday 0, Saturday 5, Sunday 6 */
export const WEEK_STARTS = [[0, 'Monday'], [6, 'Sunday'], [5, 'Saturday']];
export const ROLLOVERS = [[0, 'Midnight'], [1, '1:00 am'], [2, '2:00 am'], [3, '3:00 am'], [4, '4:00 am'], [5, '5:00 am'], [6, '6:00 am']];
export const LANG_CHOICES = ['auto', 'en', 'es'];
export const DEFAULTS = { theme: 'auto', text: 'normal', accent: 'dusk', weekStart: 0, rollover: 4, lang: 'auto' };
/* Score colours: lowest to highest. Each ramp gets lighter as the score rises, so colour is never the only signal. */
export const PALETTES = {
  dusk: { name: 'Dusk (default)', stops: [[0, [46, 42, 110]], [0.35, [31, 122, 140]], [0.7, [232, 162, 58]], [1, [245, 200, 76]]] },
  ocean: { name: 'Ocean', stops: [[0, [20, 40, 100]], [0.35, [24, 120, 170]], [0.7, [90, 200, 200]], [1, [200, 240, 230]]] },
  forest: { name: 'Forest', stops: [[0, [30, 50, 45]], [0.35, [40, 120, 80]], [0.7, [150, 180, 60]], [1, [235, 225, 120]]] },
  berry: { name: 'Berry', stops: [[0, [60, 20, 80]], [0.35, [150, 40, 120]], [0.7, [230, 100, 110]], [1, [250, 190, 130]]] },
  grey: { name: 'Greyscale', stops: [[0, [40, 40, 48]], [0.35, [110, 110, 125]], [0.7, [190, 190, 200]], [1, [245, 245, 250]]] },
};
const has = (list, v) => list.some((x) => x[0] === v);
export const cleanSettings = (m) => {
  const o = m && typeof m === 'object' ? m : {};
  return {
    theme: has(THEMES, o.theme) ? o.theme : DEFAULTS.theme,
    text: has(TEXTS, o.text) ? o.text : DEFAULTS.text,
    accent: Object.prototype.hasOwnProperty.call(PALETTES, o.accent) ? o.accent : DEFAULTS.accent,
    weekStart: has(WEEK_STARTS, o.weekStart) ? o.weekStart : DEFAULTS.weekStart,
    rollover: has(ROLLOVERS, o.rollover) ? o.rollover : DEFAULTS.rollover,
    lang: LANG_CHOICES.includes(o.lang) ? o.lang : DEFAULTS.lang,
  };
};
/* days since the start of the week, for a weekday counted from Monday = 0 */
export const sinceStart = (wdMon0, ws = 0) => (((wdMon0 - ws) % 7) + 7) % 7;
/* a Monday-first list, reordered to start on the week's first day */
export const rotate = (list, ws = 0) => list.map((_, i) => list[(i + ws) % list.length]);
export const colAt = (stops, t) => {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) { const [a, A] = stops[i - 1], [b, B] = stops[i], f = (t - a) / (b - a); return A.map((v, j) => Math.round(v + (B[j] - v) * f)); }
  }
  return stops[stops.length - 1][1];
};
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/* black or white, whichever reads better on this colour. The better of the two always has a contrast ratio of at least 4.5. */
export const pickText = (c) => (contrast(c, [0, 0, 0]) >= contrast(c, [255, 255, 255]) ? '#000000' : '#ffffff');
