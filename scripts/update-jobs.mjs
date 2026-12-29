import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { companies } from '../src/data/companies.js';
import { jobs as previousJobs, jobMeta as previousMeta } from '../src/data/jobs.js';
import { linkedinChecks } from '../src/data/linkedin-checks.js';
import { cachedJobs, cardsOfOthers, mergeBoardJobs, newestOfSame, uniqueVacancies } from './lib/board-jobs.mjs';
import { qaTitle as qa, factoryQuality, listingTitle } from './lib/qa-title.mjs';
import { editorialPath, companyBoard, boardId } from './lib/career-urls.mjs';
import { deelPostings, missingFromSiteMap, siteMapPaths, sitemapJobs, teamtailorJobs, workdayJobUrl } from './lib/ats-feeds.mjs';
import { publishedDate, postedWithin } from './lib/published-date.mjs';
import { codeName, countriesIn, countryOf, isPlace, regionOf } from './lib/country.mjs';
import { checkLinkedin, linkedinId, linkedinState } from './lib/linkedin-checks.mjs';
import { paced } from './lib/pace.mjs';
import { fromRussia, originalLink, placeOf, telegramPosts } from './lib/telegram-jobs.mjs';
import { normalizeSalary, parseSalaryText, salaryFromJsonLd, salaryFromAshby, salaryFromGreenhouse, salaryFromLever } from './lib/salary.mjs';
import { jobLevel } from '../src/job-classify.js';
import { priorityCountries, isExcludedCountry, linksToExcluded } from '../src/priority-countries.js';

const scriptPath = fileURLToPath(import.meta.url);
const root = resolve(dirname(scriptPath), '..');
const envPath = resolve(root, '.env');
try {
  for (const line of (await readFile(envPath,'utf8')).split(/\r?\n/)) {
    const match=line.match(/^([A-Z0-9_]+)=(.*)$/); if(match&&!process.env[match[1]]) process.env[match[1]]=match[2].replace(/^['"]|['"]$/g,'');
  }
} catch {}

// At employers that also hire food, compliance, support or factory QA, only software engineering titles count.
const mixedEmployerQa = /^(?!.*\b(?:manufactur\w*|supplier|hardware|electrical|mechanical|rf|ic|mcu|reliability|production|food)\b).*\b(?:engineer|sdet|automation|developer|tester)\b/i;
const sources = [
  { type:'lever', token:'binance', company:'Binance', industry:'Fintech' },
  { type:'greenhouse', token:'binance', company:'Binance', industry:'Fintech' }, // most openings moved here; Lever still has a few
  { type:'lever', token:'capital', company:'Capital.com', industry:'Fintech' },
  { type:'lever', token:'cartrawler', company:'CarTrawler', industry:'TravelTech' },
  { type:'greenhouse', token:'datadog', company:'Datadog', industry:'Technology' },
  { type:'greenhouse', token:'cloudflare', company:'Cloudflare', industry:'Technology' },
  { type:'greenhouse', token:'gitlab', company:'GitLab', industry:'Technology' },
  { type:'greenhouse', token:'grafanalabs', company:'Grafana Labs', industry:'Technology' },
  { type:'greenhouse', token:'mongodb', company:'MongoDB', industry:'Technology' },
  { type:'greenhouse', token:'cockroachlabs', company:'Cockroach Labs', industry:'Technology' },
  { type:'workday', host:'postman.wd108.myworkdayjobs.com', tenant:'postman', site:'careers', company:'Postman', industry:'Technology' },
  { type:'greenhouse', token:'smartbear', company:'SmartBear', industry:'Testing' },
  { type:'greenhouse', token:'orioninnovation', company:'Orion Innovation', industry:'Banking tech' },
  { type:'greenhouse', token:'jetbrains', company:'JetBrains', industry:'Developer tools' },
  { type:'greenhouse', token:'brainrocketltd', company:'BrainRocket', industry:'Fintech / iGaming' },
  { type:'ashby', token:'clickhouse', company:'ClickHouse', industry:'Data infrastructure' },
  { type:'lever', token:'actian', company:'Actian', industry:'Data infrastructure' },
  { type:'greenhouse', token:'dkbcodefactory', company:'DKB Code Factory', industry:'Banking / fintech' },
  { type:'greenhouse', token:'sportygroup', company:'Sporty Group', industry:'Sports / iGaming' },
  { type:'workday', host:'alto.wd1.myworkdayjobs.com', tenant:'alto', site:'FuzeHealthCareerSite', company:'LetsGetChecked', industry:'HealthTech' },
  { type:'greenhouse', token:'shifttechnology', company:'Shift Technology', industry:'Insurtech' },
  { type:'greenhouse', token:'idnow', company:'IDnow', industry:'Identity / fintech' },
  { type:'greenhouse', token:'platacard', company:'Plata', industry:'Digital banking', qaSpecialization:'QA' },
  { type:'greenhouse', token:'robinhood', company:'Robinhood', industry:'Fintech' },
  { type:'greenhouse', token:'tanium', company:'Tanium', industry:'Cybersecurity' },
  { type:'greenhouse', token:'ubiquiti', company:'Ubiquiti Inc.', industry:'Technology', locationPattern:/Riga|Latvia|Kaunas|Lithuania|Kyiv|Ukraine|Bucharest|Romania|Pilsen|Prague|Czech|Stockholm|Sweden|Europe|Remote/i },
  { type:'greenhouse', token:'cambridgemobiletelematics', company:'Cambridge Mobile Telematics', industry:'Mobility', locationPattern:/Budapest|Hungary|Europe|Remote/i },
  { type:'greenhouse', token:'purestorage', company:'Everpure', industry:'Data infrastructure', locationPattern:/Prague|Czech|Europe|Remote/i, titlePattern:/\b(?:AI Quality Automation Engineer|Quality Engineer)\b/i },
  { type:'ashby', token:'leovegasgroup', company:'LeoVegas Group', industry:'iGaming', locationPattern:/Europe|Sweden|Poland|Malta|United Kingdom|UK|Remote/i },
  { type:'workday', host:'accenture.wd103.myworkdayjobs.com', tenant:'accenture', site:'AccentureCareers', company:'Accenture Greece', industry:'Technology consulting', queries:['R00315194'], location:'Athens, Greece', titlePattern:/\bManual Test Engineer\b/i, includeAllQuality:true },
  { type:'workday', host:'agilent.wd5.myworkdayjobs.com', tenant:'agilent', site:'Agilent_Careers', company:'Agilent Technologies', industry:'Life sciences technology', queries:['4039000'], locationPattern:/Germany|Waldbronn|Europe|Remote/i },
  { type:'workday', host:'analogdevices.wd1.myworkdayjobs.com', tenant:'analogdevices', site:'External', company:'Analog Devices', industry:'Semiconductors', queries:['R264123'], locationPattern:/Ireland|Limerick|Europe|Remote/i },
  { type:'deel', token:'klarna', company:'Klarna', industry:'Fintech', includeAllQuality:true },
  { type:'greenhouse', token:'justmarkets', company:'JustMarkets', industry:'Fintech / trading' },
  { type:'greenhouse', token:'rumble', company:'Rumble', industry:'MediaTech' },
  { type:'greenhouse', token:'dept', company:'DEPT', industry:'Digital services' },
  { type:'greenhouse', token:'xebiacee', company:'Xebia', industry:'Technology consulting' },
  { type:'greenhouse', token:'ttcglobal', company:'TTC Global', industry:'Testing services' },
  { type:'greenhouse', token:'divergent', company:'Divergent', industry:'Industrial software' },
  { type:'greenhouse', token:'xometryeurope', company:'Xometry Europe', industry:'Manufacturing tech' },
  { type:'greenhouse', token:'mechanicallicensingcollective', company:'The MLC', industry:'MusicTech' },
  { type:'lever', token:'revealtech', company:'Reveal Technology', industry:'Defense tech' },
  { type:'lever', token:'pingwind', company:'PingWind', industry:'GovTech' },
  { type:'ashby', token:'ruby-labs', company:'Ruby Labs', industry:'Payments' },
  { type:'ashby', token:'crackenagi', company:'Cracken', industry:'Cybersecurity' },
  { type:'ashby', token:'kraken.com', company:'Kraken', industry:'Fintech' },
  { type:'ashby', token:'injective-labs', company:'Injective Labs', industry:'Fintech' },
  { type:'ashby', token:'dualentry', company:'DualEntry', industry:'Fintech' },
  { type:'ashby', token:'Forward Financing', company:'Forward Financing', industry:'Fintech' },
  { type:'ashby', token:'binance.us', company:'Binance.US', industry:'Fintech' },
  { type:'ashby', token:'clair', company:'Clair', industry:'Digital banking' },
  { type:'ashby', token:'eisen', company:'Eisen', industry:'Banking tech' },
  { type:'ashby', token:'titan-ai', company:'Titan AI', industry:'Banking tech' },
  { type:'ashby', token:'super.com', company:'Super.com', industry:'Fintech' },
  { type:'ashby', token:'loancrate', company:'Loancrate', industry:'Mortgage fintech' },
  { type:'ashby', token:'hamsa', company:'Hamsa', industry:'Financial infrastructure' },
  { type:'ashby', token:'PaveBank', company:'Pave Bank', industry:'Digital banking' },
  { type:'ashby', token:'Zable', company:'Lendable', industry:'Fintech' },
  { type:'ashby', token:'maxrewards', company:'MaxRewards', industry:'Fintech' },
  { type:'ashby', token:'masabi', company:'Masabi', industry:'Payments' },
  { type:'ashby', token:'gen-digital', company:'MoneyLion', industry:'Fintech' },
  { type:'ashby', token:'Ferovinum', company:'Ferovinum', industry:'Fintech' },
  { type:'ashby', token:'Playbook', company:'Playbook', industry:'Consumer tech' },
  { type:'ashby', token:'infiterra', company:'Infiterra', industry:'SaaS' },
  { type:'ashby', token:'block-labs', company:'Block Labs', industry:'Web3 / iGaming' },
  { type:'ashby', token:'Vic.ai', company:'Vic.ai', industry:'Fintech' },
  { type:'ashby', token:'hostinger', company:'Hostinger', industry:'Technology' },
  { type:'ashby', token:'hyperexponential', company:'Hyperexponential', industry:'Insurtech' },
  { type:'ashby', token:'lightspeedhq', company:'Lightspeed', industry:'Payments / commerce' },
  { type:'ashby', token:'passport', company:'Passport', industry:'E-commerce tech' },
  { type:'ashby', token:'equip', company:'Equip Health', industry:'HealthTech' },
  { type:'ashby', token:'voodoo', company:'Voodoo / BeReal', industry:'Consumer tech' },
  { type:'ashby', token:'optro', company:'Optro', industry:'SaaS / RegTech' },
  { type:'ashby', token:'allwyn-corp', company:'Allwyn Corp', industry:'Technology' },
  { type:'ashby', token:'incard', company:'Incard', industry:'Fintech / banking' },
  { type:'ashby', token:'aghanim', company:'Aghanim', industry:'Payments / gaming' },
  { type:'ashby', token:'solidgate', company:'Solidgate', industry:'Payments' },
  { type:'ashby', token:'blockstream', company:'Blockstream', industry:'Fintech / blockchain' },
  { type:'lever', apiRegion:'eu', token:'xm', company:'XM', industry:'Fintech' },
  { type:'greenhouse', token:'canonical', company:'Canonical', industry:'Cloud' },
  { type:'lever', token:'contentsquare', company:'Contentsquare', industry:'SaaS' },
  { type:'greenhouse', token:'monzo', company:'Monzo', industry:'Fintech' },
  { type:'ashby', token:'teya', company:'Teya', industry:'Payments' },
  { type:'workable', token:'joom', company:'Joom', industry:'E-commerce' },
  { type:'workable', token:'payabl', company:'payabl.', industry:'Payments' },
  { type:'workable', token:'thesoul-publishing-1', company:'TheSoul Publishing', industry:'MediaTech' },
  { type:'smartrecruiters', token:'Playtech', company:'Playtech', industry:'iGaming' },
  { type:'greenhouse', token:'fxpro', company:'FxPro', industry:'Fintech' }, // moved from BambooHR, which kept 2 stale openings
  { type:'workday', host:'browserstack.wd3.myworkdayjobs.com', tenant:'browserstack', site:'External', company:'BrowserStack', industry:'Testing' },
  { type:'workday', host:'ncratleos.wd1.myworkdayjobs.com', tenant:'ncratleos', site:'ext_non_usalteos', company:'NCR Atleos', industry:'Fintech' },
  { type:'sitemap', url:'https://careers.mastercard.com/us/en/sitemap.xml', company:'Mastercard', industry:'Payments' },
  { type:'workday', host:'visa.wd5.myworkdayjobs.com', tenant:'visa', site:'Visa', company:'Visa', industry:'Payments' },
  { type:'workday', host:'worldpay.wd5.myworkdayjobs.com', tenant:'worldpay', site:'Worldpay_External_Careers_Site', company:'Worldpay', industry:'Payments' },
  { type:'workday', host:'tsys.wd1.myworkdayjobs.com', tenant:'tsys', site:'TSYS', company:'Global Payments', industry:'Payments' },
  { type:'workday', host:'zendesk.wd1.myworkdayjobs.com', tenant:'zendesk', site:'zendesk', company:'Zendesk', industry:'SaaS' },
  { type:'teamtailor', host:'tradingview.teamtailor.com', company:'TradingView', industry:'Fintech / trading' },
  { type:'direct', company:'ISX Financial', industry:'Payments', jobs:[
    { title:'Junior QA Engineer', location:'Nicosia, Cyprus', format:'On-site', level:'Junior', description:'Junior software QA role for financial technology products in Nicosia.', technologies:['API','SQL'], url:'https://isx.financial/hubfs/Jobs/Junior%20QA%20Engineer_ISX.pdf?hsLang=en' }
  ]},
  { type:'direct', company:'Voyage Privé', industry:'TravelTech', jobs:[
    { title:'QA Engineer - Full Remote or Hybrid', location:'France / Remote', format:'Remote', level:'Senior', description:'QA automation for an international travel platform using Playwright, TypeScript, Cucumber, XRay and CI/CD.', technologies:['Playwright','TypeScript','CI/CD'], url:'https://jobs.smartrecruiters.com/VoyagePriv/744000097543255-qa-engineer-full-remote-or-hybrid-m-f-d-' }
  ]},
  { type:'direct', company:'icligo', industry:'TravelTech', jobs:[
    { title:'Junior Quality Assurance Engineer (M/F/D)', location:'Vila Nova de Gaia, Porto, Portugal', format:'Hybrid', level:'Middle', description:'Manual and automated testing of web and mobile products, including API, regression, integration and performance testing.', technologies:['API','Postman','Selenium','Cypress','Playwright','CI/CD'], url:'https://www.icligo.com/en/careers' }
  ]},
  { type:'pke', company:'PKE', industry:'Technology', url:'https://bewerbung.pke.at/jobportal/programme/onlinebewerbung_uebersicht.asp?template=2', location:'Austria' },
  // The Cyprus job board ergodotisi.com; its parser lives in the private repo, so a run without that checkout skips it.
  ...(process.env.QA_HUB_PRIVATE_ROOT?[{ type:'ergodotisi', company:'ergodotisi.com', industry:'Not specified', includeAllQuality:true }]:[]),
  { type:'telegram', company:'Telegram', industry:'Not specified', includeAllQuality:true, channels:['qajoboffer','jobforqa'] },
  // 2026-12-20: these employers list their vacancies on these boards; their career pages hid them or showed only a few.
  { type:'greenhouse', token:'connectwise', company:'ConnectWise', industry:'Software Development' },
  { type:'greenhouse', token:'kaseya', company:'Kaseya', industry:'IT Management' },
  { type:'lever', token:'qualysoft', company:'Qualysoft', industry:'IT-Dienstleistungen und IT-Beratung' },
  { type:'smartrecruiters', token:'sportradar', company:'Sportradar', industry:'SportsTech' },
  { type:'lever', token:'diabolocom', company:'Diabolocom', industry:'Développement de logiciels', apiRegion:'eu' },
  { type:'greenhouse', token:'stripe', company:'Stripe', industry:'Payments' },
  { type:'greenhouse', token:'globalli', company:'Globalli', industry:'Financial Services' },
  { type:'greenhouse', token:'axon', company:'Axon', industry:'Public Safety', titlePattern:mixedEmployerQa },
  { type:'lever', token:'mobileye', company:'Mobileye', industry:'Artificial Intelligence', apiRegion:'eu', titlePattern:mixedEmployerQa },
  { type:'lever', token:'unlimit', company:'Unlimit', industry:'Payments' },
  { type:'ashby', token:'gr8-tech', company:'GR8 Tech', industry:'iGaming' },
  { type:'greenhouse', token:'sumup', company:'SumUp', industry:'Fintech' },
  { type:'ashby', token:'mollie', company:'Mollie', industry:'Payments' },
  { type:'greenhouse', token:'n26', company:'N26', industry:'Fintech' },
  { type:'smartrecruiters', token:'deliveryhero', company:'Delivery Hero', industry:'E-commerce', titlePattern:mixedEmployerQa },
  { type:'greenhouse', token:'elastic', company:'Elastic', industry:'Search' },
  { type:'greenhouse', token:'saucelabs', company:'Sauce Labs', industry:'Testing' },
  { type:'greenhouse', token:'twilio', company:'Twilio', industry:'Cloud' },
  { type:'ashby', token:'miro', company:'Miro', industry:'SaaS' },
  { type:'ashby', token:'docplanner', company:'Docplanner', industry:'HealthTech' },
  { type:'greenhouse', token:'adyen', company:'Adyen', industry:'Payments', titlePattern:mixedEmployerQa },
  { type:'ashby', token:'airwallex', company:'Airwallex', industry:'Fintech', titlePattern:mixedEmployerQa },
  { type:'greenhouse', token:'hellofresh', company:'HelloFresh', industry:'FoodTech / E-commerce', titlePattern:mixedEmployerQa },
  { type:'ashby', token:'snyk', company:'Snyk', industry:'Security' },
  { type:'lever', token:'caseware', company:'Caseware', industry:'Software Development' },
  { type:'lever', token:'openx', company:'OpenX', industry:'Technology, Information and Internet' },
  { type:'lever', token:'tribe-payments', company:'Tribe Payments', industry:'Financial Services' },
  { type:'lever', token:'swapcard', company:'Swapcard', industry:'Développement de logiciels' },
  { type:'smartrecruiters', token:'nielseniq', company:'NielsenIQ', industry:'Information Services', titlePattern:mixedEmployerQa },
  { type:'greenhouse', token:'coherentsolutions', company:'Coherent Solutions', industry:'Software Development' },
  { type:'smartrecruiters', token:'wise', company:'Wise', industry:'Fintech', titlePattern:mixedEmployerQa },
  { type:'workable', token:'starling-bank', company:'Starling Bank', industry:'Fintech' },
  // 2026-12-21: opened in a browser, these career pages load their vacancies from these boards after the page renders.
  { type:'greenhouse', token:'exnessgloballimited', company:'Exness', industry:'Fintech' },
  { type:'greenhouse', token:'etoroltd', company:'eToro', industry:'Fintech' },
  { type:'greenhouse', token:'hubspotjobs', company:'HubSpot', industry:'SaaS' },
  { type:'ashby', token:'checkout.com', company:'Checkout.com', industry:'Payments' },
  { type:'ashby', token:'eb485598-6bf3-40a5-8560-d70150131305', company:'Skyscanner', industry:'TravelTech' },
  { type:'ashby', token:'salmon-group', company:'Salmon Group Ltd', industry:'Fintech' },
  { type:'teamtailor', host:'careers.sumsub.com', company:'Sumsub', industry:'Identity / fintech' },
  // Every tester at these employers tests games or software, but their boards give little or no description to prove it.
  { type:'smartrecruiters', token:'Ubisoft2', company:'Ubisoft', industry:'GameTech', includeAllQuality:true },
  { type:'eightfold', host:'jobs.amdocs.com', domain:'amdocs.com', company:'Amdocs', industry:'Telecom', includeAllQuality:true },
  { type:'teamtailor', host:'career.avenga.com', company:'Avenga', industry:'IT služby a IT poradenství', includeAllQuality:true },
];

const softwareSignal = /software|web|mobile|api|automation|selenium|playwright|cypress|appium|backend|frontend|application|platform|product|javascript|typescript|python|java/i;
const explicitSoftwareQATitle = /\b(qa|sdet|software test|test automation|quality (?:assurance )?engineer)\b/i;
// "QA Auditor", "ISO 9001 Lead Auditor", "Internal Auditor – QA": food, pharma, lab and finance audit, never software testing.
const auditTitle = /\baudit/i;
const strip = html => String(html||'')
  .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
  .replace(/&amp;/gi,'&')
  .replace(/&lt;/gi,'<')
  .replace(/&gt;/gi,'>')
  .replace(/&quot;|&#34;/gi,'"')
  .replace(/&#39;|&apos;/gi,"'")
  .replace(/&#x([0-9a-f]+);/gi,(_,code)=>String.fromCodePoint(Number.parseInt(code,16)))
  .replace(/&#(\d+);/g,(_,code)=>String.fromCodePoint(Number(code)))
  .replace(/<[^>]*>/g,' ')
  .replace(/&nbsp;/gi,' ')
  .replace(/&[a-z]+;|&#\d+;/gi,' ')
  .replace(/\s+/g,' ')
  .trim();
const techNames=['Java','Selenium','Appium','TestNG','JUnit','Maven','Gradle','REST Assured','Postman','API','SQL','PostgreSQL','Kafka','Redis','Docker','Kubernetes','CI/CD','Playwright','Cypress','Python','JavaScript','TypeScript','Mobile','iOS','Android'];
const tech = text => techNames.filter(x => new RegExp(x.replace('/','\\/'),'i').test(text));
const format = text => /remote|telecommute/i.test(text)?'Remote':/hybrid/i.test(text)?'Hybrid':'On-site';
const score = (title,text,location) => Math.min(98, 62 + (/manual|quality assurance|qa engineer/i.test(title)?12:0) + (/mobile|ios|android/i.test(text)?8:0) + (/api|postman|rest/i.test(text)?7:0) + (/java|selenium|appium/i.test(text)?6:0) + (priorityCountries.some(({pattern})=>pattern.test(location))?8:0));

async function fetchJSON(url, headers={}) {
  let lastError;
  for(let attempt=0;attempt<3;attempt++){
    try {
      const response=await fetch(url,{headers:{'user-agent':'QA-Career-Hub/1.0 (+personal job research)',accept:'application/json',...headers},signal:AbortSignal.timeout(30000)});
      if(!response.ok) {
        const error=new Error(`${response.status} ${response.statusText}`);
        if(![429,500,502,503,504].includes(response.status)) { error.retryable=false; throw error; }
        lastError=error;
      } else return response.json();
    } catch(error) {
      lastError=error;
      if(error.retryable===false) break;
      if(attempt===2) break;
    }
    await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
  }
  throw lastError;
}

export async function fetchText(url,{method='GET',headers={},body,timeout=18000,retries=1}={}) {
  let lastError;
  for(let attempt=0;attempt<=retries;attempt++){
    try {
      const response=await fetch(url,{
        method,
        redirect:'follow',
        body,
        headers:{
          'user-agent':'Mozilla/5.0 (compatible; QA-Career-Hub/1.0; +official-vacancy-research)',
          accept:'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
          ...headers
        },
        signal:AbortSignal.timeout(timeout)
      });
      // A bot check (Cloudflare's, AWS's with status 202) is a refusal, not a busy server: asking again at once only adds load.
      if(response.headers.get('cf-mitigated')||response.headers.get('x-amzn-waf-action')) { lastError=new Error(`${response.status} bot check`); break; }
      if(!response.ok) {
        const error=new Error(`${response.status} ${response.statusText}`);
        if(![429,500,502,503,504].includes(response.status)) { error.retryable=false; throw error; }
        lastError=error;
      } else {
        const charset=response.headers.get('content-type')?.match(/charset=([^;\s]+)/i)?.[1]?.replace(/["']/g,'')||'utf-8';
        const bytes=await response.arrayBuffer();
        let decoded;
        try { decoded=new TextDecoder(charset).decode(bytes); }
        catch { decoded=new TextDecoder('utf-8').decode(bytes); }
        return {text:decoded,url:response.url,status:response.status};
      }
    } catch(error) {
      lastError=error;
      if(error.retryable===false) break;
      if(attempt===retries) break;
    }
    await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
  }
  throw lastError;
}

const listingSignal=/\b(?:jobs?|vacanc(?:y|ies)|positions?|open roles?|openings?|opportunities|careers?)\b/i;
const ctaSignal=/\b(?:view|see|explore|find|search|browse|show|all|open|current|available|join)\b/i;

export const normalizeUrl=(value,base)=>{
  try {
    const url=new URL(String(value).replace(/&amp;/gi,'&'),base);
    if(!/^https?:$/.test(url.protocol)) return null;
    url.hash='';
    return url.href;
  } catch { return null; }
};

function extractAnchors(html,baseUrl) {
  const anchors=[];
  const pattern=/<a\b[^>]*?href\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while((match=pattern.exec(html))){
    const url=normalizeUrl(match[1]||match[2]||match[3],baseUrl);
    if(!url) continue;
    anchors.push({url,text:strip(match[4]),index:match.index});
  }
  return anchors;
}

function headingBefore(html,index) {
  const fragment=html.slice(Math.max(0,index-5000),index);
  const headings=[...fragment.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)];
  return strip(headings.at(-1)?.[1]||'');
}

function isConcreteJobUrl(url,listingUrl) {
  try {
    const candidate=new URL(url); const listing=new URL(listingUrl);
    const candidateKey=`${candidate.origin}${candidate.pathname}`.replace(/\/$/,'');
    const listingKey=`${listing.origin}${listing.pathname}`.replace(/\/$/,'');
    if(candidateKey===listingKey) return false;
    if(editorialPath.test(candidate.pathname)) return false;
    const path=`${candidate.pathname}${candidate.search}`;
    if(/\/apply(?:\/|\?|$)/i.test(path)) return true;
    if(/(?:jobs?|vacanc(?:y|ies)|positions?|openings?|careers?|roles?)/i.test(path)) {
      if(/[0-9a-f]{8,}|\d{5,}|[?&](?:id|job|pid|gh_jid)=/i.test(path)) return true;
      const candidateParts=candidate.pathname.split('/').filter(Boolean);
      const listingParts=listing.pathname.split('/').filter(Boolean);
      const isChildPage=candidate.origin===listing.origin
        && candidateParts.length>listingParts.length
        && listingParts.every((part,index)=>candidateParts[index]===part);
      const lastPart=candidateParts.at(-1)||'';
      return candidateParts.length>=3
        || (isChildPage&&!/^(?:jobs?|careers?|vacanc(?:y|ies)|positions?|roles?|openings?)$/i.test(lastPart));
    }
    return false;
  } catch { return false; }
}

export function jsonLdJobs(html,source,pageUrl) {
  const rows=[];
  for(const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try {
      const parsed=JSON.parse(match[1]);
      const queue=Array.isArray(parsed)?[...parsed]:[parsed];
      while(queue.length){
        const item=queue.shift();
        if(!item||typeof item!=='object') continue;
        if(Array.isArray(item)){queue.push(...item);continue;}
        if(item['@graph']) queue.push(...(Array.isArray(item['@graph'])?item['@graph']:[item['@graph']]));
        const type=Array.isArray(item['@type'])?item['@type'].join(' '):item['@type'];
        if(!/JobPosting/i.test(String(type||''))) continue;
        const title=strip(item.title||item.name);
        const description=strip(`${item.jobLocationType||''} ${item.employmentType||''} ${item.description||''}`);
        const locations=[];
        const jobLocations=Array.isArray(item.jobLocation)?item.jobLocation:[item.jobLocation];
        for(const entry of jobLocations.filter(Boolean)){
          const address=entry.address||entry;
          locations.push([address.addressLocality,address.addressRegion,address.addressCountry?.name||address.addressCountry].filter(part=>part&&!/^(?:UNAVAILABLE|\[\w+\])$/.test(part)).join(', '));
        }
        const hiresIn=[item.applicantLocationRequirements].flat().map(place=>String(place?.name||'')).filter(name=>name&&!/^worldwide$/i.test(name)).map(name=>/^[A-Z]{2}$/.test(name)&&codeName(name)||name);
        const location=locations.filter(Boolean).join(' / ')||(item.jobLocationType&&['Remote',...hiresIn].join(', '))||source.location||'Not specified';
        const url=normalizeUrl(item.url||item.sameAs||pageUrl,pageUrl);
        if(qa.test(title)&&url) rows.push(toJob(source,{id:`jsonld-${url}`,title,description,location,url,publishedAt:item.datePosted||null,sourceLabel:'Official career page · structured listing',salary:salaryFromJsonLd(item.baseSalary)||undefined}));
      }
    } catch {}
  }
  return rows;
}

function toJob(source,{id,title,description='',location='Not specified',url,publishedAt=null,sourceLabel='Official career page · discovered',salary}) {
  const cleanDescription=strip(description)||`${title} — official vacancy published by ${source.company}.`;
  return {id:String(id||url).toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,180),title:strip(title),company:source.company,industry:source.industry,region:regionOf(location),location:strip(location)||'Not specified',format:format(`${location} ${cleanDescription.slice(0,800)}`),level:jobLevel(title),description:cleanDescription.slice(0,260),requirements:cleanDescription.slice(0,520),technologies:tech(`${title} ${cleanDescription}`),publishedAt,lastChecked:new Date().toISOString(),source:sourceLabel,url,status:'active',salary:salary===undefined?parseSalaryText(cleanDescription):salary,matchScore:score(title,cleanDescription,location)};
}

function discoveredJobs(html,pageUrl,source) {
  const rows=jsonLdJobs(html,source,pageUrl);
  const anchors=extractAnchors(html,pageUrl);
  for(const anchor of anchors){
    if(/(?:twitter|x|facebook|linkedin|whatsapp|wechat)\.com$/i.test(new URL(anchor.url).hostname.replace(/^www\./,''))) continue;
    if(!isConcreteJobUrl(anchor.url,pageUrl)) continue;
    let title=anchor.text;
    if(!qa.test(title)) title=headingBefore(html,anchor.index);
    if(!qa.test(title)) continue;
    const nearby=strip(html.slice(Math.max(0,anchor.index-1500),Math.min(html.length,anchor.index+2500)));
    rows.push(toJob(source,{id:`career-${anchor.url}`,title,description:nearby,location:source.location||'Not specified',url:anchor.url,salary:null}));
  }
  return [...new Map(rows.map(row=>[row.url,row])).values()];
}

// "QA Engineer Career Path", "How to become a test engineer": articles and landing pages, not vacancies. Only the part before the site name counts.
export const articleTitle=/^(?:how to|life (?:at|in)|meet|join|offres d['’]emploi|trouvez|משרות)\s|^(?:(?!\s[|–—-]\s).)*\b(?:job description|career path|careers|testing company|(?<=\w )is)\b/i;

// `listed` is the title in the list that led here, for a page headed only by its category ("Testing").
export function pageJobTitle(html,listed='') {
  const jsonTitles=[];
  for(const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try {
      const parsed=JSON.parse(match[1]);
      const queue=Array.isArray(parsed)?[...parsed]:[parsed];
      while(queue.length){
        const item=queue.shift();
        if(!item||typeof item!=='object') continue;
        if(Array.isArray(item)){queue.push(...item);continue;}
        if(item['@graph']) queue.push(...(Array.isArray(item['@graph'])?item['@graph']:[item['@graph']]));
        if(/JobPosting/i.test(String(item['@type']||''))) jsonTitles.push(strip(item.title||item.name));
      }
    } catch {}
  }
  const h1=strip(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
  const og=strip(html.match(/<meta\b[^>]*(?:property|name)=["'](?:og:title|twitter:title)["'][^>]*content=["']([^"']+)["']/i)?.[1]||'');
  const title=strip(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').split(/\s+[|–—-]\s+/)[0];
  return [...jsonTitles,h1,og,title].find(value=>qa.test(value))||(listed&&statedPlace(html)&&strip(html).toLowerCase().includes(listed.toLowerCase())?listed:'');
}

const department=/^(?:software )?(?:qa|quality(?: assurance| engineering)?|testing)$/i;
// The place written between the vacancy title and its description, as in "Test Engineer · Full time · Huskvarna, Sweden".
function placeNearTitle(blocks,title) {
  for(const [i,block] of blocks.entries()){
    if(!title||block.toLowerCase()!==title.toLowerCase()) continue;
    const near=blocks.slice(i+1,i+7);
    const end=near.findIndex(text=>text.length>80||(qa.test(text)&&!department.test(text)&&text.toLowerCase()!==title.toLowerCase())); // the description or another vacancy
    const places=(end<0?near:near.slice(0,end)).join('\n').replace(/,\n[,\s]*/g,', ').split(/\n|\s*[·•|]\s*/).filter(isPlace);
    const countries=places.map(countryOf);
    if(!places.length||new Set(countries).size>2) continue; // three countries in a row are a country picker
    const [first,second]=places;
    return second&&first===countries[0]&&countries[1]===first&&second!==first?`${second}, ${first}`:first;
  }
  return '';
}

// The place a vacancy page states under "Location" (and "Country"), else next to its title; only one in a known country counts, so menu items do not, nor do country pickers.
export function statedPlace(html,title='') {
  const blocks=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(head|title|script|style|noscript|select)\b[^>]*>[\s\S]*?<\/\1>/gi,'').split(/<[^>]+>/).map(strip).filter(Boolean);
  const after=label=>blocks.flatMap((text,i)=>{
    const found=text.match(label);
    const value=found&&strip(found[1]||blocks[i+1]).replace(/^[\s:·—–-]+|[\s.]+$/g,'');
    return found&&(text.includes(':')||!/^[A-Z]{2}$/.test(value))?[value]:[]; // without a colon "AI" or "IT" is another block
  });
  const anyIn=blocks.findIndex(text=>/^any .{1,30} location in:?$/i.test(text)); // Siemens: "Any Siemens location in", then the countries
  if(anyIn>=0){
    const rest=blocks.slice(anyIn+1), end=rest.findIndex(text=>!isPlace(text));
    if(end) return rest.slice(0,end<0?undefined:end).join(' / ');
  }
  const known=place=>countriesIn(place)[0];
  const country=after(/^country(?:\/region)?\s*(?::\s*(.*))?$/i).map(name=>/^[A-Z]{2}$/.test(name)&&codeName(name)||name).find(isPlace);
  return after(/^(?:(?:job |work )?location(?:s|\(s\))?|standorte?)\s*(?::\s*(.*))?$/i).map(place=>{
    if(!country||place.includes(country)) return place;
    const [,city,code]=place.match(/^(.*), ([A-Z]{2})(?:, [\dA-Z -]*\d[\dA-Z -]*)?$/)||[]; // "Tangier, MA, 90000"
    if(code&&codeName(code)===country) return `${city}, ${country}`;
    return known(place)&&known(place)!==known(country)?place:`${place}, ${country}`;
  }).find(place=>place.length<=120&&known(place))
    ||placeNearTitle(blocks,title)||(country&&blocks.some(text=>/^country\/region:/i.test(text))?country:'');
}

// A page can stay up after its vacancy closes: it says so in words or in its end date.
const closedText=/вакансия (?:закрыта|в архиве)|\b(?:position|job|vacancy|role|posting|offer|opportunity|ad)\b[^.!?]{0,40}\b(?:no longer (?:active|available|open|accepting)|(?:has|have) been (?:filled|closed)|(?:is|has) (?:now )?(?:closed|expired))|nicht mehr (?:verfügbar|aktiv|online)|n['’]est plus (?:disponible|active|en ligne)|niet meer beschikbaar/i;
// Tags go before the entities are decoded: Recruitee keeps the texts of all its messages, "this link has expired" too, in an attribute.
const visibleText=html=>strip(html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>|<[^>]+>/gi,' '));
const pageSaysClosed=html=>closedText.test(visibleText(html))
  ||[...html.matchAll(/"validThrough"\s*:\s*"([^"]+)"/g)].some(([,end])=>Date.parse(end)+864e5<Date.now());

// A page that closed without a word usually loses its apply button.
const applyControl=/<(a|button|input)\b(?:(?!<\/\1>)[\s\S]){0,400}?(?:apply|bewerb|postul|candidat|sol+icit|aplik|ansök|отклик)/i;
const canApply=html=>applyControl.test(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' '));

async function verifyDiscoveredJobs(rows,source,{dropClosed=false}={}) {
  const verified=await mapWithConcurrency(rows.slice(0,40),4,async row=>{
    try {
      const page=await fetchText(row.url,{timeout:14000});
      if(dropClosed&&(pageSaysClosed(page.text)||!canApply(page.text))) return null;
      const verifiedTitle=pageJobTitle(page.text,row.title);
      if(!verifiedTitle||articleTitle.test(verifiedTitle)) return null;
      const place=statedPlace(page.text,verifiedTitle); // source.location is the company's home, not the job's place
      const structuredJobs=jsonLdJobs(page.text,place?{...source,location:place}:source,page.url);
      const structured=structuredJobs.find(job=>job.url===page.url)||structuredJobs[0];
      const pageSalary=()=>parseSalaryText(strip(page.text));
      if(structured) return {...structured,id:row.id,source:'Official career page · verified structured job',salary:structured.salary||pageSalary()};
      const description=strip(page.text).slice(0,4000);
      const location=(row.location===source.location&&place)||row.location;
      return toJob(source,{...row,id:row.id,location,title:verifiedTitle,description,url:page.url,sourceLabel:'Official career page · verified job',salary:pageSalary()});
    } catch {
      return row;
    }
  });
  return verified.filter(Boolean);
}

// The vacancies of the channels' last 30 days that are surely not in Russia: the post, the aggregator or the employer's own page says so.
export async function telegramJobs(source,{read=fetchText,gap=1000}={}) {
  const turn=paced(gap);
  const posts=new Map();
  for(const channel of source.channels) for(let before='',page=0;page<10;page++){
    await turn();
    const {text}=await read(`https://t.me/s/${channel}${before}`);
    const oldest=text.match(/data-post="[^"/]+\/(\d+)"[\s\S]*?datetime="([^"]+)"/);
    if(!oldest&&!before) throw new Error(`no posts in the Telegram channel ${channel}`);
    for(const post of telegramPosts(text)) if(postedWithin(post.date,30)&&!fromRussia(post)&&qa.test(post.title)&&!posts.has(post.url)) posts.set(post.url,{...post,channel});
    if(!oldest||!postedWithin(oldest[2],30)) break;
    before=`?before=${oldest[1]}`;
  }
  const closed=Symbol('closed');
  // A closed vacancy often leads to the employer's list; undefined: the site did not answer.
  const open=url=>read(url,{timeout:12000}).then(page=>pageSaysClosed(page.text)||new URL(page.url).pathname.length<new URL(url).pathname.length?closed:page.text,
    error=>/^(?:404|410)\b/.test(error.message)?closed:undefined);
  const jobs=await mapWithConcurrency([...posts.values()],4,async post=>{
    const linked=await open(post.url);
    if(!linked||linked===closed) return null; // no answer: nothing says that it is still open
    const original=originalLink(linked,post.url);
    if(fromRussia(original)||/^https?:\/\/(?:[^/]+\.)?(?:hh\.ru|habr\.com)\//.test(original.url)) return null;
    const place=placeOf(post.where)||placeOf(original.where);
    const employers=original.url&&!/^https?:\/\/(?:t\.me|telegram\.me|[^/]+\.ru)\//.test(original.url);
    const own=!employers?undefined:original.url===post.url?linked:await open(original.url);
    if(own===closed) return null;
    const text=own||linked;
    const words=visibleText(text);
    if(!place&&(!employers||(words.match(/[а-яё]/gi)||[]).length>words.length/4)) return null; // nothing says that it is not in Russia
    const url=own?original.url:post.url;
    const job=jsonLdJobs(text,{...source,company:post.company,location:''},url)[0];
    const location=[job?.location,place,own&&statedPlace(own,post.title)].find(where=>countriesIn(where).length)||place||'Remote';
    if(countryOf(location)==='Russia') return null;
    const title=job?.title||pageJobTitle(text,post.title)||post.title;
    return {...toJob({...source,company:post.company},{id:`telegram-${url}`,title,description:job?.requirements||(own?words.slice(0,4000):post.about)||title,location,url,publishedAt:post.date,
      sourceLabel:`Telegram · ${post.channel}`,salary:job?.salary||parseSalaryText(`salary ${post.pay} per month`)||(own?parseSalaryText(words):null)}),
      ...(job&&{technologies:job.technologies}),
      format:/удал|remote/i.test(post.where)?'Remote':/гибрид|hybrid/i.test(post.where)?'Hybrid':'On-site'};
  });
  return jobs.filter(Boolean);
}

// Career pages show a different part of their vacancies each time: a card not met again stays while its own page still
// takes applications for the same vacancy and the site's map, if it lists vacancies, has it. Its lastChecked stays too, so cachedJobs drops it 14 days after the bot last met it.
export async function stillOpen(found,source,previous=previousJobs) {
  const met=new Set(found.map(job=>job.url));
  const missed=cachedJobs(source,previous).filter(job=>job.source.startsWith('Official career page · ')&&!met.has(job.url)&&!articleTitle.test(job.title));
  const maps=new Map(await Promise.all([...new Set(missed.map(job=>new URL(job.url).origin))].map(async origin=>
    [origin,await siteMapPaths(origin,async url=>(await fetchText(url,{timeout:8000,retries:0})).text)])));
  const listed=missed.filter(job=>!missingFromSiteMap(maps.get(new URL(job.url).origin),job.url));
  const open=await verifyDiscoveredJobs(listed,source,{dropClosed:true});
  return missed.flatMap(old=>{
    const job=open.find(j=>j.url===old.url&&j.title===old.title); // else the page moved or was reused
    return job?[{...job,lastChecked:old.lastChecked}]:[];
  });
}

// A source that refused the bot keeps its cards, but a vacancy whose own page opens and is closed goes at once.
export async function cardsOfFailed(source,previous=previousJobs) {
  return [...cachedJobs(source,previous).filter(job=>!job.source.startsWith('Official career page · ')),...await stillOpen([],source,previous)];
}

const askLinkedin=url=>fetchText(url,{timeout:12000,retries:0}).then(page=>linkedinState(page.text),error=>/^(?:404|410)\b/.test(error.message)?'closed':null);

async function probeUrl(url,{timeout=12000}={}) {
  try {
    const response=await fetch(url,{
      method:'GET',
      redirect:'follow',
      signal:AbortSignal.timeout(timeout),
      headers:{
        'user-agent':'Mozilla/5.0 (compatible; QA-Career-Hub/1.0; +vacancy-link-audit)',
        accept:'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        range:'bytes=0-4095'
      }
    });
    await response.body?.cancel().catch(()=>{});
    const protectedStatus=[401,403,405,429].includes(response.status);
    return {
      status:response.ok?'reachable':protectedStatus?'protected':[404,410].includes(response.status)?'broken':'recheck',
      http:response.status,
      finalUrl:response.url,
      checkedAt:new Date().toISOString()
    };
  } catch(error) {
    if(error.cause?.code==='UND_ERR_HEADERS_OVERFLOW'){
      return {status:'protected',reason:'response headers exceed the automated client limit',checkedAt:new Date().toISOString()};
    }
    return {status:'recheck',error:error.message,checkedAt:new Date().toISOString()};
  }
}

async function mapWithConcurrency(items,limit,worker) {
  const results=new Array(items.length);
  let cursor=0;
  async function run() {
    while(cursor<items.length){
      const index=cursor++;
      results[index]=await worker(items[index],index);
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},run));
  return results;
}

// All Workday tenants share one host, so they share one queue. Its 429 is a Cloudflare bot check that hits about half the tenants a day, whatever the pace.
const workdayTurn=paced(1000);
const configuredBoards=new Set(sources.filter(source=>source.token||source.host).map(boardId));

// A career page that links or embeds its own public board is read through the board's API, not scraped.
async function boardJobs(pages,source) {
  const board=companyBoard([pages.join('\n'),source.evidence?.url||''],{company:source.company,url:source.url},found=>configuredBoards.has(boardId(found)));
  if(!board) return null;
  try {
    const rows=await fetchSource({...source,...board});
    return rows.length?rows:null;
  } catch(error) {
    // A wrong or closed board falls back to the page; a busy one fails the source, so yesterday's cards are kept.
    if(error.retryable===false||error instanceof SyntaxError) return null;
    throw error;
  }
}

async function fetchSource(source) {
  if(source.type==='direct') {
    const rows=[];
    for(const [index,j] of source.jobs.entries()) {
      const check=await probeUrl(j.url,{timeout:18000});
      if(check.status==='broken') continue;
      rows.push({id:`direct-${source.company}-${index}`.toLowerCase().replace(/[^a-z0-9]+/g,'-'),title:j.title,company:source.company,industry:source.industry,region:regionOf(j.location),location:j.location,format:j.format,level:j.level,description:j.description,requirements:j.description,technologies:j.technologies||tech(j.description),publishedAt:null,lastChecked:new Date().toISOString(),source:'Official career page',url:j.url,status:'active',salary:parseSalaryText(j.description),matchScore:score(j.title,j.description,j.location)});
    }
    return rows;
  }
  if(source.type==='lever') {
    const leverHost=source.apiRegion==='eu'?'https://api.eu.lever.co':'https://api.lever.co';
    const rows=await fetchJSON(`${leverHost}/v0/postings/${source.token}?mode=json`);
    return rows.map(j=>{
      const description=strip(`${j.descriptionPlain||j.description||''} ${(j.lists||[]).map(x=>`${x.text} ${strip(x.content)}`).join(' ')}`);
      const location=(j.categories?.allLocations||[j.categories?.location]).filter(Boolean).join(' / ')||'Not specified';
      return {id:`lever-${j.id}`,title:j.text,company:source.company,industry:source.industry,region:regionOf(location),location,format:format(`${j.workplaceType} ${location}`),level:jobLevel(j.text),description:description.slice(0,260),requirements:description.slice(0,520),technologies:tech(description),publishedAt:j.createdAt?new Date(j.createdAt).toISOString():null,lastChecked:new Date().toISOString(),source:'Lever · official ATS',url:j.hostedUrl,status:'active',salary:salaryFromLever(j.salaryRange)||parseSalaryText(description),matchScore:score(j.text,description,location)};
    });
  }
  if(source.type==='ashby') {
    const data=await fetchJSON(`https://api.ashbyhq.com/posting-api/job-board/${source.token}?includeCompensation=true`);
    return (data.jobs||[]).filter(j=>j.isListed!==false).map(j=>{
      const description=strip(j.descriptionPlain||j.descriptionHtml);
      const location=[j.location,...(j.secondaryLocations||[]).map(x=>typeof x==='string'?x:x.location||x.name)].filter(Boolean).join(' / ')||'Not specified';
      return {id:`ashby-${j.id||j.jobUrl}`,title:j.title,company:source.company,industry:source.industry,region:regionOf(location),location,format:j.workplaceType==='Remote'?'Remote':format(`${j.workplaceType} ${location} ${description.slice(0,800)}`),level:jobLevel(j.title),description:description.slice(0,260),requirements:description.slice(0,520),technologies:tech(description),publishedAt:j.publishedAt||null,lastChecked:new Date().toISOString(),source:'Ashby · official ATS',url:j.jobUrl||j.applyUrl,status:'active',salary:salaryFromAshby(j.compensation)||parseSalaryText(description),matchScore:score(j.title,description,location)};
    });
  }
  if(source.type==='workable') {
    const data=await fetchJSON(`https://apply.workable.com/api/v1/widget/accounts/${source.token}`);
    return (data.jobs||[]).map(j=>{
      const location=[j.city,j.region,j.country_name||j.country,j.remote?'Remote':null].filter(Boolean).join(', ')||'Not specified';
      const description=strip(`${j.department||''} ${j.description||''}`);
      return toJob(source,{id:`workable-${j.shortcode||j.id}`,title:j.title,description,location,url:j.url||`https://apply.workable.com/${source.token}/j/${j.shortcode}/`,publishedAt:j.published||null,sourceLabel:'Workable · official ATS'});
    });
  }
  if(source.type==='smartrecruiters') {
    const rows=[];
    for(const query of ['qa','quality','test']){
      const data=await fetchJSON(`https://api.smartrecruiters.com/v1/companies/${source.token}/postings?q=${encodeURIComponent(query)}&limit=100`);
      for(const j of data.content||[]){
        const location=[j.location?.city,j.location?.region,j.location?.country,j.location?.remote?'Remote':null].filter(Boolean).join(', ')||'Not specified';
        const description=strip(`${j.department?.label||''} ${j.function?.label||''} ${j.typeOfEmployment?.label||''}`);
        const slug=strip(j.name).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
        rows.push(toJob(source,{id:`smartrecruiters-${j.id}`,title:j.name,description,location,url:`https://jobs.smartrecruiters.com/${source.token}/${j.id}-${slug}`,publishedAt:j.releasedDate||null,sourceLabel:'SmartRecruiters · official ATS'}));
      }
    }
    return [...new Map(rows.map(row=>[row.id,row])).values()];
  }
  if(source.type==='bamboohr') {
    const data=await fetchJSON(`https://${source.token}.bamboohr.com/careers/list`);
    return (data.result||[]).map(j=>{
      const location=[j.location?.city,j.location?.state,j.atsLocation?.city,j.atsLocation?.state,j.atsLocation?.country,j.isRemote?'Remote':null].filter(Boolean).join(', ')||'Not specified';
      const description=strip(`${j.departmentLabel||''} ${j.employmentStatusLabel||''} ${j.employmentType||''}`);
      return toJob(source,{id:`bamboohr-${source.token}-${j.id}`,title:j.jobOpeningName,description,location,url:`https://${source.token}.bamboohr.com/careers/${j.id}`,sourceLabel:'BambooHR · official ATS'});
    });
  }
  if(source.type==='deel') {
    const page=await fetchText(`https://jobs.deel.com/${source.token}`);
    return deelPostings(page.text).map(j=>{
      const location=(j.job?.jobLocations||[]).map(item=>item.location?.name).filter(Boolean).join(' / ')||'Not specified';
      const details=[
        ...(j.job?.jobDepartments||[]).map(item=>item.department?.name),
        ...(j.job?.jobTeams||[]).map(item=>item.team?.name),
        ...(j.job?.jobEmploymentTypes||[]).map(item=>item.employmentType?.name)
      ].filter(Boolean).join(' · ');
      return toJob(source,{id:`deel-${source.token}-${j.id}`,title:j.title,description:details,location,url:`https://jobs.deel.com/${source.token}/job-details/${j.id}/overview`,publishedAt:j.updatedAt||j.createdAt||null,sourceLabel:'Deel · official ATS'});
    });
  }
  if(source.type==='teamtailor') {
    const feed=await fetchText(`https://${source.host}/jobs.rss`);
    return teamtailorJobs(feed.text).map(j=>{
      const job=toJob(source,{id:`teamtailor-${j.url}`,title:j.title,description:j.description,location:j.location||'Not specified',url:j.url,publishedAt:j.publishedAt,sourceLabel:'Teamtailor · official ATS'});
      return j.remote==='fully'?{...job,format:'Remote'}:j.remote==='hybrid'?{...job,format:'Hybrid'}:job;
    });
  }
  if(source.type==='eightfold') {
    // Eightfold's public search: 10 positions a page, searched by QA words because the full board is thousands of jobs.
    const rows=new Map();
    for(const query of ['qa','test','quality']){
      for(let start=0;start<300;start+=10){
        const data=(await fetchJSON(`https://${source.host}/api/pcsx/search?domain=${source.domain}&query=${encodeURIComponent(query)}&start=${start}`)).data||{};
        for(const j of data.positions||[]) rows.set(j.id,toJob(source,{id:`eightfold-${j.id}`,title:j.name,description:j.department||'',location:(j.locations||[]).join(' / ')||'Not specified',url:`https://${source.host}${j.positionUrl||`/careers/job/${j.id}`}`,publishedAt:j.postedTs?new Date(j.postedTs*1000).toISOString():null,sourceLabel:'Eightfold · official ATS'}));
        if(start+10>=(data.count||0)) break;
      }
    }
    return [...rows.values()];
  }
  if(source.type==='sitemap') {
    const {text}=await fetchText(source.url);
    return verifyDiscoveredJobs(sitemapJobs(text).filter(j=>qa.test(j.title)).map(j=>toJob(source,{...j,id:`sitemap-${j.url}`})),source);
  }
  if(source.type==='workday') {
    const rows=[];
    for(const query of source.queries||['qa','quality','test']){
      let offset=0; let total=0;
      do {
        const endpoint=`https://${source.host}/wday/cxs/${source.tenant}/${source.site}/jobs`;
        await workdayTurn();
        const {text}=await fetchText(endpoint,{method:'POST',headers:{accept:'application/json','content-type':'application/json'},body:JSON.stringify({appliedFacets:{},limit:20,offset,searchText:query})});
        const data=JSON.parse(text); total=Number(data.total)||0;
        for(const j of data.jobPostings||[]){
          const location=strip(j.locationsText||j.location||source.location||'Not specified');
          const description=strip(`${j.bulletFields?.join(' ')||''} ${j.timeType||''}`);
          const url=workdayJobUrl(source,j.externalPath);
          if(url) rows.push(toJob(source,{id:`workday-${source.tenant}-${j.externalPath}`,title:j.title,description,location,url,publishedAt:j.postedOn||null,sourceLabel:'Workday · official ATS'}));
        }
        offset+=20;
      } while(offset<total&&offset<200);
    }
    return [...new Map(rows.map(row=>[row.url,row])).values()];
  }
  if(source.type==='pke') {
    const page=await fetchText(source.url);
    const rows=[];
    for(const match of page.text.matchAll(/<a\b[^>]*href=(?:"([^"]*onlinebewerbung_detail[^\"]*)"|'([^']*onlinebewerbung_detail[^']*)')[^>]*>([\s\S]*?)<\/a>/gi)) {
      const body=match[3];
      const title=strip(body.match(/<div\b[^>]*class=(?:"[^"]*tablecol1[^"]*"|'[^']*tablecol1[^']*')[^>]*>([\s\S]*?)<\/div>/i)?.[1]||'');
      if(!qa.test(title)) continue;
      const location=strip(body.match(/<div\b[^>]*class=(?:"[^"]*tablecol3[^"]*"|'[^']*tablecol3[^']*')[^>]*>([\s\S]*?)<\/div>/i)?.[1]||source.location||'Austria');
      const url=normalizeUrl(match[1]||match[2],page.url);
      if(url) rows.push(toJob(source,{id:`pke-${url}`,title,description:`${title} — official PKE vacancy.`,location,url,sourceLabel:'Official PKE career portal'}));
    }
    return rows;
  }
  if(source.type==='ergodotisi') {
    const board=await import(pathToFileURL(resolve(process.env.QA_HUB_PRIVATE_ROOT,'salary/src/collectors/ergodotisi.ts')).href);
    const pages=await board.ergodotisiPages(url=>fetchText(url));
    if(!pages) throw new Error('no job cards on the ergodotisi list page');
    const today=new Date().toISOString().slice(0,10);
    return pages.flatMap(html=>board.ergodotisiJobs(html,today)).map(j=>toJob({...source,company:j.company||source.company},{
      id:`ergodotisi-${j.page}`,title:j.title,description:j.arrangement||'',location:j.location||'Cyprus',url:j.url,publishedAt:j.publishedAt,
      sourceLabel:board.ERGODOTISI_LABEL,
      // normalizeSalary drops the board's "€1–1" placeholders
      salary:j.salary?normalizeSalary(j.salary.min,j.salary.max??j.salary.min,j.salary.currency,j.salary.period):null
    }));
  }
  if(source.type==='telegram') return telegramJobs(source);
  if(source.type==='career') {
    const first=await fetchText(source.url);
    let rows=discoveredJobs(first.text,first.url,source);
    const directTitle=pageJobTitle(first.text);
    if(directTitle) rows.push(toJob(source,{id:`career-${first.url}`,title:directTitle,description:strip(first.text).slice(0,4000),location:source.location||'Not specified',url:first.url,sourceLabel:'Official career page · verified direct job'}));
    const anchors=extractAnchors(first.text,first.url);
    const candidates=anchors
      .filter(anchor=>listingSignal.test(`${anchor.text} ${anchor.url}`)&&(ctaSignal.test(anchor.text)||/jobs?|vacanc|positions?|openings?/i.test(anchor.url)))
      .filter(anchor=>normalizeUrl(anchor.url,first.url)!==first.url)
      .filter((anchor,index,list)=>list.findIndex(item=>item.url===anchor.url)===index)
      .slice(0,3);
    const pages=[first.text];
    for(const candidate of candidates){
      try {
        const page=await fetchText(candidate.url,{timeout:15000});
        pages.push(page.text);
        rows.push(...discoveredJobs(page.text,page.url,source));
      } catch {}
    }
    rows=[...new Map(rows.map(row=>[row.url,row])).values()];
    let verified=await boardJobs(pages,source); // a board lists every open vacancy: one missing there is closed
    if(!verified){
      verified=await verifyDiscoveredJobs(rows,source);
      verified.push(...await stillOpen(verified,source));
    }
    if(source.evidence?.title&&source.evidence?.url&&!verified.some(job=>job.title.toLowerCase()===source.evidence.title.toLowerCase())) {
      verified.push(toJob(source,{
        id:`linkedin-evidence-${source.company}-${source.evidence.url}`,
        title:source.evidence.title,
        description:`Current QA/AQA role discovered through LinkedIn and linked to the official company vacancy source.`,
        location:source.evidence.location||source.location||'Not specified',
        url:source.evidence.url,
        publishedAt:source.evidence.publishedAt||null,
        salary:source.evidence.salary||null,
        sourceLabel:'LinkedIn discovery · official company source'
      }));
    }
    return verified;
  }
  const data=await fetchJSON(`https://boards-api.greenhouse.io/v1/boards/${source.token}/jobs?content=true&pay_transparency=true`);
  return (data.jobs||[]).map(j=>{
    const description=strip(j.content);const location=j.location?.name||'Not specified';
    const specialization=j.metadata?.find(item=>item.name==='Specialization')?.value||null;
    const workModel=j.metadata?.find(item=>item.name==='work_model')?.value||'';
    return {id:`gh-${j.id}`,title:j.title,company:source.company,industry:source.industry,region:regionOf(location),location,format:format(`${workModel} ${location}`),level:jobLevel(j.title),description:description.slice(0,260),requirements:description.slice(0,520),technologies:tech(description),specialization,publishedAt:j.updated_at||null,lastChecked:new Date().toISOString(),source:'Greenhouse · official ATS',url:j.absolute_url,status:'active',salary:salaryFromGreenhouse(j.pay_input_ranges)||parseSalaryText(description),matchScore:score(j.title,description,location)};
  });
}

// only: a quick run that reads just these companies. The cards of all others go through the same rules, without any request.
export async function collectJobs({only=null}={}) {
  const report={generatedAt:new Date().toISOString(),sources:[],errors:[]};
  const all=[];
  const started=Date.now();
  const logTime=step=>console.log(`${step}: ${Math.round((Date.now()-started)/1000)} s from the start`);
  const configuredCompanies=new Set(sources.map(source=>source.company.toLowerCase()));
  const careerSources=companies
    .filter(company=>!configuredCompanies.has(company.name.toLowerCase()))
    .map(company=>({type:'career',company:company.name,industry:company.industry,url:company.careerUrl,location:[company.city,company.country].filter(Boolean).join(', '),discovery:company.discovery,evidence:company.linkedinEvidence}));
  const chosen=only&&new Set(only.map(name=>name.toLowerCase()));
  const effectiveSources=[...sources,...careerSources].filter(source=>!chosen||chosen.has(source.company.toLowerCase()));
  const unknown=(only||[]).filter(name=>!effectiveSources.some(source=>source.company.toLowerCase()===name.toLowerCase()));
  if(unknown.length) throw new Error(`Нет такой компании: ${unknown.join('; ')}`);
  const others=chosen?cardsOfOthers(effectiveSources,previousJobs):[];
  // The LinkedIn vacancies on the site are checked while the sources are read, so the run takes no longer.
  const evidence=new Map(careerSources.filter(source=>source.evidence?.linkedinJob).map(({company,evidence:{linkedinJob,publishedAt}})=>[company,{id:linkedinId(linkedinJob),url:linkedinJob.split('?')[0],publishedAt}]));
  let reading=true;
  const checking=only?linkedinChecks:checkLinkedin(previousJobs.filter(job=>job.id.startsWith('linkedin-evidence-')).flatMap(job=>evidence.get(job.company)||[]),linkedinChecks,{ask:askLinkedin,go:()=>reading});

  // Источники независимы, но ограничиваем параллельность, чтобы не терять ответы из-за перегрузки соединений.
  const sourceResults=await mapWithConcurrency(effectiveSources,40,async source=>{
    try {
      const rows=await fetchSource(source);
      const accepted=rows.filter(j=>(!source.locationPattern||source.locationPattern.test(j.location))
        &&(!source.titlePattern||source.titlePattern.test(j.title))
        &&(source.qaSpecialization
        ? j.specialization?.toLowerCase()===source.qaSpecialization.toLowerCase()
        : source.includeAllQuality
          ? qa.test(j.title)
        : source.discovery==='linkedin'
          ? qa.test(j.title)
          : qa.test(j.title)&&(explicitSoftwareQATitle.test(j.title)||softwareSignal.test(`${j.title} ${j.description} ${j.requirements}`))));
      return {source,rows,accepted};
    } catch(error) {
      return {source,error,cached:await cardsOfFailed(source)};
    }
  });

  for(const result of sourceResults){
    if(result.error){
      const {cached}=result;
      const evidence=result.source.discovery==='linkedin'?result.source.evidence:null;
      const evidenceJob=evidence?.title&&evidence?.url?toJob(result.source,{
        id:`linkedin-evidence-${result.source.company}-${evidence.url}`,
        title:evidence.title,
        description:'Current QA/AQA role discovered through LinkedIn and linked to the official company vacancy source.',
        location:evidence.location||result.source.location||'Not specified',
        url:evidence.url,
        publishedAt:evidence.publishedAt||null,
        sourceLabel:'LinkedIn discovery · official company source',
        salary:evidence.salary||null
      }):null;
      const recovered=[...(evidenceJob?[evidenceJob]:[]),...cached.map(job=>({...job,source:`${job.source.replace(/ · cached after temporary source error$/,'')} · cached after temporary source error`}))];
      all.push(...new Map(recovered.map(job=>[`${job.company}|${job.url}`.toLowerCase(),job])).values());
      report.sources.push({...result.source,status:evidenceJob?'evidence':cached.length?'cached':'error',cached:cached.length,error:result.error.message});
      report.errors.push(`${result.source.company}: ${result.error.message}`);
      console.warn(`× ${result.source.company}: ${result.error.message}${evidenceJob?' · kept current LinkedIn evidence with an official company URL':cached.length?` · kept ${cached.length} verified vacancies from the previous snapshot`:''}`);
      continue;
    }
    all.push(...result.accepted);
    report.sources.push({...result.source,status:'ok',seen:result.rows.length,accepted:result.accepted.length});
    console.log(`✓ ${result.source.company}: ${result.accepted.length}/${result.rows.length}`);
  }

  all.push(...others);
  reading=false;
  const checks=await checking;
  logTime('Источники прочитаны');

  let linkedinJobs=[];let linkedinConnected=false;
  if(process.env.LINKEDIN_API_URL&&process.env.LINKEDIN_API_TOKEN){
    try{const data=await fetchJSON(process.env.LINKEDIN_API_URL,{authorization:`Bearer ${process.env.LINKEDIN_API_TOKEN}`});linkedinJobs=(Array.isArray(data)?data:data.jobs||[]).slice(0,10);linkedinConnected=true;}
    catch(error){report.errors.push(`LinkedIn adapter: ${error.message}`);}
  }

  let jobs=uniqueVacancies(mergeBoardJobs(all))
    .map(job=>{
      const country=countryOf(job.location,job.url);
      const region=regionOf(country);
      return {...job,country,region:region==='Other'?job.region:region,publishedAt:publishedDate(job.publishedAt)};
    })
    .filter(job=>!isExcludedCountry(job.country)&&!auditTitle.test(job.title)&&!listingTitle.test(job.title)&&qa.test(job.title)&&!factoryQuality(job.title)&&(job.id.startsWith('linkedin-evidence-')?postedWithin(job.publishedAt,30)&&checks[evidence.get(job.company)?.id]!=='closed':!linksToExcluded(job.url,job.location))) // also checks cached copies and LinkedIn evidence, which skip the source filter
    .sort((a,b)=>(b.matchScore||0)-(a.matchScore||0));
  const coveredCompanies=report.sources.filter(x=>['ok','cached','evidence'].includes(x.status)).map(x=>x.company);

  const unread=new Set(others.map(job=>job.id));
  report.jobLinks=await mapWithConcurrency(jobs.filter(job=>!unread.has(job.id)),40,async job=>({
    id:job.id,
    company:job.company,
    title:job.title,
    url:job.url,
    ...(await probeUrl(job.url))
  }));
  const inactiveLinks=new Set(report.jobLinks.filter(link=>link.status==='broken').map(link=>link.id));
  jobs=jobs.filter(job=>!inactiveLinks.has(job.id));
  logTime('Ссылки проверены');
  jobs=newestOfSame(jobs,new Map(careerSources.map(source=>[source.company.toLowerCase(),source.location]))); // after the link check, so a dead link never hides its working copy
  const shown=new Set(jobs.map(job=>job.id));
  const validJobLinks=report.jobLinks.filter(x=>shown.has(x.id)&&['reachable','protected'].includes(x.status)).length;
  const linkStatus=` Vacancy URL: ${validJobLinks}/${jobs.length}.`;
  const meta=only?previousMeta:{generatedAt:report.generatedAt,linkedinConnected,coveredCompanies,message:`Проверены официальные ATS и career-страницы: ${report.sources.filter(x=>x.status==='ok').length}/${effectiveSources.length}.${linkStatus} Ошибки не остановили остальные источники.`};
  const recent=new Set([...evidence.values()].filter(({publishedAt})=>postedWithin(publishedAt,30)).map(({id})=>id)); // older ones are off the site anyway
  return {jobs,linkedinJobs,meta,report,linkedinChecks:Object.fromEntries(Object.entries(checks).filter(([id])=>recent.has(id)))};
}

if(process.argv[1]&&resolve(process.argv[1])===scriptPath){
  const only=process.argv.find(arg=>arg.startsWith('--only='))?.slice(7).split(';').map(name=>name.trim()).filter(Boolean);
  const result=await collectJobs({only:only?.length?only:null});
  await writeFile(resolve(root,'src/data/jobs.js'),`// Автоматически создано scripts/update-jobs.mjs\nexport const jobs = ${JSON.stringify(result.jobs,null,2)};\nexport const linkedinJobs = ${JSON.stringify(result.linkedinJobs,null,2)};\nexport const jobMeta = ${JSON.stringify(result.meta,null,2)};\n`);
  await writeFile(resolve(root,'src/data/linkedin-checks.js'),`// Автоматически создано scripts/update-jobs.mjs: номер вакансии LinkedIn → closed или день, когда она последний раз была открыта\nexport const linkedinChecks = ${JSON.stringify(result.linkedinChecks,null,2)};\n`);
  await writeFile(resolve(root,'update-report.json'),JSON.stringify(result.report,null,2));
  console.log(`\nГотово: ${result.jobs.length} активных QA-вакансий. LinkedIn API: ${result.meta.linkedinConnected?'подключён':'не подключён'}.`);
}
