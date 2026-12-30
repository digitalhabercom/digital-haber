// Okunma sayacı (Cloudflare Pages Functions + D1).
// Kurulum yoksa (DB bağlı değilse) sessizce boş döner; site normal çalışır.
const PATH = /^\/(haber|en\/news)\/[a-z0-9-]{1,160}\/$/;
const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });


// Gunluk sayac tablosu yoksa ilk istekte kendisi olusturulur (elle SQL calistirmaya gerek yok).
let ready;
const ensureDaily = (env) =>
  (ready ??= env.DB.prepare('CREATE TABLE IF NOT EXISTS views_daily (slug TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (slug, day))').run().catch((e) => { ready = undefined; throw e; }));

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({});
  const url = new URL(request.url);
  const paths = (url.searchParams.get('p') || '').split(',').filter((p) => PATH.test(p)).slice(0, 20);
  if (!paths.length) return json({});
  try {
    const q = paths.map(() => '?').join(',');
    const { results } = await env.DB.prepare(`SELECT slug, n FROM views WHERE slug IN (${q})`).bind(...paths).all();
    const out = {};
    for (const r of results || []) out[r.slug] = r.n;
    return json(out);
  } catch { return json({}); }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({});
  const ua = request.headers.get('user-agent') || '';
  if (!ua || /bot|crawl|spider|slurp|preview|headless/i.test(ua)) return json({});
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({}, 403);
  let path;
  try { ({ p: path } = await request.json()); } catch { return json({}, 400); }
  if (typeof path !== 'string' || !PATH.test(path)) return json({}, 400);
  try {
    // Ana sayac tablosu yoksa olusturulur (schema.sql elle calistirilmamis olabilir)
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS views (slug TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)').run();
    await env.DB.prepare('INSERT INTO views (slug, n) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET n = n + 1').bind(path).run();
    // Haftalik/aylik siralama icin gunluk sayac (basarisiz olursa ana sayac etkilenmez)
    try {
      await ensureDaily(env);
      const day = new Date().toISOString().slice(0, 10);
      await env.DB.prepare('INSERT INTO views_daily (slug, day, n) VALUES (?, ?, 1) ON CONFLICT(slug, day) DO UPDATE SET n = n + 1').bind(path, day).run();
    } catch {}
    const row = await env.DB.prepare('SELECT n FROM views WHERE slug = ?').bind(path).first();
    return json({ [path]: row ? row.n : 1 });
  } catch { return json({}); }
}
