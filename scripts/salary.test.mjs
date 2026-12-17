import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSalaryText, salaryFromJsonLd, salaryFromGreenhouse, salaryFromAshby } from './lib/salary.mjs';

test('reads salary ranges stated in vacancy text', () => {
  assert.deepEqual(parseSalaryText('The base salary range for this role is $85,000 - $100,000 USD.'), { min: 85000, max: 100000, currency: 'USD', period: 'year' });
  assert.deepEqual(parseSalaryText('Gehalt: 55.000 – 65.000 € brutto pro Jahr'), { min: 55000, max: 65000, currency: 'EUR', period: 'year', basis: 'gross' });
  assert.deepEqual(parseSalaryText('Wynagrodzenie: 15 000 - 20 000 zł brutto miesięcznie'), { min: 15000, max: 20000, currency: 'PLN', period: 'month', basis: 'gross' });
  assert.deepEqual(parseSalaryText('Gehalt: 3.000 – 3.500 € netto monatlich'), { min: 3000, max: 3500, currency: 'EUR', period: 'month', basis: 'net' });
  assert.deepEqual(parseSalaryText('Зарплата 300 000 - 400 000 AMD на руки в месяц'), { min: 300000, max: 400000, currency: 'AMD', period: 'month', basis: 'net' });
  assert.deepEqual(parseSalaryText('Salary: €4,000 - €5,000 gross per month'), { min: 4000, max: 5000, currency: 'EUR', period: 'month', basis: 'gross' });
  assert.equal(parseSalaryText('salary $120,000.00 - $150,000.00').basis, undefined);
  assert.equal(parseSalaryText('.NET Developer. Salary: €50,000 - €60,000 per year').basis, undefined);
  assert.equal(parseSalaryText('Salary €3,000 - €3,500 per month. Net 30 payment terms apply').basis, undefined);
  assert.equal(parseSalaryText('Net revenue grew. Salary: €50,000 - €60,000 per year').basis, undefined);
  assert.equal(parseSalaryText('Gehalt: 3.000 € brutto - 3.500 € brutto monatlich').basis, 'gross');
  assert.deepEqual(parseSalaryText('Salary: £40k-£50k plus bonus'), { min: 40000, max: 50000, currency: 'GBP', period: 'year' });
  assert.deepEqual(parseSalaryText('Offering €45-55k per annum'), { min: 45000, max: 55000, currency: 'EUR', period: 'year' });
  assert.deepEqual(parseSalaryText('Salary 3.500 - 4.500 EUR'), { min: 3500, max: 4500, currency: 'EUR', period: 'month' });
  assert.deepEqual(parseSalaryText('salary $120,000.00 - $150,000.00'), { min: 120000, max: 150000, currency: 'USD', period: 'year' });
  assert.deepEqual(parseSalaryText('salary £45,000.00/yr - £55,000.00/yr'), { min: 45000, max: 55000, currency: 'GBP', period: 'year' });
  assert.deepEqual(parseSalaryText('salary $50.00/hr - $65.00/hr'), { min: 50, max: 65, currency: 'USD', period: 'hour' });
  assert.deepEqual(parseSalaryText('Salary: 4,5k - 5,5k EUR monthly'), { min: 4500, max: 5500, currency: 'EUR', period: 'month' });
});

test('ignores money that is not pay', () => {
  assert.equal(parseSalaryText('We raised $10-20 million last year'), null);
  assert.equal(parseSalaryText('Revenue of €5–10M and growing'), null);
  assert.equal(parseSalaryText('2 to 3 years of experience in QA'), null);
  assert.equal(parseSalaryText('Plans from $5 - $10 per user'), null);
  assert.equal(parseSalaryText('Salary is competitive'), null);
  assert.equal(parseSalaryText('Apply Now Salary €350-375 Location Dublin'), null);
  assert.equal(parseSalaryText('Rate: £450-£500 per day inside IR35'), null);
  assert.equal(parseSalaryText('The median salary for a QA lead is £80,000 - £100,000'), null);
});

test('reads structured salary fields', () => {
  assert.deepEqual(salaryFromJsonLd({ currency: 'EUR', value: { minValue: '50000', maxValue: 60000, unitText: 'YEAR' } }), { min: 50000, max: 60000, currency: 'EUR', period: 'year' });
  assert.equal(salaryFromJsonLd({ currency: 'EUR', value: { value: 300, unitText: 'DAY' } }), null);
  assert.deepEqual(salaryFromGreenhouse([{ min_cents: 15300000, max_cents: 18000000, currency_type: 'USD' }, { min_cents: 11900000, max_cents: 14000000, currency_type: 'USD' }]), { min: 119000, max: 180000, currency: 'USD', period: 'year' });
  assert.deepEqual(salaryFromAshby({ summaryComponents: [{ compensationType: 'Salary', interval: '1 YEAR', currencyCode: 'USD', minValue: 140000, maxValue: 165000 }] }), { min: 140000, max: 165000, currency: 'USD', period: 'year' });
});
