import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Menu, X, ShoppingCart, UserRound } from 'lucide-react';
import { AdmissionsLookupModal } from '@/components/AdmissionsLookupModal';
import { DonationsPage } from '@/pages/DonationsPage';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type NavigationItem = { label: string; to: string; external?: boolean };

const primaryNavigation: NavigationItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Courses', to: '/courses' },
  { label: 'Services', to: '/services' },
  { label: 'Campus Life', to: '/campus-life' },
  { label: 'Admission Letters', to: '#admissions' },
  { label: 'Analytics', to: 'https://erp.navstardigitalhub.co.ke/login', external: true },
  { label: 'Navstar AI', to: '/ai' },
  { label: 'Music', to: '/music' },
  { label: 'Donate', to: '/donations' },
];

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeAccountMenu = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setAccountMenuOpen(false); };
    document.addEventListener('pointerdown', closeAccountMenu);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeAccountMenu);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountMenuOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen]);
  const [ticker, setTicker] = useState({ enabled: true, messages: ['APP: +254797688576', 'EMAIL: NAVSTARDIGITALHUB@GMAIL.COM', 'LOCATE US: P.O BOX 546 - 50200, BUNGOMA (K)', 'PROFESSIONAL COMPUTER TRAINING • CYBER SERVICES • PRINTING & BRANDING • DIGITAL SOLUTIONS', 'ENROLL NOW'] });
  useEffect(() => { let live = true; fetch('/api/site-announcements', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(data => { if (!live || !data?.ticker) return; setTicker({ enabled: data.ticker.enabled !== false, messages: Array.isArray(data.ticker.messages) && data.ticker.messages.length ? data.ticker.messages.map((message: unknown) => String(message)) : ticker.messages }); }).catch(() => undefined); return () => { live = false; }; }, []);
  const [admissionsOpen, setAdmissionsOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const brandName = 'Navstar Digital Hub';
  const [signedInUser, setSignedInUser] = useState<{ name: string; role?: string } | null>(null);
  const navigate = useNavigate();

  const signOut = async () => {
    await Promise.all(['/api/customer/logout','/api/auth/logout'].map(url => fetch(url, { method: 'POST', credentials: 'same-origin' }).catch(() => undefined)));
    setSignedInUser(null);
    window.dispatchEvent(new Event('navstar:customer-auth-changed'));
    navigate('/');
  };

  useEffect(() => {
    let active = true;
    const loadHeaderData = async () => {
      try {
        const staffResponse = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
        if (staffResponse.ok) {
          const staff = await staffResponse.json() as { user?: { name?: string; role?: string } };
          if (active && staff.user?.name) {
            setSignedInUser({ name: staff.user.name, role: staff.user.role });
            return;
          }
        }
        const sessionResponse = await fetch('/api/customer/me', { credentials: 'same-origin', cache: 'no-store' });
        if (!sessionResponse.ok) {
          if (active) setSignedInUser(null);
          return;
        }
        const session = await sessionResponse.json() as { customer?: { fullName?: string } };
        if (active && session.customer?.fullName) setSignedInUser({ name: session.customer.fullName, role: 'customer' });
      } catch {
        // Public navigation remains available when the account service is offline.
      }
    };
    void loadHeaderData();
    window.addEventListener('navstar:customer-auth-changed', loadHeaderData);
    return () => { active = false; window.removeEventListener('navstar:customer-auth-changed', loadHeaderData); };
  }, []);

  const openPollId = new URLSearchParams(window.location.search).get('openPoll') || '';
  const navigationTarget = (to: string) => to === '/polls' && openPollId ? '/polls?poll=' + encodeURIComponent(openPollId) : to;
  const closeMenu = () => { setIsOpen(false); };
  return (
    <nav className="relative sticky top-0 z-50 w-full border-t-2 border-amber-400 border-b border-amber-300/70 bg-gradient-to-r from-[#2447ad] via-[#315bd0] to-[#2447ad] text-white shadow-lg shadow-blue-950/20">
      <div className="w-full px-2 sm:px-3 lg:px-4 2xl:px-6">
        <div className="flex min-h-16 w-full items-center justify-between gap-2 xl:gap-3">
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-3 xl:gap-3.5" aria-label="NAVSTAR DIGITAL HUB home">
            <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub logo" className="h-12 w-16 shrink-0 rounded-md bg-white/95 object-contain p-0.5" />
            <span className="flex min-w-0 flex-col leading-tight"><span className="max-w-[210px] truncate text-[16px] font-black tracking-tight text-white sm:max-w-[260px] sm:text-[19px] 2xl:max-w-none 2xl:text-[22px]">{brandName}</span><span className="mt-1 font-serif text-[11px] font-semibold italic tracking-wide text-amber-200 sm:text-[13px]">Home of Technocrats</span></span>
          </Link>

          <div className="hidden xl:flex min-w-0 flex-1 items-center justify-between gap-1 px-1">
            {primaryNavigation.map((item) => item.to === '#admissions'
              ? <button key={item.to} type="button" onClick={() => setAdmissionsOpen(true)} className="inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold tracking-[.01em] text-blue-50 transition-colors hover:bg-white/10" aria-haspopup="dialog">{item.label}</button>
              : item.to === '/donations'
                ? <button key={item.to} type="button" onClick={() => setDonateOpen(true)} className="inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold tracking-[.01em] text-blue-50 transition-colors hover:bg-white/10 hover:text-white" aria-haspopup="dialog">{item.label}</button>
              : item.external
                ? <a key={item.to} href={item.to} className="inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold tracking-[.01em] text-blue-50 transition-colors hover:bg-white/10 hover:text-white">{item.label}</a>
                : <NavLink key={item.to} to={navigationTarget(item.to)} end={item.to === '/'} className={({ isActive }) => `inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold tracking-[.01em] transition-colors ${isActive ? 'bg-amber-400 text-blue-950 shadow-md shadow-amber-400/30' : 'text-blue-50 hover:bg-white/10 hover:text-white'}`}>{item.label}</NavLink>)}
          </div>

          <div className="flex shrink-0 items-center gap-1 xl:gap-1.5">
            <div ref={accountMenuRef} className="relative" onMouseEnter={() => { if (signedInUser) setAccountMenuOpen(true); }} onMouseLeave={() => setAccountMenuOpen(false)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAccountMenuOpen(false); }}>
              {signedInUser ? <button type="button" onClick={() => setAccountMenuOpen(value => !value)} aria-label="Account menu" aria-expanded={accountMenuOpen} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/80 bg-blue-950/70 text-white shadow-sm hover:bg-blue-900"><UserRound className="h-5 w-5"/></button> : <Link to="/account" aria-label="Account" title="Account" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-white/10 text-white hover:bg-white/20"><UserRound className="h-5 w-5"/></Link>}
              <AnimatePresence>
                {signedInUser && accountMenuOpen && <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.16 }} className="absolute right-0 top-full z-[80] mt-2 w-52 origin-top-right rounded-xl border border-slate-200/20 bg-[#071a38] p-2 text-white shadow-xl"><div className="border-b border-white/10 px-3 py-2"><div className="truncate text-sm font-semibold">{signedInUser.name}</div><div className="text-xs text-blue-200">{signedInUser.role || "Account"}</div></div><Link to="/account" onClick={() => setAccountMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-white/10">My account</Link><button type="button" onClick={() => { setAccountMenuOpen(false); void signOut(); }} className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-amber-200 hover:bg-white/10">Log out</button></motion.div>}
              </AnimatePresence>
            </div>
            <Link to="/services#service-cart" aria-label="Your orders and cart" title="Your orders and cart" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white transition hover:bg-white/10 hover:text-amber-300">
              <ShoppingCart className="h-6 w-6" />
            </Link>
            <button onClick={() => setIsOpen(!isOpen)} aria-label={isOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={isOpen} aria-controls="navstar-public-navigation-menu" className="inline-flex items-center justify-center rounded-lg border border-amber-300/70 bg-white/5 p-2 text-white hover:bg-white/10 xl:hidden">
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div id="navstar-public-navigation-menu" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.16 }} className="absolute right-2 top-full z-[60] max-h-[min(75svh,640px)] w-[min(92vw,380px)] overflow-y-auto overscroll-contain rounded-2xl border border-amber-300/70 bg-[#1e40af] p-3 shadow-2xl shadow-blue-950/40 xl:hidden">
            <div className="mb-2 flex items-center justify-between border-b border-white/15 px-1 pb-2">
              <span className="text-xs font-black uppercase tracking-[.16em] text-amber-300">Public navigation</span>
              <button type="button" onClick={closeMenu} aria-label="Close navigation menu" className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {[...primaryNavigation].map((item) => item.to === '#admissions' ? <button key={item.to} type="button" onClick={() => { closeMenu(); setAdmissionsOpen(true); }} className="rounded-xl px-3 py-3 text-left text-sm font-bold text-blue-100 hover:bg-white/10">{item.label}</button> : item.to === '/donations' ? <button key={item.to} type="button" onClick={() => { closeMenu(); setDonateOpen(true); }} className="rounded-xl px-3 py-3 text-left text-sm font-bold text-blue-100 transition-colors hover:bg-white/10 hover:text-white" aria-haspopup="dialog">{item.label}</button> : item.external ? <a key={item.to} href={item.to} onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-bold text-blue-100 transition-colors hover:bg-white/10 hover:text-white">{item.label}</a> : <NavLink key={item.to} to={navigationTarget(item.to)} end={item.to === '/'} className={({ isActive }) => isActive ? "rounded-xl bg-amber-300 px-3 py-3 text-sm font-bold text-blue-950 shadow-md" : "rounded-xl px-3 py-3 text-sm font-bold text-blue-100 transition-colors hover:bg-white/10 hover:text-white"} onClick={closeMenu}>{item.label}</NavLink>)}
              {signedInUser ? <div className="rounded-xl border border-amber-300/50 bg-white/10 px-3 py-3 text-sm font-bold text-white sm:col-span-2">Hi, {signedInUser.name}</div> : <Link to="/account" className="rounded-xl bg-amber-300 px-3 py-3 text-sm font-extrabold text-blue-950" onClick={closeMenu}>Log in / Sign up</Link>}
              <Link to="/services#service-cart" className="rounded-xl px-3 py-3 text-sm font-bold text-blue-100 hover:bg-white/10" onClick={closeMenu}>Your orders / Cart</Link>
              {signedInUser && <button onClick={() => { closeMenu(); void signOut(); }} className="rounded-xl px-3 py-3 text-left text-sm font-bold text-amber-200 hover:bg-white/10">Log out</button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {ticker.enabled && ticker.messages.length > 0 && <div className="navstar-ticker-shell border-b border-amber-300/40 bg-[#050b1d] text-slate-100" aria-label="Navstar announcements"><div className="navstar-ticker-track"><div className="navstar-ticker-copy">{[...ticker.messages, ...ticker.messages].map((message, index) => <span key={index} className="navstar-ticker-item"><span className="navstar-ticker-star">✦</span><span>{message}</span></span>)}</div></div></div>}
      <AdmissionsLookupModal open={admissionsOpen} onClose={() => setAdmissionsOpen(false)} />
      <AnimatePresence>
        {donateOpen && (
          <motion.div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) setDonateOpen(false); }}>
            <motion.div role="dialog" aria-modal="true" aria-label="Donate to Navstar Digital Hub" className="relative max-h-[92svh] w-full max-w-[440px] overflow-y-auto bg-transparent" initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} transition={{ duration: 0.18 }}>
              <button type="button" onClick={() => setDonateOpen(false)} aria-label="Close donation form" className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-blue-950/90 text-white shadow-md hover:bg-blue-900"><X className="h-4 w-4" /></button>
              <DonationsPage />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
