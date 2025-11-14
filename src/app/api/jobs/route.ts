import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

export type JobPosting = {
  id: string;
  company: string;
  title: string;
  location: string;
  country: 'Luxembourg' | 'Finland' | 'Estonia' | 'Unknown';
  url: string;
  salary?: string | null;
  source: string;
  postedAt?: string | null;
  employmentType?: string | null;
  hasVisaOrRelocation: boolean;
};

const COUNTRY_MATCHERS: { country: JobPosting['country']; patterns: RegExp[] }[] = [
  {
    country: 'Luxembourg',
    patterns: [/luxembourg/i, /kirchberg/i, /cloche d[\'`-]?or/i],
  },
  {
    country: 'Finland',
    patterns: [/finland/i, /helsinki/i, /espoo/i, /tampere/i, /vantaa/i],
  },
  {
    country: 'Estonia',
    patterns: [/estonia/i, /tallinn/i, /tartu/i],
  },
];

function inferCountry(location: string): JobPosting['country'] {
  for (const entry of COUNTRY_MATCHERS) {
    if (entry.patterns.some((rx) => rx.test(location))) return entry.country;
  }
  return 'Unknown';
}

function isEntryLevel(title: string, description: string): boolean {
  const rx = /(intern|internship|trainee|graduate|junior|entry|new\s?grad|apprentice|early\s?career)/i;
  if (rx.test(title)) return true;
  // fallback: look into description for clearly junior signals
  const descRx = /(0[-??]2\s*years|\b1\+?\s*years\b|recent\s*graduate|junior)/i;
  return descRx.test(description);
}

function mentionsVisaOrRelocation(text: string): boolean {
  const rx = /(visa|work\s*permit|sponsor|sponsorship|relocation|relocate|blue\s*card)/i;
  return rx.test(text);
}

// Curated list of companies using public ATS APIs
const GREENHOUSE_COMPANIES = [
  // Finland
  'aiven',
  'iceye',
  'smartlyio',
  'supercell',
  // Estonia
  'pipedrive',
  'veriff',
  'starship',
  // Luxembourg
  'talkwalker',
];

const LEVER_COMPANIES: string[] = [
  // 'transferwise', // legacy slug for Wise (may or may not be active)
];

const ASHBY_COMPANIES = [
  // Finland
  'wolt',
];

async function fetchGreenhouse(): Promise<JobPosting[]> {
  const results: JobPosting[] = [];
  await Promise.all(
    GREENHOUSE_COMPANIES.map(async (slug) => {
      try {
        const res = await fetch(
          `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
          { next: { revalidate: 0 } }
        );
        if (!res.ok) return;
        const data = (await res.json()) as any;
        for (const job of data.jobs ?? []) {
          const title: string = job.title ?? '';
          const location: string = job.location?.name ?? '';
          const description: string = job.content ?? '';
          const url: string = job.absolute_url ?? '';
          const postedAt: string | null = job.updated_at ?? null;
          const employmentType: string | null = job.metadata?.find?.((m: any) => /employment|type/i.test(m?.name))?.value ?? null;

          if (!title || !location || !url) continue;
          const country = inferCountry(location);
          if (country === 'Unknown') continue;
          if (!isEntryLevel(title, description)) continue;

          const hasVisaOrRelocation = mentionsVisaOrRelocation(`${title}\n${description}`);

          // salary is rarely in GH JSON; try to extract rough EUR figures
          const salaryMatch = description.match(/(?:\u20AC|EUR)\s?([0-9]{2,3}[,\.]?[0-9]{0,3})\s?(k|\/year|per\s*year)?/i);
          const salary = salaryMatch ? salaryMatch[0] : null;

          results.push({
            id: `gh:${slug}:${job.id}`,
            company: job?.company?.name || slug,
            title,
            location,
            country,
            url,
            salary,
            source: 'Greenhouse',
            postedAt,
            employmentType,
            hasVisaOrRelocation,
          });
        }
      } catch {
        // ignore failures per-company
      }
    })
  );
  return results;
}

async function fetchLever(): Promise<JobPosting[]> {
  const results: JobPosting[] = [];
  await Promise.all(
    LEVER_COMPANIES.map(async (slug) => {
      try {
        const res = await fetch(`https://api.lever.co/v0/postings/${slug}?mode=json`, {
          next: { revalidate: 0 },
        });
        if (!res.ok) return;
        const data = (await res.json()) as any[];
        for (const job of data) {
          const title: string = job.text ?? '';
          const location: string = job.categories?.location ?? '';
          const description: string = job.descriptionPlain ?? job.description ?? '';
          const url: string = job.hostedUrl ?? '';
          const postedAt: string | null = job.createdAt ? new Date(job.createdAt).toISOString() : null;
          const employmentType: string | null = job.categories?.commitment ?? null;

          if (!title || !location || !url) continue;
          const country = inferCountry(location);
          if (country === 'Unknown') continue;
          if (!isEntryLevel(title, description)) continue;

          const hasVisaOrRelocation = mentionsVisaOrRelocation(`${title}\n${description}`);

          const salary = (job as any)?.salary?.currency && (job as any)?.salary?.min && (job as any)?.salary?.max
            ? `${(job as any).salary.currency} ${(job as any).salary.min}-${(job as any).salary.max}`
            : null;

          results.push({
            id: `lv:${slug}:${job.id}`,
            company: (job as any)?.company ?? slug,
            title,
            location,
            country,
            url,
            salary,
            source: 'Lever',
            postedAt,
            employmentType,
            hasVisaOrRelocation,
          });
        }
      } catch {
        // ignore
      }
    })
  );
  return results;
}

async function fetchAshby(): Promise<JobPosting[]> {
  const results: JobPosting[] = [];
  await Promise.all(
    ASHBY_COMPANIES.map(async (slug) => {
      try {
        const res = await fetch(`https://jobs.ashbyhq.com/api/posting/${slug}?limit=200`, {
          next: { revalidate: 0 },
        });
        if (!res.ok) return;
        const data = (await res.json()) as any;
        for (const job of data?.jobs ?? []) {
          const title: string = job.title ?? '';
          const locations: string[] = job?.locations?.map((l: any) => l.name) ?? [];
          const location = locations.join(', ');
          const country = inferCountry(location);
          const url: string = job?.jobUrl ?? '';
          const description: string = (job as any)?.descriptionHtml ?? (job as any)?.descriptionPlain ?? '';
          const postedAt: string | null = job?.createdAt ?? null;
          const employmentType: string | null = (job as any)?.employmentType ?? null;

          if (!title || !location || !url) continue;
          if (country === 'Unknown') continue;
          if (!isEntryLevel(title, description)) continue;

          const hasVisaOrRelocation = mentionsVisaOrRelocation(`${title}\n${description}`);

          // Try salary extraction from custom fields
          let salary: string | null = null;
          if ((job as any)?.compensation) {
            const c = (job as any).compensation;
            if (c.maxAmount && c.minAmount && c.currencyCode) {
              salary = `${c.currencyCode} ${c.minAmount}-${c.maxAmount}${c.period ? `/${c.period}` : ''}`;
            }
          }

          results.push({
            id: `ab:${slug}:${job.id}`,
            company: data?.company?.name || slug,
            title,
            location,
            country,
            url,
            salary,
            source: 'Ashby',
            postedAt,
            employmentType,
            hasVisaOrRelocation,
          });
        }
      } catch {
        // ignore
      }
    })
  );
  return results;
}

function dedupe(jobs: JobPosting[]): JobPosting[] {
  const map = new Map<string, JobPosting>();
  for (const job of jobs) {
    const key = `${job.company.toLowerCase()}::${job.title.toLowerCase()}::${job.location.toLowerCase()}`;
    if (!map.has(key)) map.set(key, job);
  }
  return Array.from(map.values());
}

export async function GET(req: NextRequest) {
  const onlyVisaRelocation = req.nextUrl.searchParams.get('onlyVisaRelocation') !== '0';

  const [gh, lv, ab] = await Promise.all([
    fetchGreenhouse(),
    fetchLever(),
    fetchAshby(),
  ]);

  let jobs = dedupe([...gh, ...lv, ...ab]);

  if (onlyVisaRelocation) {
    jobs = jobs.filter((j) => j.hasVisaOrRelocation);
  }

  // sort by postedAt desc then title
  jobs.sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || '') || a.title.localeCompare(b.title));

  return new Response(JSON.stringify({ jobs }), {
    headers: { 'content-type': 'application/json' },
  });
}
