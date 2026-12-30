// Every country we ship to, grouped by delivery zone.
const Z = {
  kenya: 'KE',
  east_africa: 'UG TZ RW BI SS ET SO DJ ER',
  africa: 'DZ AO BJ BW BF CM CV CF TD KM CG CD CI EG GQ GA GM GH GN GW LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE SH ST SN SC SL ZA SD SZ TG TN EH ZM ZW',
  europe: 'AL AD AT AX BY BE BA BG HR CY CZ DK EE FO FI FR DE GI GR GG HU IS IE IM IT JE LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH TR UA GB VA XK',
  north_america: 'US CA',
  asia: 'AF AM AZ BH BD BT BN KH CN GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TM AE UZ VN YE',
  rest: 'AG AI AR AW AU BS BB BZ BM BO BQ BR KY CL CO CK CR CU CW DM DO EC SV FK FJ GF PF GD GP GU GT GY HT HN JM KI MH MQ MX FM MS NR NC NZ NI NU NF MP PW PA PG PY PE PN PR BL KN LC MF PM VC WS SB SR SX TK TO TT TC TV UY VU VE VG VI WF GL',
};
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const CUR = {
  KE: 'KES', UG: 'UGX', TZ: 'TZS', RW: 'RWF', ET: 'ETB', NG: 'NGN', GH: 'GHS', ZA: 'ZAR', EG: 'EGP', MA: 'MAD', ZM: 'ZMW', BW: 'BWP', MU: 'MUR',
  SN: 'XOF', CI: 'XOF', BJ: 'XOF', BF: 'XOF', ML: 'XOF', TG: 'XOF', NE: 'XOF', CM: 'XAF', GA: 'XAF', CG: 'XAF',
  GB: 'GBP', GG: 'GBP', JE: 'GBP', IM: 'GBP', CH: 'CHF', LI: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY',
  CA: 'CAD', AU: 'AUD', NZ: 'NZD', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', OM: 'OMR', BH: 'BHD', IN: 'INR', CN: 'CNY', JP: 'JPY', KR: 'KRW', SG: 'SGD', HK: 'HKD', MY: 'MYR', TH: 'THB', PH: 'PHP', ID: 'IDR', PK: 'PKR', IL: 'ILS',
  BR: 'BRL', MX: 'MXN', JM: 'JMD', TT: 'TTD', BB: 'BBD',
};
for (const c of 'AD AT BE BG HR CY EE FI FR DE GR IE IT LV LT LU MT MC ME NL PT SM SK SI ES VA XK AX GF GP MQ RE YT BL MF PM'.split(' ')) CUR[c] = 'EUR';

export const countries = Object.entries(Z)
  .flatMap(([zone, list]) => list.split(' ').map((code) => ({ code, name: names.of(code), zone, currency: CUR[code] || 'USD' })))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
export const byCode = new Map(countries.map((c) => [c.code, c]));
