import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { SITE } from '../consts';
import { descOf } from '../lib/news';

export async function GET(context) {
  const haberler = (await getCollection('haberler', ({ data }) => !data.draft && data.dil === 'tr')).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf()
  );

  return rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site,
    items: haberler.slice(0, 50).map((h) => ({
      title: h.data.title,
      description: descOf(h),
      pubDate: h.data.date,
      link: `/haber/${h.id}/`,
      categories: [...h.data.categories, ...h.data.tags],
      ...(h.data.author ? { author: h.data.author } : {}),
      customData: h.data.image ? `<media:content url="${new URL(h.data.image, context.site).href}" medium="image" />` : '',
    })),
    xmlns: { media: 'http://search.yahoo.com/mrss/' },
    customData: '<language>tr-tr</language>',
  });
}
