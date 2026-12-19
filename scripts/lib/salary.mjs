// Salary the employer states, as {min, max, currency, period}; null when nothing reliable is found.

// shortcut: fixed approximate rates, only to sanity-check magnitudes and guess the period; refresh if a currency moves 2x.
const eurRate = { EUR: 1, USD: .92, GBP: 1.17, CHF: 1.05, CAD: .68, AUD: .6, PLN: .23, CZK: .04, RON: .2, HUF: .0025, BGN: .51, RSD: .0085, SEK: .088, NOK: .086, DKK: .134, GEL: .34, AMD: .0024, KZT: .0018, UZS: .00007, AED: .25, ILS: .25, TRY: .027, UAH: .022 };
const symbols = { '$': 'USD', 'US$': 'USD', 'CA$': 'CAD', 'C$': 'CAD', 'A$': 'AUD', 'AU$': 'AUD', '€': 'EUR', '£': 'GBP', 'ZŁ': 'PLN', 'KČ': 'CZK', 'LEI': 'RON', '₸': 'KZT', '₾': 'GEL', '₪': 'ILS', '֏': 'AMD' };
// Plausible pay per period, in euros.
// A contractor day rate ("€350-375") would otherwise pass as hourly or monthly pay.
const bounds = { year: [6000, 700000], month: [600, 60000], hour: [5, 150] };

const CUR = String.raw`(?:US|CA|C|AU|A)?\$|€|£|zł|Kč|lei|₸|₾|₪|֏|\b(?:${Object.keys(eurRate).join('|')})\b`;
const NUM = String.raw`\d{1,3}(?:[   .,']\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const K = String.raw`(?:\s?(k|tys\.?|тыс\.?)(?![a-zа-я]))?`;
const PER = String.raw`(?:\s?\/\s?(?:yr|year|mo|month|hr|hour|h)\b)?`; // LinkedIn: "£45,000.00/yr - £55,000.00/yr"
const range = new RegExp(String.raw`(${CUR})?\s?(${NUM})${K}\s?(${CUR})?${PER}\s*(?:-|–|—|to|bis|до|a|à|al|do)\s*(${CUR})?\s?(${NUM})${K}\s?(${CUR})?${PER}(?!\s?(?:m|mn|million|mio|bn|billion|млн|млрд)\b)`, 'gi');
const salaryWord = /salar|compensation|\bpay\b|remuneration|\bwage|gehalt|vergütung|sueldo|retribu|stipendio|salaire|rémunération|wynagrodzen|widełki|\bmzda|\bplat\b|salariu|fizetés|зарплат|заработн|оклад|brutto|\bgross\b|\bbase\b|\bOTE\b/i;
const dayRate = /per\s+day|a\s+day|\/\s?day\b|daily|day\s+rate|\bp\/?d\b|pro\s+tag|par\s+jour/i;
// Salary guides quote market figures, not the employer's offer.
const marketFigure = /average|median|typical|survey|durchschnitt|średni/i;
const periodWords = [
  ['year', /per\s+(?:year|annum)|a\s+year|annual|yearly|\bp\.?\s?a\b|\/\s?(?:yr|year)\b|pro\s+jahr|jährlich|jahresgehalt|par\s+an\b|al\s+año|anual|all'anno|rocznie|ročně|в\s+год|годов/i],
  ['month', /per\s+month|a\s+month|monthly|\/\s?(?:mo|month)\b|pro\s+monat|monatlich|par\s+mois|al\s+mes\b|mensual|al\s+mese|miesięcz|měsíčně|lunar|в\s+месяц|ежемесяч/i],
  ['hour', /per\s+hour|an\s+hour|hourly|\/\s?(?:h|hr|hour)\b|pro\s+stunde|par\s+heure|por\s+hora|в\s+час/i]
];

const gross = /\bgross\b|brutto|брутто|до вычета|до налогов/i;
const net = /(?<![.\w])net(?:to)?\b|нетто|на руки|после вычета/i; // not ".NET"
const sentenceEnd = /[.!?;]\s|\n/;

// Distance from the range to its nearest gross/net marker; markers count inside the range or within 40 chars in the same sentence.
const gap = (re, inside, before, after) => {
  if (re.test(inside)) return 0;
  const tail = before.slice(-40).split(sentenceEnd).pop();
  const head = after.slice(0, 40).split(sentenceEnd)[0];
  const b = [...tail.matchAll(new RegExp(re, 'gi'))].pop();
  const a = head.search(re);
  return Math.min(b ? tail.length - (b.index + b[0].length) : Infinity, a < 0 ? Infinity : a);
};

const currencyOf = raw => { const key = String(raw || '').trim().toUpperCase(); return eurRate[key] ? key : symbols[key] || null; };

export function normalizeSalary(min, max, currency, period) {
  const code = currencyOf(currency);
  if (!code || !(min > 0) || !(max >= min) || max > min * 3) return null;
  const top = max * eurRate[code];
  const when = period || (top >= 12000 ? 'year' : top >= 400 ? 'month' : 'hour');
  const [low, high] = bounds[when] || [];
  if (!low || min * eurRate[code] < low || top > high) return null;
  return { min: Math.round(min), max: Math.round(max), currency: code, period: when };
}

// "120,000.00", "55.000", "45 000" and "4,5k"; cents are dropped.
const amount = (raw, k) => {
  const s = raw.replace(/[\s']/g, '');
  if (k) return parseFloat(s.replace(',', '.')) * 1000;
  return parseFloat(s.replace(/[.,]\d{1,2}$/, '').replace(/[.,]/g, ''));
};

export function parseSalaryText(text) {
  const source = String(text || '');
  for (const m of source.matchAll(range)) {
    const currency = m[1] || m[4] || m[5] || m[8];
    if (!currency) continue;
    const before = source.slice(Math.max(0, m.index - 150), m.index);
    const after = source.slice(m.index + m[0].length, m.index + m[0].length + 40);
    const period = periodWords.find(([, re]) => re.test(after) || re.test(m[0]))?.[0];
    if ((!salaryWord.test(before) && !period) || dayRate.test(after) || marketFigure.test(before)) continue;
    let min = amount(m[2], m[3]); const max = amount(m[6], m[7]);
    if (m[7] && !m[3] && min < 1000) min *= 1000; // "€45-55k"
    const salary = normalizeSalary(min, max, currency, period);
    if (salary) {
      const [g, n] = [gross, net].map(re => gap(re, m[0], before, after));
      return g === n ? salary : { ...salary, basis: g < n ? 'gross' : 'net' };
    }
  }
  return null;
}

// schema.org JobPosting.baseSalary
export function salaryFromJsonLd(base) {
  if (!base || typeof base !== 'object') return null;
  const value = base.value ?? {};
  const num = x => (x == null || x === '' ? NaN : Number(String(x).replace(/[^\d.]/g, '')));
  const min = num(typeof value === 'object' ? value.minValue ?? value.value : value);
  const max = num(typeof value === 'object' ? value.maxValue ?? value.value ?? value.minValue : value);
  const unit = String((typeof value === 'object' && value.unitText) || base.unitText || '').toUpperCase();
  if (/WEEK|DAY/.test(unit)) return null;
  return normalizeSalary(min, max, base.currency || base.currencyCode, { YEAR: 'year', MONTH: 'month', HOUR: 'hour' }[unit]);
}

export const salaryFromAshby = compensation => {
  const c = compensation?.summaryComponents?.find(x => x.compensationType === 'Salary');
  return c ? normalizeSalary(c.minValue, c.maxValue, c.currencyCode, { '1 YEAR': 'year', '1 MONTH': 'month', '1 HOUR': 'hour' }[c.interval]) : null;
};

// Greenhouse lists one range per pay zone; the card shows the span across zones in the first currency.
export const salaryFromGreenhouse = ranges => {
  const list = (ranges || []).filter(r => r.currency_type === ranges[0].currency_type);
  return list.length ? normalizeSalary(Math.min(...list.map(r => r.min_cents)) / 100, Math.max(...list.map(r => r.max_cents)) / 100, list[0].currency_type) : null;
};

export const salaryFromLever = r => (r ? normalizeSalary(r.min, r.max, r.currency, /year/.test(r.interval) ? 'year' : /month/.test(r.interval) ? 'month' : /hour/.test(r.interval) ? 'hour' : undefined) : null);
