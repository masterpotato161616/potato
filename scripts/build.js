'use strict';

/**
 * 把 entries/*.md 编译成一个纯静态站点，输出到 dist/。
 * 没有任何 npm 依赖，Node 18+ 直接跑：node scripts/build.js
 */

const fs = require('fs');
const path = require('path');
const { render, toPlainText, escapeHtml } = require('./lib/markdown');

const ROOT = path.resolve(__dirname, '..');
const ENTRIES_DIR = path.join(ROOT, 'entries');
const SITE_DIR = path.join(ROOT, 'site');
const DIST_DIR = path.join(ROOT, 'dist');

/* ------------------------------------------------------------------ 工具 */

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (fallback !== undefined) return fallback;
    throw new Error(`读取 ${path.relative(ROOT, file)} 失败：${err.message}`);
  }
}

function rimraf(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const src = path.join(from, name);
    const dest = path.join(to, name);
    if (fs.statSync(src).isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

/** 极简 YAML：只认 key: value，够 frontmatter 用 */
function parseFrontmatter(text) {
  const meta = {};
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\s+$/, '');
    if (!line || /^\s*#/.test(line)) continue;
    const m = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!m) continue;

    const key = m[1];
    let value = m[2].trim();
    if (!value) continue;

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else if (value.startsWith('[') && value.endsWith(']')) {
      value = value
        .slice(1, -1)
        .split(/[,，、]/)
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    }
    meta[key] = value;
  }
  return meta;
}

function asList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function parseDate(raw) {
  const m = String(raw || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

function slugifyFilename(name) {
  return name
    .replace(/\.md$/i, '')
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/* ------------------------------------------------------------------ 解析 */

function parseEntry(file) {
  const abs = path.join(ENTRIES_DIR, file);
  let raw = fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');

  let meta = {};
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (fm) {
    meta = parseFrontmatter(fm[1]);
    raw = raw.slice(fm[0].length);
  }

  let body = raw.replace(/^\s+/, '');

  let title = meta.title ? String(meta.title).trim() : '';
  if (!title) {
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1) {
      title = h1[1].trim();
      body = body.replace(h1[0], '').replace(/^\s+/, '');
    }
  }

  const stem = file.replace(/\.md$/i, '');
  const date = parseDate(meta.date) || parseDate(stem);

  if (!title) {
    title =
      stem
        .replace(/^\d{4}-\d{2}-\d{2}[-_]?/, '')
        .replace(/[-_]+/g, ' ')
        .trim() || '无题';
  }

  const id = slugifyFilename(stem) || slugifyFilename(title) || String(Date.now());

  const plain = toPlainText(body);
  const cjk = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = plain.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round((cjk + words * 1.5) / 400));

  return {
    id,
    file,
    title,
    date: date || '1970-01-01',
    tags: asList(meta.tags || meta.tag),
    mood: meta.mood ? String(meta.mood).trim() : '',
    summary: meta.summary ? String(meta.summary).trim() : '',
    draft: String(meta.draft || '').toLowerCase() === 'true',
    html: render(body),
    text: plain,
    excerpt: (meta.summary ? String(meta.summary) : plain).slice(0, 96),
    words: cjk + words,
    minutes,
  };
}

function loadEntries() {
  if (!fs.existsSync(ENTRIES_DIR)) return [];
  const files = fs
    .readdirSync(ENTRIES_DIR)
    .filter((f) => /\.md$/i.test(f) && !f.startsWith('_') && !f.startsWith('.'));

  const entries = [];
  for (const file of files) {
    const entry = parseEntry(file);
    if (entry.draft) continue;
    entries.push(entry);
  }

  entries.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  });

  return entries;
}

/* ------------------------------------------------------------------ 输出 */

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildFeed(site, entries) {
  const base = (site.url || 'https://example.com').replace(/\/+$/, '');
  const updated = entries.length
    ? new Date(entries[0].date + 'T08:00:00+08:00').toUTCString()
    : new Date().toUTCString();

  const items = entries
    .slice(0, 30)
    .map((entry) => {
      const link = `${base}/#/p/${encodeURIComponent(entry.id)}`;
      const date = new Date(entry.date + 'T08:00:00+08:00').toUTCString();
      return [
        '    <item>',
        `      <title>${xmlEscape(entry.title)}</title>`,
        `      <link>${xmlEscape(link)}</link>`,
        `      <guid isPermaLink="true">${xmlEscape(link)}</guid>`,
        `      <pubDate>${date}</pubDate>`,
        `      <description>${xmlEscape(entry.excerpt)}</description>`,
        `      <content:encoded><![CDATA[${entry.html}]]></content:encoded>`,
        entry.tags.length
          ? entry.tags.map((t) => `      <category>${xmlEscape(t)}</category>`).join('\n')
          : '',
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${xmlEscape(site.title)}</title>
    <link>${xmlEscape(base)}/</link>
    <description>${xmlEscape(site.description || site.subtitle || '')}</description>
    <language>zh-CN</language>
    <lastBuildDate>${updated}</lastBuildDate>
    <atom:link href="${xmlEscape(base)}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function main() {
  const site = readJson(path.join(ROOT, 'site.config.json'), {});
  const entries = loadEntries();

  const tags = new Map();
  for (const entry of entries) {
    for (const tag of entry.tags) tags.set(tag, (tags.get(tag) || 0) + 1);
  }

  const payload = {
    site: {
      title: site.title || '拾光集',
      subtitle: site.subtitle || '',
      description: site.description || '',
      author: site.author || '',
      github: site.github || '',
      footer: site.footer || '',
      url: site.url || '',
    },
    entries: entries.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      tags: e.tags,
      mood: e.mood,
      excerpt: e.excerpt,
      minutes: e.minutes,
      words: e.words,
      html: e.html,
      text: e.text.slice(0, 400),
    })),
    tags: [...tags.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .map(([name, count]) => ({ name, count })),
  };

  rimraf(DIST_DIR);
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const template = fs.readFileSync(path.join(SITE_DIR, 'index.html'), 'utf8');
  const html = template
    .replace(/\{\{TITLE\}\}/g, escapeHtml(payload.site.title))
    .replace(/\{\{SUBTITLE\}\}/g, escapeHtml(payload.site.subtitle))
    .replace(/\{\{DESC\}\}/g, escapeHtml(payload.site.description))
    .replace(/\{\{AUTHOR\}\}/g, escapeHtml(payload.site.author))
    .replace(/\{\{DATA\}\}/g, safeJson(payload));

  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), html);
  fs.writeFileSync(path.join(DIST_DIR, 'feed.xml'), buildFeed(site, entries));
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), 'User-agent: *\nAllow: /\n');

  copyDir(path.join(SITE_DIR, 'assets'), path.join(DIST_DIR, 'assets'));

  const kb = Math.round(fs.statSync(path.join(DIST_DIR, 'index.html')).size / 1024);
  console.log(`✓ 构建完成：${entries.length} 篇感悟 → dist/（index.html ${kb} KB）`);
  if (!site.url) {
    console.log('  · 提示：在 site.config.json 里填上 url，RSS 里的链接才会是绝对地址');
  }
  for (const entry of entries.slice(0, 5)) {
    console.log(`    ${entry.date}  ${entry.title}`);
  }
}

main();
