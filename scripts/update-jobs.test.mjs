import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { countryOf } from './lib/country.mjs';
import { articleTitle, cardsOfFailed, collectJobs, fetchText, jsonLdJobs, normalizeUrl, pageJobTitle, statedPlace, stillOpen } from './update-jobs.mjs';

// Counts the requests a site gets when it answers with these headers.
async function requestsFor(headers, status = 429) {
  let requests = 0;
  const server = createServer((_, response) => { requests++; response.writeHead(status, headers).end(); });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  const error = await fetchText(`http://127.0.0.1:${server.address().port}/`).catch(e => e);
  server.close();
  return { requests, message: error.message, retryable: error.retryable };
}

test('a bot check is a refusal: no second request, a reason in the log, yesterday\'s cards kept', async () => {
  // retryable must not be false: boardJobs would then read the source as gone and drop its cards.
  assert.deepEqual(await requestsFor({ 'cf-mitigated': 'challenge' }), { requests: 1, message: '429 bot check', retryable: undefined });
});

test('AWS\'s bot check comes with a success code: it is a refusal too, not a page without vacancies', async () => {
  assert.deepEqual(await requestsFor({ 'x-amzn-waf-action': 'challenge' }, 202), { requests: 1, message: '202 bot check', retryable: undefined }); // Grid Dynamics
});

test('a plain 429 is still tried once more', async () => {
  assert.equal((await requestsFor({})).requests, 2);
});

test('a vacancy page is recognised by the same QA titles the site shows', () => {
  for (const title of ['Lead Software Engineer in Test', 'AQA Engineer (Backend) Middle+', 'Test Lead', 'Manual Tester I']) {
    assert.equal(pageJobTitle(`<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title })}</script><title>Careers</title>`), title);
  }
  assert.equal(pageJobTitle('<h1>Quality engineering</h1><title>Our teams</title>'), '');
});

test('a vacancy page says where the job is', () => {
  // Inetum: labels and values in separate blocks.
  assert.equal(statedPlace('<p><b>Country</b></p><div><p>Peru</p></div><p><b>Location</b></p><div><p>San Isidro</p></div>'), 'San Isidro, Peru');
  assert.equal(statedPlace('<p><b>Country</b></p><p>Morocco</p><p><b>Location</b></p><p>Casablanca</p>'), 'Casablanca, Morocco');
  assert.equal(statedPlace('<b>Locations</b> : Orlando, Florida, United States of America<br>'), 'Orlando, Florida, United States of America');
  assert.equal(statedPlace('<p>Location: Ho Chi Minh, Vietnam</p>'), 'Ho Chi Minh, Vietnam');
  assert.equal(statedPlace('<b>Location</b><i>· Warsaw, Poland</i>'), 'Warsaw, Poland');
  assert.equal(statedPlace('<b>Location(s)</b><p>Athens - Attikí - Greece</p>'), 'Athens - Attikí - Greece'); // Siemens
  assert.equal(statedPlace(`<p>Location: Lodz, PolandJob ID: R0123915 ${'Profession Engineering '.repeat(6)}</p>`), ''); // a whole advert after the label
  // SAP pages: codes and a postcode.
  assert.equal(statedPlace('<p>Location:</p><p>La Spezia, IT, 19124</p>'), 'La Spezia, IT, 19124');
  assert.equal(statedPlace('<p>Location:</p><p>Duncan, SC, US, 29334</p><p>Country/Region:</p><p>United States</p>'), 'Duncan, SC, United States');
  assert.equal(statedPlace('<p>Location:</p><p>Tangier, MA, 90000</p><p>Country/Region:</p><p>Morocco</p>'), 'Tangier, Morocco'); // not Massachusetts
  assert.equal(statedPlace('<p>Location:</p><p>GR</p>'), 'GR');
  assert.equal(statedPlace('<dt>Any Siemens location in</dt><dd>Al Qahirah - Egypt</dd><p>Apply</p>'), 'Al Qahirah - Egypt');
  assert.equal(statedPlace('<dt>Any Siemens location in</dt><dd>India</dd><dd>Philippines</dd><p>Apply</p><p>Egypt</p>'), 'India / Philippines');
  assert.equal(statedPlace('<b>Location</b><p>AI</p><b>Location</b><p>*</p><b>Country</b><p>Resume/CV</p>'), '');
  assert.equal(statedPlace('<p>Standort:</p><p>Wien, AT</p>'), 'Wien, AT');
  assert.equal(statedPlace('<p>Country/Region:</p><p>IL</p>'), 'Israel'); // QualityAI: under this label it cannot be Illinois
  assert.equal(statedPlace('<b>Location</b><i>in</i><a>Locations</a><a>ABOUT US</a>'), '');
  // Menus and country pickers are not places.
  assert.equal(statedPlace('<a>Locations</a><a>Insights</a><label>Country</label><select><option>Peru</option><option>Poland</option></select>'), '');
  assert.equal(statedPlace('<b>Location</b><i>Ho Chi Minh, Vietnam</i><b>Country</b><li>Australia</li>'), 'Ho Chi Minh, Vietnam');
  // A menu above the vacancy does not hide its place.
  assert.equal(statedPlace('<a>Locations</a><a>About us</a><b>Location:</b><span>Columbia, Maryland, United States</span>'), 'Columbia, Maryland, United States');
});

test('a place next to the vacancy title counts without a label', () => {
  const near = (...blocks) => statedPlace(`<title>QA Engineer</title><a>Germany</a><h1>QA Engineer</h1>${blocks.map(text => `<p>${text}</p>`).join('')}`, 'QA Engineer');
  assert.equal(near('Huskvarna, ', ', Sweden', 'Closing date: 12&#xA0;January'), 'Huskvarna, Sweden'); // Saab
  assert.equal(near('Austria', 'Graz, Vienna', 'Full time'), 'Graz, Vienna, Austria'); // QESTIT
  assert.equal(near('Regular', '&middot;', 'Poland/Warsaw'), 'Poland/Warsaw'); // Plan A
  assert.equal(near('Employment · Stockholm, Sweden'), 'Stockholm, Sweden'); // Functional Software
  assert.equal(near('Full Time', 'Engineering', 'Budapest', 'Senior'), 'Budapest'); // Quanloop
  assert.equal(countryOf(near('Cardiff,', 'United Kingdom of Great Britain and Northern Ireland')), 'United Kingdom');
  assert.equal(near('QA', 'South Korea, Seoul'), 'South Korea, Seoul'); // Global-e: the department is not another vacancy
  assert.equal(near('Los Angeles', 'Full time'), 'Los Angeles'); // Snap
  assert.equal(near('Apply For Job', 'Whitewater, WI', 'Posted on December 15, 2026'), 'Whitewater, WI'); // Husco
  assert.equal(near('Remote Deutschland', 'Vollzeit'), 'Remote Deutschland'); // Bikeleasing
  // Departments that look like codes, and cities that are also words.
  assert.equal(near('IT', 'Engineering, IT', 'HR', 'Best', 'Split'), '');
  // Company names, sentences and anything past the start of the description are not the job's place.
  assert.equal(near('Siemens Industry Software (India) Private Limited', 'STREAMWIDE Romania'), '');
  assert.equal(near('to join our team in La Spezia, Italy'), '');
  assert.equal(near('We are looking for an experienced engineer who will own the quality of our product.', 'Germany'), '');
  // Neither is the place of another vacancy, nor a list of countries.
  assert.equal(near('Apply now', 'Test Lead', 'Berlin'), '');
  assert.equal(near('Germany', 'France', 'Spain', 'Italy'), '');
  assert.equal(statedPlace('<h1>Open positions</h1><p>Berlin</p>', 'QA Engineer'), '');
});

test('a remote vacancy names the countries it hires in', () => {
  const place = posting => jsonLdJobs(`<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title: 'QA Engineer', url: 'https://example.com/jobs/1', ...posting })}</script>`,
    { company: 'Acme', location: 'Warsaw, Poland' }, 'https://example.com/jobs/1')[0].location;
  assert.equal(place({ jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: [{ '@type': 'Country', name: 'Argentina' }, { '@type': 'Country', name: 'Brazil' }] }), 'Remote, Argentina, Brazil');
  assert.equal(place({ jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: 'RO' }, jobLocation: { address: { addressLocality: '' } } }), 'Remote, Romania');
  assert.equal(place({ jobLocationType: 'TELECOMMUTE' }), 'Remote');
  assert.equal(place({ jobLocation: { address: { addressLocality: 'UNAVAILABLE', addressRegion: 'UNAVAILABLE', addressCountry: 'UNAVAILABLE' } } }), 'Warsaw, Poland');
  assert.equal(place({ jobLocation: { address: { addressLocality: 'Lyon', addressCountry: 'FR' } } }), 'Lyon, FR');
  assert.equal(place({ jobLocation: { address: { addressLocality: '[addressLocality]', addressRegion: '[addressRegion]', addressCountry: 'US' } } }), 'US'); // Experis
});

test('the title is not taken from a script that builds the page', () => {
  assert.equal(pageJobTitle('<script>/* first <h1>-Element */ const h1 = "test engineer";</script><h1>Test Engineer (uvGE)</h1>'), 'Test Engineer (uvGE)');
});

test('a vacancy page headed by its category keeps the title from the list', () => {
  const page = '<h1>Testing</h1><p>Location: London, Greater London</p><p>We are looking for a Full Stack QA Engineer.</p>'; // Miller Maxwell
  assert.equal(pageJobTitle(page, 'Full Stack QA Engineer'), 'Full Stack QA Engineer');
  assert.equal(pageJobTitle(page, 'Test Lead'), '');
  assert.equal(pageJobTitle('<a>Quality Assurance</a><h1>Our services</h1>', 'Quality Assurance'), '');
});

test('articles and landing pages are not vacancies', () => {
  for (const title of ['QA Engineer Career Path', 'QA engineer job description.', 'How to become a space test engineer in the UK', 'Life in quality assurance', 'Meet Victoria, Senior Security Test Engineer and avid reader',
    'Playtika QA Careers: Ensure Excellence in Gaming', 'Pure-play USA Software Testing Company | Professional QA Services Agency', 'QA is the whole job here.', "Offres d'emploi QA Engineer", 'משרות QA ידני', 'Trouvez votre prochaine offre d’emploi']) assert.ok(articleTitle.test(title), title);
  for (const title of ['Senior Quality Assurance | Acme Careers', 'QA Engineer for a product company', "We're Hiring a QA Engineer (AI)", 'Quality Assurance (Sénior)', 'IS QA Lead']) assert.ok(!articleTitle.test(title), title);
});

test('San Jose in California is not in Costa Rica', () => {
  assert.equal(countryOf('San Jose, CA, us'), 'United States');
  assert.equal(countryOf('San Jose, CA, USA'), 'United States');
  assert.equal(countryOf('San José, Costa Rica'), 'Costa Rica');
  assert.equal(countryOf('San Jose'), 'Costa Rica');
});

test('a link copied from HTML opens the page, not an error', () => {
  assert.equal(normalizeUrl('/JobDetails.aspx?Page=1&amp;JobID=2917#top', 'https://www.millermaxwell.co.uk/jobs'), 'https://www.millermaxwell.co.uk/JobDetails.aspx?Page=1&JobID=2917');
  assert.equal(normalizeUrl('mailto:jobs@example.com', 'https://example.com/'), null);
});

test('a vacancy the bot did not meet again stays while its page shows it open', async () => {
  const apply = '<a href="/form">Apply now</a>';
  const posting = validThrough => `<h1>QA Engineer</h1>${apply}<script type="application/ld+json">{"@type":"Organization","validThrough":"${validThrough}"}</script>`;
  const pages = {
    '/open': `<h1>QA Engineer</h1><p>Our software team tests an app.</p>${apply}`,
    '/unmarked': '<h1>QA Engineer</h1><p>Our software team tests an app. We review every application.</p>', // nowhere to apply
    '/valid': posting('2099-01-28'),
    '/expired': posting('2026-12-21T00:00'), // Whitehall
    '/filled': `<h1>QA Engineer</h1>${apply}<p>This position is no longer active</p><p>Either the position was filled, or the ad has expired.</p>`, // VoCoVo
    '/reused': `<h1>Test Automation Lead</h1>${apply}`,
    '/found': '<h1>QA Engineer</h1>', '/old': '<h1>QA Engineer</h1>', '/board': '<h1>QA Engineer</h1>', '/evidence': '<h1>QA Engineer</h1>'
  };
  const opened = [];
  const server = createServer((request, response) => {
    opened.push(request.url);
    if (request.url === '/moved') return response.writeHead(302, { location: '/open' }).end();
    if (request.url === '/refused') return response.writeHead(403).end();
    response.writeHead(200, { 'content-type': 'text/html' }).end(pages[request.url]);
  });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  const site = `http://127.0.0.1:${server.address().port}`;
  const daysAgo = days => new Date(Date.now() - days * 864e5).toISOString();
  const card = (path, more) => ({ id: `career-${path}`, title: 'QA Engineer', company: 'Acme', location: 'Lyon, France', url: site + path, source: 'Official career page · verified job', lastChecked: daysAgo(3), ...more });
  const previous = [...['/open', '/unmarked', '/valid', '/expired', '/filled', '/reused', '/moved', '/refused', '/found'].map(path => card(path)),
    card('/old', { lastChecked: daysAgo(15) }), card('/open', { company: 'Other' }),
    card('/board', { source: 'Greenhouse · official ATS' }), card('/evidence', { id: 'linkedin-evidence-acme', source: 'LinkedIn discovery · official company source' })];
  const kept = await stillOpen([{ url: `${site}/found` }], { type: 'career', company: 'Acme', location: 'Paris, France' }, previous);
  server.close();
  assert.deepEqual(kept.map(j => j.url.replace(site, '')), ['/open', '/valid', '/refused']); // a refusal says nothing, the 14 days go on
  assert.deepEqual(kept.map(j => [j.company, j.location, j.lastChecked]), kept.map(() => ['Acme', 'Lyon, France', previous[0].lastChecked]));
  assert.ok(!opened.some(path => ['/found', '/old', '/board', '/evidence'].includes(path)), opened.join(' '));
});

test('a vacancy gone from the company\'s own site map is closed, even if its page still opens', async t => {
  const others = Array.from({ length: 12 }, (_, n) => `/en/jobs/tester-${n}`);
  const xml = paths => `<urlset>${paths.map(path => `<url><loc>${site}${path}</loc></url>`).join('')}</urlset>`;
  const answers = { '/robots.txt': () => `User-agent: *\nSitemap: ${site}/index.xml`, '/index.xml': () => `<sitemapindex><sitemap><loc>${site}/jobs.xml</loc></sitemap></sitemapindex>`, '/jobs.xml': () => xml([...others, '/en/jobs/QA,%20Lead/']) };
  const server = createServer((request, response) => response.writeHead(200, { 'content-type': 'text/html' }).end(answers[request.url]?.() ?? '<h1>QA Engineer</h1><a href="/form">Apply now</a>'));
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  t.after(() => server.close());
  const site = `http://127.0.0.1:${server.address().port}`;
  const card = path => ({ id: `career-${path}`, title: 'QA Engineer', company: 'Acme', location: 'Lyon, France', url: site + path, source: 'Official career page · verified job', lastChecked: new Date().toISOString() });
  const kept = async () => (await stillOpen([], { type: 'career', company: 'Acme', location: 'Paris, France' }, ['/jobs/qa%2C%20lead', '/jobs/closed', '/careers/2026/other-kind'].map(card))).map(j => j.url.replace(site, ''));
  assert.deepEqual(await kept(), ['/jobs/qa%2C%20lead', '/careers/2026/other-kind']); // the map lists no pages like the last one, so it says nothing about it
  delete answers['/jobs.xml']; // the map cannot be read
  assert.deepEqual(await kept(), ['/jobs/qa%2C%20lead', '/jobs/closed', '/careers/2026/other-kind']);
});

test('when a career page refuses the bot, its vacancies whose own pages are closed go at once', async t => {
  const pages = { '/open': '<h1>QA Engineer</h1><a href="/form">Apply now</a>', '/closed': '<h1>QA Engineer</h1><p>This job has expired.</p>' };
  const server = createServer((request, response) => response.writeHead(pages[request.url] ? 200 : 403, { 'content-type': 'text/html' }).end(pages[request.url]));
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  t.after(() => server.close());
  const site = `http://127.0.0.1:${server.address().port}`;
  const card = (path, source) => ({ id: `career-${path}`, title: 'QA Engineer', company: 'Acme', location: 'Lyon, France', url: site + path, source, lastChecked: new Date().toISOString() });
  const page = 'Official career page · verified job · cached after temporary source error';
  const cards = [card('/board', 'Greenhouse · official ATS'), card('/open', page), card('/closed', page), card('/refused', page)];
  assert.deepEqual((await cardsOfFailed({ type: 'career', company: 'Acme', location: 'Paris, France' }, cards)).map(j => j.url.replace(site, '')), ['/board', '/open', '/refused']);
});

test('a quick run stops at a company it does not know', async () => {
  await assert.rejects(collectJobs({ only: ['Siemens', 'Simens'] }), /Simens/);
});
