// Which countries a vacancy's place names: "Leuven, Flemish Brabant, BE", "Dallas, TX", "NL - Boxmeer", "Poland / Georgia".
import { companies } from '../../src/data/companies.js';
import { priorityCountries, excludedCountries } from '../../src/priority-countries.js';

// Names and cities to look for anywhere in the text; the order is the order on the card.
const countryPatterns = [
  ...priorityCountries.map(({name,pattern})=>[name,pattern]),
  ['United Arab Emirates', /\b(?:united arab emirates|uae|dubai|abu dhabi)\b/i],
  ['Vietnam', /\b(?:vietnam|viet nam|ho chi minh|hanoi|da nang)\b/i],
  ['Philippines', /\b(?:philippines|manila|quezon city|cebu|makati|taguig)\b/i],
  ['United States', /\b(?:united states|usa|u\.s\.|new york|california|san francisco|seattle|boston|austin|chicago|denver|miami|atlanta|arizona|south carolina|tempe|menlo park|columbus|wilmington|los angeles|dallas|philadelphia|omaha|jacksonville|san jose,? ca)\b/i],
  ['United Kingdom', /\b(?:united kingdom|northern ireland|uk|london|manchester|edinburgh|belfast)\b/i],
  ['Canada', /\b(?:canada|toronto|vancouver|montreal|ottawa|calgary)\b/i],
  ['Germany', /\b(?:germany|berlin|munich|hamburg|frankfurt|cologne|n[uü]rnberg|mainz)\b/i],
  ['Spain', /\b(?:spain|madrid|barcelona|valencia|malaga)\b/i],
  ['Netherlands', /\b(?:netherlands|amsterdam|rotterdam|utrecht)\b|^son$/i],
  ['Italy', /\b(?:italy|milan|rome|turin)\b/i],
  ['France', /\b(?:france|paris|rennes|lyon|marseille)\b/i],
  ['Ireland', /\b(?:(?<!northern )ireland|dublin|cork|\birl\b)\b/i],
  ['Poland', /\b(?:poland|warsaw|krakow|kraków|wroclaw|wrocław|gdansk|gdańsk)\b/i],
  ['Portugal', /\b(?:portugal|lisbon|porto(?! alegre))\b/i],
  ['Estonia', /\b(?:estonia|tallinn|tartu)\b/i],
  ['Czech Republic', /\b(?:czech(?: republic|ia)?|prague|pilsen|\bcze\b)\b/i],
  ['Romania', /\b(?:romania|bucharest|cluj)\b/i],
  ['Bulgaria', /\b(?:bulgaria|sofia)\b/i],
  ['Greece', /\b(?:greece|athens|thessaloniki)\b/i],
  ['Malta', /\b(?:malta|valletta)\b/i],
  ['Ukraine', /\b(?:ukraine|kyiv|kiev|lviv)\b/i],
  ['Sweden', /\b(?:sweden|stockholm|g[oö]teborg|gothenburg)\b/i],
  ['Denmark', /\b(?:denmark|copenhagen)\b/i],
  ['Norway', /\b(?:norway|oslo)\b/i],
  ['Finland', /\b(?:finland|helsinki)\b/i],
  ['Switzerland', /\b(?:switzerland|zurich|geneva|lausanne)\b/i],
  ['Austria', /\b(?:austria|vienna|wien)\b/i],
  ['Belgium', /\b(?:belgium|brussels)\b/i],
  ['Hungary', /\b(?:hungary|budapest)\b/i],
  ['Lithuania', /\b(?:lithuania|vilnius|kaunas)\b/i],
  ['Latvia', /\b(?:latvia|riga)\b/i],
  ['Slovenia', /\b(?:slovenia|ljubljana)\b/i],
  ['Croatia', /\b(?:croatia|zagreb)\b/i],
  ['Slovakia', /\b(?:slovakia|bratislava)\b/i],
  ['Israel', /\b(?:israel|tel aviv|jerusalem)\b/i],
  ...excludedCountries.map(({name,pattern})=>[name,pattern]),
  ['Singapore', /\b(?:singapore)\b/i],
  ['Malaysia', /\b(?:malaysia|kuala lumpur|\bmys\b)\b/i],
  ['Hong Kong', /\b(?:hong kong)\b/i],
  ['South Korea', /\b(?:south korea|seoul)\b/i],
  ['Japan', /\b(?:japan|tokyo|osaka)\b/i],
  ['Taiwan', /\b(?:taiwan|taipei)\b/i],
  ['Thailand', /\b(?:thailand|bangkok)\b/i],
  ['Australia', /\b(?:australia|sydney|melbourne|brisbane)\b/i],
  ['New Zealand', /\b(?:new zealand|auckland|wellington)\b/i],
  ['Brazil', /\b(?:brazil|porto alegre|sao paulo|são paulo)\b/i],
  ['Mexico', /\b(?:mexico|mexico city)\b/i],
  ['Costa Rica', /\b(?:costa rica|san jos[eé](?!,? ca\b))\b/i],
  ['Peru', /\b(?:peru|perú)\b/i],
  ['Morocco', /\b(?:morocco|casablanca|rabat)\b/i],
  ['Argentina', /\b(?:argentina|buenos aires)\b/i],
  ['Colombia', /\b(?:colombia|bogota|bogotá)\b/i],
  ['China', /\b(?:china|beijing|shanghai|shenzhen|xian|xi'an|shaanxi)\b/i],
  ['Türkiye', /\bi?stanbul\b/i],
  ['Indonesia', /\bjakarta\b/i],
  ['South Africa', /\b(?:south africa|cape town|johannesburg)\b/i]
];

const US='United States';
const english=new Intl.DisplayNames('en',{type:'region',fallback:'none'});
const siteNames={CZ:'Czech Republic',HK:'Hong Kong',MO:'Macao'};
export const codeName=code=>['EU','EZ','UN','XA','XB','ZZ'].includes(code)?undefined:siteNames[code]||english.of(code);
const letters=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const codes=letters.flatMap(a=>letters.map(b=>a+b)).filter(codeName);
// "Deutschland", "Danmark", "Tunisie". Georgia is left to its pattern, which tells it from the US state.
const countryNames=new Map(['en','de','fr','es','it','pt','nl','sv','da','pl','ru'].flatMap(language=>{
  const names=new Intl.DisplayNames(language,{type:'region',fallback:'none'});
  return codes.map(code=>[names.of(code).toLowerCase().replace(' & ',' and '),codeName(code)]);
}).filter(([text,name])=>name!=='Georgia'&&!['salvador','norfolk'].includes(text))); // those two are cities first
for(const [name,code] of Object.entries({usa:'US',can:'CA',gbr:'GB',england:'GB',scotland:'GB',wales:'GB','northern ireland':'GB',irl:'IE',ire:'IE',uae:'AE','hong kong':'HK','czech republic':'CZ',turkey:'TR',
  'грузия':'GE','сша':'US','оаэ':'AE','ереван':'AM','тбилиси':'GE','батуми':'GE','белград':'RS','алматы':'KZ','астана':'KZ','ташкент':'UZ','лимассол':'CY','лимасол':'CY','минск':'BY'})) countryNames.set(name,codeName(code));

const stateCodes=new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '));
const stateName=/^(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming)$/i;
const province=/^(?:ON|BC|QC|AB|MB|NS|(?:ontario|british columbia|qu[eé]bec|alberta|manitoba|saskatchewan|nova scotia|new brunswick))$/i;

const byPattern=text=>countryPatterns.filter(([,pattern])=>pattern.test(text)).map(([country])=>country);
const plain=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/^(?:greater|metro) | (?:metropolitan )?(?:area|region)$/g,'');
const workMode=/^(?:remote|hybrid|virtual|on-?site|office|hq|telecommute)$/i;
const postcode=/^(?=.*\d)[\dA-Z -]{2,10}$/;
const segmentsOf=place=>place.split(/[,_()/•·]|\s[–—-]\s/).map(part=>part.trim().replace(/^(?:and|the|remote|hybrid) |[ -]+(?:remote|hybrid)$|\.$/gi,'')).filter(part=>part&&!workMode.test(part)&&!postcode.test(part));

// Cities the company list already places in a country; a name found in two countries tells nothing.
const cities=new Map();
for(const {city} of companies){
  const segments=segmentsOf(String(city||''));
  const country=segments.length>1&&stated(segments)[0];
  if(!country) continue;
  const name=plain(segments[0]);
  cities.set(name,cities.has(name)&&cities.get(name)!==country?'':country);
}

// "DE" is Germany or Delaware, "IN" India or Indiana: the city decides, then the form of the text.
function byCode(text,rest) {
  if(!/^[A-Za-z]{2}$/.test(text)) return undefined;
  const code=text.toUpperCase();
  const country=codeName(code);
  if(text!==code&&!rest.length) return undefined; // "in", "at": a word
  if(!stateCodes.has(code)||text!==code) return country;
  if(!country) return US;
  const known=[...byPattern(rest.join(', ')),...rest.map(part=>cities.get(plain(part)))];
  if(known.includes(US)) return US;
  return known.includes(country)||rest.length>1||code==='DE'||/[^\u0000-\u024F]/.test(rest[0]||'')?country:US;
}

// The country a place states itself: by name, by a US state or Canadian province, or by a code at its end or start.
function stated(segments) {
  const names=segments.map(part=>countryNames.get(part.toLowerCase()));
  const later=names.every(Boolean)?names:names.slice(1).filter(Boolean); // the first may be a city, as in "Armenia, Quindío, Colombia"
  if(later.length) return [...new Set(later)];
  const last=segments.at(-1)||'', first=segments[0]||'';
  if(stateName.test(last.replace(/ (?:metropolitan )?area$/i,''))) return [US];
  if(province.test(last)) return ['Canada'];
  const country=byCode(last,segments.slice(0,-1))||names[0]||(segments.some(part=>/(?<!\b(?:ABOUT|CONTACT|JOIN|FOLLOW|WITH|WHY) )\bUS\b/.test(part))?US:segments.length>1&&byCode(first,segments.slice(1)));
  return country?[country]:[];
}

export function countriesIn(text) {
  const found=new Set(String(text||'').split(/\s+\/\s+|[;|]/).flatMap(place=>{
    const segments=segmentsOf(place);
    // Hyra marks its US jobs "California, El Cajon, 92019, GB"; no British postcode is five digits.
    if(/\b\d{5}, GB$/.test(place)&&stateName.test(segments[0])) return [US];
    const country=stated(segments);
    if(country.length) return country;
    const pattern=byPattern(segments.join(', '));
    return pattern.length?pattern:segments.map(part=>cities.get(plain(part))).filter(Boolean).slice(0,1);
  }));
  const listed=countryPatterns.map(([country])=>country).filter(country=>found.has(country));
  return [...new Set([...listed,...found])];
}

// A text that is only a place: some part of it is a country or a known city in full, or it ends with a US state. "STREAMWIDE Romania" is not one, "IT" is a department.
export const isPlace=text=>{
  const segments=segmentsOf(text), last=segments.at(-1)||'';
  return /^\p{Lu}/u.test(text)&&text.length<=80&&!/\)\s*\S/.test(text)&&(segments.length>1&&(stateCodes.has(last)||stateName.test(last))||segments.some(part=>countryNames.has(part.toLowerCase())||countryPatterns.some(([,pattern])=>{
    const found=part.match(pattern);
    return found?.index===0&&/^(?:$| (?:and|or|of|city|area|metropolitan|region)\b)/i.test(part.slice(found[0].length));
  })));
};

// The link names the country only when the place does not: "careers.acme.co.uk" also lists vacancies in Poland.
export function countryOf(location,url='') {
  const value=String(location||'').trim();
  const found=countriesIn(value);
  const countries=found.length?found:[...new Set(byPattern(url))];
  if(countries.length) return countries.join(' / ');
  if(/\b(?:europe|emea|european union|eu only)\b/i.test(value)) return 'Europe · multiple countries';
  if(/\b(?:remote|global|worldwide|anywhere|telecommute)\b/i.test(value)||/\bremote\b/i.test(url)) return 'Worldwide';
  if(/\b(?:asia|apac|latin america|latam|middle east|africa)\b/i.test(value)) return `${value.replace(/\s+/g,' ').slice(0,80)} · multiple countries`;
  return 'Country not specified';
}

// The regions of the site's place filter.
const regions = {
  Cyprus: /cyprus|limassol|nicosia/i,
  UAE: /uae|dubai|abu dhabi|united arab emirates/i,
  Canada: /canada|toronto|vancouver|montreal|ottawa|calgary/i,
  USA: /united states|u\.s\.|\busa\b|new york|california|texas|washington|boston|massachusetts|chicago|illinois|florida|seattle|san francisco|los angeles|denver|colorado|austin|miami|atlanta/i,
  Europe: /europe|emea|united kingdom|\buk\b|ireland|poland|portugal|spain|germany|netherlands|estonia|lithuania|czech|romania|bulgaria|greece|malta|serbia|georgia|armenia|france|italy|sweden|denmark|norway|finland|switzerland|austria|belgium|hungary|slovakia|croatia|latvia|slovenia|ukraine|luxembourg|iceland|bosnia|macedonia|montenegro|moldova|albania|kosovo|belarus|türkiye|tbilisi|bucharest|london|berlin|warsaw|prague/i,
  'Latin America': /latin america|latam|argentina|brazil|mexico|colombia|chile|peru|uruguay|costa rica|ecuador|jamaica|dominican|honduras|guatemala|panama|venezuela|bolivia|paraguay|el salvador|nicaragua|puerto rico|curaçao/i,
  'Asia-Pacific': /asia|apac|\bindia\b|china|pakistan|sri lanka|bangladesh|nepal|kazakhstan|uzbekistan|cambodia|macao|singapore|hong kong|japan|korea|australia|new zealand|taiwan|thailand|philippines|indonesia|malaysia|vietnam/i,
  'Middle East / Africa': /middle east|africa|south africa|egypt|israel|saudi|qatar|bahrain|jordan|kenya|nigeria|morocco|tunisia|algeria|\boman\b|lebanon|yemen|kuwait|iraq|ghana/i,
  Global: /remote|global|worldwide|anywhere/i
};
export const regionOf = location => Object.entries(regions).find(([,pattern])=>pattern.test(location))?.[0] || 'Other';
