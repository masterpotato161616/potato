'use strict';

/**
 * 一个零依赖的小型 Markdown 渲染器。
 * 只支持写感悟时真正会用到的语法，够用、好读、不会因为依赖升级而坏掉。
 *
 * 支持：标题、段落、粗体、斜体、删除线、高亮 ==text==、行内代码、
 *      围栏代码块、引用、有序/无序/嵌套列表、分割线、表格、链接、图片、裸链接、硬换行。
 */

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESCAPE_MAP[c]);
}

const RE_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const RE_FENCE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/;
const RE_HR = /^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/;
const RE_HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RE_QUOTE = /^ {0,3}>/;
const RE_TABLE_SEP = /^[\s|:-]+$/;

function isBlank(line) {
  return !line || !line.trim();
}

/* ------------------------------------------------------------------ 行内 */

function inline(text) {
  const codes = [];

  // 先抽出行内代码，避免里面的 * _ [ ] 被当成语法
  let s = String(text).replace(/`([^`]+)`/g, (_m, code) => {
    codes.push('<code>' + esc(code) + '</code>');
    return '\u0000' + (codes.length - 1) + '\u0000';
  });

  s = esc(s);

  // 图片
  s = s.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (_m, alt, src) => `<img src="${src}" alt="${alt}" loading="lazy" />`
  );

  // 链接
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, href) => {
    const ext = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}"${ext}>${label}</a>`;
  });

  // 裸链接
  s = s.replace(
    /(^|[\s(])(https?:\/\/[^\s<)"']+)/g,
    (_m, pre, url) =>
      `${pre}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );

  // 强调（顺序很重要：先 ** 再 *）
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])__([^_]+)__(?!\w)/g, '$1<strong>$2</strong>');
  s = s.replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  s = s.replace(/==([^=]+)==/g, '<mark>$1</mark>');

  // 行尾两个空格 = 硬换行
  s = s.replace(/ {2,}\n/g, '<br />\n');

  // 还原行内代码
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, n) => codes[Number(n)]);

  return s;
}

/* ------------------------------------------------------------------ 块级 */

function isBlockStart(line, next) {
  if (RE_FENCE.test(line)) return true;
  if (RE_HEADING.test(line)) return true;
  if (RE_HR.test(line)) return true;
  if (RE_QUOTE.test(line)) return true;
  if (RE_ITEM.test(line)) return true;
  if (next !== undefined && isTableStart(line, next)) return true;
  return false;
}

function isTableStart(line, next) {
  return (
    line.indexOf('|') !== -1 &&
    next !== undefined &&
    RE_TABLE_SEP.test(next) &&
    next.indexOf('-') !== -1 &&
    splitRow(line).length === splitRow(next).length
  );
}

function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function unwrapSingleParagraph(html) {
  const count = (html.match(/<p>/g) || []).length;
  if (count === 1) return html.replace(/<p>([\s\S]*?)<\/p>/, '$1');
  return html;
}

function renderList(lines) {
  const items = [];
  let current = null;
  let baseIndent = null;

  for (const raw of lines) {
    const m = raw.match(RE_ITEM);
    if (m) {
      const indent = m[1].replace(/\t/g, '    ').length;
      if (baseIndent === null) baseIndent = indent;

      if (indent > baseIndent && current) {
        current.sub.push(raw.slice(baseIndent));
        continue;
      }
      if (current) items.push(current);
      current = { ordered: /^\d/.test(m[2]), marker: m[2], text: m[3], sub: [] };
      continue;
    }
    if (!current) continue;
    if (isBlank(raw)) current.sub.push('');
    else current.sub.push(raw.slice(Math.min(baseIndent, raw.length)));
  }
  if (current) items.push(current);

  if (!items.length) return '';

  const ordered = items[0].ordered;
  const start = ordered ? parseInt(items[0].marker, 10) : 1;
  const tag = ordered ? 'ol' : 'ul';
  const open = ordered && start > 1 ? `<ol start="${start}">` : `<${tag}>`;

  let html = open;
  for (const item of items) {
    const body = renderBlocks([item.text].concat(item.sub));
    html += '<li>' + unwrapSingleParagraph(body) + '</li>';
  }
  html += `</${tag}>`;
  return html;
}

function renderTable(lines, startIndex) {
  const head = splitRow(lines[startIndex]);
  const aligns = splitRow(lines[startIndex + 1]).map((cell) => {
    const left = cell.charAt(0) === ':';
    const right = cell.charAt(cell.length - 1) === ':';
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return '';
  });

  let i = startIndex + 2;
  const rows = [];
  while (i < lines.length && !isBlank(lines[i]) && lines[i].indexOf('|') !== -1) {
    rows.push(splitRow(lines[i]));
    i += 1;
  }

  const style = (idx) => (aligns[idx] ? ` style="text-align:${aligns[idx]}"` : '');
  let html = '<div class="table-wrap"><table><thead><tr>';
  head.forEach((cell, idx) => {
    html += `<th${style(idx)}>${inline(cell)}</th>`;
  });
  html += '</tr></thead><tbody>';
  for (const row of rows) {
    html += '<tr>';
    head.forEach((_cell, idx) => {
      html += `<td${style(idx)}>${inline(row[idx] || '')}</td>`;
    });
    html += '</tr>';
  }
  html += '</tbody></table></div>';

  return { html, next: i };
}

function renderBlocks(lines) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (isBlank(line)) {
      i += 1;
      continue;
    }

    // 围栏代码块
    const fence = line.match(RE_FENCE);
    if (fence) {
      const marker = fence[1];
      const lang = fence[2];
      const closeRe = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}\\s*$');
      const buf = [];
      i += 1;
      while (i < lines.length && !closeRe.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const cls = lang ? ` class="language-${esc(lang)}"` : '';
      out.push(`<pre><code${cls}>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }

    // 分割线
    if (RE_HR.test(line)) {
      out.push('<hr />');
      i += 1;
      continue;
    }

    // 标题（正文里的 # 降一级，因为文章标题已经占了 h1）
    const heading = line.match(RE_HEADING);
    if (heading) {
      const level = Math.min(6, heading[1].length + 1);
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    // 表格
    if (i + 1 < lines.length && isTableStart(line, lines[i + 1])) {
      const table = renderTable(lines, i);
      out.push(table.html);
      i = table.next;
      continue;
    }

    // 引用
    if (RE_QUOTE.test(line)) {
      const buf = [];
      while (i < lines.length) {
        if (RE_QUOTE.test(lines[i])) {
          buf.push(lines[i].replace(/^ {0,3}>[ \t]?/, ''));
          i += 1;
        } else if (!isBlank(lines[i])) {
          buf.push(lines[i]);
          i += 1;
        } else {
          break;
        }
      }
      out.push('<blockquote>' + renderBlocks(buf) + '</blockquote>');
      continue;
    }

    // 列表
    if (RE_ITEM.test(line)) {
      const buf = [];
      while (i < lines.length && !isBlank(lines[i])) {
        if (RE_ITEM.test(lines[i]) || /^\s+\S/.test(lines[i])) {
          buf.push(lines[i]);
          i += 1;
        } else {
          break;
        }
      }
      out.push(renderList(buf));
      continue;
    }

    // 段落
    const para = [];
    while (i < lines.length && !isBlank(lines[i]) && !isBlockStart(lines[i], lines[i + 1])) {
      // 只去掉行首缩进，保留行尾的两个空格（那是软回车变硬换行的标记）
      para.push(lines[i].replace(/^[ \t]+/, ''));
      i += 1;
    }
    if (!para.length) {
      // 兜底，防止死循环
      para.push(lines[i].trim());
      i += 1;
    }
    out.push('<p>' + inline(para.join('\n')) + '</p>');
  }

  return out.join('\n');
}

/** 去掉 HTML 注释（代码块里的不算），这样私事备注不会出现在页面上 */
function stripComments(lines) {
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let inComment = false;

  for (const line of lines) {
    if (!inComment) {
      const fence = line.match(RE_FENCE);
      if (fence) {
        if (!inFence) {
          inFence = true;
          fenceChar = fence[1][0];
          out.push(line);
          continue;
        }
        if (fence[1][0] === fenceChar) {
          inFence = false;
          out.push(line);
          continue;
        }
      }
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    if (inComment) {
      const close = line.indexOf('-->');
      if (close === -1) continue;
      inComment = false;
      const rest = line.slice(close + 3);
      if (rest.trim()) out.push(rest);
      continue;
    }

    const open = line.indexOf('<!--');
    if (open === -1) {
      out.push(line);
      continue;
    }

    const close = line.indexOf('-->', open + 4);
    if (close === -1) {
      inComment = true;
      const head = line.slice(0, open);
      if (head.trim()) out.push(head);
      continue;
    }

    out.push(line.slice(0, open) + line.slice(close + 3));
  }

  return out;
}

/* ------------------------------------------------------------------ 出口 */

function render(source) {
  const raw = String(source == null ? '' : source).replace(/\r\n?/g, '\n').split('\n');
  return renderBlocks(stripComments(raw));
}

/** 去掉 Markdown 标记，用来生成摘要 / 字数统计 */
function toPlainText(source) {
  return String(source == null ? '' : source)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '')
    .replace(/^\s{0,3}\d{1,9}[.)]\s+/gm, '')
    .replace(/[*_~=]{1,3}/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { render, toPlainText, escapeHtml: esc };
