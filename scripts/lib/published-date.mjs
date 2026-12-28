// Sources give dates as ISO strings, Workday's "Posted 6 Days Ago" or compact "20261214T215703"; the site needs ISO.
export function publishedDate(value,now=Date.now()) {
  if(typeof value!=='string') return null;
  const relative=value.match(/posted\s+(today|yesterday|(\d+)\+?\s+days?\s+ago)/i);
  if(relative) return new Date(now-(/today/i.test(relative[1])?0:/yesterday/i.test(relative[1])?1:Number(relative[2]))*864e5).toISOString();
  const compact=value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
  const time=Date.parse(compact?`${compact[1]}-${compact[2]}-${compact[3]}T${compact[4]}:${compact[5]}:${compact[6]}Z`:value);
  // Some sites state the start day instead; a day of slack covers time zones.
  return time<=now+864e5?new Date(time).toISOString():null;
}

// An undated role cannot be shown to still be open.
export const postedWithin = (value, days, now = Date.now()) => {
  const iso = publishedDate(value, now);
  return Boolean(iso) && now - Date.parse(iso) <= days * 864e5;
};
