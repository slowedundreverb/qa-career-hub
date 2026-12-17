import { companies } from './data/companies.js';
import { companyLogos } from './data/company-logos.js';
import { jobs, linkedinJobs, jobMeta } from './data/jobs.js';
import { curriculum as curriculumRu, tracks as tracksRu } from './data/curriculum.js';
import { questions as questionsRu } from './data/questions.js';
import { curriculumEn, tracksEn, questionsEn } from './data/english-content.js';
import { localizeDocument, translateUiText } from './i18n.js';
import { worldMap } from './data/world-map.js';
import { isAgency, sectorOf } from './sectors.js';
import { priorityCountries, priorityCountryOf, isPriorityCountry } from './priority-countries.js';

const app = document.querySelector('#app');
const saved = JSON.parse(localStorage.getItem('qa-hub-state') || '{}');
const learningContentVersion = 'interview-theory-2026-08-09';
const savedLearningIsCurrent = saved.learningContentVersion === learningContentVersion;
let versionHistory = { repository: '', commits: [], loading: true };
const cachedJobs = JSON.parse(sessionStorage.getItem('qa-hub-jobs') || 'null');
if (cachedJobs?.jobs?.length && new Date(cachedJobs.meta?.generatedAt || 0) > new Date(jobMeta.generatedAt || 0)) {
  jobs.splice(0, jobs.length, ...cachedJobs.jobs);
  linkedinJobs.splice(0, linkedinJobs.length, ...(cachedJobs.linkedinJobs || []));
  Object.assign(jobMeta, cachedJobs.meta);
}
const modeFromHash = () => location.hash.includes('versions') ? 'versions' : location.hash.includes('learn') ? 'learn' : location.hash.includes('stats') ? 'stats' : 'jobs';
const state = {
  mode: modeFromHash(),
  locale: saved.locale === 'en' ? 'en' : 'ru',
  learnView: saved.learnView || 'roadmap',
  jobSearch: '', jobSearchDraft: '', type: 'all', company: 'all', format: 'all', level: 'all', fresh: 'all', location: 'all', sort: 'fit', jobFiltersOpen: false, jobsShown: 50,
  companySearch: '', companySearchDraft: '', companyOpenFirst: true, companiesOpen: false,
  favoritesOnly: false,
  track: saved.locale === 'en' ? 'All' : 'Все', theorySearch: '', theorySearchDraft: '', knowledgeCategory: saved.locale === 'en' ? 'All' : 'Все', selectedTopic: null, quizCategory: savedLearningIsCurrent ? saved.quizCategory || (saved.locale === 'en' ? 'All' : 'Все') : (saved.locale === 'en' ? 'All' : 'Все'),
  completed: new Set(savedLearningIsCurrent ? saved.completed || [] : []),
  favorites: new Set(saved.favorites || []),
  quiz: savedLearningIsCurrent && saved.quiz?.set?.length === 10 ? saved.quiz : null,
  quizStats: savedLearningIsCurrent ? saved.quizStats || { answered: 0, correct: 0 } : { answered: 0, correct: 0 },
  statsCountry: null, statsView: null,
  settingsOpen: false
};

let curriculum = state.locale === 'en' ? curriculumEn : curriculumRu;
let tracks = state.locale === 'en' ? tracksEn : tracksRu;
let questions = state.locale === 'en' ? questionsEn : questionsRu;
const allLabel = () => state.locale === 'en' ? 'All' : 'Все';
const setLocaleContent = () => {
  curriculum = state.locale === 'en' ? curriculumEn : curriculumRu;
  tracks = state.locale === 'en' ? tracksEn : tracksRu;
  questions = state.locale === 'en' ? questionsEn : questionsRu;
};

const esc = (s='') => String(s).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const tr = (value) => translateUiText(value, state.locale);
const navIcon = name => {
  const paths = {
    jobs: '<path d="M4 8h16v11H4z"/><path d="M9 8V5h6v3M4 12h16"/>',
    companies: '<path d="M5 20V5h10v15M15 10h4v10M8 8h4M8 12h4M8 16h4"/>',
    favorites: '<path d="M20.8 5.8a5.2 5.2 0 0 0-7.4 0L12 7.2l-1.4-1.4a5.2 5.2 0 1 0-7.4 7.4L12 22l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z"/>',
    roadmap: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h4a4 4 0 0 1 4 4v0a4 4 0 0 1-4 4H8a4 4 0 0 0-4 4v0"/>',
    knowledge: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H11v17H7.5A3.5 3.5 0 0 0 4 22V5.5ZM20 5.5A3.5 3.5 0 0 0 16.5 2H13v17h3.5A3.5 3.5 0 0 1 20 22V5.5Z"/>',
    quiz: '<path d="M4 4h16v12H9l-5 4V4Z"/><path d="m9 10 2 2 4-4"/>'
  };
  return `<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
};
const cleanJobText = (value='') => {
  const decoder=document.createElement('textarea');
  decoder.innerHTML=String(value);
  let text=decoder.value.replace(/<[^>]*>/g,' ');
  const hasMarkupDebris=/(?:^|\s)\/(?:p|div|span|strong|em|ul|ol|li|h[1-6]|section)(?=\s|$)|\b(?:class|data-[\w-]+|style|lang)\s*=/i.test(text);
  if(hasMarkupDebris){
    text=text
      .replace(/\b(?:class|data-[\w-]+|style|lang)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s]+)?/gi,' ')
      .replace(/(?:^|\s)\/?(?:p|div|span|strong|em|ul|ol|li|h[1-6]|section|br)(?=\s|$)/gi,' ')
      .replace(/\b(?:nbsp|quot)\b/gi,' ');
  }
  return text.replace(/\s+/g,' ').trim();
};
const initials = name => name.split(/\s+/).map(x => x[0]).join('').slice(0,2).toUpperCase();
const jobCountry = job => job.country || (/cyprus|limassol|nicosia|paphos/i.test(job.location||'') ? 'Cyprus' : /remote|global|worldwide|anywhere/i.test(job.location||'') ? 'Worldwide' : 'Country not specified');
const watchedCompanies = () => companies;
const companyKey = name => String(name).replace(/\.US$/,'').replace(/\s*\/\s*Gen Digital$/,'').trim().toLowerCase();
const careerUrls = new Map(companies.map(c => [companyKey(c.name), c.careerUrl]));
// Saved ids of vacancies that left the snapshot stay in storage but are not counted.
const savedCount = () => jobs.filter(j => state.favorites.has(j.id) && j.status !== 'closed').length;
const companyLogo = (name, small=false) => {
  const logo=companyLogos[companyKey(name)];
  return `<span class="company-logo${small?' small':''}" style="--h:${(name.length*31)%360}"><span>${esc(initials(name))}</span>${logo?`<img src="${esc(logo)}" alt="" loading="lazy" onerror="this.remove()">`:''}</span>`;
};
const date = value => value ? new Intl.DateTimeFormat(state.locale === 'en' ? 'en-GB' : 'ru', { day:'2-digit', month:'short' }).format(new Date(value)) : '—';
const save = () => localStorage.setItem('qa-hub-state', JSON.stringify({
  completed:[...state.completed], favorites:[...state.favorites], quizStats: state.quizStats,
  quiz: state.quiz, quizCategory: state.quizCategory, learnView: state.learnView,
  locale: state.locale, learningContentVersion
}));
const shuffle = arr => [...arr].sort(() => Math.random() - .5);
const sourceWarning = count => count % 10 === 1 && count % 100 !== 11
  ? `${count} источник требует перепроверки`
  : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
    ? `${count} источника требуют перепроверки`
    : `${count} источников требуют перепроверки`;

async function loadVersionHistory() {
  try {
    const response=await fetch('./versions.json',{cache:'no-store'});
    if(!response.ok) throw new Error('Version history unavailable');
    versionHistory={...(await response.json()),loading:false};
  } catch {
    versionHistory={repository:'https://github.com/slowedundreverb/qa-career-hub',commits:[],loading:false};
  }
  const versionButton=document.querySelector('.versions-button');
  const currentVersion=versionHistory.commits?.[0]?.version;
  if(versionButton&&currentVersion){
    versionButton.textContent=`v${currentVersion}`;
    versionButton.setAttribute('aria-label',tr(`История версий, текущая версия v${currentVersion}`));
  }
  if(state.mode==='versions') renderVersions();
}

function shell(content) {
  state.settingsOpen=false;
  app.innerHTML = `
    <div class="ambient ambient-a"></div><div class="ambient ambient-b"></div>
    <header class="topbar">
      <a class="brand" href="#jobs" data-mode="jobs" aria-label="QA Career Hub">
        <span class="brand-mark">Q</span><span>QA<span class="brand-accent">/</span>HUB</span>
      </a>
      <nav class="mode-switch ${['jobs','learn','stats'].includes(state.mode) ? `show-${state.mode}` : 'is-muted'}" aria-label="Главные разделы">
        <button class="mode-btn ${state.mode === 'jobs' ? 'active' : ''}" data-mode="jobs"><span>01</span> Вакансии</button>
        <button class="mode-btn ${state.mode === 'learn' ? 'active' : ''}" data-mode="learn"><span>02</span> Подготовка</button>
        <button class="mode-btn ${state.mode === 'stats' ? 'active' : ''}" data-mode="stats"><span>03</span> Статистика</button>
      </nav>
      <div class="settings-wrap">
        <div class="language-switch" role="group" aria-label="Язык интерфейса">
          <button type="button" data-locale="ru" class="${state.locale==='ru'?'active':''}" aria-pressed="${state.locale==='ru'}">RU</button>
          <button type="button" data-locale="en" class="${state.locale==='en'?'active':''}" aria-pressed="${state.locale==='en'}">EN</button>
        </div>
        <a class="versions-button ${state.mode==='versions'?'active':''}" href="#versions" aria-label="История версий${versionHistory.commits?.[0]?.version?`, текущая версия v${versionHistory.commits[0].version}`:''}">${versionHistory.commits?.[0]?.version?`v${versionHistory.commits[0].version}`:'v…'}</a>
        <button class="settings-button" id="settings-button" aria-label="Настройки" aria-expanded="false" aria-controls="settings-menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 9 19.37a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.08A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63 1.7 1.7 0 0 0 10 3.08V3h4v.08A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9 1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z"/></svg>
        </button>
        <section class="settings-menu" id="settings-menu" aria-label="Меню настроек">
          <div class="settings-section">
            <span class="kicker">ОБУЧЕНИЕ</span><h3>Прогресс обучения</h3>
            <p>Автоматически сохраняется в этом браузере.</p>
            <div class="settings-progress"><span>${state.completed.size} / ${curriculum.length} тем</span><span>${state.quizStats.answered} ответов</span></div>
            <button class="settings-reset" id="reset-training-progress">Сбросить прогресс</button>
          </div>
          <div class="settings-section settings-vacancies" id="settings-vacancies">
            <span class="kicker">ВАКАНСИИ</span><h3>Актуальность вакансий</h3>
            <p id="settings-update-status">${jobMeta.generatedAt ? `Последняя проверка: ${date(jobMeta.generatedAt)}` : 'Данные ещё не проверялись'}</p>
            <button class="settings-refresh" id="settings-refresh-jobs">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7"/></svg>
              <span>Проверить актуальность</span>
            </button>
          </div>
        </section>
      </div>
    </header>
    ${content}
    <div id="toast" class="toast" role="status"></div>`;
  localizeDocument(app, state.locale);
  bindGlobal();
  bindMobileNavigation();
}

let mobileNavigationCleanup;

function bindMobileNavigation() {
  mobileNavigationCleanup?.();
  document.querySelectorAll('.mobile-navigation-spacer').forEach(spacer=>spacer.remove());
  document.querySelectorAll('.sidebar, .learn-sidebar').forEach(banner=>banner.classList.remove('is-collapsing','is-condensed','is-fixed'));
  mobileNavigationCleanup=undefined;
}

function bindGlobal() {
  document.querySelectorAll('[data-locale]').forEach(button => button.addEventListener('click', () => {
    const locale=button.dataset.locale;
    if(locale===state.locale) return;
    state.locale=locale;
    setLocaleContent();
    state.track=allLabel();
    state.knowledgeCategory=allLabel();
    state.quizCategory=allLabel();
    state.quiz=null;
    state.selectedTopic=null;
    save();
    render();
  }));
  document.querySelectorAll('[data-mode]').forEach(el => el.addEventListener('click', e => {
    e.preventDefault();
    const targetMode=el.dataset.mode;
    if(targetMode===state.mode) return;
    const switcher=document.querySelector('.mode-switch');
    const animated=['jobs','learn','stats'].includes(targetMode);
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(animated&&switcher){
      switcher.classList.remove('show-jobs','show-learn','show-stats','is-muted');
      switcher.classList.add(`show-${targetMode}`,'switching');
      document.querySelectorAll('.mode-btn').forEach(button=>button.classList.toggle('active',button.dataset.mode===targetMode));
    }
    window.setTimeout(()=>{
      state.mode=targetMode;
      state.selectedTopic=null;
      location.hash=targetMode;
    },animated&&!reduceMotion?300:0);
  }));
  const settingsButton=document.querySelector('#settings-button');
  const settingsMenu=document.querySelector('#settings-menu');
  settingsButton?.addEventListener('click',e=>{
    e.stopPropagation();
    state.settingsOpen=!state.settingsOpen;
    settingsMenu?.classList.toggle('open',state.settingsOpen);
    settingsButton.setAttribute('aria-expanded',String(state.settingsOpen));
  });
  document.querySelector('#reset-training-progress')?.addEventListener('click',resetTrainingProgress);
  document.querySelector('#settings-refresh-jobs')?.addEventListener('click',refreshJobs);
}

document.addEventListener('click',e=>{
  if(state.settingsOpen&&!e.target.closest('.settings-wrap')){
    state.settingsOpen=false;
    document.querySelector('#settings-menu')?.classList.remove('open');
    document.querySelector('#settings-button')?.setAttribute('aria-expanded','false');
  }
});

function resetTrainingProgress(){
  if(!confirm(state.locale === 'en' ? 'Reset completed topics, the current session, and trainer statistics?' : 'Сбросить пройденные темы, текущую сессию и статистику тренажёра?')) return;
  state.completed.clear();
  state.quizStats={answered:0,correct:0};
  state.quiz=null;
  state.quizCategory=allLabel();
  state.learnView='roadmap';
  state.settingsOpen=false;
  save();
  render();
  toast(state.locale === 'en' ? 'Learning progress has been reset' : 'Учебный прогресс сброшен');
}

function jobType(j) {
  const v = `${j.title} ${(j.technologies || []).join(' ')}`.toLowerCase();
  if (v.includes('sdet')) return 'sdet';
  if (v.includes('java')) return 'java';
  if (v.includes('automat')) return 'aqa';
  return 'manual';
}

// Publication time in ms, 0 when the source gave no date or one in an unknown format.
const published = j => Date.parse(j.publishedAt) || 0;

const searchText = new WeakMap();
const haystack = j => searchText.get(j) || searchText.set(j, `${j.title} ${j.company} ${j.industry||''} ${j.location} ${(j.technologies || []).join(' ')}`.toLowerCase()).get(j);

// One predicate for the list and for facet counts: `skip` leaves one filter out, so a chip counts what it would show.
function jobMatches(j, skip) {
  const since = state.fresh === 'all' ? 0 : Date.now() - state.fresh * 864e5;
  const country = state.location.startsWith('country:') ? state.location.slice(8) : '';
  const place = state.location.startsWith('place:') ? state.location.slice(6) : '';
  const europeRemote = j.format === 'Remote' && /europe|global|worldwide|anywhere/i.test(j.location);
  return j.status !== 'closed' &&
    (!state.favoritesOnly || state.favorites.has(j.id)) &&
    (!state.jobSearch || haystack(j).includes(state.jobSearch.toLowerCase())) &&
    (skip === 'type' || state.type === 'all' || jobType(j) === state.type) &&
    (skip === 'company' || state.company === 'all' || companyKey(j.company) === companyKey(state.company)) &&
    (skip === 'format' || state.format === 'all' || j.format === state.format) &&
    (skip === 'level' || state.level === 'all' || j.level === state.level) &&
    (skip === 'fresh' || !since || published(j) >= since) &&
    (skip === 'location' || state.location === 'all' || j.region?.toLowerCase() === state.location || (state.location === 'priority' && isPriorityCountry(j.country)) || (place && String(j.country||'').split(' / ').includes(place)) || (state.location === 'remote' && j.format === 'Remote') || (country && (j.location.toLowerCase().includes(country) || europeRemote)));
}

// Priority countries lead the feed whichever sort is chosen.
function filteredJobs() {
  return jobs.filter(j => jobMatches(j))
    .sort((a,b) => isPriorityCountry(b.country) - isPriorityCountry(a.country) || (state.sort === 'fit' ? (b.matchScore||0)-(a.matchScore||0) : published(b)-published(a)));
}

function facetCounts(skip, valuesOf) {
  const counts = new Map();
  for (const j of jobs) if (jobMatches(j, skip)) for (const value of valuesOf(j)) counts.set(value, (counts.get(value) || 0) + 1);
  return counts;
}

const roleLabels = { manual: 'Manual QA', aqa: 'Automation', java: 'Java AQA', sdet: 'SDET' };
const freshLabels = { 1: 'Сутки', 3: '3 дня', 7: 'Неделя', 14: '2 недели', 30: 'Месяц' };

// Single-choice chips; pressing the active one clears the filter. Options with nothing to show are disabled.
const chipGroup = (key, label, options, counts, extra = '') => `<section class="filter-group" aria-label="${label}">
  <h2>${label}</h2>
  <div class="filter-chips">${options.map(([value, text]) => {
    const active = state[key] === value;
    const count = counts.get(value) || 0;
    return `<button type="button" class="filter-chip${active ? ' active' : ''}" data-filter="${key}" data-value="${esc(value)}" aria-pressed="${active}" ${!active && !count ? 'disabled' : ''}>${esc(text)}<span>${formatCount(count)}</span></button>`;
  }).join('')}</div>${extra}
</section>`;

// All 3.6k cards plus the company directory came to ~135k DOM nodes and froze the tab for a second, so the list is paged.
const JOBS_PAGE = 50;
let lastJobsFilter = '';

function renderJobs() {
  // A chip click re-renders the whole sidebar, so its scroll and the pressed control are carried over.
  const sidebarTop = document.querySelector('.sidebar')?.scrollTop || 0;
  const pressed = document.activeElement?.dataset || {};
  const refocus = pressed.filter ? `[data-filter="${pressed.filter}"][data-value="${CSS.escape(pressed.value)}"]` : pressed.sort ? `[data-sort="${pressed.sort}"]` : '';
  // The company directory is rebuilt only while open (the async close event fires too late to rely on).
  if (document.querySelector('#companies-dialog')?.open === false) state.companiesOpen = false;
  const list = filteredJobs();
  const filterKey = JSON.stringify([state.favoritesOnly, state.jobSearch, state.type, state.company, state.format, state.level, state.fresh, state.location, state.sort]);
  if (filterKey !== lastJobsFilter) { lastJobsFilter = filterKey; state.jobsShown = JOBS_PAGE; }
  const active = jobs.filter(j => j.status === 'active').length;
  const watchlist=watchedCompanies();
  const regions=[...new Set(jobs.map(j=>j.region||'Other'))].sort((a,b)=>a.localeCompare(b));
  const employers=[...new Set(watchlist.map(company=>company.name))].sort((a,b)=>a.localeCompare(b));
  const activeFilterCount=[state.location,state.company,state.type,state.level,state.format,state.fresh].filter(value=>value!=='all').length;
  const focusCountries=['Germany','Spain','Netherlands','Italy','France','Ireland'];
  const placeChips=[['priority','Приоритетные'],...priorityCountries.map(c=>[`place:${c.name}`,regionName(c.code)])];
  const otherPlaces=[['remote','Только remote'],...focusCountries.map(x=>[`country:${x.toLowerCase()}`,`${x} + remote EU`]),...regions.map(x=>[x.toLowerCase(),x])];
  const placeCounts=facetCounts('location',j=>{
    const places=String(j.country||'').split(' / ').filter(name=>priorityCountries.some(c=>c.name===name));
    return places.length?['priority',...places.map(name=>`place:${name}`)]:[];
  });
  const freshCounts=facetCounts('fresh',j=>{ const p=published(j); return p?Object.keys(freshLabels).filter(days=>p>=Date.now()-days*864e5):[]; });
  const locationLabel=[...placeChips,...otherPlaces].find(([value])=>value===state.location)?.[1];
  const applied=[
    state.jobSearch&&['jobSearch',`«${state.jobSearch}»`],
    state.location!=='all'&&['location',locationLabel||state.location],
    state.type!=='all'&&['type',roleLabels[state.type]],
    state.level!=='all'&&['level',state.level],
    state.format!=='all'&&['format',workFormats[state.format]],
    state.fresh!=='all'&&['fresh',{1:'За сутки',3:'За 3 дня',7:'За неделю',14:'За 2 недели',30:'За месяц'}[state.fresh]],
    state.company!=='all'&&['company',state.company]
  ].filter(Boolean);
  shell(`<main class="jobs-layout">
    <aside class="sidebar">
      <div class="eyebrow">CAREER CONTROL</div>
      <div class="side-nav">
        <button id="show-all-jobs" class="${state.favoritesOnly?'':'active'}"><span>${navIcon('jobs')}</span> Все вакансии <b>${active}</b></button>
        <button id="show-companies"><span>${navIcon('companies')}</span> Компании <b>${watchlist.length}</b></button>
        <button id="show-favorites" class="${state.favoritesOnly?'active':''}"><span>${navIcon('favorites')}</span> Сохранённые <b>${savedCount()}</b></button>
      </div>
      <div class="filterbar ${state.jobFiltersOpen?'filters-open':''}">
        <form class="search job-search-form" id="job-search-form">
          <input id="job-search" value="${esc(state.jobSearchDraft)}" placeholder="Должность, компания или технология" aria-label="Поиск вакансий" />
          <button class="job-search-button" type="submit" aria-label="Выполнить поиск" title="Выполнить поиск">⌕</button>
        </form>
        <button class="mobile-filter-toggle" id="mobile-filter-toggle" type="button" aria-expanded="${state.jobFiltersOpen}" aria-controls="job-filter-options"><span>${state.jobFiltersOpen?'Скрыть':'Фильтры'}</span>${activeFilterCount?`<b>${activeFilterCount}</b>`:''}</button>
        <div class="filter-options filter-groups" id="job-filter-options">
          ${chipGroup('location','Страна',placeChips,placeCounts,`<label class="select-wrap"><select id="job-location" aria-label="Другие страны и регионы">${[['','Другие страны и регионы'],...otherPlaces].map(([value,text])=>`<option value="${esc(value)}" ${value===state.location?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`)}
          ${chipGroup('type','Роль',Object.entries(roleLabels),facetCounts('type',j=>[jobType(j)]))}
          ${chipGroup('level','Уровень',['Junior','Middle','Senior','Lead'].map(x=>[x,x]),facetCounts('level',j=>[j.level]))}
          ${chipGroup('format','Формат',Object.entries(workFormats),facetCounts('format',j=>[j.format]))}
          ${chipGroup('fresh','Опубликовано',Object.entries(freshLabels),freshCounts)}
          <section class="filter-group">
            <h2><label for="job-company">Компания</label></h2>
            <div class="company-picker"><input id="job-company" list="job-company-options" value="${esc(state.company==='all'?'':state.company)}" placeholder="Начните вводить название" autocomplete="off" />${state.company!=='all'?'<button type="button" data-clear-filter="company" aria-label="Сбросить компанию">×</button>':''}</div>
            <datalist id="job-company-options">${employers.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
          </section>
        </div>
      </div>
      <div class="update-box about-box"><button id="show-about" aria-label="Открыть информацию о проекте">${navIcon('knowledge')}<span>О проекте</span></button></div>
    </aside>
    <section class="jobs-main">
      <div class="jobs-toolbar">
        <p class="jobs-total">${qaJobs(list.length)}</p>
        ${applied.length?`<div class="applied-filters">${applied.map(([key,text])=>`<button type="button" class="applied-filter" data-clear-filter="${key}" aria-label="Убрать фильтр ${esc(text)}">${esc(text)}<span aria-hidden="true">×</span></button>`).join('')}<button type="button" class="reset-filters" data-reset-filters>Сбросить всё</button></div>`:''}
        <div class="sort-switch" role="group" aria-label="Сортировка">${[['fit','По совпадению'],['updated','Сначала свежие']].map(([value,text])=>`<button type="button" data-sort="${value}" aria-pressed="${state.sort===value}">${text}</button>`).join('')}</div>
      </div>
      <div class="jobs-list">${list.length ? list.slice(0, state.jobsShown).map(jobCard).join('') : emptyJobs()}</div>
      ${list.length > state.jobsShown ? `<button type="button" class="show-more-jobs" id="show-more-jobs">Показать ещё <span>${state.jobsShown} из ${list.length}</span></button>` : ''}
    </section>
  </main>${companiesDrawer()}${aboutDialog()}`);
  bindJobs();
  document.querySelector('.sidebar').scrollTop = sidebarTop;
  if (refocus) document.querySelector(refocus)?.focus({ preventScroll: true });
}

const select = (id, opts, current, cls='') => `<label class="select-wrap ${cls}"><select id="${id}">${opts.map(([v,l,disabled])=>`<option value="${esc(v)}" ${v===current?'selected':''} ${disabled?'disabled':''}>${esc(l)}</option>`).join('')}</select></label>`;

const workFormats = { Remote: 'Удалённо', Hybrid: 'Гибрид', 'On-site': 'Офис' };
const heartIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>';
// "вчера", "16 дней назад"; older posts get a plain date so a year-old vacancy does not read as fresh.
const postedAgo = value => {
  const days = Math.round((new Date(value).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 864e5);
  return days >= -60
    ? new Intl.RelativeTimeFormat(state.locale, { numeric: 'auto' }).format(days, 'day')
    : new Intl.DateTimeFormat(state.locale === 'en' ? 'en-GB' : 'ru', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
};

// The whole tile opens the official vacancy (stretched title link); the company link and save button sit above it.
function jobCard(j) {
  const fav = state.favorites.has(j.id);
  const careerUrl = careerUrls.get(companyKey(j.company));
  return `<article class="job-tile">
    <header class="job-tile-head">${companyLogo(j.company)}<div class="job-tile-employer">${careerUrl?`<a href="${esc(careerUrl)}" target="_blank" rel="noreferrer">${esc(j.company)}</a>`:`<b>${esc(j.company)}</b>`}<span>${esc(jobCountry(j))}</span></div><button class="job-tile-save ${fav?'saved':''}" data-favorite="${esc(j.id)}" aria-label="${fav?'Убрать из сохранённых':'Сохранить вакансию'}" aria-pressed="${fav}">${heartIcon}</button></header>
    <h3><a href="${esc(j.url)}" target="_blank" rel="noreferrer">${esc(j.title)}</a></h3>
    <p class="job-tile-where"><span title="${esc(j.location)}">${esc(j.location)}</span>${published(j)?`<span>${postedAgo(j.publishedAt)}</span>`:''}</p>
    <footer class="job-tile-foot">${j.format?`<span>${workFormats[j.format]||esc(j.format)}</span>`:''}${j.level?`<span>${esc(j.level)}</span>`:''}<span class="job-tile-match" title="Совпадение с профилем">${j.matchScore||70}%</span></footer>
  </article>`;
}

const emptyJobs = () => state.favoritesOnly && !savedCount()
  ? `<div class="empty-state"><h3>Сохранённых вакансий нет</h3><p>Нажмите на сердечко на карточке, чтобы сохранить вакансию.</p></div>`
  : `<div class="empty-state"><h3>${jobs.length ? 'Ничего не найдено' : 'Данные вакансий ещё не обновлены'}</h3><p>${jobs.length ? 'Измените фильтры или поисковый запрос.' : 'В терминале проекта выполните npm run update:jobs. Каждый источник проверяется независимо.'}</p>${jobs.length?'<button data-reset-filters>Сбросить фильтры</button>':''}</div>`;

function aboutDialog() {
  return `<dialog id="about-dialog" class="about-dialog">
    <div class="dialog-head"><div><span class="eyebrow">ABOUT QA/HUB</span><h2>Карьерный центр для QA</h2><p>Один интерфейс для поиска следующей роли и системной подготовки к интервью.</p></div><button id="close-about" aria-label="Закрыть информацию о проекте">×</button></div>
    <div class="about-features">
      <article><span>01</span><h3>Искать вакансии</h3><p>Фильтровать международные QA-позиции и переходить только на официальные страницы работодателей.</p></article>
      <article><span>02</span><h3>Изучать компании</h3><p>Открывать проверенные официальные карьерные страницы работодателей из единого каталога.</p></article>
      <article><span>03</span><h3>Готовиться к интервью</h3><p>Проходить маршрут тем, повторять базу знаний и тренироваться на вопросах с объяснениями.</p></article>
    </div>
    <footer class="about-author"><span class="about-avatar">ГП</span><div><small>СОЗДАТЕЛЬ ПРОЕКТА</small><strong>Глеб Провоторов</strong><p>QA Engineer · идея, продукт и развитие QA Career Hub</p><a class="about-telegram" href="https://t.me/slowedundreverb" target="_blank" rel="noopener noreferrer" aria-label="Telegram Глеба Провоторова">Telegram · @slowedundreverb <span aria-hidden="true">↗</span></a></div></footer>
  </dialog>`;
}

function companiesDrawer() {
  if(!state.companiesOpen) return '';
  const watchlist=watchedCompanies();
  const companyCounts=jobs.filter(job=>job.status!=='closed').reduce((counts,job)=>{
    const key=companyKey(job.company);
    counts.set(key,(counts.get(key)||0)+1);
    return counts;
  },new Map());
  const coveredEmployers=new Set((jobMeta.coveredCompanies||[]).map(companyKey));
  const query=state.companySearch.toLowerCase();
  const directory=watchlist
    .map((company,index)=>({company,index,count:companyCounts.get(companyKey(company.name))||0}))
    .filter(({company})=>!query||[company.name,company.country,company.city,company.industry].some(value=>String(value||'').toLowerCase().includes(query)))
    .sort((a,b)=>state.companyOpenFirst?((b.count>0)-(a.count>0)||a.index-b.index):a.index-b.index);
  const card=({company:c,count})=>`<article class="company-entry">
    <a href="${esc(c.careerUrl)}" target="_blank" rel="noreferrer">
      ${companyLogo(c.name,true)}
      <div><b>${esc(c.name)}</b><small>${esc(c.city)} · ${esc(c.industry)}</small></div><i>${priorityCountryOf(c.country)?esc(regionName(priorityCountryOf(c.country).code)):'↗'}</i>
      <em>${count}${coveredEmployers.has(companyKey(c.name))?' QA':' · ссылка'}</em>
    </a>
  </article>`;
  return `<dialog id="companies-dialog">
    <div class="dialog-head"><div><span class="eyebrow">COMPANY RADAR</span><h2>${watchlist.length} компаний под наблюдением</h2><p>Проверенные официальные career-страницы работодателей из ежедневного автоматического мониторинга.</p></div><button id="close-dialog" aria-label="Закрыть список компаний">×</button></div>
    <form class="company-directory-tools" id="company-search-form">
      <label class="company-directory-search"><span aria-hidden="true">⌕</span><input id="company-search" value="${esc(state.companySearchDraft)}" placeholder="Найти компанию, страну или отрасль" aria-label="Поиск компаний" /><button type="submit" aria-label="Выполнить поиск компаний">Найти</button></label>
      <button class="company-open-first ${state.companyOpenFirst?'active':''}" id="company-open-first" type="button" aria-pressed="${state.companyOpenFirst}"><span aria-hidden="true">${state.companyOpenFirst?'✓':'↕'}</span> С вакансиями сначала</button>
    </form>
    <div class="company-directory-summary"><span><b>${directory.length}</b> из ${watchlist.length} компаний</span>${state.companySearch?`<button id="company-search-reset" type="button">Сбросить поиск</button>`:''}</div>
    <div class="companies-dialog-body" role="region" aria-label="Список компаний" tabindex="0">
      <div class="company-grid">${directory.length?directory.map(card).join(''):`<div class="company-directory-empty"><b>Компании не найдены</b><span>Измените запрос или сбросьте поиск.</span></div>`}</div>
    </div>
  </dialog>`;
}

function bindJobs() {
  const rerenderWith = (key, value) => { state[key] = value; renderJobs(); };
  document.querySelector('#job-search')?.addEventListener('input',e=>{state.jobSearchDraft=e.target.value;});
  document.querySelector('#job-search-form')?.addEventListener('submit',e=>{
    e.preventDefault();
    state.jobSearch=state.jobSearchDraft.trim();
    renderJobs();
  });
  document.querySelector('#mobile-filter-toggle')?.addEventListener('click',()=>{state.jobFiltersOpen=!state.jobFiltersOpen;renderJobs();});
  document.querySelector('#job-location')?.addEventListener('change',e=>rerenderWith('location',e.target.value||'all'));
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>rerenderWith(b.dataset.filter,state[b.dataset.filter]===b.dataset.value?'all':b.dataset.value)));
  document.querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>rerenderWith('sort',b.dataset.sort)));
  document.querySelectorAll('[data-clear-filter]').forEach(b=>b.addEventListener('click',()=>{
    const key=b.dataset.clearFilter;
    if(key==='jobSearch') Object.assign(state,{jobSearch:'',jobSearchDraft:''}); else state[key]='all';
    renderJobs();
  }));
  // A typed name matches a catalogue company case-insensitively; an unknown name still filters (and shows the empty state).
  document.querySelector('#job-company')?.addEventListener('change',e=>{
    const typed=e.target.value.trim();
    rerenderWith('company',typed?watchedCompanies().find(c=>companyKey(c.name)===companyKey(typed))?.name||typed:'all');
  });
  document.querySelectorAll('[data-favorite]').forEach(b=>b.addEventListener('click',()=>{ state.favorites.has(b.dataset.favorite)?state.favorites.delete(b.dataset.favorite):state.favorites.add(b.dataset.favorite); save(); renderJobs(); }));
  document.querySelectorAll('[data-reset-filters]').forEach(b=>b.addEventListener('click',()=>{Object.assign(state,{jobSearch:'',jobSearchDraft:'',type:'all',company:'all',format:'all',level:'all',fresh:'all',location:'all'});renderJobs();}));
  const dialog=document.querySelector('#companies-dialog');
  document.querySelector('#show-companies')?.addEventListener('click',()=>{state.companiesOpen=true;reopenCompanies();});
  document.querySelector('#close-dialog')?.addEventListener('click',()=>dialog.close());
  document.querySelector('#show-more-jobs')?.addEventListener('click',()=>{
    const shown=state.jobsShown;
    state.jobsShown+=JOBS_PAGE;
    renderJobs();
    document.querySelectorAll('.job-tile')[shown]?.querySelector('h3 a')?.focus({preventScroll:true});
  });
  const reopenCompanies=()=>{renderJobs();document.querySelector('#companies-dialog')?.showModal();};
  document.querySelector('#company-search')?.addEventListener('input',e=>{state.companySearchDraft=e.target.value;});
  document.querySelector('#company-search-form')?.addEventListener('submit',e=>{e.preventDefault();state.companySearch=state.companySearchDraft.trim();reopenCompanies();});
  document.querySelector('#company-open-first')?.addEventListener('click',()=>{state.companyOpenFirst=!state.companyOpenFirst;reopenCompanies();});
  document.querySelector('#company-search-reset')?.addEventListener('click',()=>{state.companySearch='';state.companySearchDraft='';reopenCompanies();});
  const about=document.querySelector('#about-dialog');
  const switcher=document.querySelector('.mode-switch');
  const muteSwitcher=()=>switcher?.classList.add('is-muted');
  const restoreSwitcher=()=>switcher?.classList.remove('is-muted');
  document.querySelector('#show-about')?.addEventListener('click',()=>{muteSwitcher();about.showModal();});
  document.querySelector('#close-about')?.addEventListener('click',()=>about.close());
  about?.addEventListener('close',restoreSwitcher);
  const companyScroll=document.querySelector('.companies-dialog-body');
  companyScroll?.addEventListener('keydown',e=>{
    const destinations={
      PageDown:companyScroll.scrollTop+companyScroll.clientHeight*.85,
      PageUp:companyScroll.scrollTop-companyScroll.clientHeight*.85,
      Home:0,
      End:companyScroll.scrollHeight
    };
    if(!(e.key in destinations)) return;
    e.preventDefault();
    companyScroll.scrollTo({top:destinations[e.key],behavior:'smooth'});
  });
  document.querySelector('#show-all-jobs')?.addEventListener('click',()=>{state.favoritesOnly=false;renderJobs();});
  document.querySelector('#show-favorites')?.addEventListener('click',()=>{state.favoritesOnly=true;state.jobSearch='';state.jobSearchDraft='';renderJobs();});
}

async function refreshJobs(){
  const panel=document.querySelector('#settings-vacancies');
  const button=document.querySelector('#settings-refresh-jobs');
  const status=document.querySelector('#settings-update-status');
  if(!panel||!button||!status) return;
  panel.classList.add('refreshing'); button.disabled=true; status.textContent=state.locale === 'en' ? 'Checking official sources…' : 'Проверяем официальные источники…';
  try{
    const previousCount=jobs.length;
    const response=await fetch(`/api/refresh-jobs?refresh=${Date.now()}`,{method:'POST',cache:'no-store',headers:{'cache-control':'no-cache'}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(result.error||'Refresh unavailable');
    if(!Array.isArray(result.jobs)) throw new Error('Invalid refresh response');
    jobs.splice(0,jobs.length,...result.jobs);
    linkedinJobs.splice(0,linkedinJobs.length,...(result.linkedinJobs||[]));
    Object.assign(jobMeta,result.meta||{generatedAt:new Date().toISOString()});
    sessionStorage.setItem('qa-hub-jobs',JSON.stringify({jobs:result.jobs,linkedinJobs:result.linkedinJobs||[],meta:jobMeta}));
    state.settingsOpen=false;
    render();
    const fxProCount=result.jobs.filter(job=>companyKey(job.company)==='fxpro').length;
    const delta=result.count-previousCount;
    toast(state.locale === 'en'
      ? `Updated: ${result.count} jobs${delta?` (${delta>0?'+':''}${delta})`:''} · FxPro: ${fxProCount}${result.warnings?` · ${result.warnings} sources require review`:''}`
      : `Обновлено: ${result.count} вакансий${delta?` (${delta>0?'+':''}${delta})`:''} · FxPro: ${fxProCount}${result.warnings?` · ${sourceWarning(result.warnings)}`:''}`);
  }catch(error){
    console.error('Job refresh failed',error);
    panel.classList.remove('refreshing'); button.disabled=false; status.textContent=state.locale === 'en' ? 'Unable to check the data' : 'Не удалось проверить данные';
    toast(state.locale === 'en' ? 'Unable to update jobs. Please try again later' : 'Не удалось обновить вакансии. Попробуйте ещё раз позже');
  }
}

const versionNotes = {
  aeee763: 'Created the first QA Career Hub with international vacancies and interview preparation.',
  '38fadf8': 'Expanded the European vacancy collection and fixed saved job behavior.',
  '0cae886': 'Configured the correct production output directory for Vercel.',
  '310311a': 'Excluded local Vercel environment files from the repository.',
  '89d73bd': 'Added responsive layouts for mobile devices and compact windows.',
  '6067610': 'Enabled live vacancy refresh from the published application.',
  '3095560': 'Restored the segmented circular learning progress indicator.',
  '685222b': 'Fixed the topic completion control and its position inside the study notes.',
  '72735fc': 'Added new career sites and a personal company watchlist.',
  'a01dc24': 'Restored scrolling in the company directory and added a visible scrollbar.',
  '301fdd6': 'Fixed company scrolling, explicit search submission, complete company filters, and commit-based version history.',
  f36134a: 'Replaced the Versions label with the public version number and removed repository links.'
};

const versionTitles = {
  f36134a: 'Show public version without commit links'
};

function renderVersions() {
  const commits=versionHistory.commits||[];
  const cards=commits.map((commit,index)=>{
    const note=versionNotes[commit.shortSha]||commit.message;
    const title=versionTitles[commit.shortSha]||commit.message;
    const formattedDate=new Intl.DateTimeFormat(state.locale === 'en' ? 'en-GB' : 'ru',{day:'numeric',month:'long',year:'numeric'}).format(new Date(commit.date));
    return `<article class="version-card ${index===0?'current':''}">
      <div class="version-rail"><span></span><i></i></div>
      <div class="version-content">
        <div class="version-meta"><b>v${esc(commit.version)}</b>${index===0?'<em>Текущая версия</em>':''}<time datetime="${esc(commit.date)}">${esc(formattedDate)}</time></div>
        <h2>${esc(title)}</h2>
        <p>${esc(note)}</p>
      </div>
    </article>`;
  }).join('');
  shell(`<main class="versions-page">
    <section class="versions-hero">
      <a href="#${state.mode==='versions'?'jobs':state.mode}" class="versions-back">← Вернуться к сайту</a>
      <span class="eyebrow">CHANGELOG</span>
      <h1>История версий</h1>
      <p>Каждый релиз связан с реальным Git-коммитом. Здесь видно, что менялось от первой версии до текущей.</p>
      <div class="versions-summary"><strong>${commits.length}</strong><span>версий опубликовано</span></div>
    </section>
    <section class="versions-list">
      ${versionHistory.loading?'<div class="version-empty">Загружаем историю обновлений…</div>':cards||'<div class="version-empty">История коммитов пока недоступна.</div>'}
    </section>
  </main>`);
}

const regionName = code => { try { return new Intl.DisplayNames([state.locale], { type: 'region' }).of(code); } catch { return code; } };
const formatCount = n => new Intl.NumberFormat(state.locale === 'en' ? 'en-GB' : 'ru').format(n);
const qaJobs = n => state.locale === 'en'
  ? `${formatCount(n)} QA ${n === 1 ? 'job' : 'jobs'}`
  : `${formatCount(n)} ${{ one: 'QA-вакансия', few: 'QA-вакансии', many: 'QA-вакансий', other: 'QA-вакансии' }[new Intl.PluralRules('ru').select(n)]}`;
const jobSector = job => sectorOf(job.company, job.industry);

// Site country names to map codes; the collector writes "Czech Republic" where Intl says "Czechia".
const mapCodeOf = (() => {
  const english = new Intl.DisplayNames(['en'], { type: 'region' });
  const codes = new Map(worldMap.countries.map(({ code }) => [english.of(code), code]));
  codes.set('Czech Republic', 'CZ');
  return name => codes.get(name);
})();

// The statistics tab counts only the site's own vacancies, newest first.
function statsData() {
  const live = jobs.filter(job => job.status !== 'closed').sort((a,b) => published(b) - published(a));
  const countries = {};
  for (const job of live) {
    for (const code of new Set(String(job.country || '').split(' / ').map(mapCodeOf))) {
      if (!code) continue;
      const country = countries[code] ||= { count: 0, jobs: [] };
      country.jobs.push(job);
      country.count++;
    }
  }
  // Recruitment agencies are not employers, so they stay out of the company ranking.
  const companies = new Map();
  for (const job of live) {
    if (isAgency(job.company, job.industry)) continue;
    const company = companies.get(job.company) || companies.set(job.company, { name: job.company, count: 0, sector: jobSector(job) }).get(job.company);
    company.count++;
  }
  return { countries, world: [...companies.values()].sort((a,b) => b.count - a.count || a.name.localeCompare(b.name)) };
}

function renderStats() {
  const data = statsData();
  const selected = data.countries[state.statsCountry] ? state.statsCountry : null;
  const max = Math.max(1, ...Object.values(data.countries).map(c => c.count));
  // Log scale from pale mint to brand green, so small markets still read against the largest ones.
  const shade = n => { const t = Math.log1p(n) / Math.log1p(max); const mix = (a,b) => Math.round(a + (b - a) * t); return `rgb(${mix(226,15)},${mix(242,107)},${mix(232,82)})`; };
  const focusable = new Set();
  const paths = worldMap.countries.map(({ code, d }) => {
    const country = data.countries[code];
    const first = country && !focusable.has(code) && focusable.add(code);
    return `<path d="${d}" data-code="${code}" fill="${country ? shade(country.count) : 'var(--map-empty)'}" class="${country ? 'has-data' : ''}${selected === code ? ' selected' : ''}"${first ? ` tabindex="0" role="button" aria-pressed="${selected === code}" aria-label="${esc(`${regionName(code)}: ${qaJobs(country.count)}`)}"` : ''}></path>`;
  }).join('');
  const scope = selected ? data.countries[selected] : { companies: data.world };
  const rowsShown = 6;
  const sectors = [['bank','Банкинг'],['trading','Трейдинг'],['other','Остальные']];
  const bar = (count, most) => `<span class="stats-bar"><i style="width:${Math.max(4, count / most * 100)}%"></i></span>`;
  let groups;
  if (scope.jobs) {
    // A selected country lists every vacancy the site has there, banks and trading firms first.
    groups = sectors.map(([sector,title]) => [sector, title, scope.jobs.filter(j => jobSector(j) === sector)
      .map(j => `<li><a class="stats-vacancy" href="${esc(j.url)}" target="_blank" rel="noreferrer"><b>${esc(j.company)}</b><span>${esc(j.title)}</span></a></li>`)]);
  } else {
    const lists = sectors.map(([sector,title]) => [sector, title, scope.companies.filter(c => c.sector === sector).slice(0, rowsShown)]);
    const most = Math.max(1, ...lists.flatMap(([,,r]) => r.map(c => c.count)));
    groups = lists.map(([sector,title,r]) => [sector, title, r.map(c => `<li class="stats-row"><span class="stats-company">${esc(c.name)}</span>${bar(c.count, most)}<b>${c.count}</b></li>`)]);
  }
  const topCountries = Object.entries(data.countries).sort((a,b) => b[1].count - a[1].count).slice(0, 15);
  shell(`<main class="stats-page">
    <section class="stats-map-card">
      <div class="stats-map" id="stats-map">
        <svg viewBox="0 0 ${worldMap.width} ${worldMap.height}" role="group" aria-label="Карта QA-вакансий по странам">${paths}</svg>
        <div class="map-tooltip" id="map-tooltip" hidden></div>
        <div class="map-legend">
          <span class="map-legend-scale">мало <i></i> много</span>
          <span class="map-legend-empty"><i></i> нет данных</span>
        </div>
        <div class="map-zoom">
          <button type="button" data-zoom="1.5" aria-label="Приблизить">+</button>
          <button type="button" data-zoom="0.6667" aria-label="Отдалить">−</button>
        </div>
      </div>
    </section>
    <section class="stats-companies">
      <header>
        <div><h2>Компании, которые активно набирают QA</h2><p>${selected ? `${esc(regionName(selected))} · ${qaJobs(data.countries[selected].count)}` : 'Весь рынок'}</p></div>
        ${selected ? '<button class="stats-reset" id="stats-reset" type="button">Весь рынок</button>' : ''}
      </header>
      <div class="stats-groups">${groups.filter(([,,items]) => items.length).map(([sector,title,items]) => `<div class="stats-group stats-${sector}"><h3>${title}</h3><ol>${items.join('')}</ol></div>`).join('')}
        <div class="stats-group stats-countries"><h3>Топ стран по количеству вакансий</h3><ol>${topCountries.map(([code, country]) => `<li><button type="button" class="stats-row${selected === code ? ' selected' : ''}" data-stats-country="${code}" aria-pressed="${selected === code}"><span class="stats-company">${esc(regionName(code))}</span>${bar(country.count, topCountries[0][1].count)}<b>${formatCount(country.count)}</b></button></li>`).join('')}</ol></div>
      </div>
    </section>
  </main>`);
  bindStats(data);
}

let statsResize;

function bindStats(data) {
  const map = document.querySelector('#stats-map');
  const svg = map?.querySelector('svg');
  const tooltip = document.querySelector('#map-tooltip');
  if (!map || !svg || !tooltip) return;
  const highlight = code => svg.querySelectorAll('path').forEach(p => {
    const on = p.dataset.code === code;
    p.classList.toggle('hovered', on);
    if (on) svg.appendChild(p); // Raise the outline above neighbouring borders.
  });
  // Keeps keyboard focus on the control that was used, map shape or list row, after the re-render.
  const select = (code, from = 'map') => {
    if (!data.countries[code]) return;
    state.statsCountry = state.statsCountry === code ? null : code;
    renderStats();
    document.querySelector(from === 'list' ? `[data-stats-country="${code}"]` : `#stats-map path[data-code="${code}"][tabindex]`)?.focus({ preventScroll: true });
  };
  // View in map units: zoom 1 shows the whole world, the first view fills the box; the centre is clamped to the map.
  const applyView = () => {
    const { width, height } = svg.getBoundingClientRect();
    if (!width || !height) return 1;
    const fit = Math.min(width / worldMap.width, height / worldMap.height);
    const view = state.statsView ||= { zoom: Math.max(width / worldMap.width, height / worldMap.height) / fit, x: worldMap.width / 2, y: worldMap.height / 2 };
    view.zoom = Math.min(12, Math.max(1, view.zoom));
    const w = width / (fit * view.zoom), h = height / (fit * view.zoom);
    view.x = w >= worldMap.width ? worldMap.width / 2 : Math.min(worldMap.width - w / 2, Math.max(w / 2, view.x));
    view.y = h >= worldMap.height ? worldMap.height / 2 : Math.min(worldMap.height - h / 2, Math.max(h / 2, view.y));
    svg.setAttribute('viewBox', `${view.x - w / 2} ${view.y - h / 2} ${w} ${h}`);
    return fit * view.zoom;
  };
  let scale = applyView();
  window.removeEventListener('resize', statsResize);
  statsResize = () => { if (svg.isConnected) scale = applyView(); };
  window.addEventListener('resize', statsResize);
  document.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => { state.statsView.zoom *= Number(b.dataset.zoom); scale = applyView(); }));
  // Dragging pans the map; a drag longer than a few pixels is not treated as a click on a country.
  let drag = null, dragged = false;
  svg.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragged = false; });
  svg.addEventListener('pointerup', () => { drag = null; map.classList.remove('dragging'); });
  svg.addEventListener('pointercancel', () => { drag = null; map.classList.remove('dragging'); });
  svg.addEventListener('pointermove', e => {
    if (drag && (dragged || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4)) {
      if (!dragged) { dragged = true; svg.setPointerCapture(drag.id); map.classList.add('dragging'); highlight(null); tooltip.hidden = true; }
      state.statsView.x -= (e.clientX - drag.x) / scale;
      state.statsView.y -= (e.clientY - drag.y) / scale;
      drag.x = e.clientX; drag.y = e.clientY;
      scale = applyView();
      return;
    }
    const code = e.target.dataset?.code;
    if (!code) { tooltip.hidden = true; highlight(null); return; }
    const country = data.countries[code];
    tooltip.textContent = `${regionName(code)} · ${country ? qaJobs(country.count) : tr('нет данных')}`;
    const box = map.getBoundingClientRect();
    tooltip.style.left = `${e.clientX - box.left}px`;
    tooltip.style.top = `${e.clientY - box.top}px`;
    tooltip.hidden = false;
    if (!e.target.classList.contains('hovered')) highlight(code);
  });
  svg.addEventListener('pointerleave', () => { if (!drag) { tooltip.hidden = true; highlight(null); } });
  svg.addEventListener('click', e => !dragged && e.target.dataset?.code && select(e.target.dataset.code));
  svg.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.code) { e.preventDefault(); select(e.target.dataset.code); }
  });
  document.querySelector('#stats-reset')?.addEventListener('click', () => { state.statsCountry = null; renderStats(); });
  document.querySelectorAll('[data-stats-country]').forEach(b => b.addEventListener('click', () => select(b.dataset.statsCountry, 'list')));
}

function renderLearn() {
  const done = state.completed.size;
  const pct = Math.round(done / curriculum.length * 100);
  shell(`<main class="learn-shell">
    <aside class="learn-sidebar">
      <div class="eyebrow">INTERVIEW LAB</div><h1><span>Готовьтесь.</span><em>Практикуйтесь.</em><span>Отвечайте.</span></h1>
      <div class="progress-ring" style="--p:${pct}"><div><strong>${pct}%</strong><span>курса</span></div></div>
      <nav class="learn-nav">
        <button data-learn="roadmap" class="${state.learnView==='roadmap'?'active':''}"><span>${navIcon('roadmap')}</span><div><b>План подготовки</b><small>${curriculum.length} тем</small></div></button>
        <button data-learn="theory" class="${state.learnView==='theory'?'active':''}"><span>${navIcon('knowledge')}</span><div><b>База знаний</b><small>теория и практика</small></div></button>
        <button data-learn="quiz" class="${state.learnView==='quiz'?'active':''}"><span>${navIcon('quiz')}</span><div><b>Тренажёр</b><small>${questions.length} вопросов</small></div></button>
      </nav>
    </aside>
    <section class="learn-main">${state.learnView==='quiz'?quizView():state.learnView==='theory'?knowledgeView():theoryView(true)}</section>
  </main>`);
  bindLearn();
}

function theoryView(roadmap=false) {
  const filtered = curriculum.filter(t => (state.track===allLabel()||t.track===state.track) && `${t.title} ${t.summary} ${t.theory}`.toLowerCase().includes(state.theorySearch.toLowerCase()));
  return `<div class="learn-head"><div><span class="eyebrow">${roadmap?'ПЛАН ПОДГОТОВКИ':'БАЗА ЗНАНИЙ'}</span><h2>${roadmap?'Теория для QA-собеседования':'Коротко. По делу. Для интервью.'}</h2><p>${roadmap?'10 тем из нового конспекта: тестирование, REST API, SQL, Web и Android.':'Ищите по теме, фильтруйте трек и отмечайте пройденное.'}</p></div><div class="streak"><span>◆</span><div><b>${state.completed.size} / ${curriculum.length}</b><small>тем завершено</small></div></div></div>
  <div class="theory-tools"><form class="search learn-search-form"><input id="theory-search" value="${esc(state.theorySearchDraft)}" placeholder="Найти определение или тему" aria-label="Поиск по плану подготовки" /><button class="learn-search-button" type="submit" aria-label="Выполнить поиск" title="Выполнить поиск">⌕</button></form><div class="track-tabs">${tracks.map(t=>`<button data-track="${t}" class="${state.track===t?'active':''}">${t}</button>`).join('')}</div></div>
  <div class="topic-grid">${filtered.map((t,i)=>topicCard(t,i,roadmap)).join('')}</div>${!filtered.length?'<div class="empty-state"><h3>Темы не найдены</h3><p>Измените запрос или выберите другой трек.</p></div>':''}
  ${state.selectedTopic?topicModal(curriculum.find(t=>t.id===state.selectedTopic)):''}`;
}

function knowledgeView() {
  const baseQuestions=questions;
  const categories=[allLabel(),...new Set(baseQuestions.map(q=>q.category))];
  const query=state.theorySearch.toLowerCase();
  const filtered=baseQuestions.filter(q=>(state.knowledgeCategory===allLabel()||q.category===state.knowledgeCategory)&&`${q.prompt} ${q.answer} ${q.explanation}`.toLowerCase().includes(query));
  return `<div class="learn-head knowledge-head"><div><span class="eyebrow">БАЗА ЗНАНИЙ</span><h2>Вопрос. Ответ. Почему.</h2><p>${baseQuestions.length} коротких разборов для повторения перед интервью.</p></div></div>
    <div class="knowledge-tools"><form class="search learn-search-form"><input id="knowledge-search" value="${esc(state.theorySearchDraft)}" placeholder="Найти вопрос, термин или ответ" aria-label="Поиск по базе знаний" /><button class="learn-search-button" type="submit" aria-label="Выполнить поиск" title="Выполнить поиск">⌕</button></form><div class="knowledge-tabs">${categories.map(c=>`<button data-knowledge-category="${c}" class="${state.knowledgeCategory===c?'active':''}">${c}</button>`).join('')}</div></div>
    <div class="knowledge-layout knowledge-only"><section class="knowledge-list">${filtered.map((q,i)=>`<details class="knowledge-card" ${i===0?'open':''}><summary><span>${String(i+1).padStart(2,'0')}</span><div><small>${q.category}</small><h3>${q.prompt}</h3></div><b>+</b></summary><div class="knowledge-answer"><section><span>Короткий ответ</span><p>${q.answer}</p></section><section><span>Почему так</span><p>${q.explanation}</p></section></div></details>`).join('')||'<div class="empty-state"><h3>Ничего не найдено</h3><p>Измените запрос или категорию.</p></div>'}</section></div>`;
}

function topicCard(t,i,roadmap) {
  const done=state.completed.has(t.id);
  return `<article class="topic-card ${done?'done':''}" data-topic="${t.id}"><div class="topic-num">${String(i+1).padStart(2,'0')}</div><div class="topic-body"><div class="topic-top"><span class="track">${t.track}</span><span>${t.duration} мин</span></div><h3>${t.title}</h3><p>${t.summary}</p><div class="topic-footer"><span>${done?'✓ Пройдено':'Открыть конспект'}</span><b>→</b></div></div></article>`;
}

function topicModal(t) {
  if(!t) return '';
  const complete=state.completed.has(t.id);
  const sections=(t.sections||[]).map(section=>`<section class="topic-section"><h3>${esc(section.title)}</h3>${section.flow?`<div class="topic-flow">${section.flow.map((step,index)=>`<span>${esc(step)}${index<section.flow.length-1?'<i>→</i>':''}</span>`).join('')}</div>`:''}${section.points?`<div class="topic-points">${section.points.map(([term,description])=>`<div><b>${esc(term)}</b><p>${esc(description)}</p></div>`).join('')}</div>`:''}${section.note?`<p class="topic-note">${esc(section.note)}</p>`:''}</section>`).join('');
  return `<div class="topic-overlay" id="topic-overlay"><section class="topic-modal" role="dialog" aria-modal="true" aria-labelledby="topic-title"><button id="close-topic" aria-label="Закрыть конспект">×</button><span class="track">${t.track} · ${t.duration} минут</span><h2 id="topic-title">${t.title}</h2><div class="key-callout"><span>!</span><div><b>Формулировка для интервью</b><p>${t.key}</p></div></div><section><h3>Короткий ответ</h3><p>${t.summary}</p></section><div class="topic-sections">${sections}</div><div class="modal-columns"><section><h3>Вопрос на интервью</h3><p>${t.interview}</p></section><section><h3>Практика</h3><p>${t.exercise}</p></section></div><button class="complete-btn ${complete?'complete':''}" data-complete="${t.id}"><span class="complete-icon" aria-hidden="true">${complete?'✓':''}</span><span>${complete?'Тема пройдена':'Отметить как пройденную'}</span></button></section></div>`;
}

function quizView() {
  if (!state.quiz) startQuiz(false);
  const q=state.quiz.question;
  const accuracy=state.quizStats.answered?Math.round(state.quizStats.correct/state.quizStats.answered*100):0;
  const quizCategories=[allLabel(),...new Set(questions.map(question=>question.category))];
  return `<div class="quiz-head"><div><span class="eyebrow">ИНТЕРВЬЮ-ТРЕНАЖЁР</span><h2>Сессия из 10 вопросов</h2><p>Сначала ответьте вслух. Затем выберите вариант и разберите объяснение.</p></div><button class="new-session-btn" id="new-quiz">Новая сессия ↻</button></div>
    <div class="quiz-workspace">
      <section class="quiz-card quiz-exam">
        <div class="quiz-category"><span>ВОПРОС ${String(state.quiz.index+1).padStart(2,'0')} · ${q.category}</span><b>${state.quiz.index+1} / 10</b></div>
        <div class="quiz-progress"><i style="width:${(state.quiz.index+1)*10}%"></i></div>
        <div class="quiz-prompt"><small>Ваш ответ</small><h3>${q.prompt}</h3><p>Выберите наиболее точную формулировку.</p></div>
        <div class="answers">${q.displayOptions.map((o,i)=>`<button data-answer="${esc(o)}" class="${state.quiz.answered?(o===q.answer?'answer-correct':'answer-muted'):''}" ${state.quiz.answered?'disabled':''}><span>${String.fromCharCode(65+i)}</span><b>${esc(o)}</b></button>`).join('')}</div>
        <div class="quiz-feedback ${state.quiz.correct?'correct':'wrong'} ${state.quiz.answered?'show':''}">${state.quiz.answered?`<span>${state.quiz.correct?'✓':'×'}</span><div><b>${state.quiz.correct?'Верно':'Правильный ответ: '+esc(q.answer)}</b><p>${esc(q.explanation)}</p></div><button id="next-question">${state.quiz.index===9?'Завершить сессию':'Следующий вопрос →'}</button>`:''}</div>
      </section>
      <aside class="quiz-side-panel">
        <span class="kicker">РЕЖИМ СЕССИИ</span><h3>${state.quizCategory===allLabel()?'Смешанный раунд':state.quizCategory}</h3>
        <div class="quiz-score"><div><strong>${accuracy}%</strong><span>общая точность</span></div><div><strong>${state.quizStats.answered}</strong><span>ответов дано</span></div></div>
        <div class="quiz-session-dots">${Array.from({length:10},(_,i)=>`<i class="${i<state.quiz.index?'passed':i===state.quiz.index?'current':''}"></i>`).join('')}</div>
        <p class="quiz-side-label">Темы вопросов</p><div class="quiz-topic-picker">${quizCategories.map(c=>`<button data-quiz-category="${c}" class="${state.quizCategory===c?'active':''}">${c}</button>`).join('')}</div>
        <div class="quiz-tip"><span>60 сек</span><p>Сформулируйте короткий ответ и подкрепите его примером из собственного опыта.</p></div>
      </aside>
    </div>`;
}

function startQuiz(renderNow=true) {
  const pool=state.quizCategory===allLabel()?questions:questions.filter(q=>q.category===state.quizCategory);
  const set=shuffle(pool).slice(0,10).map(q=>({...q,displayOptions:shuffle(q.options)}));
  state.quiz={set,index:0,question:set[0],answered:false,correct:false}; save(); if(renderNow) renderLearn();
}

function bindLearn() {
  document.querySelectorAll('[data-learn]').forEach(b=>b.addEventListener('click',()=>{state.learnView=b.dataset.learn;state.selectedTopic=null;save();renderLearn();window.scrollTo(0,0);}));
  document.querySelectorAll('[data-track]').forEach(b=>b.addEventListener('click',()=>{state.track=b.dataset.track;state.selectedTopic=null;renderLearn();}));
  document.querySelectorAll('#theory-search,#knowledge-search').forEach(input=>input.addEventListener('input',e=>{state.theorySearchDraft=e.target.value;}));
  document.querySelectorAll('.learn-search-form').forEach(form=>form.addEventListener('submit',e=>{
    e.preventDefault();
    state.theorySearchDraft=form.querySelector('input').value;
    state.theorySearch=state.theorySearchDraft;
    state.selectedTopic=null;
    renderLearn();
  }));
  document.querySelectorAll('[data-knowledge-category]').forEach(b=>b.addEventListener('click',()=>{state.knowledgeCategory=b.dataset.knowledgeCategory;renderLearn();}));
  document.querySelectorAll('[data-topic]').forEach(c=>c.addEventListener('click',()=>{state.selectedTopic=c.dataset.topic;renderLearn();}));
  document.querySelector('#close-topic')?.addEventListener('click',()=>{state.selectedTopic=null;renderLearn();});
  document.querySelector('#topic-overlay')?.addEventListener('click',e=>{if(e.target.id==='topic-overlay'){state.selectedTopic=null;renderLearn();}});
  document.querySelector('[data-complete]')?.addEventListener('click',e=>{e.stopPropagation();const id=e.currentTarget.dataset.complete;state.completed.has(id)?state.completed.delete(id):state.completed.add(id);save();renderLearn();});
  document.querySelector('#new-quiz')?.addEventListener('click',()=>startQuiz());
  document.querySelectorAll('[data-quiz-category]').forEach(b=>b.addEventListener('click',()=>{state.quizCategory=b.dataset.quizCategory;startQuiz();}));
  document.querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>{ if(state.quiz.answered)return; state.quiz.answered=true;state.quiz.correct=b.dataset.answer===state.quiz.question.answer;state.quizStats.answered++;if(state.quiz.correct)state.quizStats.correct++;save();renderLearn(); }));
  document.querySelector('#next-question')?.addEventListener('click',()=>{ if(state.quiz.index===9){toast(tr(`Сессия завершена. Общая точность: ${Math.round(state.quizStats.correct/state.quizStats.answered*100)}%`));startQuiz();}else{state.quiz.index++;state.quiz.question=state.quiz.set[state.quiz.index];state.quiz.answered=false;state.quiz.correct=false;save();renderLearn();} });
}

function toast(message){const t=document.querySelector('#toast');if(!t)return;t.textContent=message;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3200);}
function render(){ lastJobsFilter=''; state.companiesOpen=false; state.mode==='versions'?renderVersions():state.mode==='jobs'?renderJobs():state.mode==='stats'?renderStats():renderLearn(); window.scrollTo(0,0); }
window.addEventListener('hashchange',()=>{state.mode=modeFromHash();render();});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.selectedTopic){state.selectedTopic=null;renderLearn();}});
loadVersionHistory();
render();
