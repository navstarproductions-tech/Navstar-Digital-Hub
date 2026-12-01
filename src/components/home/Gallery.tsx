import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Images } from 'lucide-react';

type GalleryImage = { id: string; url: string; altText: string };

export function Gallery({ preview = false }: { preview?: boolean }) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    fetch('/api/gallery', { cache: 'no-store' })
      .then(async response => response.ok ? response.json() as Promise<{ images?: GalleryImage[] }> : null)
      .then(result => { if (active) setImages(result?.images || []); })
      .catch(() => undefined)
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);
  const visibleImages = preview ? images.slice(0, 4) : images;
  if (!loaded && preview) return null;
  return <section className={preview ? 'border-y border-slate-100 bg-white py-16 sm:py-20' : 'w-full bg-white py-4'}>
    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
      {preview && <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[.25em] text-emerald-700">NAVSTAR DIGITAL HUB / GALLERY</p><h2 className="mt-2 text-3xl font-black text-slate-950">Inside the hub</h2><p className="mt-2 text-sm text-slate-600">A glimpse of approved photographs from Navstar.</p></div><Link to="/gallery" className="inline-flex items-center gap-2 text-sm font-bold text-blue-700">View full gallery <ArrowRight className="h-4 w-4"/></Link></div>}
      {visibleImages.length ? <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{visibleImages.map(image=><img key={image.id} src={image.url} alt={image.altText || 'Navstar Digital Hub gallery photograph'} loading="lazy" className="aspect-[4/3] w-full rounded-xl border border-slate-100 bg-slate-50 object-cover"/>)}</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center"><Images className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-semibold text-slate-700">{preview ? 'Gallery photographs will appear here.' : 'No approved gallery photographs have been published yet.'}</p><p className="mt-1 text-sm text-slate-500">Only photographs published to the public gallery are displayed.</p></div>}
    </div>
  </section>;
}
