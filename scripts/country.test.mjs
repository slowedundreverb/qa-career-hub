import test from 'node:test';
import assert from 'node:assert/strict';
import { countryOf, regionOf } from './lib/country.mjs';

const check = rows => { for (const [location, country] of rows) assert.equal(countryOf(location), country, location); };

test('a country is read from its code, its name in any language or a US state', () => check([
  ['Leuven, Flemish Brabant, BE', 'Belgium'], ['Solna, SE', 'Sweden'], ['Alicante, es', 'Spain'], ['Quarry Bay, HK', 'Hong Kong'], ['Brno, Jihomoravský kraj, CZ', 'Czech Republic'],
  ['Riyadh, Riyadh, Saudi Arabia', 'Saudi Arabia'], ['Egypt', 'Egypt'], ['Kiel, Schleswig-Holstein, Deutschland', 'Germany'], ['Tunis, Tunisie, tn', 'Tunisia'],
  ['Arlington, Virginia', 'United States'], ['Portland, Oregon Metropolitan Area', 'United States'], ['Oakville, ON', 'Canada'], ['Fareham, England, GB', 'United Kingdom'],
  ['La Spezia, IT, 19124', 'Italy'], ['Duncan, SC, US, 29334', 'United States'], ['Helensburgh, GB, G84 8HL', 'United Kingdom'], // SAP pages end with a postcode
  ['Canada_Burnaby_Office', 'Canada'], ['NL - Boxmeer', 'Netherlands'], ['US WI Deerfield', 'United States'], ['Maidenhead (GBR)', 'United Kingdom'], ['Wauwatosa,WI (Virtual)', 'United States'], ['Remote US', 'United States'], ['California, El Cajon, 92019, GB', 'United States'], ['Washington, Tyne and Wear, GB', 'United Kingdom'], ['Remote Deutschland', 'Germany'], ['Remote, RO', 'Romania'], ['70900-USA7900 VS USA_TWINSBURG-OH', 'United States']
]));

test('a two-letter ending that is both a US state and a country', () => check([
  ['Columbia, SC', 'United States'], ['Irvine, CA, us', 'United States'], ['Schaumburg, IL', 'United States'], ['Wilmington, DE', 'United States'], ['United States, San Mateo, CA', 'United States'],
  ['Stuhr, DE', 'Germany'], ['München, Bayern, DE', 'Germany'], ['מודיעין, IL', 'Israel'], ['Modiin, Center District, IL', 'Israel'], ['3201-HS Canada: Alberta WFH - Virtual, CA', 'Canada'],
  // India is never shown, so Indiana must not become India, nor the reverse.
  ['Indianapolis, IN', 'United States'], ['IN_Indianapolis_HQ', 'United States'], ['Coimbatore, TAMILNADU, in', 'India'], ['Faisalabad city tehsil, Pakistan, IN', 'Pakistan']
]));

test('a city named like one abroad does not add a second country', () => check([
  ['London, Ontario, Canada', 'Canada'], ['London, Ontario / Toronto, Ontario', 'Canada'], ['Dublin, OH', 'United States'], ['Vienna, VA', 'United States'], ['Brisbane, CA', 'United States'],
  ['Porto Alegre, Rio Grande do Sul, Brazil', 'Brazil'], ['Albuquerque, New Mexico, United States', 'United States'], ['Armenia, Quindío, Colombia', 'Colombia'], ['Salvador / Porto Alegre / Brasília, Federal District, Brazil', 'Brazil'],
  ['Banja Luka, Bosnia and Herzegovina', 'Bosnia & Herzegovina']
]));

test('several places keep all their countries, the priority ones first', () => check([
  ['Lisboa, PT / Evere, BE', 'Portugal / Belgium'], ['Sint-Truiden, VLG, BE / Leuven, VBR, BE', 'Belgium'], ['Poland, Croatia, and Portugal', 'Poland / Portugal / Croatia'],
  ['Remote, Argentina, Brazil, Guatemala', 'Brazil / Argentina / Guatemala'],
  ['Ljubljana, SI / Zagreb, HR / Belgrade, RS', 'Serbia / Slovenia / Croatia'], ['Remote / Canada / EMEA / United States', 'United States / Canada'], ['Berlin, Munich', 'Germany']
]));

test('the link names the country only when the place does not', () => {
  assert.equal(countryOf('Kraków, PL', 'https://careers.smartpension.co.uk/jobs/8870964-qa-engineer'), 'Poland');
  assert.equal(countryOf('Dayton, US', 'https://careers.icomat.co.uk/jobs/8794504-quality-engineer'), 'United States');
  assert.equal(countryOf('2 Locations', 'https://crowdstrike.wd5.myworkdayjobs.com/crowdstrikecareers/job/USA---Redmond-WA/Engineer_R1'), 'United States');
  assert.equal(countryOf('2 Locations', 'https://www.ubs.com/global/en/careers.html'), 'Country not specified');
});

test('big cities are known without a country', () => check([
  ['Wien', 'Austria'], ['Göteborg', 'Sweden'], ['Los Angeles', 'United States'], ['Dallas', 'United States'], ['Hybrid - Philadelphia', 'United States'], ['İstanbul Office', 'Türkiye'], ['Istanbul', 'Türkiye'],
  ['Nürnberg - Marienbergstraße 96', 'Germany'], ['Mainz', 'Germany'], ['Pilsen', 'Czech Republic'], ['Lausanne', 'Switzerland'], ['Jakarta Metropolitan Area', 'Indonesia'], ['Son', 'Netherlands']
]));

test('no place, no country', () => check([
  ['Remote', 'Worldwide'], ['Remote, Global', 'Worldwide'], ['Europe', 'Europe · multiple countries'], ['Not specified', 'Country not specified'], ['', 'Country not specified'], ['3 Locations', 'Country not specified']
]));

test('the region follows from the country', () => {
  for (const [location, region] of [['Columbia, SC', 'USA'], ['Indianapolis, IN', 'USA'], ['Stuhr, DE', 'Europe'], ['Luxembourg', 'Europe'], ['Karachi, Pakistan', 'Asia-Pacific'], ['Muscat, Oman', 'Middle East / Africa'],
    ['Iasi, RO', 'Europe'], ['Quito, Ecuador', 'Latin America'], ['Dubai, AE', 'UAE'], ['Remote', 'Global'], ['3 Locations', 'Other']]) assert.equal(regionOf(countryOf(location)), region, location);
});
