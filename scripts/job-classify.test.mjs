import test from 'node:test';
import assert from 'node:assert/strict';
import { jobLevel, jobType, salaryRole } from '../src/job-classify.js';

test('levels from titles', () => {
  assert.equal(jobLevel('Lead QA Engineer'), 'Lead');
  assert.equal(jobLevel('Senior QA Engineer'), 'Senior');
  assert.equal(jobLevel('Junior Tester'), 'Junior');
  assert.equal(jobLevel('QA Engineer'), 'Middle');
});

test('managers, heads, directors, architects and VPs are Lead; interns and trainees are Junior', () => {
  for (const t of ['Head of QA', 'Test Manager', 'QA Director', 'Test Architect', 'VP Quality Engineering', 'Staff SDET', 'Principal Test Engineer']) assert.equal(jobLevel(t), 'Lead', t);
  for (const t of ['QA Intern', 'Software Testing Internship', 'Trainee Tester', 'QA Apprentice', 'Graduate Test Engineer', 'Entry Level QA']) assert.equal(jobLevel(t), 'Junior', t);
  for (const t of ['Sr. QA Engineer', 'Sr QA Engineer']) assert.equal(jobLevel(t), 'Senior', t);
  // Only whole words: "sr" inside a word, "intern" in "internal", "lead" in "leading" say nothing about the level.
  for (const t of ['QA Engineer - Israel', 'Internal Tools QA Engineer', 'QA Engineer for a leading bank']) assert.equal(jobLevel(t), 'Middle', t);
});

test('types and salary roles', () => {
  assert.equal(jobType({ title: 'SDET', technologies: [] }), 'sdet');
  assert.equal(jobType({ title: 'QA Engineer', technologies: ['Java'] }), 'java');
  assert.equal(jobType({ title: 'Test Automation Engineer', technologies: [] }), 'aqa');
  assert.equal(jobType({ title: 'Manual QA', technologies: [] }), 'manual');
  assert.equal(salaryRole({ title: 'Manual QA', technologies: [] }), 'manual');
  assert.equal(salaryRole({ title: 'SDET', technologies: [] }), 'automation');
});
