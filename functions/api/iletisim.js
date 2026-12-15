// İletişim formu: Brevo (Sendinblue) işlemsel e-posta API'si ile editör adresine mail gönderir.
// Cloudflare Pages > Settings > Variables and Secrets bölümüne şunları ekle:
//   BREVO_API_KEY   (zorunlu, Secret)  Brevo > SMTP & API > API Keys
//   BREVO_SENDER    (zorunlu)          Brevo'da doğrulanmış gönderen adresi (örn. iletisim@digitalhaber.com)
//   CONTACT_TO      (isteğe bağlı)     Mesajın gideceği adres; boşsa digitalhaber34@gmail.com
const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '');
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

export async function onRequestPost({ request, env }) {
  // Yalnızca kendi sitemizden gelen istekler
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, error: 'forbidden' }, 403);

  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: 'bad_request' }, 400); }

  // Bot tuzağı: gizli alan doluysa sessizce başarılı gibi davran
  if (clean(b.website, 200)) return json({ ok: true });

  const name = clean(b.name, 100);
  const email = clean(b.email, 150);
  const phone = clean(b.phone, 30);
  const message = clean(b.message, 3000);
  if (!name || !EMAIL.test(email) || !message) return json({ ok: false, error: 'invalid' }, 400);
  if (phone && !/^[0-9+()\-\s.]{5,30}$/.test(phone)) return json({ ok: false, error: 'invalid_phone' }, 400);

  if (!env.BREVO_API_KEY || !env.BREVO_SENDER) return json({ ok: false, error: 'not_configured' }, 500);
  const to = env.CONTACT_TO || 'digitalhaber34@gmail.com';

  const rows = [['Ad Soyad', name], ['E-posta', email], ['Telefon', phone || '-'], ['Mesaj', message]];
  const html =
    '<h2 style="font-family:Arial,sans-serif">DigitalHaber.com iletişim formu</h2>' +
    '<table style="font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse">' +
    rows.map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;vertical-align:top;font-weight:bold">${k}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join('') +
    '</table>';
  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n');

  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'DigitalHaber İletişim Formu', email: env.BREVO_SENDER },
        to: [{ email: to }],
        replyTo: { email, name },
        subject: `İletişim formu: ${name}`.slice(0, 120),
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!r.ok) return json({ ok: false, error: 'send_failed', brevo: r.status }, 502);
    return json({ ok: true });
  } catch {
    return json({ ok: false, error: 'send_failed' }, 502);
  }
}

export const onRequestGet = () => json({ ok: false, error: 'method_not_allowed' }, 405);
