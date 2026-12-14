// Tek giriş sayfası (/auth): kullanıcı adı + şifre.
// - Editör: haber paneline (/admin) girer. GitHub token'ı yalnızca Cloudflare'de gizli durur.
// - Yönetici (kullanıcı adı "admin", şifre = ADMIN_PASSWORD): kullanıcı yönetimine (/yonetim) girer, haber paneline de girebilir.
import { esc, html, sayfa, hazirla, sifreDogruMu, yoneticiMi, engelliMi, hataKaydet, hataTemizle, oturumYap, eksikler, kurulumSayfa } from './_lib/kullanici.js';

const form = (hata = '') => html(sayfa('Giriş', `<div class="k"><h1>digitalhaber.com Giriş</h1>${hata ? `<div class="h">${esc(hata)}</div>` : ''}
<form method="post"><label>Kullanıcı adı</label><input type="text" name="u" autocomplete="username" required autofocus><label>Şifre</label><input type="password" name="p" autocomplete="current-password" required><button>Giriş yap</button></form></div>`));

export async function onRequestGet({ env }) {
  return eksikler(env).length ? kurulumSayfa(env) : form();
}

export async function onRequestPost({ request, env }) {
  if (eksikler(env).length) return kurulumSayfa(env);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return html('Yasak', 403);
  const j = request.headers.get('x-json') === '1';
  const hata = (m) => (j ? new Response(JSON.stringify({ error: m }), { status: 401, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) : form(m));
  const f = await request.formData();
  const u = String(f.get('u') || '').trim().toLowerCase().slice(0, 40);
  const p = String(f.get('p') || '').slice(0, 200);
  await hazirla(env);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  const keys = ['u:' + u, 'ip:' + ip];
  for (const k of keys) if (await engelliMi(env, k)) return hata('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');

  let yonetici = false, ok = false;
  if (u === 'admin') {
    yonetici = ok = await yoneticiMi(env, p);
  } else {
    const row = await env.DB.prepare('SELECT salt, hash, active FROM editor_users WHERE username = ?').bind(u).first();
    ok = row ? (await sifreDogruMu(p, row.salt, row.hash)) && !!row.active : (await sifreDogruMu(p, 'AAAAAAAAAAAAAAAAAAAAAA==', 'x'), false);
    if (ok) await env.DB.prepare('UPDATE editor_users SET last_login = ? WHERE username = ?').bind(new Date().toISOString(), u).run();
  }
  if (!ok) {
    for (const k of keys) await hataKaydet(env, k);
    return hata('Kullanıcı adı veya şifre hatalı.');
  }
  for (const k of keys) await hataTemizle(env, k);

  const headers = {};
  if (yonetici) headers['set-cookie'] = `dh_yonetim=${encodeURIComponent(await oturumYap(env))}; Path=/yonetim; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`;
  if (j) return new Response(JSON.stringify({ token: env.GITHUB_TOKEN, admin: yonetici }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
  const hedef = yonetici ? '/yonetim' : '/admin/';

  // Haber panelinin açtığı pencereyse token'ı panele iletir; doğrudan açıldıysa ilgili sayfaya yönlendirir.
  const veri = JSON.stringify({ token: env.GITHUB_TOKEN, provider: 'github' }).replace(/</g, '\\u003c');
  return html(`<!doctype html><meta charset="utf-8"><body>Giriş yapılıyor…<script>
(function(){
  if(!window.opener){location.replace(${JSON.stringify(hedef)});return;}
  var data=${veri};
  function recv(e){
    window.opener.postMessage('authorization:github:success:'+JSON.stringify(data), e.origin);
    window.removeEventListener('message', recv, false);
    setTimeout(function(){window.close()},300);
  }
  window.addEventListener('message', recv, false);
  window.opener.postMessage('authorizing:github','*');
})();
</script>`, 200, headers);
}
