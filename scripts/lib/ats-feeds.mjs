// Parsers for job boards that publish no JSON API: Deel's Next.js page, Teamtailor's RSS feed and Phenom's search page.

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

// Phenom career sites render one page of the search inside the HTML; applyUrl is the form, the vacancy page is its parent.
export function phenomJobs(html) {
  const key = '"eagerLoadRefineSearch":';
  const at = html.indexOf(key);
  if (at < 0) throw new Error('No Phenom job list on the page');
  const { totalHits, data } = JSON.parse(jsonAt(html, at + key.length));
  return {
    total: totalHits,
    jobs: data.jobs.map(j => ({
      title: j.title,
      description: j.descriptionTeaser,
      location: [j.city, j.country].filter(Boolean).join(', ') || j.location,
      publishedAt: j.postedDate,
      url: j.applyUrl.replace(/\/apply\/?$/, '')
    }))
  };
}
