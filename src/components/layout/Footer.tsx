import { useEffect, useState } from 'react';
import { Mail, Phone, MapPin } from 'lucide-react';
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
  ['News & Updates', '/news'],
  ['Build your CV', '/cv-builder'],
  ['Services', '/services'],
  ['Navstar Analytics', 'https://erp.navstardigitalhub.co.ke/login'],
  ['Fee Structure', '/fee-structure'],
  ['Pay for Services', '/pay'],
  ['Careers / Staff Applications', '/staff-application'],
  ['Events & Ticketing', '/events'],
  ['Community Polls', '/polls'],
  ['Navstar Meetings', '/meetings'],
];

const portalLinks = [
  ['Student Portal', 'https://student.navstardigitalhub.co.ke/'],
  ['Tutor Portal', 'https://tutor.navstardigitalhub.co.ke/'],
  ['Finance Portal', '/login?role=finance'],
  ['Admin Portal', 'https://admin.navstardigitalhub.co.ke/'],
  ['Admissions Portal', '/login?role=admissions'],
  ['Principal Portal', '/login?role=principal'],
];

const footerLinkClass = 'flex min-h-5 items-center rounded-md px-1.5 py-0.5 text-[10px] leading-3.5 text-slate-300 transition-colors hover:bg-white/5 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300';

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
    <footer className="relative overflow-hidden border-t-2 border-amber-400 bg-[#071b37] text-slate-200">
      <div className="h-1 w-full bg-gradient-to-r from-blue-700 via-amber-400 to-emerald-500" />
      <div className="mx-auto w-full max-w-7xl px-3 py-2 sm:px-5 lg:px-6">
        <div className="grid min-w-0 grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-[1.05fr_1.5fr_0.75fr_1fr] xl:gap-x-7">
          <section className="min-w-0">
            <Link to="/" className="inline-flex max-w-full items-center gap-3 text-white">
              <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub logo" className="h-8 w-11 shrink-0 object-contain" />
              <span className="min-w-0">
                <strong className="block text-xs font-extrabold tracking-wide">Navstar Digital Hub</strong>
                <small className="mt-0.5 block text-[9px] font-bold tracking-[.16em] text-amber-300">Home of Technocrats</small>
              </span>
            </Link>
            <p className="mt-1 max-w-sm text-[10px] leading-3.5 text-slate-300">
              Digital services, technology training and practical solutions for a connected world.
            </p>
            <address className="mt-1 space-y-0.5 text-[10px] not-italic text-slate-300">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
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
            <h3 className="border-b border-amber-300/30 pb-1 text-[10px] font-bold uppercase tracking-wider text-white">Explore</h3>
            <ul className="mt-1 grid grid-cols-1 gap-x-3 gap-y-0 sm:grid-cols-2 sm:gap-x-4">
              {exploreLinks.map(([label, path]) => (
                <li key={label} className="min-w-0">
                  {path.startsWith('https://') ? <a className={footerLinkClass} href={path}>{label}</a> : <Link className={footerLinkClass} to={path} onClick={() => window.scrollTo(0, 0)}>{label}</Link>}
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Secure portals" className="min-w-0">
            <h3 className="border-b border-amber-300/30 pb-1 text-[10px] font-bold uppercase tracking-wider text-white">Portals</h3>
            <ul className="mt-1 space-y-0">
              {portalLinks.map(([label, path]) => (
                <li key={label} className="min-w-0">
                  {path.startsWith('https://') ? <a className={footerLinkClass} href={path}>{label}</a> : <Link className={footerLinkClass} to={path} onClick={() => window.scrollTo(0, 0)}>{label}</Link>}
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Downloads and resources" className="min-w-0">
            <h3 className="border-b border-amber-300/30 pb-2 text-xs font-bold uppercase tracking-wider text-white">Downloads &amp; Resources</h3>
            <ul className="mt-1 space-y-0">
              <li><Link className={footerLinkClass} to="/resources/course-booklet">Official Course Booklet</Link></li>
              <li><Link className={footerLinkClass} to="/resources/posters">AI Posters &amp; Intake Promotions</Link></li>
              <li><Link className={footerLinkClass} to="/resources/calendar">2026 &amp; 2027 Calendars</Link></li>
              {downloads.map((document) => (
                <li key={document.id}>
                  <a className={footerLinkClass} href={document.url} download>{document.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-2 flex flex-col gap-0.5 border-t border-white/15 pt-2 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Navstar Digital Hub. All rights reserved.</p>
          <p className="font-medium tracking-wide text-slate-300">Designed &amp; powered by <span className="text-amber-300">Navstar Systems.</span></p>
        </div>
      </div>
    </footer>
  );
}
