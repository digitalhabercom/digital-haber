// Kullanıcı yönetim paneli (/yonetim): editör ekle, şifre değiştir, kapat, sil.
// Giriş şifresi Cloudflare'deki ADMIN_PASSWORD gizli değişkenidir.
import { esc, html, sayfa, hazirla, sifreOzeti, yoneticiMi, oturumYap, oturumVarMi, engelliMi, hataKaydet, hataTemizle } from './_lib/kullanici.js';

const giris = (hata = '') => html(sayfa('Yönetici girişi', `<div class="k"><h1>Yönetici Girişi</h1>${hata ? `<div class="h">${esc(hata)}</div>` : ''}
<form method="post"><input type="hidden" name="a" value="giris"><label>Yönetici şifresi</label><input type="password" name="p" required autofocus><button>Giriş</button></form></div>`));

async function panel(env, mesaj = '', hata = '') {
  const { results } = await env.DB.prepare('SELECT username, active, created, last_login FROM editor_users ORDER BY username').all();
  const satirlar = (results || []).map((r) => `<tr><td><b>${esc(r.username)}</b><br><small>${r.active ? 'Aktif' : 'Kapalı'} · son giriş: ${r.last_login ? esc(r.last_login.slice(0, 16).replace('T', ' ')) : '—'}</small></td>
<td><form class="i" method="post"><input type="hidden" name="a" value="sifre"><input type="hidden" name="u" value="${esc(r.username)}"><input type="password" name="p" placeholder="yeni şifre" minlength="8" required style="width:130px;padding:6px"> <button class="n">Şifre değiştir</button></form></td>
<td><form class="i" method="post"><input type="hidden" name="a" value="durum"><input type="hidden" name="u" value="${esc(r.username)}"><button class="n">${r.active ? 'Kapat' : 'Aç'}</button></form>
<form class="i" method="post" onsubmit="return confirm('Bu kullanıcı silinsin mi?')"><input type="hidden" name="a" value="sil"><input type="hidden" name="u" value="${esc(r.username)}"><button class="t">Sil</button></form></td></tr>`).join('');
  return html(sayfa('Kullanıcı yönetimi', `<div class="k g"><h1>Editör Kullanıcıları</h1>${mesaj ? `<div class="o">${esc(mesaj)}</div>` : ''}${hata ? `<div class="h">${esc(hata)}</div>` : ''}
<form method="post"><input type="hidden" name="a" value="ekle"><label>Yeni kullanıcı adı (harf, rakam, . _ -)</label><input type="text" name="u" pattern="[a-zA-Z0-9._-]{3,30}" required><label>Şifre (en az 8 karakter)</label><input type="password" name="p" minlength="8" required><button>Kullanıcı ekle</button></form>
<table>${satirlar || '<tr><td><small>Henüz kullanıcı yok.</small></td></tr>'}</table>
<p><small>Editörler <a href="/admin/">/admin</a> adresinden girer.</small></p>
<form method="post"><input type="hidden" name="a" value="cikis"><button class="n">Çıkış</button></form></div>`));
}

const kurulumYok = (env) => !env.DB || !env.ADMIN_PASSWORD || !env.GITHUB_TOKEN;
const kurulumSayfa = () => html(sayfa('Kurulum eksik', '<div class="k"><h1>Kurulum eksik</h1><p>Cloudflare\'de DB bağlantısı ile ADMIN_PASSWORD ve GITHUB_TOKEN gizli değişkenleri tanımlanmalı.</p></div>'), 500);

export async function onRequestGet({ request, env }) {
  if (kurulumYok(env)) return kurulumSayfa();
  await hazirla(env);
  return (await oturumVarMi(env, request)) ? panel(env) : giris();
}

export async function onRequestPost({ request, env }) {
  if (kurulumYok(env)) return kurulumSayfa();
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return html('Yasak', 403);
  await hazirla(env);
  const f = await request.formData();
  const a = String(f.get('a') || '');

  if (a === 'giris') {
    const key = 'admin:' + (request.headers.get('cf-connecting-ip') || 'x');
    if (await engelliMi(env, key)) return giris('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');
    if (!(await yoneticiMi(env, String(f.get('p') || '')))) { await hataKaydet(env, key); return giris('Şifre hatalı.'); }
    await hataTemizle(env, key);
    const c = await oturumYap(env);
    return html(await (await panel(env)).text(), 200, { 'set-cookie': `dh_yonetim=${encodeURIComponent(c)}; Path=/yonetim; HttpOnly; Secure; SameSite=Strict; Max-Age=28800` });
  }
  if (a === 'cikis') return html(await (await giris()).text(), 200, { 'set-cookie': 'dh_yonetim=; Path=/yonetim; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
  if (!(await oturumVarMi(env, request))) return giris('Oturum süresi doldu, tekrar giriş yapın.');

  const u = String(f.get('u') || '').trim().toLowerCase();
  const p = String(f.get('p') || '');
  if (a === 'ekle') {
    if (!/^[a-z0-9._-]{3,30}$/.test(u)) return panel(env, '', 'Kullanıcı adı 3-30 karakter olmalı (harf, rakam, . _ -).');
    if (p.length < 8) return panel(env, '', 'Şifre en az 8 karakter olmalı.');
    if (await env.DB.prepare('SELECT 1 FROM editor_users WHERE username = ?').bind(u).first()) return panel(env, '', 'Bu kullanıcı adı zaten var.');
    const { salt, hash } = await sifreOzeti(p);
    await env.DB.prepare('INSERT INTO editor_users (username, salt, hash, active, created) VALUES (?, ?, ?, 1, ?)').bind(u, salt, hash, new Date().toISOString()).run();
    return panel(env, `"${u}" eklendi.`);
  }
  if (a === 'sifre') {
    if (p.length < 8) return panel(env, '', 'Şifre en az 8 karakter olmalı.');
    const { salt, hash } = await sifreOzeti(p);
    await env.DB.prepare('UPDATE editor_users SET salt = ?, hash = ? WHERE username = ?').bind(salt, hash, u).run();
    return panel(env, `"${u}" şifresi değiştirildi.`);
  }
  if (a === 'durum') { await env.DB.prepare('UPDATE editor_users SET active = 1 - active WHERE username = ?').bind(u).run(); return panel(env, 'Durum güncellendi.'); }
  if (a === 'sil') { await env.DB.prepare('DELETE FROM editor_users WHERE username = ?').bind(u).run(); return panel(env, `"${u}" silindi.`); }
  return panel(env);
}
