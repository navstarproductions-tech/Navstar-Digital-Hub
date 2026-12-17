import { useState } from 'react';
import { Newspaper, Images, MessageCircle } from 'lucide-react';
import { GalleryPage } from '@/pages/GalleryPage';
import { PublicContentPage } from '@/pages/PublicContentPage';
import { ForumPage } from '@/pages/ForumPage';

type CampusTab = 'news' | 'gallery' | 'forum';

const tabs: { key: CampusTab; label: string; icon: typeof Newspaper }[] = [
  { key: 'news', label: 'News', icon: Newspaper },
  { key: 'gallery', label: 'Gallery', icon: Images },
  { key: 'forum', label: 'Forum', icon: MessageCircle },
];

export function CampusLifePage() {
  const [tab, setTab] = useState<CampusTab>('news');

  return (
    <main className="navstar-campus-life min-h-screen w-full min-w-0 max-w-full overflow-x-clip bg-slate-950">
      <div className="sticky top-16 z-40 w-full border-b border-white/10 bg-[#07162b]/95 px-3 py-3 shadow-lg backdrop-blur-xl sm:px-5">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 sm:grid-cols-3">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`inline-flex min-w-0 w-full items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[11px] font-bold leading-tight transition sm:gap-2 sm:px-3 sm:text-xs xl:px-2 ${tab === key ? 'border-emerald-300/40 bg-gradient-to-r from-cyan-600 to-emerald-600 text-white shadow-lg shadow-emerald-950/30' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/10 hover:text-white'}`}
            >
              <Icon className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words text-center">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="w-full min-w-0 max-w-full overflow-x-clip">
      {tab === 'news' && <div className="min-h-screen"><PublicContentPage type="news" /></div>}
      {tab === 'gallery' && <GalleryPage />}
      {tab === 'forum' && <ForumPage />}
      </div>
    </main>
  );
}
