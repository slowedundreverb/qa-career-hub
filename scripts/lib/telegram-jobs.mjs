// QA vacancies from public Telegram channels, read from the web version (t.me/s/<channel>).
import { countriesIn } from './country.mjs';

const text = html => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[\u200b\u2060]/g, '').trim();

// Two forms: "Формат: … / Компания: …" under the title, or "QA Engineer в Acme" and the place in the next line.
// Only these lines are kept: the rest of a post may name a recruiter.
export function telegramPosts(html) {
  return html.split('tgme_widget_message_wrap').slice(1).flatMap(post => {
    const body = post.match(/js-message_text"[^>]*>([\s\S]*?)<\/div>/)?.[1] || '';
    const url = body.match(/Откликнуться[\s\S]*?href="(https?:\/\/[^"]+)"/)?.[1];
    const lines = body.split(/<br\s*\/?>/i).map(text).filter(Boolean);
    const value = label => lines.find(line => line.startsWith(`${label}:`))?.slice(label.length + 1).trim() || '';
    const [, role, employer] = lines[0]?.match(/^(.+?) в (?:компанию )?(\p{Lu}.*)$/u) || [];
    const company = value('Компания') || employer;
    if (!url || !company) return [];
    return [{
      id: Number(post.match(/data-post="[^"/]+\/(\d+)"/)?.[1]), date: post.match(/datetime="([^"]+)"/)?.[1], title: value('Компания') ? lines[0] : role, company,
      where: value('Формат') || lines[1] || '', pay: value('ЗП'), about: lines.filter(line => /^(?:Требования|Стек|Опыт):/.test(line)).join(' '), url: text(url)
    }];
  });
}

const abroad = /любой (?:страны|точки)|ограничений по странам|не (?:из )?РФ/i;
const russia = /росси|(?<![а-яё])рф(?![а-яё])|russia|москв|moscow|петербург|petersburg|краснодар|новосибирск|казан[ьи]|екатеринбург|новгород|иннополис/i;

// "Remote" means that the post itself allows any country; an empty place is unknown.
export function placeOf(where) {
  const english = where.split('·').at(-1).trim();
  const countries = countriesIn(where.replace(/ (?:или|и) /g, ', '));
  if (countries.length === 1 && /^[\x20-\x7e]+$/.test(english)) return english;
  return countries.join(' / ') || (/европ|europe/i.test(where) ? 'Europe' : abroad.test(where) ? 'Remote' : '');
}

export const fromRussia = ({ where, pay = '' }) => /₽|руб/i.test(pay) || (russia.test(where) && !abroad.test(where));

// The channels link to two aggregators, whose pages carry the address of the vacancy itself in their data.
export function originalLink(html, link) {
  const { hostname, pathname } = new URL(link);
  const field = (data, name) => data.match(new RegExp(String.raw`\\"${name}\\":(?:null|\\"(.*?)\\")`))?.[1]?.replace(/\\+u0026/g, '&') || '';
  if (/(?:^|\.)updatecv\.me$/.test(hostname)) return { url: field(html, 'primaryUrl'), where: field(html, 'location') };
  if (!/(?:^|\.)talanto\.work$/.test(hostname)) return { url: link, where: '' };
  const start = html.indexOf(String.raw`\"id\":\"${pathname.split('/').at(-1)}`);
  const own = start < 0 ? '' : html.slice(start);
  return { url: field(own, 'url'), where: field(own, 'location') };
}
