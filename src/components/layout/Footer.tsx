import { useEffect, useState } from 'react';
import { Mail, Phone, MapPin, FileText, CalendarDays, ImagePlus } from 'lucide-react';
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
  ['Events', '/events'],
  ['News', '/news'],
  ['Gallery', '/gallery'],
  ['Forum', '/forum'],
  ['Learning', '/learning'],
  ['Fee Structure', '/fee-structure'],
  ['Pay for Services', '/pay'],
  ['Careers / Staff Applications', '/staff-application'],
  ['Public Meetings', '/meet'],
];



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
    <footer className="relative overflow-hidden border-t-4 border-amber-400 bg-[#071b37] text-slate-200">
      <div className="h-1 w-full bg-gradient-to-r from-blue-700 via-amber-400 to-emerald-500" />
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_0.8fr_1fr] lg:gap-10">
          <div>
            <Link to="/" className="inline-flex items-center gap-3 text-white">
              <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub logo" className="h-16 w-24 rounded-lg object-contain" />
              <span>
                <strong className="block text-base tracking-wide">NAVSTAR DIGITAL HUB</strong>
                <small className="text-xs font-semibold tracking-wider text-amber-300">HOME OF TECHNOCRATS</small>
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
              Digital services, technology training and practical solutions for a connected world.
            </p>
            <address className="mt-5 space-y-3 text-sm not-italic text-slate-300">
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />
                P.O. Box 546-50200, Bungoma, Kenya
              </p>
              <a className="flex items-center gap-3 transition hover:text-white" href="tel:+254797688576">
                <Phone className="h-4 w-4 shrink-0 text-green-400" />
                +254 797 688 576
              </a>
              <a className="flex items-center gap-3 break-all transition hover:text-white" href="mailto:navstardigitalhub@gmail.com">
                <Mail className="h-4 w-4 shrink-0 text-green-400" />
                navstardigitalhub@gmail.com
              </a>
            </address>
          </div>

          <nav aria-label="Explore">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Explore</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {exploreLinks.map(([label, path]) => (
                <li key={label}>
                  <Link className="transition hover:text-amber-300" to={path} onClick={() => window.scrollTo(0, 0)}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Secure portals">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Portals</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {[
                ['Student Gateway', '/login?role=student'],
                ['Tutor portal', '/login?role=tutor'],
                ['Admissions portal', '/login?role=admissions'],
                ['Principal portal', '/login?role=principal'],
                ['Finance portal', '/login?role=finance'],
                ['Admin portal', '/login?role=admin'],
              ].map(([label, path]) => <li key={label}><Link className="transition hover:text-amber-300" to={path} onClick={() => window.scrollTo(0, 0)}>{label}</Link></li>)}
            </ul>
          </nav>

          <nav aria-label="Downloads and resources">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Downloads &amp; Resources</h3>
            <div className="mt-4 grid gap-3">
              <Link to="/resources/course-booklet" className="group relative isolate flex min-h-24 items-center gap-3 overflow-hidden rounded-xl border border-amber-300/35 bg-gradient-to-r from-blue-900 to-[#075b50] p-3 transition hover:-translate-y-0.5 hover:border-amber-300">
                <img src="/Navstar_Official_Logo.jpg" alt="" aria-hidden="true" className="absolute -right-3 -top-5 h-28 w-32 object-contain opacity-10"/>
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-blue-950 shadow"><FileText className="h-6 w-6"/></span>
                <span className="relative min-w-0"><strong className="block text-xs text-white">Official Course Booklet</strong><small className="mt-1 block text-[10px] text-blue-100">Photo catalogue · PDF edition</small><small className="mt-1 block text-[10px] font-black uppercase tracking-wider text-amber-200">Open booklet →</small></span>
              </Link>
              <Link to="/resources/posters" className="group relative isolate flex min-h-24 items-center gap-3 overflow-hidden rounded-xl border border-amber-300/30 bg-gradient-to-r from-blue-900 to-emerald-900 p-3 transition hover:-translate-y-0.5 hover:border-amber-200">
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-blue-950 shadow"><ImagePlus className="h-6 w-6"/></span>
                <span className="relative min-w-0"><strong className="block text-xs text-white">AI Posters & Intake Promotions</strong><small className="mt-1 block text-[10px] text-blue-100">Generate portrait & Facebook JPGs</small><small className="mt-1 block text-[10px] font-black uppercase tracking-wider text-amber-200">Create poster →</small></span>
              </Link>
              <Link to="/resources/calendar" className="group relative isolate flex min-h-24 items-center gap-3 overflow-hidden rounded-xl border border-emerald-300/30 bg-gradient-to-r from-[#0a3157] to-[#087b70] p-3 transition hover:-translate-y-0.5 hover:border-emerald-200">
                <img src="/Navstar_Official_Logo.jpg" alt="" aria-hidden="true" className="absolute -right-3 -top-5 h-28 w-32 object-contain opacity-10"/>
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-300 text-blue-950 shadow"><CalendarDays className="h-6 w-6"/></span>
                <span className="relative min-w-0"><strong className="block text-xs text-white">2026 &amp; 2027 Calendars</strong><small className="mt-1 block text-[10px] text-blue-100">Annual calendar collection · PDF</small><small className="mt-1 block text-[10px] font-black uppercase tracking-wider text-emerald-100">Choose year →</small></span>
              </Link>
              {downloads.map((document) => (
                <a key={document.id} href={document.url} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs transition hover:border-amber-300/50 hover:text-amber-200" download>
                  <FileText className="h-4 w-4 shrink-0 text-green-400" />{document.title}
                </a>
              ))}
            </div>
          </nav>
        </div>

        <div className="mt-9 flex flex-col gap-2 border-t border-white/15 pt-5 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Navstar Digital Hub. All rights reserved.</p>
          <p>Designed &amp; powered by Navstar Systems.</p>
        </div>
      </div>
    </footer>
  );
}
