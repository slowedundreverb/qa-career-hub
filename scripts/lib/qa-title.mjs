// Job titles that are QA / software testing roles. Penetration testers are security, not QA, so a bare "tester" is not enough;
// a bare "quality engineering" is a page heading, so it needs a role after it; a bare "automation engineer" is network, IT or
// accounting automation, while test automation engineers say "QA" or "test automation".
export const qaTitle = /\b(qa|aqa|quality assurance|quality engineer|quality engineering,? (?:lead|manager|director|head|vp|automation|intern)|quality analyst|test engineer|testing engineer|software tester|sdet|test automation|automation test(?:er|ing)?|test (?:analyst|lead|manager|architect)|engineer in (?:automation )?test|(?:manual|game|mobile|qa) tester|softwaretester|testautomatisier\w*)\b|тестировщ/i;
