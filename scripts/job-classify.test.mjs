import test from 'node:test';
import assert from 'node:assert/strict';
import { jobLevel, jobType, salaryRole } from '../src/job-classify.js';

test('levels from titles', () => {
  assert.equal(jobLevel('Lead QA Engineer'), 'Lead');
  assert.equal(jobLevel('Senior QA Engineer'), 'Senior');
  assert.equal(jobLevel('Junior Tester'), 'Junior');
  assert.equal(jobLevel('QA Engineer'), 'Middle');
});

test('types and salary roles', () => {
  assert.equal(jobType({ title: 'SDET', technologies: [] }), 'sdet');
  assert.equal(jobType({ title: 'QA Engineer', technologies: ['Java'] }), 'java');
  assert.equal(jobType({ title: 'Test Automation Engineer', technologies: [] }), 'aqa');
  assert.equal(jobType({ title: 'Manual QA', technologies: [] }), 'manual');
  assert.equal(salaryRole({ title: 'Manual QA', technologies: [] }), 'manual');
  assert.equal(salaryRole({ title: 'SDET', technologies: [] }), 'automation');
});
