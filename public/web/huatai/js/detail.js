/*!
 * huatai 主题 - 内容详情页渲染（文档/新闻/公告共用）
 *
 * 数据全部来自本站 V10 插件接口，字段以插件控制器/模型为唯一真相：
 *   帮助详情 GET /console/v1/help/:id          -> data.help{id,title,content,keywords,attachment[],create_time,update_time,prev,next}
 *   新闻详情 GET /console/v1/news/:id          -> data.news{...,type,attachment[],prev,next}
 *   公告详情 GET /console/v1/announcement/:id  -> data.announcement{...,type,attachment[],prev,next}
 *
 * 用法：详情页在 </body> 前引入并设置 window.DETAIL_PAGE = 'help' | 'news' | 'announcement'
 *      （可选）window.SITE_NAME = 站点名称，用于 document.title
 */
(function () {
  'use strict';

  var MODE = window.DETAIL_PAGE || 'help';
  var APIBASE = window.ARTICLE_API_BASE || '';
  var SITE = window.SITE_NAME || '';

  var CONF = {
    help: {
      api: '/console/v1/help/',
      list: '/document.html',
      label: '帮助文档',
      failList: '返回文档中心'
    },
    news: {
      api: '/console/v1/news/',
      list: '/news.html',
      label: '新闻动态',
      failList: '返回全部新闻'
    },
    announcement: {
      api: '/console/v1/announcement/',
      list: '/announce.html',
      label: '网站公告',
      failList: '返回公告列表'
    }
  };
  var C = CONF[MODE] || CONF.help;

  function $(sel) { return document.querySelector(sel); }

  function qs(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (e) {
      var m = window.location.search.match(new RegExp('[?&]' + name + '=([^&]*)'));
      return m ? decodeURIComponent(m[1]) : null;
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // 接口时间字段为秒级时间戳整数
  function fmtTime(ts) {
    var n = Number(ts);
    if (!ts || !isFinite(n) || n <= 0) return '';
    var d = new Date(n * 1000);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate());
  }

  function toIso(ts) {
    var n = Number(ts);
    if (!isFinite(n) || n <= 0) return '';
    var d = new Date(n * 1000);
    return isNaN(d.getTime()) ? '' : d.toISOString();
  }

  /* 三个详情接口的 data 键不同：data.help / data.news / data.announcement */
  function pick(res) {
    if (!res || res.status !== 200 || !res.data) return null;
    var d = res.data;
    var item = MODE === 'help' ? d.help : (MODE === 'news' ? d.news : d.announcement);
    // 兼容部分版本包装为 data.list[0]
    if (!item && d.list && d.list[0]) item = d.list[0];
    if (!item || item.id == null) return null;
    return item;
  }

  function pageTitle(item) {
    var t = item.title || '详情';
    return SITE ? (t + ' - ' + SITE) : t;
  }

  function contentHtml(raw) {
    var html = String(raw || '');
    // 后台富文本若带完整 html 文档，抽出 body 内容
    if (/<body[^>]*>/i.test(html)) {
      var m = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      if (m) html = m[1];
    }
    return html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '');
  }

  function attachmentName(url, index) {
    var name = '';
    try {
      var clean = String(url).split('?')[0].split('#')[0];
      name = decodeURIComponent(clean.split('/').pop() || '');
    } catch (e) {}
    return name || ('附件 ' + (index + 1));
  }

  /* 附件：三个详情接口都会返回 attachment 数组（getOssUrl 生成的可访问 URL） */
  function renderAttachments(content, item) {
    var old = document.getElementById('detail-attachments');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var list = [];
    if (Object.prototype.toString.call(item.attachment) === '[object Array]') list = item.attachment;
    else if (typeof item.attachment === 'string' && item.attachment) list = [item.attachment];
    list = list.filter(function (u) { return !!u; });
    if (!content || !list.length) return;

    var wrap = document.createElement('div');
    wrap.className = 'detail-attachments';
    wrap.id = 'detail-attachments';
    wrap.setAttribute('data-v-3ccb56b4', '');
    var html = '<h2 data-v-3ccb56b4>附件下载</h2>';
    list.forEach(function (url, i) {
      html += '<a data-v-3ccb56b4 href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
        '<svg data-v-3ccb56b4 class="arco-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4"><path d="M14 30V8h20v22m-20 0H8v14h32V30h-6M20 30h8v10h-8z"/></svg>' +
        '<span data-v-3ccb56b4>' + esc(attachmentName(url, i)) + '</span></a>';
    });
    wrap.innerHTML = html;
    content.insertAdjacentElement('afterend', wrap);
  }

  /* 上一篇/下一篇：直接使用接口返回的 prev/next，链接保持在本主题详情页内 */
  function renderAdjacent(content, item) {
    var old = document.getElementById('detail-pagination');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var anchor = document.getElementById('detail-attachments') || content;
    if (!anchor) return;

    var prev = item.prev && item.prev.id != null ? item.prev : null;
    var next = item.next && item.next.id != null ? item.next : null;
    if (!prev && !next) return;

    var html = '';
    if (prev) {
      html += '<a data-v-3ccb56b4 class="detail-adjacent" href="' + esc(inferDetailBase()) + '?id=' + encodeURIComponent(prev.id) + '">' +
        '<span data-v-3ccb56b4>上一篇</span><strong data-v-3ccb56b4>' + esc(prev.title || '') + '</strong></a>';
    }
    if (next) {
      html += '<a data-v-3ccb56b4 class="detail-adjacent detail-next" href="' + esc(inferDetailBase()) + '?id=' + encodeURIComponent(next.id) + '">' +
        '<span data-v-3ccb56b4>下一篇</span><strong data-v-3ccb56b4>' + esc(next.title || '') + '</strong></a>';
    }

    var wrap = document.createElement('div');
    wrap.className = 'detail-pagination';
    wrap.id = 'detail-pagination';
    wrap.setAttribute('data-v-3ccb56b4', '');
    wrap.innerHTML = html;
    anchor.insertAdjacentElement('afterend', wrap);
  }

  function inferDetailBase() {
    if (MODE === 'help') return '/document-view.html';
    if (MODE === 'news') return '/news-details.html';
    return '/announce-details.html';
  }

  function renderFooter() {
    var foot = $('#detail-footer');
    if (!foot) return;
    foot.innerHTML =
      '<a data-v-3ccb56b4 class="detail-return" href="' + esc(C.list) + '">← ' + esc(C.failList) + '</a>' +
      '<a data-v-3ccb56b4 class="detail-support" href="/support.html">获取更多帮助 →</a>';
  }

  function render(item) {
    var title = $('#detail-title');
    var time = $('#detail-time');
    var cat = $('#detail-category');
    var content = $('#detail-content');

    document.title = pageTitle(item);
    if (title) title.textContent = item.title || '';
    if (cat) cat.textContent = item.type || C.label;

    var ts = item.update_time || item.create_time;
    if (time) {
      var t = fmtTime(ts);
      time.textContent = t;
      time.setAttribute('datetime', toIso(ts) || '');
    }

    if (content) {
      content.innerHTML = contentHtml(item.content) || '<p>暂无内容</p>';
      renderAttachments(content, item);
      renderAdjacent(content, item);
    }
    renderFooter();
  }

  function clearRendered() {
    var oldA = document.getElementById('detail-attachments');
    if (oldA && oldA.parentNode) oldA.parentNode.removeChild(oldA);
    var oldP = document.getElementById('detail-pagination');
    if (oldP && oldP.parentNode) oldP.parentNode.removeChild(oldP);
  }

  function fail(msg) {
    var t = $('#detail-title');
    if (t) t.textContent = msg || '内容不存在或已删除';
    var cat = $('#detail-category');
    if (cat) cat.textContent = C.label;
    var time = $('#detail-time');
    if (time) { time.textContent = ''; time.setAttribute('datetime', ''); }
    var c = $('#detail-content');
    if (c) {
      c.innerHTML = '<div data-v-3ccb56b4 class="detail-state">' +
        '<svg data-v-3ccb56b4 class="arco-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4"><path d="M24 44c11.046 0 20-8.954 20-20S35.046 4 24 4 4 12.954 4 24s8.954 20 20 20Zm0-28v12m0 8h.02"/></svg>' +
        '<h1 data-v-3ccb56b4>' + esc(msg || '内容不存在或已删除') + '</h1>' +
        '<p data-v-3ccb56b4>该内容可能已被删除或暂未发布，请返回列表查看其他内容。</p>' +
        '<div data-v-3ccb56b4 class="detail-state-actions"><a data-v-3ccb56b4 href="' + esc(C.list) + '">' + esc(C.failList) + '</a></div>' +
        '</div>';
    }
    renderFooter();
  }

  function boot() {
    var id = qs('id');
    if (!id || !/^\d+$/.test(String(id))) { fail(); return; }

    var x = new XMLHttpRequest();
    x.open('GET', APIBASE + C.api + encodeURIComponent(id), true);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(x.responseText); } catch (e) {}
      if (!res) { fail(); return; }
      var item = pick(res);
      if (item) {
        clearRendered();
        render(item);
      } else {
        fail(res.status === 200 ? '内容不存在或已删除' : '内容加载失败');
      }
    };
    x.onerror = function () { fail('网络异常，请稍后重试'); };
    x.send();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
