import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Panelden boş ya da bozuk gelen tarihleri yok sayar (build'i düşürmesin)
const optDate = z.preprocess((v) => {
  if (v === null || v === undefined || v === '') return undefined;
  const d = v instanceof Date ? v : new Date(String(v));
  return isNaN(d.getTime()) ? undefined : d;
}, z.date().optional());

const base = z.object({
  title: z.string(),
  description: z.string().optional(), // artık panelde sorulmuyor; boşsa haber metninden otomatik üretilir
  date: z.coerce.date(),
  updated: optDate,
  category: z.string(), // ANA kategori (listedeki ilk kategori); liste panelden yönetilir (Ayarlar → Kategoriler)
  ekKategoriler: z.array(z.string()).default([]), // panelden seçilen ek kategoriler (isteğe bağlı)
  categories: z.array(z.string()).default([]), // haberin tüm kategorileri (ana kategori + ekler)
  image: z.string(), // manşet / kapak görseli: /uploads/dosya.jpg veya https://...
  imageAlt: z.string().optional(),
  imageCredit: z.string().optional(),
  imageCaption: z.string().optional(),
  tur: z.enum(['haber', 'analiz', 'rehber', 'karsilastirma', 'inceleme']).default('haber'),
  source: z.string().optional(), // kaynak adı (ör. The Verge)
  sourceUrl: z.string().optional(), // kaynak bağlantısı
  author: z.string().optional(), // boşsa haberde editör adı gösterilmez
  featured: z.boolean().default(false), // manşette göster
  popular: z.boolean().default(false), // en çok okunanlarda göster
  draft: z.boolean().default(false),
  // Etiketler tek kutuya virgülle yazılır ("vpn, gizlilik"); eski liste biçimi de çalışır. Uzun/boş etiketleri eler.
  tags: z.preprocess(
    (v) => (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter((x) => x && x.length <= 60),
    z.array(z.string()),
  ).default([]),
  dil: z.enum(['tr', 'en']).default('tr'), // haberin dili: tr = Türkçe site, en = İngilizce site (/en/)
  translationOf: z.string().optional(), // İngilizce haberde: Türkçe haberin kodu (dil bağlantısı için)
});

// Ana kategori: category. Ek kategoriler: ekKategoriler (liste). category tek değer ya da liste olabilir.
const schema = z.preprocess((raw) => {
  if (!raw || typeof raw !== 'object') return raw;
  const o = { ...(raw as Record<string, unknown>) };
  const toList = (v: unknown) => (Array.isArray(v) ? v : [v]).map((x) => String(x ?? '').trim()).filter(Boolean);
  const list = [...toList(o.category), ...toList(o.ekKategoriler)].filter((x, i, a) => a.indexOf(x) === i);
  o.categories = list;
  o.category = list[0];
  o.ekKategoriler = toList(o.ekKategoriler);
  return o;
}, base);

const haberler = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/haberler' }),
  schema,
});


export const collections = { haberler };
