// Builds public/sitemap.xml from the live API before every production build
// (runs automatically via the "prebuild" npm script, so Netlify deploys an
// up-to-date sitemap with every product). If the API can't be reached, the
// existing sitemap is kept and the build continues.
//
// Override with env vars: SITE_URL (canonical domain) and API_URL.
import { writeFileSync } from 'node:fs';

const SITE = (process.env.SITE_URL || 'https://lincroft-village-jewelers.netlify.app').replace(/\/$/, '');
const API = (process.env.API_URL || 'https://lincroftjewelers.onrender.com/api').replace(/\/$/, '');
const OUT = new URL('../public/sitemap.xml', import.meta.url);
const today = new Date().toISOString().slice(0, 10);

const STATIC = [
  ['/', 'daily', '1.0'],
  ['/shop', 'daily', '0.9'],
  ['/best-sellers', 'weekly', '0.7'],
  ['/new-arrivals', 'weekly', '0.7'],
  ['/custom-jewelry', 'monthly', '0.8'],
  ['/services', 'monthly', '0.8'],
  ['/contact', 'monthly', '0.6'],
  ['/designers', 'monthly', '0.4']
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function getJson(path) {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

async function allProducts() {
  const out = [];
  for (let page = 1; page <= 50; page++) {
    const res = await getJson(`/products?pageSize=100&page=${page}`);
    out.push(...(res.data ?? []));
    if (!res.totalPages || page >= res.totalPages) break;
  }
  return out;
}

function urlEntry(path, changefreq, priority, lastmod = today, images = []) {
  const imgs = images
    .filter(Boolean)
    .slice(0, 5)
    .map(i => `\n    <image:image><image:loc>${esc(i.loc)}</image:loc>${i.title ? `<image:title>${esc(i.title)}</image:title>` : ''}</image:image>`)
    .join('');
  return `  <url>\n    <loc>${esc(SITE + path)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>${imgs}\n  </url>`;
}

/** Designer pages are optional — a failure here never blocks the sitemap. */
async function designerSlugs() {
  try {
    const body = await getJson('/content/designers');
    const list = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
    return list.filter(d => d?.slug && d.active !== false).map(d => d.slug);
  } catch {
    return [];
  }
}

try {
  const [categories, products, designers] = await Promise.all([getJson('/categories'), allProducts(), designerSlugs()]);
  const entries = STATIC.map(([p, f, pr]) => urlEntry(p, f, pr));

  for (const slug of designers) {
    entries.push(urlEntry(`/designers/${slug}`, 'monthly', '0.5'));
  }

  for (const c of categories.filter(c => !c.parentId && c.active !== false)) {
    entries.push(urlEntry(`/${c.slug}`, 'weekly', '0.8'));
  }

  for (const p of products.filter(p => p.slug && (p.status ?? 'active') === 'active')) {
    const img = p.primaryImage?.url;
    entries.push(urlEntry(
      `/product/${p.slug}`,
      'weekly',
      '0.7',
      (p.updatedAt || '').slice(0, 10) || today,
      img ? [{ loc: img, title: p.name }] : []
    ));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>
`;
  writeFileSync(OUT, xml);
  console.log(`sitemap: ${entries.length} URLs (${products.length} products) -> public/sitemap.xml`);
} catch (err) {
  console.warn(`sitemap: API not reachable (${err.message}); keeping the existing public/sitemap.xml`);
}
