import { nameWords } from './career-urls.mjs';
import { postedWithin } from './published-date.mjs';

// Vacancies read from a job board (ergodotisi) or from Telegram carry ids that start with the source's type.
const fromBoard = j => j.id.match(/^(ergodotisi|telegram)-/)?.[1];
const vacancyKey = j => `${j.company}|${j.title}`.toLowerCase();

// Yesterday's cards kept when a source fails: the board's cards carry their employers' names, so they are found by id;
// an employer's failed page never brings back the board's copy of its ad. A source silent for 14 days loses its cards.
const readFrom = (source, j) => ['ergodotisi', 'telegram'].includes(source.type) ? fromBoard(j) === source.type : !fromBoard(j) && j.company.toLowerCase() === source.company.toLowerCase();
export const cachedJobs = (source, previous, now = Date.now()) => previous.filter(j => postedWithin(j.lastChecked, 14, now) && readFrom(source, j));
// A quick run reads only some sources: the cards of all others stay as they are.
export const cardsOfOthers = (sources, previous) => previous.filter(j => !sources.some(source => readFrom(source, j)));

// A vacancy on both the employer's own page and a board stays once, as the employer's, with the board's salary when it states none.
// shortcut: that salary is then counted twice in the estimates (vacancy + ergodotisi collectors); rare, revisit if such pairs grow.
export function mergeBoardJobs(all) {
  const boardByKey = new Map(all.filter(fromBoard).map(j => [vacancyKey(j), j]));
  const ownKeys = new Set(all.filter(j => !fromBoard(j)).map(vacancyKey));
  const ownLinks = new Set(all.filter(j => !fromBoard(j)).map(j => j.url));
  return all.filter(j => !fromBoard(j) || !(ownKeys.has(vacancyKey(j)) || ownLinks.has(j.url))).map(j => {
    const board = !fromBoard(j) && boardByKey.get(vacancyKey(j));
    return board && !j.salary && board.salary ? { ...j, salary: board.salary } : j;
  });
}

// A vacancy link is one card: two tracked companies sharing a board (a group and its subsidiary) would show it twice.
// The card goes to the company named in the link, else to the first one seen. A language folder (/en/, /en-us/) makes no new vacancy.
const languageFolder = /^(https?:\/\/[^/]+)\/[a-z]{2}(?:[-_][a-z]{2})?(?=\/)/;
export function uniqueVacancies(jobs) {
  const cards = new Map();
  const named = j => nameWords(j.company).some(word => String(j.url).toLowerCase().includes(word));
  for (const j of jobs) {
    const key = (j.url || `${j.company}|${j.title}|${j.location}`).toLowerCase().replace(languageFolder, '$1');
    const seen = cards.get(key);
    if (!seen || (j.url && named(j) && !named(seen))) cards.set(key, j);
  }
  return [...cards.values()];
}

// Placeholders and Workday's count of places: such a card may be any city's.
const unknownPlace = /(?:^|, )Global$|^Not specified$|^\d+ Locations$/i;

// An employer often posts one vacancy several times (Luxoft, ClickHouse): one card per company, title and city stays,
// the newest, and among equally fresh ones the one that states a salary. A card showing its company's home place
// (homes: company name in lower case → place) got it because its page named none we could read: its city is unknown too.
export function newestOfSame(jobs, homes = new Map()) {
  const cards = new Map();
  const time = j => Date.parse(j.publishedAt) || 0;
  for (const j of jobs) {
    const key = unknownPlace.test(j.location) || j.location === homes.get(j.company.toLowerCase()) ? j.url : [j.company, j.title, j.location].map(part => part.trim()).join('|').toLowerCase();
    const seen = cards.get(key);
    if (!seen || time(j) > time(seen) || (time(j) === time(seen) && j.salary && !seen.salary)) cards.set(key, j);
  }
  return [...cards.values()];
}
