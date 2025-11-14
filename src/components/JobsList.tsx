"use client";

import { useEffect, useMemo, useState } from "react";

export type JobPosting = {
  id: string;
  company: string;
  title: string;
  location: string;
  country: "Luxembourg" | "Finland" | "Estonia" | "Unknown";
  url: string;
  salary?: string | null;
  source: string;
  postedAt?: string | null;
  employmentType?: string | null;
  hasVisaOrRelocation: boolean;
};

export default function JobsList() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [onlyVisaRelocation, setOnlyVisaRelocation] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/jobs?onlyVisaRelocation=${onlyVisaRelocation ? "1" : "0"}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        setJobs(data.jobs ?? []);
        setError(null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [onlyVisaRelocation]);

  const grouped = useMemo(() => {
    const buckets: Record<string, JobPosting[]> = {};
    for (const job of jobs) {
      const key = `${job.country}`;
      (buckets[key] ||= []).push(job);
    }
    for (const key of Object.keys(buckets)) {
      buckets[key].sort((a, b) => (b.postedAt || "").localeCompare(a.postedAt || ""));
    }
    return buckets;
  }, [jobs]);

  return (
    <section className="space-y-6">
      <div className="card p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={onlyVisaRelocation}
              onChange={(e) => setOnlyVisaRelocation(e.target.checked)}
            />
            Only show roles mentioning visa or relocation support
          </label>
        </div>
        <div className="text-xs text-[color:var(--muted)]">
          {jobs.length} roles ? auto-filtered to junior/graduate/intern/entry-level
        </div>
      </div>

      {loading && <div className="text-sm">Loading recent roles?</div>}
      {error && (
        <div className="text-red-300 text-sm">Failed to load jobs: {error}</div>
      )}

      {!loading && !error && Object.keys(grouped).length === 0 && (
        <div className="text-sm text-[color:var(--muted)]">
          No matching roles found at this moment. Try disabling the visa/relocation filter.
        </div>
      )}

      <div className="grid gap-6">
        {Object.entries(grouped).map(([country, list]) => (
          <div key={country} className="space-y-3">
            <h2 className="text-xl font-semibold">{country}</h2>
            <ul className="grid gap-3">
              {list.map((job) => (
                <li key={job.id} className="card p-4">
                  <div className="flex flex-wrap items-start gap-2 justify-between">
                    <div>
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-lg font-semibold hover:underline"
                      >
                        {job.title}
                      </a>
                      <div className="text-sm text-[color:var(--muted)]">
                        {job.company} ? {job.location}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      {job.employmentType && (
                        <span className="badge bg-blue-500/15 text-blue-200 border border-blue-400/25">
                          {job.employmentType}
                        </span>
                      )}
                      <span
                        className={`badge border ${
                          job.hasVisaOrRelocation
                            ? "bg-emerald-500/15 text-emerald-200 border-emerald-400/25"
                            : "bg-zinc-500/10 text-zinc-300 border-white/10"
                        }`}
                      >
                        {job.hasVisaOrRelocation ? "Visa/Relocation mentioned" : "Support not stated"}
                      </span>
                      {job.salary && (
                        <span className="badge bg-purple-500/15 text-purple-200 border border-purple-400/25">
                          {job.salary}
                        </span>
                      )}
                    </div>
                  </div>
                  {job.postedAt && (
                    <div className="text-xs text-[color:var(--muted)] mt-2">
                      Posted {new Date(job.postedAt).toLocaleDateString()}
                      <span className="ml-2 opacity-70">? Source: {job.source}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
