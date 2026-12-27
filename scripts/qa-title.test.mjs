import test from 'node:test';
import assert from 'node:assert/strict';
import { qaTitle, factoryQuality, listingTitle } from './lib/qa-title.mjs';

test('QA titles the old filter already took', () => {
  for (const t of ['QA Engineer', 'Senior Quality Assurance Engineer', 'Test Engineer', 'Software Tester', 'SDET', 'Test Automation Engineer', 'Quality Analyst'])
    assert.ok(qaTitle.test(t), t);
});

// These came up on employers' boards and were lost: LinkedIn discovery finds companies by such titles, then the updater dropped them.
test('QA titles the old filter missed', () => {
  for (const t of ['Automation Test Analyst', 'Automation Test Lead', 'Automation Test Manager with Tosca', 'Automation Test Consultant', 'Automation Tester',
    'Automation Testing Engineer', 'Senior AQA Engineer', 'Agentic Quality Engineering Lead', 'Quality Engineering Manager', 'Quality Engineering, Vp', 'Senior Software Development Engineer in Automation Test',
    'Software Development Engineer in Test', 'Test Analyst', 'Test Lead', 'Test Manager', 'Manual Tester', 'Game Tester', 'Mobile Tester',
    'Softwaretester (m/w/d)', 'Testautomatisierer (m/w/d)', 'Тестировщик']) assert.ok(qaTitle.test(t), t);
});

// Found on JS career pages the updater could not read: Amdocs, Ubisoft, Avenga.
test('QA titles on employers\' own career sites', () => {
  for (const t of ['SW Test Specialist', 'Software Test Specialist', 'QC Tester', 'Integration Tester', 'IT Integration Tester (Digital Euro)', 'Senior Automation Quality Engineering'])
    assert.ok(qaTitle.test(t), t);
});

test('not QA: security testing, non-testing automation, page headings, words inside other words, unrelated roles', () => {
  for (const t of ['Senior Penetration Tester', 'Network Automation Engineer', 'Accounting Automation Engineer', 'GTM Automation Engineer', 'Value-driven quality engineering', 'Quality Engineering', 'Pen Tester', 'Contest Manager', 'Product Manager', 'Software Engineer', 'Attestation Analyst', 'Latest Analyst', 'Lab Test Specialist', 'Automation Engineering Lead'])
    assert.ok(!qaTitle.test(t), t);
});

// Factory, supplier, hardware and site quality roles that the QA words also match; all came from the live board.
test('factory and hardware quality roles are not software QA', () => {
  for (const t of ['Supplier Quality Engineer', 'Production Quality Engineer', 'Plant Supplier Quality Engineer', 'Production Test Engineer - LabVIEW',
    'Electrical Test Engineer', 'Hardware Test Engineer', 'Quality Engineer – Manufacturing', 'Senior QA/QC Engineer - Mechanical (m/f/d)', 'MEP QA/QC Manager',
    'Industrial Quality Engineer', 'Senior QA Engineer - POS Hardware (m/f/d)', 'Quality Engineer - CSV - Pharma', 'Launch Process Quality Engineer'])
    assert.ok(factoryQuality(t), t);
});

test('software QA in factory, vehicle, pharma or defence settings stays', () => {
  for (const t of ['Software QA Engineer, Infotainment, Vehicle Software', 'QA Engineer/Softwaretester Automotive-Software (m/w/d)', 'QA Engineer – Manufacturing Applications',
    'Senior Engineer QA, Video Post Production', 'QA Automation Engineer, Virtual Power Plant', 'Test Automation Engineer - Pharmaceuticals', '[Sign-on Bonus] Senior QA/QC Engineer (AI Agentic)',
    'QA Manual Engineer - Pharma Industry', 'Senior QA Engineer for a Defence Program', 'Senior Software Test Engineer - Industrial IoT & Edge Solutions', 'QA Engineer', 'Senior Quality Engineer'])
    assert.ok(!factoryQuality(t), t);
});

test('a page listing many vacancies is not a vacancy', () => {
  for (const t of ['Test Engineer jobs in The Netherlands and Belgium', 'QA Engineer Jobs', 'Latest QA & SDET Automation Jobs']) assert.ok(listingTitle.test(t), t);
  for (const t of ['QA Engineer', 'Test Lead (Job Platform)']) assert.ok(!listingTitle.test(t), t);
});
