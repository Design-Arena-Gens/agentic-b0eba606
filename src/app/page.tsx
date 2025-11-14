import JobsList from '../components/JobsList';

export default function Page() {
  return (
    <main className="container">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">EU Entry-level Tech Jobs</h1>
        <p className="text-sm text-[color:var(--muted)] mt-1">
          Luxembourg, Finland, and Estonia ? Visa/relocation friendly ? Updated live
        </p>
      </header>
      <JobsList />
      <footer className="mt-10 text-xs text-[color:var(--muted)]">
        Data sourced programmatically from multiple public ATS job boards. Accuracy not guaranteed.
      </footer>
    </main>
  );
}
