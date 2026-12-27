const directJobQueryKeys=new Set([
  'gh_jid','jobid','job_id','job','jid','positionid','position_id','requisitionid','requisition_id','reqid','req_id'
]);

export function isLikelyDirectJobUrl(value) {
  try {
    const url=new URL(value);
    const host=url.hostname.replace(/^www\./,'').toLowerCase();
    const path=decodeURIComponent(url.pathname).replace(/\/+$/,'');
    const segments=path.split('/').filter(Boolean);
    const keys=[...url.searchParams.keys()].map(key=>key.toLowerCase());

    if(keys.some(key=>directJobQueryKeys.has(key))) return true;
    if(/\/(?:job-?posting|job-?details?)(?:\/|$)/i.test(path)) return true;
    if(/\/(?:jobs?|vacanc(?:y|ies)|positions?|roles?)\/(?:[a-f\d-]{8,}|r\d{5,}|\d{5,}|[^/]*\d{5,}[^/]*)$/i.test(path)) return true;
    if(/myworkdayjobs\.com$/i.test(host)&&/\/job\//i.test(path)) return true;
    if(/jobs\.lever\.co$/i.test(host)&&segments.length>=2) return true;
    if(/jobs\.ashbyhq\.com$/i.test(host)&&segments.length>=2&&/[a-f\d-]{20,}/i.test(segments.at(-1))) return true;
    if(/jobs\.smartrecruiters\.com$/i.test(host)&&segments.length>=2&&/^\d{6,}/.test(segments.at(-1))) return true;
    if(/greenhouse\.io$/i.test(host)&&/\/jobs\/\d+/i.test(path)) return true;
    return false;
  } catch {
    return true;
  }
}

// Employee stories, blogs and news linked from a jobs section ("/jobs/our-stories/…"): never a vacancy.
export const editorialPath = /\/(?:[a-z]+-)?(?:blog|news|articles?|insights|press|stories|events?)(?:\/|$)/i;

// Public job boards a career page links or embeds, in the shape the updater's fetchers take.
const boardPatterns = [
  [/jobs\.ashbyhq\.com\/([\w-]+(?:\.[\w-]+)*)/gi, m => m[1] !== 'api' && { type: 'ashby', token: m[1] }],
  [/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board(?:\/js)?\?for=)?([\w-]+)/gi, m => m[1] !== 'embed' && { type: 'greenhouse', token: m[1] }],
  [/boards-api(?:\.eu)?\.greenhouse\.io\/v1\/boards\/([\w-]+)/gi, m => ({ type: 'greenhouse', token: m[1] })],
  [/jobs\.(eu\.)?lever\.co\/([\w-]+(?:\.[\w-]+)*)/gi, m => !['static', 'api'].includes(m[2]) && { type: 'lever', token: m[2], ...(m[1] ? { apiRegion: 'eu' } : {}) }],
  [/apply\.workable\.com\/([\w-]+)/gi, m => !['api', 'j'].includes(m[1]) && { type: 'workable', token: m[1] }],
  [/(?:careers|jobs)\.smartrecruiters\.com\/([\w-]+)/gi, m => !['my-applications', 'oneclick-ui'].includes(m[1]) && { type: 'smartrecruiters', token: m[1] }],
  [/\b([\w-]+)\.(?:(na|eu)\.)?teamtailor\.com/gi, m => !/^(?:app|www|assets|scripts|cdn|api|support|status|career|partners?|tt)$/i.test(m[1]) && { type: 'teamtailor', host: [m[1], m[2], 'teamtailor.com'].filter(Boolean).join('.').toLowerCase() }],
  [/\b([\w-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:[a-z]{2}(?:-[a-zA-Z]{2})?\/)?([\w-]+)/g, m => m[3] !== 'wday' && { type: 'workday', host: `${m[1]}.${m[2]}.myworkdayjobs.com`, tenant: m[1], site: m[3] }],
  // a company's board is its careers path or embed domain; other subdomains (staticfe, images7) are BambooHR's assets
  [/\b([\w-]+)\.bamboohr\.com(?=\/careers|\/jobs|\/js\/embed|["'])/gi, m => !/^(?:www|api)$/i.test(m[1]) && { type: 'bamboohr', token: m[1] }]
];

export const boardId = board => `${board.type}:${board.token || board.host}`.toLowerCase();

export function jobBoardsIn(html) {
  const text = String(html || '').replace(/\\\//g, '/').replace(/\\u002f/gi, '/');
  const boards = new Map();
  for (const [pattern, board] of boardPatterns) {
    for (const match of text.matchAll(pattern)) {
      const found = board(match);
      if (found && !boards.has(boardId(found))) boards.set(boardId(found), found);
    }
  }
  return [...boards.values()];
}

const genericWords = new Set(['group', 'ltd', 'limited', 'inc', 'llc', 'gmbh', 'plc', 'corp', 'corporation', 'company', 'the', 'and', 'solutions', 'technologies', 'technology', 'tech', 'global', 'international', 'holding', 'holdings', 'software', 'systems', 'services', 'digital', 'careers', 'career', 'jobs', 'job', 'portal', 'www', 'com', 'talent', 'sites', 'google', 'join', 'apply', 'hiring', 'work', 'people', 'team', 'recruiting', 'recruitment', 'karriere', 'view']);
export const nameWords = value => String(value).toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length >= 3 && !genericWords.has(word));

// Each board identifier whole ("tplink", "minimedcareers") and split at dashes and camelCase ("mini", "med", "careers").
const boardWords = board => [board.token, board.host?.split('.')[0], board.tenant, board.site].filter(Boolean)
  .flatMap(id => [id.toLowerCase().replace(/[^a-z0-9]/g, ''), ...id.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/)])
  .filter(Boolean);

// The one board named after the company or its site: a portal or agency page linking a client's board is not that client.
// A word matches a whole board word; one of 4+ letters may also start it ("veeam" in "veeamsoftware").
export function ownBoard(boards, { company, url }) {
  let host = '';
  try { host = new URL(url).hostname.split('.').slice(0, -1).join(' '); } catch {}
  const words = nameWords(`${company} ${host}`);
  words.push(nameWords(company).join(''), String(company).toLowerCase().replace(/[^a-z0-9]/g, ''));
  const named = boards.filter(board => boardWords(board).some(part => words.some(word => part === word || (word.length >= 4 && part.startsWith(word)))));
  return named.length === 1 ? named[0] : null;
}

// The first text that names the company's own board decides: its pages, then the link of its LinkedIn role. `skip` leaves out boards read elsewhere.
export function companyBoard(texts, owner, skip = () => false) {
  for (const text of texts) {
    const board = ownBoard(jobBoardsIn(text).filter(found => !skip(found)), owner);
    if (board) return board;
  }
  return null;
}
