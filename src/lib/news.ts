import { getCollection, type CollectionEntry } from 'astro:content';
import catData from '../data/kategoriler.json';
import authorData from '../data/yazarlar.json';
import siteData from '../data/site.json';
import { ROUTES, T, type Lang } from './i18n';

export type Haber = CollectionEntry<'haberler'>;
export type Category = { slug: string; name: string; color: string; desc?: string };
export type Author = { slug: string; name: string; role: string; bio: string; photo: string };

export const SITE_CFG = siteData as {
  googleDogrulama?: string;
  bingDogrulama?: string;
  yandexDogrulama?: string;
  cloudflareAnalitikToken?: string;
  gorselOptimizasyon?: boolean;
  onesignalAppId?: string;
  bultenBaslik?: string;
  bultenHtml?: string;
  footerAciklama?: string;
  sosyal?: Record<string, string>;
};

type RawCat = { slug: string; name: string; color: string; desc?: string; name_en?: string; desc_en?: string };
const RAW: RawCat[] = (((catData as unknown as { categories?: RawCat[] }).categories) ?? []).filter(
  (c) => c && c.slug && c.name
);

/** Kategoriler panelden (Ayarlar → Kategoriler) yönetilir: src/data/kategoriler.json */
export const CATEGORIES: Category[] = RAW;

const loc = (c: RawCat, lang: Lang): Category => ({
  slug: c.slug,
  color: c.color,
  name: lang === 'en' ? c.name_en || c.name : c.name,
  desc: lang === 'en' ? c.desc_en || '' : c.desc,
});

export const catsFor = (lang: Lang): Category[] => RAW.map((c) => loc(c, lang));

export const catOf = (slug: string, lang: Lang = 'tr'): Category => {
  const c = RAW.find((x) => x.slug === slug);
  return c ? loc(c, lang) : { slug, name: slug, color: '#1256f0', desc: '' };
};

/** İçerik türleri (haber dışındakiler rozet ve ayrı liste sayfası alır) */
export const TURLER: Record<string, { tr: string; trPlural: string; en: string }> = {
  haber: { tr: 'Haber', trPlural: 'Haberler', en: 'News' },
  analiz: { tr: 'Analiz', trPlural: 'Analizler', en: 'Analysis' },
  rehber: { tr: 'Rehber', trPlural: 'Rehberler', en: 'Guide' },
  karsilastirma: { tr: 'Karşılaştırma', trPlural: 'Karşılaştırmalar', en: 'Comparison' },
  inceleme: { tr: 'İnceleme', trPlural: 'İncelemeler', en: 'Review' },
};
export const turLabel = (tur: string, lang: Lang = 'tr') => (lang === 'en' ? TURLER[tur]?.en : TURLER[tur]?.tr) ?? '';
export const turUrl = (tur: string) => `/tur/${tur}/`;

/** Taslak olmayan tüm haberler, yeniden eskiye sıralı. */
export async function getNews(lang: Lang = 'tr'): Promise<Haber[]> {
  const all: Haber[] = await getCollection('haberler', ({ data }) => !data.draft && data.dil === lang);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** En az bir haberi olan kategoriler (menüde boş sekme görünmesin diye). */
export const activeCategories = (all: Haber[], lang: Lang = 'tr'): Category[] =>
  catsFor(lang).filter((c) => all.some((h) => h.data.categories.includes(c.slug)));

/** "popular" işaretliler önce, eksik kalırsa en yeniler tamamlar. */
export function getPopular(all: Haber[], n = 5, excludeId?: string): Haber[] {
  const pool = all.filter((h) => h.id !== excludeId);
  return [...pool.filter((h) => h.data.popular), ...pool.filter((h) => !h.data.popular)].slice(0, n);
}

export const haberUrl = (id: string, lang: Lang = 'tr') => `${ROUTES[lang].news}${id}/`;
export const catUrl = (slug: string, lang: Lang = 'tr') => `${ROUTES[lang].cat}${slug}/`;
export const tagUrl = (slug: string, lang: Lang = 'tr') => `${ROUTES[lang].tag}${slug}/`;

/** Haber sayfasında aşağı inince sırayla yüklenecek haberler: önce aynı kategori, sonra diğerleri. */
export function queueFor(all: Haber[], entry: Haber, n = 12, lang: Lang = 'tr'): string[] {
  const share = (h: Haber) => h.data.categories.some((c) => entry.data.categories.includes(c));
  const same = all.filter((h) => h.id !== entry.id && share(h));
  const rest = all.filter((h) => h.id !== entry.id && !share(h));
  return [...same, ...rest].slice(0, n).map((h) => haberUrl(h.id, lang));
}

const TZ = 'Europe/Istanbul';
export const fmtDate = (d: Date, lang: Lang = 'tr') =>
  d.toLocaleDateString(T[lang].dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
export const fmtShort = (d: Date, lang: Lang = 'tr') =>
  d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ }); // 01.05.2026

export const readMins = (body = '') =>
  Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));

export const tagSlug = (t: string) =>
  t
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');

export const absUrl = (path: string, site: URL | string | undefined) =>
  path.startsWith('http') ? path : new URL(path, site).href;

/** Yazarlar panelden yönetilir: Ayarlar → Yazarlar (src/data/yazarlar.json) */
type RawAuthor = { slug: string; name: string; role?: string; role_en?: string; bio?: string; bio_en?: string; photo?: string };
const RAW_AUTHORS: RawAuthor[] = (((authorData as unknown as { authors?: RawAuthor[] }).authors) ?? []).filter(
  (a) => a && a.slug && a.name
);
const locAuthor = (a: RawAuthor, lang: Lang): Author => ({
  slug: a.slug,
  name: a.name,
  role: (lang === 'en' ? a.role_en || a.role : a.role) || '',
  bio: (a.bio || '').trim(), // Kısa tanıtım tek alan: Türkçe ve İngilizce sitede aynı görünür
  photo: a.photo || '',
});
export const authorsFor = (lang: Lang): Author[] => RAW_AUTHORS.map((a) => locAuthor(a, lang));
const authKey = (n: string) =>
  n.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim().replace(/\s+edit[öo]r(ü)?$/, '');
export const authorByName = (name: string | undefined, lang: Lang = 'tr'): Author | undefined => {
  if (!name) return undefined;
  const k = authKey(name);
  // Ad birebir ya da sonundaki "Editör" kelimesi farkıyla eşleşir (ör. "digitalhaber Editör" = "DigitalHaber")
  const a = RAW_AUTHORS.find((x) => authKey(x.name) === k);
  return a ? locAuthor(a, lang) : undefined;
};
export const authorUrl = (slug: string, lang: Lang = 'tr') => `${ROUTES[lang].author}${slug}/`;

/**
 * Görsel optimizasyonu: Cloudflare'de "Image Transformations" açıksa ve Ayarlar → Site Ayarları'nda
 * "Görsel optimizasyonu" açılmışsa, yüklenen görseller istenen genişlikte, WebP/AVIF olarak sunulur.
 */
export const img = (src: string, width: number): string =>
  SITE_CFG.gorselOptimizasyon && src.startsWith('/uploads/')
    ? `/cdn-cgi/image/width=${width},quality=80,format=auto${src}`
    : src;

/** Aynı haberin diğer dildeki karşılığı (hreflang ve dil değiştirici için). */
export async function counterpart(_entry: Haber, _lang: Lang): Promise<string | undefined> {
  return undefined; // site yalnızca Türkçe: karşılık sayfa yok
}


/** Ana sayfada gösterilen manşet ve son haberler (sayfalama bunların devamından başlar). */
export function homeSets(all: Haber[]) {
  const slides = [...all.filter((h) => h.data.featured), ...all.filter((h) => !h.data.featured)].slice(0, 5);
  const slideIds = new Set(slides.map((x) => x.id));
  const feed = all.filter((h) => !slideIds.has(h.id)).slice(0, 15); // Son Haberler: 5'li 3 sıra
  // En az 4 haber göster; yetmezse manşetten tamamla
  for (const h of all) { if (feed.length >= 4) break; if (!feed.includes(h)) feed.push(h); }
  return { slides, feed };
}

/** Haber açıklaması: elle yazılmışsa o, yoksa haber metninin ilk cümlelerinden otomatik üretilir (Google/özet için ~160 karakter). */
export function excerptOf(body: string | undefined, max = 160): string {
  const text = (body ?? '')
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return cut.replace(/\s+\S*$/, '').replace(/[,;:\-–]$/, '') + '…';
}
export const descOf = (h: { data: { description?: string }; body?: string }): string =>
  (h.data.description ?? '').trim() || excerptOf(h.body);
