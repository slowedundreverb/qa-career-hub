import test from 'node:test';
import assert from 'node:assert/strict';
import { companyBoard, editorialPath, jobBoardsIn, ownBoard } from './lib/career-urls.mjs';

// Career pages link employee stories and news from their jobs sections; a story titled "The art of test automation" is not a vacancy.
test('stories, blogs and news are not vacancies', () => {
  for (const u of ['https://www.cegeka.com/en/be/jobs/our-stories/the-art-of-test-automation-kevin-boutsen', 'https://x.com/careers/blog/qa-at-x', 'https://x.com/news/2026/qa-team', 'https://x.com/jobs/customer-stories/test'])
    assert.ok(editorialPath.test(new URL(u).pathname), u);
  for (const u of ['https://x.com/jobs/qa-engineer-12345', 'https://x.com/careers/news-editor', 'https://x.com/vacancies/senior-tester'])
    assert.ok(!editorialPath.test(new URL(u).pathname), u);
});

test('job boards are found in career page markup, embeds and escaped JSON included', () => {
  const html = `
    <script src="https://jobs.ashbyhq.com/salmon-group/embed?version=2"></script>
    <a href="https://jobs.ashbyhq.com/salmon-group?embed=js">Roles</a>
    <script>{"board":"https:\/\/boards.greenhouse.io\/embed\/job_board\/js?for=netskope"}</script>
    <a href="https://job-boards.greenhouse.io/netskope/jobs/123">QA</a>
    <a href="https://jobs.eu.lever.co/acme/abc-123">Lever</a>
    <a href="https://apply.workable.com/dvi-solution/j/ABC123/">Workable</a>
    <a href="https://apply.workable.com/j/XYZ987">short link</a>
    <a href="https://careers.smartrecruiters.com/SopraSteria1">SR</a>
    <a href="https://jobs.smartrecruiters.com/SopraSteria1/7438-qa">SR job</a>
    <script src="https://app.teamtailor.com/widget.js"></script>
    <a href="https://bridge351.teamtailor.com/jobs">TT</a>
    <a href="https://intel.wd1.myworkdayjobs.com/en-US/External">WD</a>
    <a href="https://intel.wd1.myworkdayjobs.com/External/job/Gdansk/QA_JR1">WD job</a>
    <a href="https://acme-labs.bamboohr.com/careers">Bamboo</a>
    <a href="https://www.bamboohr.com/">HR software</a>`;
  assert.deepEqual(jobBoardsIn(html), [
    { type: 'ashby', token: 'salmon-group' },
    { type: 'greenhouse', token: 'netskope' },
    { type: 'lever', token: 'acme', apiRegion: 'eu' },
    { type: 'workable', token: 'dvi-solution' },
    { type: 'smartrecruiters', token: 'SopraSteria1' },
    { type: 'teamtailor', host: 'bridge351.teamtailor.com' },
    { type: 'workday', host: 'intel.wd1.myworkdayjobs.com', tenant: 'intel', site: 'External' },
    { type: 'bamboohr', token: 'acme-labs' }
  ]);
  assert.deepEqual(jobBoardsIn('<a href="https://boards-api.greenhouse.io/v1/boards/clickhouse/jobs">'), [{ type: 'greenhouse', token: 'clickhouse' }]);
  assert.deepEqual(jobBoardsIn('<p>No board here, just https://www.lever.co and https://www.greenhouse.com</p>'), []);
});

test("a career page's board counts only when it is the one board and carries the company's name", () => {
  const salmon = { type: 'ashby', token: 'salmon-group' };
  assert.deepEqual(ownBoard([salmon], { company: 'Salmon Group Ltd', url: 'https://salmon.ph/help' }), salmon);
  const tmx = { type: 'workday', host: 'tmx.wd3.myworkdayjobs.com', tenant: 'tmx', site: 'TMX' };
  assert.deepEqual(ownBoard([tmx], { company: 'TMX Group', url: 'https://www.tmx.com/careers' }), tmx);
  // A job portal or agency page that links one client's board must not take over that client's vacancies.
  assert.equal(ownBoard([{ type: 'greenhouse', token: 'wargaming' }], { company: 'Jobs In Cyprus - Job Portal', url: 'https://jobsincyprus.cy/find-jobs/' }), null);
  assert.equal(ownBoard([salmon, { type: 'lever', token: 'salmon' }], { company: 'Salmon Group Ltd', url: 'https://salmon.ph/' }), null);
  assert.equal(ownBoard([], { company: 'Salmon Group Ltd', url: 'https://salmon.ph/' }), null);
  // Generic words in a name ("Group", "Solutions", "Careers") never make a match on their own.
  assert.equal(ownBoard([{ type: 'greenhouse', token: 'solutionsgroup' }], { company: 'Apex Solutions Group', url: 'https://careers.example.org/' }), null);
});

test('board links in unicode-escaped JSON, regional Teamtailor hosts and locale paths are read right', () => {
  assert.deepEqual(jobBoardsIn('{"url":"https:\\u002F\\u002Fapiuxtech.na.teamtailor.com\\u002Fjobs"}'), [{ type: 'teamtailor', host: 'apiuxtech.na.teamtailor.com' }]);
  assert.deepEqual(jobBoardsIn('<script src="https://tt.teamtailor.com/x.js"></script><a href="https://api.teamtailor.com/v1">'), []);
  assert.deepEqual(jobBoardsIn('<a href="https://applus.wd3.myworkdayjobs.com/es/ApplusCareers">'), [{ type: 'workday', host: 'applus.wd3.myworkdayjobs.com', tenant: 'applus', site: 'ApplusCareers' }]);
  // SmartRecruiters' own app paths are not company boards.
  assert.deepEqual(jobBoardsIn('<a href="https://jobs.smartrecruiters.com/my-applications">x</a><a href="https://jobs.smartrecruiters.com/oneclick-ui/company/1">y</a>'), []);
});

test("BambooHR's own asset hosts and other companies' boards next to the company's board are ignored", () => {
  const html = `<div id="BambooHR" data-domain="investortools.bamboohr.com"></div>
    <script src="https://staticfe.bamboohr.com/x.js"></script><img src="https://images7.bamboohr.com/1/logo.png">
    <a href="https://investortools.bamboohr.com/careers/12">QA</a>`;
  assert.deepEqual(jobBoardsIn(html), [{ type: 'bamboohr', token: 'investortools' }]);
  const polygon = { type: 'smartrecruiters', token: 'polygontechnology' };
  assert.deepEqual(ownBoard([polygon, { type: 'smartrecruiters', token: 'external-referrals' }], { company: 'Polygon Technology', url: 'https://polygontechnology.io/careers' }), polygon);
});

test('a company word matches whole words of a board name, not letters inside another word', () => {
  assert.equal(ownBoard([{ type: 'lever', token: 'marketing-agency' }], { company: 'ING Bank', url: 'https://www.ing.com/careers' }), null);
  assert.equal(ownBoard([{ type: 'greenhouse', token: 'ingenico' }], { company: 'ING Bank', url: 'https://www.ing.com/careers' }), null);
  assert.equal(ownBoard([{ type: 'workday', host: 'ab.wd1.myworkdayjobs.com', tenant: 'ab', site: 'cde' }], { company: 'XTM', url: 'https://xtm.cloud/careers' }), null);
  // Longer words may start a board name ("veeam" in "veeamsoftware"); camelCase and dashes split it.
  const veeam = { type: 'greenhouse', token: 'veeamsoftware' };
  assert.deepEqual(ownBoard([veeam], { company: 'Veeam Software', url: 'https://careers.veeam.com/' }), veeam);
  const aven = { type: 'workday', host: 'ah.wd108.myworkdayjobs.com', tenant: 'ah', site: 'AvenHospitalityJobs' };
  assert.deepEqual(ownBoard([aven], { company: 'Aven Hospitality', url: 'https://avenhospitality.com/careers' }), aven);
  const seb = { type: 'lever', token: 'seb', apiRegion: 'eu' };
  assert.deepEqual(ownBoard([seb], { company: 'SEB Latvija', url: 'https://sebgroup.lv/careers' }), seb);
  // Names written together or apart on either side still match.
  const thinkCell = { type: 'ashby', token: 'think-cell' };
  assert.deepEqual(ownBoard([thinkCell], { company: 'thinkcell', url: 'https://www.think-cell.com/en/career' }), thinkCell);
  const tpLink = { type: 'workday', host: 'tplink.wd503.myworkdayjobs.com', tenant: 'tplink', site: 'External' };
  assert.deepEqual(ownBoard([tpLink], { company: 'TP-Link', url: 'https://www.tp-link.com/careers' }), tpLink);
  const miniMed = { type: 'workday', host: 'mdtkangaroo.wd108.myworkdayjobs.com', tenant: 'mdtkangaroo', site: 'MiniMedCareers' };
  assert.deepEqual(ownBoard([miniMed], { company: 'MiniMed', url: 'https://www.minimed.com/careers' }), miniMed);
  // Words of a shared or generic career host say nothing about the company.
  assert.equal(ownBoard([{ type: 'ashby', token: 'talent-partners' }], { company: 'Quiet Co', url: 'https://talent.sites.google.com/view/x' }), null);
});

test('prose punctuation and Lever asset paths are not board names', () => {
  assert.deepEqual(jobBoardsIn('See jobs.ashbyhq.com/acme. Thanks'), [{ type: 'ashby', token: 'acme' }]);
  assert.deepEqual(jobBoardsIn('<link href="https://jobs.lever.co/static/css/x.css">'), []);
});

test('a company whose pages name no board is read from the board its LinkedIn role links to', () => {
  const owner = { company: 'Wargaming', url: 'https://wargaming.com/en/news/Early-Career-Opportunities-at-Wargaming/' };
  const role = 'https://job-boards.greenhouse.io/wargamingen/jobs/8125555';
  assert.equal(companyBoard(['<a href="/en/careers/">Careers</a>', role], owner)?.token, 'wargamingen');
  // The company's own page wins over an older LinkedIn link, and a board read elsewhere is not read twice.
  assert.equal(companyBoard(['<a href="https://jobs.lever.co/wargaming/1">Jobs</a>', role], owner)?.type, 'lever');
  assert.equal(companyBoard(['', role], owner, () => true), null);
  assert.equal(companyBoard(['', ''], owner), null);
});
