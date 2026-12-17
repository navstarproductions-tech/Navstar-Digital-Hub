import { NavLink } from 'react-router-dom';
import { Home, BriefcaseBusiness, GraduationCap, FileUser, UserRound } from 'lucide-react';

const tabs = [
  { label: 'Home', to: '/', icon: Home, end: true },
  { label: 'Services', to: '/services', icon: BriefcaseBusiness },
  { label: 'Courses', to: '/courses', icon: GraduationCap },
  { label: 'Build CV', to: '/cv-builder', icon: FileUser },
  { label: 'Account', to: '/account', icon: UserRound },
];

export function BottomNavigation() {
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-[70] border-t border-blue-900/10 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 shadow-[0_-8px_28px_rgba(7,27,55,.10)] backdrop-blur-xl md:hidden">
      <div className="mx-auto grid max-w-xl grid-cols-5 gap-1">
        {tabs.map(({ label, to, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition-colors ${isActive ? 'bg-blue-50 text-blue-800' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-800'}`}>
            {({ isActive }) => <><span className={`flex h-7 w-8 items-center justify-center rounded-lg ${isActive ? 'bg-blue-900 text-amber-300' : 'text-emerald-700'}`}><Icon className="h-[18px] w-[18px]" strokeWidth={2.2}/></span><span className="truncate">{label}</span>{isActive && <span className="h-0.5 w-4 rounded-full bg-amber-400"/>}</>}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
