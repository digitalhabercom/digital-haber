// Editör girişi: Sveltia CMS bu adrese yönlenir. Kullanıcı adı + şifre doğruysa panele GitHub erişimi verilir
// (GitHub token'ı yalnızca Cloudflare'de gizli değişken olarak durur; editörler GitHub hesabı açmaz).
import { esc, html, sayfa, hazirla, sifreDogruMu, engelliMi, hataKaydet, hataTemizle } from './_lib/kullanici.js';

const form = (hata = '') => html(sayfa('Editör girişi', `<div class="k"><h1>digitalhaber.com Editör Girişi</h1>${hata ? `<div class="h">${esc(hata)}</div>` : ''}
<form method="post"><label>Kullanıcı adı</label><input type="text" name="u" autocomplete="username" required autofocus><label>Şifre</label><input type="password" name="p" autocomplete="current-password" required><button>Giriş yap</button></form></div>`));

export async function onRequestGet({ env }) {
  if (!env.DB || !env.GITHUB_TOKEN) return html(sayfa('Kurulum eksik', '<div class="k"><h1>Kurulum eksik</h1><p>Cloudflare\'de DB bağlantısı ve GITHUB_TOKEN gizli değişkeni tanımlanmalı.</p></div>'), 500);
  return form();
}

export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.GITHUB_TOKEN) return html('Kurulum eksik', 500);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return html('Yasak', 403);
  const f = await request.formData();
  const u = String(f.get('u') || '').trim().toLowerCase().slice(0, 40);
  const p = String(f.get('p') || '').slice(0, 200);
  await hazirla(env);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  const keys = ['u:' + u, 'ip:' + ip];
  for (const k of keys) if (await engelliMi(env, k)) return form('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');

  const row = await env.DB.prepare('SELECT salt, hash, active FROM editor_users WHERE username = ?').bind(u).first();
  const ok = row ? await sifreDogruMu(p, row.salt, row.hash) : (await sifreDogruMu(p, 'AAAAAAAAAAAAAAAAAAAAAA==', 'x'), false);
  if (!ok || !row.active) {
    for (const k of keys) await hataKaydet(env, k);
    return form('Kullanıcı adı veya şifre hatalı.');
  }
  for (const k of keys) await hataTemizle(env, k);
  await env.DB.prepare('UPDATE editor_users SET last_login = ? WHERE username = ?').bind(new Date().toISOString(), u).run();

  // Sveltia/Decap CMS ile aynı protokol: açılır pencere, token'ı ana pencereye iletir.
  const veri = JSON.stringify({ token: env.GITHUB_TOKEN, provider: 'github' }).replace(/</g, '\\u003c');
  return html(`<!doctype html><meta charset="utf-8"><body>Giriş yapılıyor…<script>
(function(){
  var data=${veri};
  function recv(e){
    window.opener.postMessage('authorization:github:success:'+JSON.stringify(data), e.origin);
    window.removeEventListener('message', recv, false);
    setTimeout(function(){window.close()},300);
  }
  window.addEventListener('message', recv, false);
  window.opener.postMessage('authorizing:github','*');
})();
</script>`);
}
