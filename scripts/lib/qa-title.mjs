// Job titles that are QA / software testing roles. Penetration testers are security, not QA, so a bare "tester" is not enough;
// a bare "quality engineering" is a page heading, so it needs a role after it; a bare "automation engineer" is network, IT or
// accounting automation, while test automation engineers say "QA" or "test automation".
export const qaTitle = /\b(qa|aqa|quality assurance|quality engineer|quality engineering,? (?:lead|manager|director|head|vp|automation|intern)|automation quality engineering|quality analyst|test engineer|testing engineer|software tester|(?:sw|software) test(?:ing)? specialist|sdet|test automation|automation test(?:er|ing)?|test (?:analyst|lead|manager|architect)|engineer in (?:automation )?test|(?:manual|game|mobile|qa|qc|integration) tester|softwaretester|testautomatisier\w*)\b|тестировщ/i;

// Supplier, production, hardware and site quality roles share the QA words; a software word in the title keeps the role.
const factoryWord = /\b(supplier|manufacturing|production|plant|factory|hardware|electrical|electromechanical|mechanical|mechanics|welding|construction|aerospace|automotive|vehicle|pharma\w*|gmp|csv|cleaning validation|food|chemical|materials|pcba|cca|lidar|iso 9001|qa\/qc|qc\/qa|commissioning|mait|labview|industrial|propulsion|oem|process quality|electronics|server-hardware|medical device|building services|renewable)\b/i;
const softwareWord = /\b(software|softwaretester|automotive-software|apps?|applications?|web|mobile|api|infotainment|platform|plateforme|video|game|digital|cloud|saas|frontend|backend|firmware|qa automation|test automation|ai|agentic|manual)\b/i;
export const factoryQuality = title => factoryWord.test(title) && !softwareWord.test(title);

// "QA Engineer jobs in Belgium" is a search page of a job board, not a vacancy.
export const listingTitle = /\bjobs\b/i;
