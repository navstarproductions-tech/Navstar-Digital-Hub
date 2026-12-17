import { useState } from 'react';
import { CalendarDays, Newspaper, Images, MessageCircle, Bot, BookOpen, WalletCards, FileText } from 'lucide-react';
import { PublicContentPage } from '@/pages/PublicContentPage';
import { GalleryPage } from '@/pages/GalleryPage';
import { ForumPage } from '@/pages/ForumPage';
import { AIPage } from '@/pages/AIPage';
import { LearningPage } from '@/pages/LearningPage';
import { PublicFeeStructurePage } from '@/pages/PublicFeeStructurePage';
import { CourseBookletPage } from '@/pages/CourseBookletPage';

type CampusTab = 'events' | 'news' | 'gallery' | 'forum' | 'ai' | 'learning' | 'fees' | 'booklet';

const tabs: { key: CampusTab; label: string; icon: typeof CalendarDays }[] = [
  { key: 'events', label: 'Events', icon: CalendarDays },
  { key: 'news', label: 'News', icon: Newspaper },
  { key: 'gallery', label: 'Gallery', icon: Images },
  { key: 'forum', label: 'Forum', icon: MessageCircle },
  { key: 'ai', label: 'Navstar AI', icon: Bot },
  { key: 'learning', label: 'Learning', icon: BookOpen },
  { key: 'fees', label: 'Fee Structure', icon: WalletCards },
  { key: 'booklet', label: 'Course Booklet', icon: FileText },
];

export function CampusLifePage() {
  const [tab, setTab] = useState<CampusTab>('events');

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="sticky top-16 z-40 border-b border-white/10 bg-[#07162b]/95 px-4 py-3 shadow-lg backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${tab === key ? 'border-emerald-300/40 bg-gradient-to-r from-cyan-600 to-emerald-600 text-white shadow-lg shadow-emerald-950/30' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/10 hover:text-white'}`}
            >
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'events' && <PublicContentPage type="event" />}
      {tab === 'news' && <PublicContentPage type="news" />}
      {tab === 'gallery' && <GalleryPage />}
      {tab === 'forum' && <ForumPage />}
      {tab === 'ai' && <AIPage />}
      {tab === 'learning' && <LearningPage />}
      {tab === 'fees' && <PublicFeeStructurePage />}
      {tab === 'booklet' && <CourseBookletPage />}
    </div>
  );
}
