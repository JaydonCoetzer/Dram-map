import type { Plugin } from 'vite';
import { CATALOGUE, region, tasteNotes } from '../src/lib/whisky';

declare const process: { env: Record<string, string | undefined> };

type Page = { path: string; file: string; title: string; about: string };

const SECTIONS: Page[] = [
  // whiskies/ is also a folder, so its page is that folder's index.
  { path: 'whiskies', file: 'whiskies/index.html', title: 'Browse whiskeys', about: 'Every whisky in the guide, with South African prices, tasting notes and filters for smoke, taste and budget.' },
  { path: 'flavours', file: 'flavours.html', title: 'Flavour wheel', about: 'Tap the flavours you enjoy and see which whiskeys have them.' },
  { path: 'map', file: 'map.html', title: 'Flavour map', about: 'Every bottle on one map, from gentle to smoky and light to rich. Find a whisky you love, then try its neighbours.' },
  { path: 'brands', file: 'brands.html', title: 'Whisky brands', about: 'Browse whiskeys by brand, from Aberlour to Yamazaki.' },
  { path: 'better', file: 'better.html', title: 'Say which whisky is better', about: 'Had two or three whiskeys? Say which one is better, and get suggestions closer to your taste.' },
  { path: 'compare', file: 'compare.html', title: 'Compare whiskeys', about: 'Put two or three whiskeys side by side: price, smoke, richness and tasting notes.' },
  { path: 'guide', file: 'guide.html', title: 'A short guide to whisky', about: 'Whisky types, Scotch regions, smoke, casks and how to taste, in plain words.' },
  { path: 'quiz', file: 'quiz.html', title: 'Taste quiz', about: 'A few quick questions about the whiskeys, puddings and smells you like, then bottles picked for your taste and budget.' },
  { path: 'rate', file: 'rate.html', title: 'Rate whiskeys you know', about: 'Rate a few whiskeys you have tasted and get bottles matched to your taste.' },
  { path: 'shelf', file: 'shelf.html', title: 'My list', about: 'The whiskeys you want to try, have rated or own, in one place.' },
  { path: 'credits', file: 'credits.html', title: 'Picture credits', about: 'Where the bottle photos and brand marks on Potstill come from.' },
];

const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const short = (s: string) => (s.length > 200 ? `${s.slice(0, 197).replace(/\s+\S*$/, '')}...` : s);

/**
 * Writes a copy of index.html for every page, each with its own title and description.
 * The app itself is the same. Google and WhatsApp read these before any code runs.
 * SITE_URL is the public address, such as https://example.com. Without it, links and the preview picture are left out.
 */
export function pages(): Plugin {
  return {
    name: 'potstill-pages',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') return this.error('index.html is missing from the build');
        const html = String(index.source);
        const site = process.env.SITE_URL?.replace(/\/+$/, '');
        const dress = ({ path, title, about }: Omit<Page, 'file'>) => {
          const tags = [
            ['og:type', 'website'],
            ['og:site_name', 'Potstill'],
            ['og:title', title],
            ['og:description', about],
            ...(site ? [['og:url', `${site}/${path}`], ['og:image', `${site}/share.jpg`]] : []),
          ].map(([name, content]) => `<meta property="${name}" content="${safe(content)}" />`);
          if (site)
            tags.push(
              `<link rel="canonical" href="${safe(`${site}/${path}`)}" />`,
              '<meta name="twitter:card" content="summary_large_image" />',
            );
          return html
            .replace(/<title>.*?<\/title>/s, () => `<title>${safe(title)}</title>`)
            .replace(/<meta\s+name="description"[^>]*>/s, () => `<meta name="description" content="${safe(about)}" />\n    ${tags.join('\n    ')}`);
        };
        const list: Page[] = [
          ...SECTIONS.map((p) => ({ ...p, title: `${p.title} | Potstill` })),
          ...CATALOGUE.map((w) => ({
            path: `whiskies/${w.key}`,
            file: `whiskies/${w.key}.html`,
            title: `${w.name} | Potstill`,
            about: short(w.details?.about || [`${region(w)}.`, tasteNotes(w)].filter(Boolean).join(' ')),
          })),
        ];
        for (const page of list) this.emitFile({ type: 'asset', fileName: page.file, source: dress(page) });
        index.source = dress({
          path: '',
          title: 'Potstill | Your free guide to whisky in South Africa',
          about: 'Find a whisky you will enjoy, check South African prices and remember your favourites.',
        });
        if (site) {
          const urls = ['', ...list.map((p) => p.path)].map((p) => `<url><loc>${safe(`${site}/${p}`)}</loc></url>`);
          this.emitFile({
            type: 'asset',
            fileName: 'sitemap.xml',
            source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
          });
        }
      },
    },
  };
}
