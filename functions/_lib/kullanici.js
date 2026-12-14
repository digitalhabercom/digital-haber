// Editör kullanıcıları: D1 tablosu, şifre özeti (PBKDF2), oturum çerezi ve hatalı giriş sınırı.
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let ready;
export const hazirla = (env) =>
  (ready ??= env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS editor_users (username TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL, last_login TEXT)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS login_fail (k TEXT PRIMARY KEY, n INTEGER NOT NULL, ts INTEGER NOT NULL)'),
  ]).catch((e) => { ready = undefined; throw e; }));

async function pbkdf2(password, saltB64) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: 100000 }, key, 256);
  return b64(bits);
}
export async function sifreOzeti(password) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await pbkdf2(password, salt) };
}
const esit = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
export async function sifreDogruMu(password, salt, hash) { return esit(await pbkdf2(password, salt), hash); }

// Yönetici şifresi karşılaştırması (sabit sürede)
export async function yoneticiMi(env, password) {
  if (!env.ADMIN_PASSWORD) return false;
  const h = async (s) => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  return esit(await h(password), await h(env.ADMIN_PASSWORD));
}

// Hatalı giriş sınırı: 15 dakikada 8 hata -> geçici engel
const PENCERE = 15 * 60 * 1000, LIMIT = 8;
export async function engelliMi(env, key) {
  const r = await env.DB.prepare('SELECT n, ts FROM login_fail WHERE k = ?').bind(key).first();
  return !!r && Date.now() - r.ts < PENCERE && r.n >= LIMIT;
}
export async function hataKaydet(env, key) {
  const r = await env.DB.prepare('SELECT n, ts FROM login_fail WHERE k = ?').bind(key).first();
  const now = Date.now();
  const n = r && now - r.ts < PENCERE ? r.n + 1 : 1;
  await env.DB.prepare('INSERT INTO login_fail (k, n, ts) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET n = ?, ts = ?').bind(key, n, now, n, now).run();
}
export const hataTemizle = (env, key) => env.DB.prepare('DELETE FROM login_fail WHERE k = ?').bind(key).run();

// Yönetim paneli oturumu: imzalı çerez
const sirKey = (env) => crypto.subtle.importKey('raw', enc.encode('dh-yonetim|' + (env.SESSION_SECRET || env.ADMIN_PASSWORD || '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
export async function oturumYap(env) {
  const exp = String(Date.now() + 8 * 3600 * 1000);
  const sig = b64(await crypto.subtle.sign('HMAC', await sirKey(env), enc.encode(exp)));
  return `${exp}.${sig}`;
}
export async function oturumVarMi(env, request) {
  const m = /(?:^|;\s*)dh_yonetim=([^;]+)/.exec(request.headers.get('cookie') || '');
  if (!m || !env.ADMIN_PASSWORD) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const beklenen = b64(await crypto.subtle.sign('HMAC', await sirKey(env), enc.encode(exp)));
  return esit(sig, beklenen);
}

export const html = (body, status = 200, headers = {}) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY', ...headers } });

export const sayfa = (baslik, icerik) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(baslik)}</title>
<link href="https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,300..900;1,300..900&display=swap" rel="stylesheet">
<style>button,input,select,textarea{font-family:Figtree,system-ui,sans-serif}*{box-sizing:border-box}body{font:16px/1.5 Figtree,system-ui,sans-serif;background:#f3f4f6;color:#111;margin:0;padding:24px}.k{max-width:520px;margin:6vh auto;background:#fff;border-radius:12px;padding:28px;box-shadow:0 2px 12px #0001}.k.g{max-width:760px}h1{font-size:1.3rem;margin:0 0 16px}label{display:block;font-size:.85rem;margin:12px 0 4px;color:#444}input[type=text],input[type=password]{width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;font:inherit}button{margin-top:16px;padding:10px 16px;border:0;border-radius:8px;background:#111;color:#fff;font:inherit;cursor:pointer}button.t{background:#b91c1c;margin:0;padding:6px 10px;font-size:.85rem}button.n{background:#555;margin:0;padding:6px 10px;font-size:.85rem}.h{background:#fee2e2;color:#991b1b;padding:10px;border-radius:8px;margin-bottom:12px}.o{background:#dcfce7;color:#166534;padding:10px;border-radius:8px;margin-bottom:12px}table{width:100%;border-collapse:collapse;margin-top:12px}td,th{text-align:left;padding:8px 6px;border-bottom:1px solid #eee;font-size:.9rem;vertical-align:middle}form.i{display:inline}small{color:#666}</style></head><body>${icerik}</body></html>`;

// Eksik kurulum parçalarını söyler (hangisi eksik görünsün diye)
export const eksikler = (env) => [!env.DB && 'DB (D1 veritabanı bağlantısı)', !env.ADMIN_PASSWORD && 'ADMIN_PASSWORD', !env.GITHUB_TOKEN && 'GITHUB_TOKEN'].filter(Boolean);
export const kurulumSayfa = (env) => html(sayfa('Kurulum eksik', `<div class="k"><h1>Kurulum eksik</h1><p>Cloudflare'de şu ayarlar bulunamadı:</p><ul>${eksikler(env).map((e) => `<li><b>${esc(e)}</b></li>`).join('')}</ul><p><small>Ekledikten sonra projeyi yeniden yayınlamak (Deployments → Retry deployment veya yeni bir commit) gerekir; Cloudflare Pages değişkenleri sadece yeni yayında okur.</small></p></div>`), 500);
