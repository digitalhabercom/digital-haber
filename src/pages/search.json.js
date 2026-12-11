import { getCollection } from 'astro:content';
import cats from '../data/kategoriler.json';
import { descOf } from '../lib/news';

const TZ = 'Europe/Istanbul';
const mins = (body = '') => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));

export async function GET() {
  const byslug = Object.fromEntries((cats.categories ?? []).map((c) => [c.slug, c]));
  const all = (await getCollection('haberler', ({ data }) => !data.draft && data.dil === 'tr')).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf()
  );
  const items = all.map((h) => ({
    id: h.id,
    t: h.data.title,
    d: descOf(h),
    u: `/haber/${h.id}/`,
    c: byslug[h.data.category]?.name ?? h.data.category,
    col: byslug[h.data.category]?.color ?? '#2455d6',
    i: h.data.image,
    s: h.data.tags.join(' '),
    dt: h.data.date.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ }),
    iso: h.data.date.toISOString(),
    rm: mins(h.body),
  }));
  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
