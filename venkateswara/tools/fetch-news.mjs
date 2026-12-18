/*
 * Fetches the latest posts from the Breaking News category of
 * news.tirumala.org (Tirumala Tirupati Devasthanams' news site) through its
 * public WordPress API, and saves headlines, dates, a short line and the link
 * back to each original post in assets/data/tirumala-news.json.
 *
 * Runs once a day from .github/workflows/tirumala-news.yml in the
 * websitopedia.in repository. Needs Node 18 or later, no packages.
 *   node tools/fetch-news.mjs            (from the site folder)
 */
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://news.tirumala.org';
const CATEGORY = 38; // "Breaking News" (slug breaking-news)
const COUNT = 8;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'data', 'tirumala-news.json');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const plain = (html) => decode(String(html || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
// Keep the post's own line breaks, so lines like "Tonsures: 27,464" stay apart.
const lines = (html) => decode(String(html || '').replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]*>/g, ' '))
  .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n) > n * 0.6 ? s.lastIndexOf(' ', n) : n).replace(/[\s,.;:-]+$/, '') + '…');

const url = `${SITE}/wp-json/wp/v2/posts?categories=${CATEGORY}&per_page=${COUNT}&_fields=id,date,link,title,excerpt,content`;
const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; site-news-fetch)' }, signal: AbortSignal.timeout(30000) });
if (!res.ok) throw new Error(`news.tirumala.org answered ${res.status}`);
const posts = await res.json();
if (!Array.isArray(posts) || !posts.length) throw new Error('No posts in the answer');

const items = posts.map((p) => {
  const link = String(p.link || '');
  if (!link.startsWith(SITE + '/')) return null; // only links back to the news site itself
  const title = plain(p.title?.rendered);
  if (!title) return null;
  let ls = lines(p.content?.rendered);
  if (!ls.length) ls = [plain(p.excerpt?.rendered)];
  ls = ls.filter((l) => l !== title && !l.startsWith(title));
  return { id: p.id, date: String(p.date || '').slice(0, 10), title: clip(title, 160), summary: clip(ls.join(' · '), 220), lines: ls.slice(0, 10).map((l) => clip(l, 140)), link };
}).filter(Boolean);
if (!items.length) throw new Error('No usable posts');

const data = {
  source: 'news.tirumala.org',
  sourceName: 'Tirumala Tirupati Devasthanams',
  category: `${SITE}/category/breaking-news/`,
  fetchedAt: new Date().toISOString(),
  items,
};

// Write only when the posts changed, so the daily job makes no empty commits.
let old = null;
try { old = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
if (old && JSON.stringify(old.items) === JSON.stringify(items)) {
  console.log('No new posts; file left as it is.');
} else {
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`Saved ${items.length} posts, newest ${items[0].date}: ${items[0].title}`);
}
