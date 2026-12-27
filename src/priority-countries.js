// Countries that work well with a Russian passport: they lead the job feed and are searched first by the daily bot.
// LinkedIn reads "Georgia" as the US state and "Armenia" as a Colombian city, so the bot searches by geoId.
export const priorityCountries = [
  { name: 'Cyprus', code: 'CY', geoId: '106774002', pattern: /\b(?:cyprus|limassol|nicosia|paphos|larnaca|ypsonas|latsia|lefkosia|cy)\b/i },
  { name: 'Armenia', code: 'AM', geoId: '103030111', pattern: /\b(?:armenia|yerevan|gyumri)\b(?!.*colombia)/i },
  { name: 'Kazakhstan', code: 'KZ', geoId: '106049128', pattern: /\b(?:kazakhstan|almaty|astana)\b/i },
  { name: 'Uzbekistan', code: 'UZ', geoId: '107734735', pattern: /\b(?:uzbekistan|tashkent|samarkand)\b/i },
  { name: 'Georgia', code: 'GE', geoId: '106315325', pattern: /\b(?:tbilisi|batumi|kutaisi)\b|^(?!.*\b(?:united states|usa|ga|atlanta)\b).*\bgeorgia\b/i },
  { name: 'Serbia', code: 'RS', geoId: '101855366', pattern: /\b(?:serbia|belgrade|novi sad)\b/i }
];

// Countries the user will never work in: their vacancies are dropped and their LinkedIn cards skipped.
export const excludedCountries = [
  { name: 'India', pattern: /\b(?:india|bengaluru|bangalore|chennai|hyderabad|mumbai|pune|noida|gurugram|gurgaon|new delhi|kolkata|in\.indeed\.com)\b/i }
];

// Site country fields look like "Cyprus" or "Cyprus / Greece".
export const priorityCountryOf = country => priorityCountries.find(({ name }) => String(country || '').split(' / ').includes(name));
export const isPriorityCountry = country => Boolean(priorityCountryOf(country));
// A vacancy is dropped only when every country it lists is excluded ("United States / India" stays).
export const isExcludedCountry = country => {
  const list = String(country || '').split(' / ').filter(Boolean);
  return list.length > 0 && list.every(name => excludedCountries.some(excluded => excluded.name === name));
};
// When a page gives no location the card shows the company's home city; an excluded place in the link is then the real one.
export const linksToExcluded = (url, location) => excludedCountries.some(({ pattern }) => pattern.test(url) && !pattern.test(location));
