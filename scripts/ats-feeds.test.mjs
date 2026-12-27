import test from 'node:test';
import assert from 'node:assert/strict';
import { deelPostings, sitemapJobs, teamtailorJobs, workdayJobUrl } from './lib/ats-feeds.mjs';

const push = text => `<script>self.__next_f.push(${JSON.stringify([1, text])})</script>`;

test('Deel postings are found inside a mixed Next.js chunk, brackets in strings and text rows included', () => {
  // Since December 2026 Deel puts the list after description text rows in one chunk, not in a chunk of its own.
  const chunk = '3b:T10,<p>Klarna { [ briefly</p>4c:{"config":{"a":1},"jobPostings":[{"id":"a","title":"QA Engineer","job":{"jobLocations":[{"location":{"name":"Berlin"}}]}},{"id":"b","title":"Data \\"Lead\\" ] }","job":{}}]}\n4d:"$Sreact.fragment"\n';
  const html = `<html>${push('1:"/_next/static/x.js"\n')}${push(chunk)}${push(chunk)}</html>`;
  assert.deepEqual(deelPostings(html).map(j => [j.id, j.title]), [['a', 'QA Engineer'], ['b', 'Data "Lead" ] }']]);
});

test('Deel postings in the older chunk of their own are still found', () => {
  const html = push('5:["$","div",null,{"jobPostings":[{"id":"c","title":"Tester"}]}]\n');
  assert.deepEqual(deelPostings(html).map(j => j.id), ['c']);
});

test('a Deel page without postings gives none', () => {
  assert.deepEqual(deelPostings(`<html>${push('1:"x"\n')}</html>`), []);
});

test('Teamtailor feed items become jobs with decoded titles, every location and the publish date', () => {
  const rss = `<rss xmlns:tt="https://teamtailor.com/locations"><channel><title>Avenga</title>
    <item>
      <title>Growth &amp; Partnerships Tester</title>
      <description>&lt;p&gt;Web &amp;amp; API testing&lt;/p&gt;</description>
      <pubDate>Mon, 21 Dec 2026 14:33:15 +0100</pubDate>
      <link>https://career.avenga.com/jobs/1-growth</link>
      <remoteStatus>hybrid</remoteStatus>
      <tt:locations>
        <tt:location><tt:name>Cordoba</tt:name><tt:city>Córdoba</tt:city><tt:country>Argentina</tt:country></tt:location>
        <tt:location><tt:name>Belgrade</tt:name><tt:city>Beograd</tt:city><tt:country>Serbia</tt:country></tt:location>
      </tt:locations>
    </item>
    <item><title>Office Manager</title><link>https://career.avenga.com/jobs/2-office</link><tt:locations/></item>
  </channel></rss>`;
  assert.deepEqual(teamtailorJobs(rss), [
    { title: 'Growth & Partnerships Tester', description: '<p>Web &amp; API testing</p>', url: 'https://career.avenga.com/jobs/1-growth',
      publishedAt: '2026-12-21T13:33:15.000Z', location: 'Córdoba, Argentina / Beograd, Serbia', remote: 'hybrid' },
    { title: 'Office Manager', description: '', url: 'https://career.avenga.com/jobs/2-office', publishedAt: null, location: '', remote: '' }
  ]);
});

test("a Workday vacancy link carries the career site's name, without it Workday answers 404", () => {
  assert.equal(workdayJobUrl({ host: 'tsys.wd1.myworkdayjobs.com', site: 'TSYS' }, '/job/ISTANBUL--TRKIYE/QA-Engineer_R0075897'), 'https://tsys.wd1.myworkdayjobs.com/TSYS/job/ISTANBUL--TRKIYE/QA-Engineer_R0075897');
  assert.equal(workdayJobUrl({ host: 'tsys.wd1.myworkdayjobs.com', site: 'TSYS' }, undefined), null);
});

test('a career site\'s sitemap gives every vacancy once, titled by its link', () => {
  const xml = `<urlset><url><loc>https://careers.mastercard.com/us/en/vancouver-canada</loc></url>
    <url><loc>https://careers.mastercard.com/us/en/job/R-294065/Lead-Software-Engineer-in-Test</loc><lastmod>2026-12-27</lastmod></url>
    <url><loc>https://careers.mastercard.com/us/en/job/R-1/Manager%2C-Quality-Engineering</loc></url>
    <url><loc>https://careers.mastercard.com/us/en/job/R-294065/Lead-Software-Engineer-in-Test</loc></url></urlset>`;
  assert.deepEqual(sitemapJobs(xml), [
    { title: 'Lead Software Engineer in Test', url: 'https://careers.mastercard.com/us/en/job/R-294065/Lead-Software-Engineer-in-Test' },
    { title: 'Manager, Quality Engineering', url: 'https://careers.mastercard.com/us/en/job/R-1/Manager%2C-Quality-Engineering' }
  ]);
});

test('a sitemap without vacancies is an error, not an empty company', () => {
  assert.throws(() => sitemapJobs('<html>Just a moment...</html>'), /No vacancies/);
});
