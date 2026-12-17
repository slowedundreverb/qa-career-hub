import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priorityCountries, isPriorityCountry, excludedCountries, isExcludedCountry } from '../src/priority-countries.js';

const countryOf = location => priorityCountries.find(({ pattern }) => pattern.test(location))?.name;

test('priority countries are told apart from look-alike places', () => {
  assert.equal(countryOf('Tbilisi, Georgia'), 'Georgia');
  assert.equal(countryOf('Georgia'), 'Georgia');
  assert.equal(countryOf('Atlanta, Georgia, United States'), undefined);
  assert.equal(countryOf('Alpharetta, GA'), undefined);
  assert.equal(countryOf('Yerevan, Armenia'), 'Armenia');
  assert.equal(countryOf('Armenia, Quindío, Colombia'), undefined);
  assert.equal(countryOf('Almaty, Kazakhstan'), 'Kazakhstan');
  assert.equal(countryOf('Tashkent, Uzbekistan'), 'Uzbekistan');
  assert.equal(countryOf('Novi Sad, Serbia'), 'Serbia');
  assert.equal(countryOf('Limassol, CY'), 'Cyprus');
  assert.equal(countryOf('Berlin, Germany'), undefined);
  assert.ok(isPriorityCountry('Cyprus / Greece'));
  assert.ok(!isPriorityCountry('United States'));
  assert.ok(!isPriorityCountry(undefined));
});

test('only vacancies limited to excluded countries are dropped', () => {
  assert.ok(excludedCountries[0].pattern.test('Bengaluru, Karnataka, India'));
  assert.ok(!excludedCountries[0].pattern.test('Indianapolis, Indiana'));
  assert.ok(isExcludedCountry('India'));
  assert.ok(!isExcludedCountry('United States / India'));
  assert.ok(!isExcludedCountry('Worldwide'));
  assert.ok(!isExcludedCountry(''));
});
