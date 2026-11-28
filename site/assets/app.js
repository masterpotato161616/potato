(function () {
  'use strict';

  var data = JSON.parse(document.getElementById('site-data').textContent);
  var site = data.site || {};
  var entries = data.entries || [];
  var tags = data.tags || [];

  var app = document.getElementById('app');
  var progress = document.getElementById('progress');
  var state = { q: '', tag: null };

  var byId = Object.create(null);
  entries.forEach(function (e) {
    byId[e.id] = e;
  });

  /* ------------------------------------------------------------ 工具 */

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function parts(iso) {
    var p = String(iso).split('-');
    return { y: p[0], m: Number(p[1] || 1), d: Number(p[2] || 1) };
  }

  function fmtLong(iso) {
    var p = parts(iso);
    return p.y + ' 年 ' + p.m + ' 月 ' + p.d + ' 日';
  }

  function fmtShort(iso) {
    var p = parts(iso);
    return p.m + ' 月 ' + p.d + ' 日';
  }

  function fmtMonth(key) {
    var p = parts(key + '-01');
    return p.y + ' 年 ' + p.m + ' 月';
  }

  function weekday(iso) {
    var p = parts(iso);
    var d = new Date(Number(p.y), p.m - 1, p.d);
    return '星期' + '日一二三四五六'.charAt(d.getDay());
  }

  function dot() {
    return '<span class="dot"></span>';
  }

  /* ------------------------------------------------------------ 标题 / 页脚 */

  function paintChrome() {
    document.title = site.title || '拾光集';

    var stats = document.getElementById('stats');
    if (stats) {
      if (!entries.length) {
        stats.textContent = '';
      } else {
        var totalWords = entries.reduce(function (sum, e) {
          return sum + (e.words || 0);
        }, 0);
        stats.textContent =
          '共 ' +
          entries.length +
          ' 篇' +
          '　·　' +
          totalWords.toLocaleString('zh-CN') +
          ' 字' +
          '　·　最近更新 ' +
          entries[0].date;
      }
    }

    var note = document.getElementById('foot-note');
    if (note) note.textContent = site.footer || '';

    var links = document.getElementById('foot-links');
    if (links) {
      var html = '<a href="./feed.xml">RSS 订阅</a>';
      if (site.github) {
        html +=
          '<a href="' +
          esc(site.github) +
          '" target="_blank" rel="noopener noreferrer">GitHub</a>';
      }
      links.innerHTML = html;
    }
  }

  /* ------------------------------------------------------------ 列表页 */

  function filterEntries() {
    var q = state.q.trim().toLowerCase();
    return entries.filter(function (e) {
      if (state.tag && e.tags.indexOf(state.tag) === -1) return false;
      if (!q) return true;
      var hay = (e.title + ' ' + e.text + ' ' + e.tags.join(' ') + ' ' + e.excerpt).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function entryCard(e) {
    return (
      '<a class="card" href="#/p/' +
      encodeURIComponent(e.id) +
      '">' +
      '<div class="card-meta">' +
      '<time datetime="' + e.date + '">' + fmtShort(e.date) + '</time>' +
      dot() +
      '<span>' + e.minutes + ' 分钟</span>' +
      (e.mood ? '<span class="card-mood">' + esc(e.mood) + '</span>' : '') +
      '</div>' +
      '<h2 class="card-title">' + esc(e.title) + '</h2>' +
      (e.excerpt ? '<p class="card-excerpt">' + esc(e.excerpt) + '</p>' : '') +
      (e.tags.length
        ? '<div class="card-tags">' +
          e.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') +
          '</div>'
        : '') +
      '</a>'
    );
  }

  function resultsHtml() {
    var list = filterEntries();

    if (!list.length) {
      if (!entries.length) {
        return (
          '<div class="empty"><strong>这里还没有文字</strong>' +
          '在 <code>entries/</code> 里新建一个 <code>.md</code> 文件，然后重新构建就好。</div>'
        );
      }
      return '<div class="empty"><strong>没有找到相关内容</strong>换个关键词，或者点「全部」看看。</div>';
    }

    var html = '';
    var currentMonth = '';

    list.forEach(function (e) {
      var key = e.date.slice(0, 7);
      if (key !== currentMonth) {
        if (currentMonth) html += '</div>';
        currentMonth = key;
        var count = list.filter(function (x) { return x.date.slice(0, 7) === key; }).length;
        html +=
          '<h2 class="month-head">' +
          fmtMonth(key) +
          '<span>' + count + ' 篇</span></h2><div class="month-group">';
      }
      html += entryCard(e);
    });

    if (currentMonth) html += '</div>';
    return html;
  }

  function chipsHtml() {
    var html =
      '<button class="chip' + (state.tag ? '' : ' active') + '" data-tag="">全部' +
      '<span class="n">' + entries.length + '</span></button>';

    tags.forEach(function (t) {
      html +=
        '<button class="chip' +
        (state.tag === t.name ? ' active' : '') +
        '" data-tag="' + esc(t.name) + '">' +
        esc(t.name) +
        '<span class="n">' + t.count + '</span></button>';
    });
    return html;
  }

  function showList() {
    document.title = site.title || '拾光集';
    progress.classList.remove('on');

    app.innerHTML =
      '<div class="toolbar">' +
      '<div class="search">' +
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>' +
      '<input id="q" type="search" placeholder="搜索标题、正文或标签…" autocomplete="off" value="' + esc(state.q) + '" />' +
      '</div>' +
      '<div class="tags" id="tag-row">' + chipsHtml() + '</div>' +
      '</div>' +
      '<div id="list">' + resultsHtml() + '</div>';

    app.querySelector('#q').addEventListener('input', function (ev) {
      state.q = ev.target.value;
      app.querySelector('#list').innerHTML = resultsHtml();
    });

    app.querySelector('#tag-row').addEventListener('click', function (ev) {
      var btn = ev.target.closest('.chip');
      if (!btn) return;
      var next = btn.getAttribute('data-tag') || null;
      state.tag = state.tag === next ? null : next;
      app.querySelector('#tag-row').innerHTML = chipsHtml();
      app.querySelector('#list').innerHTML = resultsHtml();
    });
  }

  /* ------------------------------------------------------------ 详情页 */

  function showEntry(id) {
    var entry = byId[id];

    if (!entry) {
      app.innerHTML =
        '<div class="empty"><strong>找不到这篇感悟</strong>' +
        '<a href="#/">回到列表</a></div>';
      return;
    }

    document.title = entry.title + ' · ' + (site.title || '拾光集');

    var index = entries.indexOf(entry);
    var newer = index > 0 ? entries[index - 1] : null;
    var older = index < entries.length - 1 ? entries[index + 1] : null;

    var pager = '';
    if (newer || older) {
      pager = '<nav class="pager">';
      if (newer) {
        pager +=
          '<a href="#/p/' + encodeURIComponent(newer.id) + '">' +
          '<span class="k">← 更新的一篇</span><span class="t">' + esc(newer.title) + '</span></a>';
      }
      if (older) {
        pager +=
          '<a class="next" href="#/p/' + encodeURIComponent(older.id) + '">' +
          '<span class="k">更早的一篇 →</span><span class="t">' + esc(older.title) + '</span></a>';
      }
      pager += '</nav>';
    }

    app.innerHTML =
      '<article>' +
      '<a class="back" href="#/">← 返回列表</a>' +
      '<header class="entry-head">' +
      '<div class="entry-meta">' +
      '<time datetime="' + entry.date + '">' + fmtLong(entry.date) + '　' + weekday(entry.date) + '</time>' +
      dot() +
      '<span>' + entry.minutes + ' 分钟</span>' +
      dot() +
      '<span>' + entry.words + ' 字</span>' +
      (entry.mood ? '<span class="card-mood">' + esc(entry.mood) + '</span>' : '') +
      '</div>' +
      '<h1 class="entry-title">' + esc(entry.title) + '</h1>' +
      (entry.tags.length
        ? '<div class="entry-tags">' +
          entry.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') +
          '</div>'
        : '') +
      '</header>' +
      '<div class="prose">' + entry.html + '</div>' +
      pager +
      '</article>';

    progress.classList.add('on');
    updateProgress();
  }

  /* ------------------------------------------------------------ 进度条 */

  function updateProgress() {
    if (!progress.classList.contains('on')) return;
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progress.style.width = (ratio * 100).toFixed(1) + '%';
  }

  /* ------------------------------------------------------------ 主题 */

  var themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('insights-theme', next);
      } catch (e) {
        /* 忽略 */
      }
    });
  }

  /* ------------------------------------------------------------ 路由 */

  function route() {
    var hash = location.hash || '#/';
    var match = hash.match(/^#\/p\/(.+)$/);

    if (match) {
      var id = match[1];
      try {
        id = decodeURIComponent(id);
      } catch (e) {
        /* 保留原样 */
      }
      showEntry(id);
    } else {
      showList();
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
    updateProgress();
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);

  paintChrome();
  route();
})();
