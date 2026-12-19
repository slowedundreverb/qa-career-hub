export const jobLevel = title => /\b(lead|staff|principal|head of|manager|director|architect|vp)\b/i.test(title)?'Lead':/senior|\bsr\b/i.test(title)?'Senior':/\b(junior|jr|graduate|entry|intern(ship)?|trainee|apprentice)\b/i.test(title)?'Junior':'Middle';

export function jobType(j) {
  const v = `${j.title} ${(j.technologies || []).join(' ')}`.toLowerCase();
  if (v.includes('sdet')) return 'sdet';
  if (v.includes('java')) return 'java';
  if (v.includes('automat')) return 'aqa';
  return 'manual';
}

export const salaryRole = j => jobType(j) === 'manual' ? 'manual' : 'automation';

// The pipeline's pay for a vacancy: its own entry; without one, the country's estimate only when the vacancy states
// no salary (the employer's figure wins), and the remote estimate only for a remote vacancy.
export const payOf = (j, salaries) => salaries.jobs[j.id] ?? (j.salary ? null : salaries.countries[String(j.country || '').split(' / ')[0]] ?? (j.format === 'Remote' ? salaries.countries.Remote : null)) ?? null;
