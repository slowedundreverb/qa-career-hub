import test from 'node:test';
import assert from 'node:assert/strict';
import { fromRussia, originalLink, placeOf, telegramPosts } from './lib/telegram-jobs.mjs';

const message = (id, lines, date = '2026-12-24T09:00:00+00:00') => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="jobforqa/${id}">
<div class="tgme_widget_message_text js-message_text" dir="auto">${lines.join('<br/>')}</div>
<a class="tgme_widget_message_date" href="https://t.me/jobforqa/${id}"><time datetime="${date}" class="time">09:00</time></a></div></div>`;
const form = message(1727, ['<b>Senior QA Automation Engineer (Tosca BI)</b>', '', '<b>Формат:</b> Remote · Tashkent, Uzbekistan', '<b>Компания:</b> Accesa &amp; RaRo', '<b>ЗП:</b> от 3 000 до 4 500 &#036;', '#remote #qa',
  '<b>Откликнуться:</b> <a href="https://talanto.work/jobs/b802cbc4?a=1&amp;b=2">https://talanto.work/jobs/b802cbc4</a>', 'Все удалённые вакансии вот тут: <a href="https://t.me/jobs404">@jobs404</a>']);
const story = message(1730, ['<b>Middle QA Engineer (Payments/Fintech) в GR8 Tech</b>', 'Удалёнка из Европы. Middle. Опыт от 3 лет.', '<b>Стек:</b> SQL, REST API, Docker.', 'GR8 Tech - разработчик платформы. Пишите @recruiter',
  '<b>Откликнуться</b> <a href="https://jobs.ashbyhq.com/GR8-TECH/7ab4" onclick="return confirm(\'Open this link?\')">тут</a>', 'другие вакансии - <a href="https://gr8.tech/">посмотреть</a>']);

test('both forms of a vacancy post are read; adverts and posts without an employer are not', () => {
  const advert = message(1728, ['Советую искать работу на <a href="https://talanto.work">talanto.work</a>']);
  const nameless = message(1729, ['Middle QA', 'Формат: удаленно (РФ)', 'Откликнуться: <a href="https://talanto.work/jobs/1">тут</a>']);
  assert.deepEqual(telegramPosts(`<main>${form}${advert}${nameless}${story}</main>`), [
    { id: 1727, date: '2026-12-24T09:00:00+00:00', title: 'Senior QA Automation Engineer (Tosca BI)', company: 'Accesa & RaRo', where: 'Remote · Tashkent, Uzbekistan', pay: 'от 3 000 до 4 500 $', about: '', url: 'https://talanto.work/jobs/b802cbc4?a=1&b=2' },
    { id: 1730, date: '2026-12-24T09:00:00+00:00', title: 'Middle QA Engineer (Payments/Fintech)', company: 'GR8 Tech', where: 'Удалёнка из Европы. Middle. Опыт от 3 лет.', pay: '', about: 'Стек: SQL, REST API, Docker.', url: 'https://jobs.ashbyhq.com/GR8-TECH/7ab4' }
  ]);
});

test('the place of a post is written as on the site', () => {
  for (const [where, place] of [
    ['Remote · Tashkent, Uzbekistan', 'Tashkent, Uzbekistan'], ['Fully Remote, Сербия, Грузия, Армения, Польша, Португалия или Испания', 'Armenia / Georgia / Serbia / Spain / Poland / Portugal'],
    ['офис/гибрид/удалённо (Ереван)', 'Armenia'], ['Офис в Ипсонасе (Кипр), у компании также есть офисы в Лимасоле', 'Cyprus'], ['Удалёнка из Восточной Европы, в команде с разработчиками из Израиля.', 'Europe'],
    ['Fully Remote, из любой страны', 'Remote'], ['Удалённо, ограничений по странам и часовым поясам в вакансии нет', 'Remote'], ['удалённо (не РФ)', 'Remote'], ['Remote, Europe', 'Europe'], ['Ukraine', 'Ukraine'], ['$undefined', ''],
    ['удалённо', ''], ['удалённо, можно работать из-за границы', ''], ['удалённо из стран СНГ', ''], ['Remote · Remote +1', '']
  ]) assert.equal(placeOf(where), place, where);
});

test('a vacancy in Russia or paid in roubles is seen, one closed to Russia is not taken for it', () => {
  for (const where of ['удаленно (РФ)', 'удалённо (РФ/Беларусь)', 'офис в Москве, после испытательного срока возможен гибрид', 'гибрид (Санкт-Петербург)', 'Remote · Moscow, Russia', 'удалённо по России, МСК ±2 часа', 'офис в Краснодаре', 'удалённо, возможно сотрудничество из-за пределов РФ']) assert.ok(fromRussia({ where, pay: '' }), where);
  for (const pay of ['от 190 до 225 тыс. рублей', '112 000 ₽ в месяц', 'до 200 000 руб.']) assert.ok(fromRussia({ where: 'удалённо', pay }), pay);
  for (const where of ['удалённо (не РФ)', 'удалённо', 'Remote · Tashkent, Uzbekistan']) assert.ok(!fromRussia({ where, pay: 'от 3 000 до 4 500 $' }), where);
});

test('the two aggregators give the link of the vacancy itself and its place', () => {
  const updatecv = String.raw`<a href="https://t.me/jobs404">x</a><script>self.__next_f.push([1,"{\"companyLogoUrl\":\"https://solant.ai/i.png\",\"primaryUrl\":\"https://solant.hiringarea.com/jobs/mobile-qa-engineer\",\"location\":\"Ukraine\"}"])</script>`;
  assert.deepEqual(originalLink(updatecv, 'https://updatecv.me/remote-jobs/cmxz'), { url: 'https://solant.hiringarea.com/jobs/mobile-qa-engineer', where: 'Ukraine' });
  const talanto = String.raw`<script>push("{\"id\":\"0bd12d55-a5\",\"title\":\"QA\",\"location\":\"Remote, Armenia\",\"url\":\"https://himalayas.app/companies/x/jobs/qa?utm_source=api\"},{\"id\":\"2\",\"location\":\"Москва\",\"url\":\"https://b.example/2\"}")</script>`;
  assert.deepEqual(originalLink(talanto, 'https://talanto.work/jobs/0bd12d55-a5'), { url: 'https://himalayas.app/companies/x/jobs/qa?utm_source=api', where: 'Remote, Armenia' });
  const own = String.raw`<script>push("{\"id\":\"0bd12d55-a5\",\"location\":null,\"url\":null},{\"id\":\"2\",\"location\":\"Москва\",\"url\":\"https://b.example/2\"}")</script>`;
  assert.deepEqual(originalLink(own, 'https://talanto.work/jobs/0bd12d55-a5'), { url: '', where: '' });
  assert.deepEqual(originalLink('<h1>QA</h1>', 'https://truelabel.io/careers/qa'), { url: 'https://truelabel.io/careers/qa', where: '' });
});
