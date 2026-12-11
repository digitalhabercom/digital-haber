// En cok okunan haberler (Cloudflare Pages Functions + D1).
// GET /api/top?range=week|month|all  (month = bu ayın en çok okunanları)&lang=tr|en  ->  { items: [{ p: "/haber/slug/", n: 123 }, ...] }
// DB ya da tablo yoksa bos doner; site sekmeyi kendiliginden gizler.
const PATH = { tr: /^\/haber\/[a-z0-9-]{1,160}\/$/, en: /^\/en\/news\/[a-z0-9-]{1,160}\/$/ };
const json = (o) =>
  new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' } });

// Gunluk sayac tablosu yoksa ilk istekte kendisi olusturulur (elle SQL calistirmaya gerek yok).
let ready;
const ensureDaily = (env) =>
  (ready ??= env.DB.prepare('CREATE TABLE IF NOT EXISTS views_daily (slug TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (slug, day))').run().catch((e) => { ready = undefined; throw e; }));

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ items: [] });
  const u = new URL(request.url);
  const q = u.searchParams.get('range');
  const range = q === 'week' || q === 'month' ? q : 'all';
  const re = u.searchParams.get('lang') === 'en' ? PATH.en : PATH.tr;
  const like = re === PATH.en ? '/en/news/%' : '/haber/%';
  try {
    let rows;
    if (range === 'all') {
      ({ results: rows } = await env.DB.prepare('SELECT slug, n FROM views WHERE slug LIKE ? ORDER BY n DESC LIMIT 12').bind(like).all());
    } else {
      await ensureDaily(env);
      // month = içinde bulunulan takvim ayı (ayın 1'inden bugüne); week = son 7 gün
      const since = range === 'month' ? new Date().toISOString().slice(0, 8) + '01' : new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
      ({ results: rows } = await env.DB.prepare('SELECT slug, SUM(n) AS n FROM views_daily WHERE day >= ? AND slug LIKE ? GROUP BY slug ORDER BY n DESC LIMIT 12').bind(since, like).all());
    }
    return json({ items: (rows || []).filter((r) => re.test(r.slug)).map((r) => ({ p: r.slug, n: r.n })) });
  } catch {
    return json({ items: [] });
  }
}
