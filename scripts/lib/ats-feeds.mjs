// Parsers for job boards that publish no JSON API: Deel's Next.js page, Teamtailor's RSS feed and a career site's sitemap.

// The JSON array or object that starts at text[start], skipping brackets inside strings.
function jsonAt(text, start) {
  let depth = 0, inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) { if (c === '\\') i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === '[' || c === '{') depth++;
    else if ((c === ']' || c === '}') && !--depth) return text.slice(start, i + 1);
  }
  return null;
}

// Deel streams the board as Next.js chunks; the list sits in whichever chunk holds "jobPostings", next to description text rows.
export function deelPostings(html) {
  const postings = new Map();
  for (const [, script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (!script.includes('jobPostings')) continue;
    let chunk;
    try { chunk = JSON.parse(script.match(/^self\.__next_f\.push\((.*)\)$/s)?.[1] ?? 'null')?.[1]; } catch { continue; }
    if (typeof chunk !== 'string') continue;
    for (const match of chunk.matchAll(/"jobPostings":\[/g)) {
      try { for (const j of JSON.parse(jsonAt(chunk, match.index + match[0].length - 1))) postings.set(j.id, j); } catch {}
    }
  }
  return [...postings.values()];
}

const decode = text => String(text || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();
const tag = (xml, name) => decode(xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]);

// Teamtailor career sites serve every open job at /jobs.rss; the description is escaped HTML.
export function teamtailorJobs(rss) {
  return [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const date = tag(item, 'pubDate');
    return {
      title: tag(item, 'title'),
      description: tag(item, 'description'),
      url: tag(item, 'link'),
      publishedAt: date ? new Date(date).toISOString() : null,
      location: [...item.matchAll(/<tt:location>([\s\S]*?)<\/tt:location>/g)]
        .map(([, l]) => [tag(l, 'tt:city') || tag(l, 'tt:name'), tag(l, 'tt:country')].filter(Boolean).join(', ')).join(' / '),
      remote: tag(item, 'remoteStatus')
    };
  });
}

// Workday's API gives "/job/…" paths; the public page lives under the career site's name.
export const workdayJobUrl = ({ host, site }, path) => path ? `https://${host}/${site}${path}` : null;

// A career site's sitemap lists every open vacancy as /job/<id>/<Title-With-Dashes>; its search page sorts by distance and drops the keywords at times.
export function sitemapJobs(xml) {
  const urls = new Set([...xml.matchAll(/<loc>\s*([^<\s]+\/job\/[^<\s]+)\s*<\/loc>/g)].map(match => match[1]));
  if (!urls.size) throw new Error('No vacancies in the sitemap');
  return [...urls].map(url => ({ title: decodeURIComponent(url.split('/').pop()).replace(/-+/g, ' '), url }));
}

// unescape: unlike decodeURIComponent it never throws on a broken address.
const pagePath = url => unescape(new URL(url).pathname).toLowerCase().replace(/^\/[a-z]{2}(?:[-_][a-z]{2})?(?=\/)/, '').replace(/\/$/, '');

// Every page a site lists in its maps; empty when they cannot be read whole, for then a missing page proves nothing.
export async function siteMapPaths(origin, read) {
  try {
    const robots = await read(`${origin}/robots.txt`).catch(() => '');
    const queue = [...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map(match => match[1]);
    if (!queue.length) queue.push(`${origin}/sitemap.xml`);
    const paths = [];
    for (let maps = 0; queue.length; maps++) {
      const url = queue.shift();
      if (maps === 20 || url.endsWith('.gz')) return [];
      const xml = await read(url);
      const urls = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)].map(match => match[1].replaceAll('&amp;', '&'));
      if (/<sitemapindex/i.test(xml)) queue.push(...urls);
      else paths.push(...urls.map(pagePath));
    }
    return paths;
  } catch { return []; }
}

// The map has 10 or more pages with the same kind of address (/jobs/…), but not this one.
export function missingFromSiteMap(paths, url) {
  const kind = path => `${path.split('/')[1]} ${path.split('/').length}`;
  const path = pagePath(url);
  return !paths.includes(path) && paths.filter(other => kind(other) === kind(path)).length >= 10;
}
