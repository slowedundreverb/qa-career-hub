// The number at the end of a LinkedIn vacancy's address.
export const linkedinId = url => String(url || '').split('?')[0].match(/(\d{6,})\/?$/)?.[1] || '';

export const linkedinState = html => /no longer accepting applications/i.test(html) ? 'closed' : /top-card-layout__title|topcard__title/.test(html) ? 'open' : null;

// LinkedIn takes about one request in two seconds, so a run asks about the vacancies unchecked for longest, one by one, while go() allows.
// checks: vacancy number → 'closed' or the day it was last seen open. ask(url) → 'open', 'closed' or null when LinkedIn refused.
export async function checkLinkedin(vacancies, checks, { ask, go, gap = 1500, refusedGap = 5000, today = new Date().toISOString().slice(0, 10) }) {
  const next = { ...checks };
  const since = vacancy => checks[vacancy.id] || String(vacancy.publishedAt || '').slice(0, 10);
  const due = vacancies.filter(({ id }) => id && checks[id] !== 'closed' && checks[id] !== today).sort((a, b) => since(a).localeCompare(since(b)));
  const count = { open: 0, closed: 0, refused: 0 };
  let closed = []; // believed only once a later vacancy is open: a block can look like "not found" for everything
  let refusedInRow = 0;
  for (const { id, url } of due) {
    if (refusedInRow === 10 || !go()) break;
    const state = await ask(url);
    count[state || 'refused']++;
    refusedInRow = state ? 0 : refusedInRow + 1;
    if (state === 'closed') closed.push(id);
    if (state === 'open') {
      for (const gone of closed) next[gone] = 'closed';
      closed = [];
      next[id] = today;
    }
    await new Promise(resolve => setTimeout(resolve, state ? gap : refusedGap));
  }
  console.log(`LinkedIn: открыты ${count.open}, закрыты ${count.closed}, без ответа ${count.refused}, ждали проверки ${due.length}`);
  return next;
}
