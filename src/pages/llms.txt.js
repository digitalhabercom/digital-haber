import { getCollection } from 'astro:content';
import { SITE } from '../consts';
import cats from '../data/kategoriler.json';

// llms.txt: yapay zekâ arama ve sohbet araçlarına sitenin ne olduğunu ve en güncel içeriklerini sade metinle anlatır
export async function GET(context) {
  const origin = context.site.href.replace(/\/$/, '');
  const tr = (await getCollection('haberler', ({ data }) => !data.draft && data.dil === 'tr')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  const line = (h, prefix) => `- [${h.data.title}](${origin}${prefix}${h.id}/): ${h.data.description}`;
  const catLines = (cats.categories ?? []).map((c) => `- ${c.name}: ${c.desc || ''}`).join('\n');

  const text = `# ${SITE.name}

> ${SITE.description}

${SITE.name}, yapay zeka, donanım, siber güvenlik, yazılım ve bulut alanlarını kapsayan bağımsız bir Türkçe teknoloji haber sitesidir. Haberlerde yazar, yayın tarihi ve güncelleme tarihi yer alır. İçerikler kaynak sayfaya bağlantı verilerek alıntılanabilir.

## Bölümler
${catLines}

## Son haberler
${tr.slice(0, 40).map((h) => line(h, '/haber/')).join('\n')}

## Beslemeler
- [Site haritası](${origin}/sitemap-index.xml)
- [Haber site haritası](${origin}/news-sitemap.xml)
- [Tam metin](${origin}/llms-full.txt)
- [RSS](${origin}/rss.xml)
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
