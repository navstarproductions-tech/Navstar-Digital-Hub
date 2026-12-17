import { useEffect, useState } from 'react';
import { Mail, Phone, MapPin, FileText, CalendarDays, ImagePlus, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

type DownloadDocument = {
  id: string;
  title: string;
  description: string;
  originalName: string;
  url: string;
};

const exploreLinks = [
  ['Home', '/'],
  ['About Us', '/about'],
  ['Courses', '/courses'],
  ['Build your CV', '/cv-builder'],
  ['Services', '/services'],
  ['Fee Structure', '/fee-structure'],
  ['Pay for Services', '/pay'],
  ['Careers / Staff Applications', '/staff-application'],
  ['Public Meetings', '/meet'],
];

const portalLinks = [
  ['Student Gateway', '/login?role=student'],
  ['Tutor portal', '/login?role=tutor'],
  ['Admissions portal', '/login?role=admissions'],
  ['Principal portal', '/login?role=principal'],
  ['Finance portal', '/login?role=finance'],
  ['Admin portal', '/login?role=admin'],
];

const linkClass = 'group flex min-w-0 items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs leading-5 text-slate-300 transition hover:bg-white/[0.07] hover:text-amber-200';

export function Footer() {
  const [downloads, setDownloads] = useState<DownloadDocument[]>([]);

  useEffect(() => {
    fetch('/api/downloads')
      .then(async (response) =>
        response.ok
          ? (response.json() as Promise<{ documents?: DownloadDocument[] }>)
          : null
      )
      .then((result) => {
        if (result?.documents) setDownloads(result.documents);
      })
      .catch(() => undefined);
  }, []);

  return (
    <footer className="relative isolate overflow-hidden border-t-4 border-amber-400 bg-[#06172f] text-slate-200">
      <div className="absolute inset-x-0 top-0 -z-10 h-56 bg-[radial-gradient(ellipse_at_top_left,rgba(30,91,160,.28),transparent_58%),radial-gradient(ellipse_at_top_right,rgba(5,120,93,.2),transparent_55%)]" />
      <div className="h-1 w-full bg-gradient-to-r from-blue-700 via-amber-400 to-emerald-500" />
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid min-w-0 grid-cols-1 gap-x-7 gap-y-8 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_1.2fr] lg:gap-x-8 lg:gap-y-6">
          <section className="min-w-0">
            <Link to="/" className="inline-flex max-w-full items-center gap-3 text-white">
              <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub logo" className="h-14 w-20 shrink-0 rounded-lg object-contain" />
              <span className="min-w-0">
                <strong className="block text-sm font-extrabold tracking-wide sm:text-base">NAVSTAR DIGITAL HUB</strong>
                <small className="mt-1 block text-[10px] font-bold tracking-[.16em] text-amber-300">HOME OF TECHNOCRATS</small>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-5 text-slate-300">
              Digital services, technology training and practical solutions for a connected world.
            </p>
            <address className="mt-4 space-y-2.5 text-xs not-italic text-slate-300">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>P.O. Box 546-50200, Bungoma, Kenya</span>
              </p>
              <a className="flex items-center gap-2.5 transition hover:text-white" href="tel:+254797688576">
                <Phone className="h-4 w-4 shrink-0 text-emerald-400" />
                +254 797 688 576
              </a>
              <a className="flex min-w-0 items-center gap-2.5 transition hover:text-white" href="mailto:navstardigitalhub@gmail.com">
                <Mail className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="break-all">navstardigitalhub@gmail.com</span>
              </a>
            </address>
          </section>

          <nav aria-label="Explore" className="min-w-0">
            <h3 className="border-b border-amber-300/30 pb-2 text-xs font-extrabold uppercase tracking-[.16em] text-white">Explore</h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1">
              {exploreLinks.map(([label, path]) => (
                <li key={label} className="min-w-0">
                  <Link className={linkClass} to={path} onClick={() => window.scrollTo(0, 0)}>
                    <span className="min-w-0 break-words">{label}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-500 transition group-hover:text-amber-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Secure portals" className="min-w-0">
            <h3 className="border-b border-amber-300/30 pb-2 text-xs font-extrabold uppercase tracking-[.16em] text-white">Secure Portals</h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1">
              {portalLinks.map(([label, path]) => (
                <li key={label} className="min-w-0">
                  <Link className={linkClass} to={path} onClick={() => window.scrollTo(0, 0)}>
                    <span className="min-w-0 break-words">{label}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-500 transition group-hover:text-amber-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-label="Downloads and resources" className="min-w-0">
            <h3 className="border-b border-amber-300/30 pb-2 text-xs font-extrabold uppercase tracking-[.16em] text-white">Downloads &amp; Resources</h3>
            <div className="mt-3 grid gap-2">
              <Link to="/resources/course-booklet" className="group flex min-w-0 items-center gap-3 rounded-xl border border-amber-300/25 bg-gradient-to-r from-blue-900/80 to-emerald-950/70 p-2.5 transition hover:border-amber-300/70 hover:bg-blue-900">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-blue-950"><FileText className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1"><strong className="block text-xs text-white">Official Course Booklet</strong><small className="block text-[10px] text-blue-100">Course catalogue · PDF</small></span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-amber-200" />
              </Link>
              <Link to="/resources/posters" className="group flex min-w-0 items-center gap-3 rounded-xl border border-amber-300/20 bg-white/[.045] p-2.5 transition hover:border-amber-300/60 hover:bg-white/[.08]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-300 text-blue-950"><ImagePlus className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1"><strong className="block text-xs text-white">AI Posters &amp; Promotions</strong><small className="block text-[10px] text-slate-300">Create promotional artwork</small></span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-200" />
              </Link>
              <Link to="/resources/calendar" className="group flex min-w-0 items-center gap-3 rounded-xl border border-emerald-300/20 bg-white/[.045] p-2.5 transition hover:border-emerald-300/60 hover:bg-white/[.08]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-300 text-blue-950"><CalendarDays className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1"><strong className="block text-xs text-white">2026 &amp; 2027 Calendars</strong><small className="block text-[10px] text-slate-300">Annual calendar collection · PDF</small></span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-200" />
              </Link>
              {downloads.map((document) => (
                <a key={document.id} href={document.url} className="flex min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-xs transition hover:border-amber-300/50 hover:text-amber-200" download>
                  <FileText className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="min-w-0 flex-1 break-words">{document.title}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-500" />
                </a>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-white/15 pt-4 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Navstar Digital Hub. All rights reserved.</p>
          <p className="font-medium tracking-wide text-slate-300">Designed &amp; powered by <span className="text-amber-300">Navstar Systems.</span></p>
        </div>
      </div>
    </footer>
  );
}
