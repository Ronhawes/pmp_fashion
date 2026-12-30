import { getSetting, setSetting } from './db.js';
// Daily exchange rates, for display only. Orders are always charged in KES.
let cache = JSON.parse(getSetting('rates') || '{"KES":1}');
let at = Number(getSetting('rates_at') || 0);
let tried = 0;
export function rates() {
  const now = Date.now();
  if (process.env.NO_RATES !== '1' && now - at > 12 * 3600e3 && now - tried > 10 * 60e3) { tried = now; refresh(); }
  // Rates over a week old are dropped rather than shown as current.
  return now - at < 7 * 86400e3 ? cache : { KES: 1 };
}
export async function refresh() {
  try {
    const j = await (await fetch('https://open.er-api.com/v6/latest/KES', { signal: AbortSignal.timeout(8000) })).json();
    if (j.result !== 'success') throw new Error(j['error-type']);
    cache = j.rates; at = Date.now();
    setSetting('rates', JSON.stringify(cache)); setSetting('rates_at', at);
  } catch (e) { console.warn('Exchange rates not updated:', e.message); }
}
