// Haber seslendirme: her haber için kadın sesiyle mp3 üretir -> public/audio/<haber-kodu>.mp3
// Türkçe: tr-TR-EmelNeural, İngilizce: en-US-AvaNeural (Azure Neural TTS)
// Kullanım:  AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=westeurope node scripts/tts.mjs
// Sadece yeni ya da metni değişen haberler üretilir (public/audio/_manifest.json içinde özet tutulur).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION || 'westeurope';
const VOICES = { tr: { name: 'tr-TR-EmelNeural', locale: 'tr-TR' }, en: { name: 'en-US-AvaNeural', locale: 'en-US' } };
const SRC = 'src/content/haberler';
const OUT = 'public/audio';
const MANIFEST = join(OUT, '_manifest.json');

if (!KEY) {
  console.log('AZURE_SPEECH_KEY tanımlı değil, seslendirme atlandı (site tarayıcı sesiyle çalışmaya devam eder).');
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

const unq = (v) => String(v ?? '').trim().replace(/^(['"])([\s\S]*)\1$/, '$2');
function parse(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const k = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (k) fm[k[1]] = unq(k[2]);
  }
  return { fm, body: m[2] };
}
function plain(md) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*>\s?\[![A-Za-z]+\].*$/gm, '')
    .replace(/^\s*[>*+-]\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function split(text, max = 2500) {
  const parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const out = [];
  let cur = '';
  for (const p of parts) {
    if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = p; } else cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
async function synth(text, v) {
  const ssml = `<speak version="1.0" xml:lang="${v.locale}"><voice name="${v.name}"><prosody rate="-3%">${esc(text)}</prosody></voice></speak>`;
  const r = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': KEY,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'digitalhaber-tts',
    },
    body: ssml,
  });
  if (!r.ok) throw new Error(`Azure TTS ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

let made = 0, skipped = 0;
for (const file of readdirSync(SRC).filter((f) => f.endsWith('.md'))) {
  const id = file.replace(/\.md$/, '');
  const doc = parse(readFileSync(join(SRC, file), 'utf8'));
  if (!doc || doc.fm.draft === 'true') continue;
  const lang = doc.fm.dil === 'en' ? 'en' : 'tr';
  const v = VOICES[lang];
  const text = [doc.fm.title, doc.fm.description, plain(doc.body)].filter(Boolean).join('. ');
  const hash = createHash('sha1').update(v.name + '|' + text).digest('hex');
  if (manifest[id] === hash && existsSync(join(OUT, id + '.mp3'))) { skipped++; continue; }
  try {
    const bufs = [];
    for (const chunk of split(text)) bufs.push(await synth(chunk, v));
    writeFileSync(join(OUT, id + '.mp3'), Buffer.concat(bufs));
    manifest[id] = hash;
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
    made++;
    console.log('ok', id, `(${v.name})`);
  } catch (e) {
    console.error('hata', id, e.message);
  }
}
console.log(`Bitti: ${made} yeni, ${skipped} değişmedi.`);
