/*!
 * huatai 主题 - 内容三中心（文档/新闻/公告）列表渲染
 *
 * 数据全部来自本站 V10 插件接口，字段以插件控制器/模型为唯一真相：
 *   帮助文档列表  GET /console/v1/help
 *                 -> data.list[{id,name,helps:[{id,title,search}]}]（无分页参数，前端过滤+分页）
 *   帮助文档详情  GET /console/v1/help/:id              -> data.help
 *   新闻列表      GET /console/v1/news?page=&limit=&addon_idcsmart_news_type_id=&keywords=
 *                 -> data.list[{id,title,img,create_time,update_time}] + data.count
 *   新闻分类      GET /console/v1/news/type             -> data.list[{id,name,news_num}] + data.count
 *   新闻详情      GET /console/v1/news/:id              -> data.news
 *   公告列表      GET /console/v1/announcement?page=&limit=&addon_idcsmart_announcement_type_id=&keywords=
 *                 -> data.list[{id,title,img,create_time}] + data.count
 *   公告分类      GET /console/v1/announcement/type     -> data.list[{id,name,announcement_num}] + data.count
 *   公告详情      GET /console/v1/announcement/:id      -> data.announcement
 *
 * 用法：列表页在 </body> 前引入并设置 window.ARTICLE_PAGE = 'help' | 'news' | 'announcement'
 */
(function () {
  'use strict';

  var MODE = window.ARTICLE_PAGE || 'help';
  // 可选：跨域调试时设 window.ARTICLE_API_BASE = 'https://www.xxx.cn'（V10 API 带 CORS）
  var APIBASE = window.ARTICLE_API_BASE || '';
  var PER_PAGE = 10;

  var CONF = {
    help: {
      list: '/console/v1/help',
      type: '',
      typeKey: '',
      detail: '/document-view.html',
      label: '帮助文档',
      empty: '暂无文档，请在后台「帮助中心」插件添加'
    },
    news: {
      list: '/console/v1/news',
      type: '/console/v1/news/type',
      typeKey: 'addon_idcsmart_news_type_id',
      detail: '/news-details.html',
      label: '新闻动态',
      empty: '暂无新闻'
    },
    announcement: {
      list: '/console/v1/announcement',
      type: '/console/v1/announcement/type',
      typeKey: 'addon_idcsmart_announcement_type_id',
      detail: '/announce-details.html',
      label: '网站公告',
      empty: '暂无公告'
    }
  };
  var C = CONF[MODE] || CONF.help;

  var state = { typeId: 0, keyword: '', page: 1, total: 0, list: [], types: [] };
  var cachedHelp = null; // help 接口一次性返回「分组 + 文章」，缓存复用
  var cachedTypes = null; // 新闻/公告分类只请求一次
  var cachedHot = null; // 热门文章只请求一次

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // 接口时间字段统一为「秒级时间戳」整数（见各插件 model 的 create_time/update_time schema）
  function fmtTime(ts) {
    if (ts == null || ts === '' || ts === 0) return '';
    var n = Number(ts);
    if (!isFinite(n) || n <= 0) return '';
    var d = new Date(n * 1000);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /* ---------- 详情链接（主题内真实页面） ---------- */
  function detailUrl(id) {
    return C.detail + '?id=' + encodeURIComponent(id);
  }

  /* ---------- 分类 Tab ---------- */
  function renderTabs() {
    var nav = $('#article-tabs');
    if (!nav) return;
    var html = '<button type="button" data-v-b028ea9e class="' + (state.typeId === 0 ? 'active' : '') + '" data-id="0">所有分类</button>';
    state.types.forEach(function (t) {
      html += '<button type="button" data-v-b028ea9e class="' + (state.typeId === t.id ? 'active' : '') + '" data-id="' + t.id + '">' + esc(t.name) + '</button>';
    });
    nav.innerHTML = html;
    $$('button', nav).forEach(function (b) {
      b.addEventListener('click', function () {
        state.typeId = Number(b.getAttribute('data-id')) || 0;
        state.page = 1;
        renderTabs();
        load();
      });
    });
  }

  /* ---------- 列表行 ---------- */
  var ICON_CAL = '<svg class="arco-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4"><path d="M7 9h34a1 1 0 0 1 1 1v28a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1Zm3 8h28M15 5v6m18-6v6"/></svg>';
  var ICON_FOLDER = '<svg class="arco-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4"><path d="M8 40h32a1 1 0 0 0 1-1v-9l-4-2-4 2v-9H11v9l-4 2v9a1 1 0 0 0 1 1Zm7-21v-6a9 9 0 0 1 18 0v6m-21 0h24"/></svg>';
  var ICON_EYE = '<svg class="arco-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4"><path d="M24 4c7 4 16 5 16 5v15s-2 12-16 16.027C10 36 8 24 8 24V9s9-1 16-5Z"/></svg>';

  function rowHtml(item) {
    if (!item || item.id == null) return '';
    var meta = '';

    // 分类：help 列表按分组嵌套返回，扁平化时写入 _type_name；新闻/公告前台列表不返回 type
    var cat = item.type || item._type_name || '';
    if (cat) meta += '<span data-v-b028ea9e>' + ICON_FOLDER + ' ' + esc(cat) + '</span>';

    var timeText = fmtTime(item.create_time || item.update_time);
    if (timeText) {
      var iso = '';
      var n = Number(item.create_time || item.update_time);
      if (isFinite(n) && n > 0) iso = new Date(n * 1000).toISOString();
      meta += '<time data-v-b028ea9e datetime="' + esc(iso) + '">' + ICON_CAL + ' ' + esc(timeText) + '</time>';
    }

    // 浏览量：插件列表接口不返回该字段时不要伪造 0
    var views = item.views != null ? item.views : item.read;
    if (views != null && views !== '') meta += '<span data-v-b028ea9e>' + ICON_EYE + ' 浏览量：' + esc(views) + '</span>';

    var top = Number(item.is_top) === 1 || Number(item.istop) === 1;
    return '<a href="' + esc(detailUrl(item.id)) + '" class="article-row" data-v-b028ea9e>' +
      '<h2 data-v-b028ea9e>' + esc(item.title || '无标题') + (top ? '<span data-v-b028ea9e>置顶</span>' : '') + '</h2>' +
      (meta ? '<div class="article-meta" data-v-b028ea9e>' + meta + '</div>' : '') +
      '</a>';
  }

  function renderList() {
    var box = $('#article-list');
    var empty = $('#article-empty');
    if (!box) return;
    var rows = state.list.map(rowHtml).join('');
    box.innerHTML = rows;
    if (empty) {
      empty.textContent = C.empty;
      empty.style.display = state.list.length ? 'none' : '';
    }
    renderPagination();
  }

  /* ---------- 分页（新闻/公告服务端分页，help 前端分页） ---------- */
  function renderPagination() {
    var pg = $('#article-pagination');
    if (!pg) return;
    var pages = Math.max(1, Math.ceil(state.total / PER_PAGE));
    if (pages <= 1) { pg.innerHTML = ''; return; }
    var html = '<button type="button" class="pg-btn" data-p="' + (state.page - 1) + '" ' + (state.page <= 1 ? 'disabled' : '') + '>‹</button>';
    var lastOmit = false;
    for (var i = 1; i <= pages; i++) {
      if (pages > 7 && i > 2 && i < pages - 1 && Math.abs(i - state.page) > 1) {
        if (!lastOmit) { html += '<span class="pg-omit">…</span>'; lastOmit = true; }
        continue;
      }
      lastOmit = false;
      html += '<button type="button" class="pg-btn' + (i === state.page ? ' active' : '') + '" data-p="' + i + '">' + i + '</button>';
    }
    html += '<button type="button" class="pg-btn" data-p="' + (state.page + 1) + '" ' + (state.page >= pages ? 'disabled' : '') + '>›</button>';
    pg.innerHTML = html;
    $$('.pg-btn', pg).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var p = Number(b.getAttribute('data-p'));
        if (!p || p < 1 || p > pages || p === state.page) return;
        state.page = p;
        load();
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      });
    });
  }

  /* ---------- 数据请求 ---------- */
  function ajax(url, cb) {
    var x = new XMLHttpRequest();
    x.open('GET', url, true);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(x.responseText); } catch (e) {}
      if (!res) res = { status: 0, msg: '接口异常' };
      cb(res);
    };
    x.onerror = function () { cb({ status: 0, msg: '网络异常' }); };
    x.send();
  }

  /* ---------- 热门文章 ---------- */
  function renderHot(items) {
    var box = $('#article-hot');
    if (!box) return;
    box.innerHTML = (items || []).map(function (it, i) {
      return '<li data-v-b028ea9e><a data-v-b028ea9e href="' + esc(detailUrl(it.id)) + '"><span data-v-b028ea9e>' + (i + 1) + '</span><strong data-v-b028ea9e>' + esc(it.title || '无标题') + '</strong></a></li>';
    }).join('') || '<li data-v-b028ea9e style="color:#98a3b5">暂无数据</li>';
  }

  function loadHot(list) {
    if (MODE === 'help') {
      // help 接口无分页，直接取当前可见文章前 5 条
      renderHot((list || []).slice(0, 5));
      return;
    }
    if (cachedHot) { renderHot(cachedHot); return; }
    ajax(APIBASE + C.list + '?page=1&limit=5', function (res) {
      cachedHot = (res && res.status === 200 && res.data && res.data.list) ? res.data.list : [];
      renderHot(cachedHot);
    });
  }

  /* ---------- 帮助文档：分组嵌套结构 ---------- */
  function applyHelp(data) {
    var groups = (data && data.list) || [];
    state.types = groups.map(function (g) { return { id: g.id, name: g.name }; });

    var all = [];
    groups.forEach(function (g) {
      if (state.typeId && Number(g.id) !== Number(state.typeId)) return; // 分类过滤按分组 id
      (g.helps || []).forEach(function (h) {
        var item = { id: h.id, title: h.title, search: h.search };
        item._type_name = g.name;
        all.push(item);
      });
    });

    if (state.keyword) {
      var k = state.keyword.toLowerCase();
      all = all.filter(function (it) {
        return String(it.title || '').toLowerCase().indexOf(k) >= 0;
      });
    }

    state.total = all.length;
    state.list = all.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
    renderTabs();
    renderList();
    loadHot(all);
  }

  /* ---------- 新闻/公告：服务端分页 ---------- */
  function loadTypes(done) {
    if (!C.type) { done(); return; }
    if (cachedTypes) { state.types = cachedTypes; renderTabs(); done(); return; }
    ajax(APIBASE + C.type, function (res) {
      cachedTypes = (res && res.status === 200 && res.data && res.data.list ? res.data.list : []).map(function (t) {
        return { id: t.id, name: t.name, num: (t.news_num != null ? t.news_num : t.announcement_num) };
      });
      state.types = cachedTypes;
      renderTabs();
      done();
    });
  }

  function loadList() {
    var url = APIBASE + C.list + '?page=' + state.page + '&limit=' + PER_PAGE;
    if (state.typeId) url += '&' + C.typeKey + '=' + encodeURIComponent(state.typeId);
    if (state.keyword) url += '&keywords=' + encodeURIComponent(state.keyword);
    ajax(url, function (res) {
      if (res && res.status === 200 && res.data) {
        state.list = res.data.list || [];
        state.total = Number(res.data.count) || state.list.length;
      } else {
        state.list = [];
        state.total = 0;
      }
      renderList();
      loadHot(state.list.slice(0, 5));
    });
  }

  function load() {
    if (MODE === 'help') {
      if (cachedHelp) { applyHelp(cachedHelp); return; }
      ajax(APIBASE + C.list, function (res) {
        if (res && res.status === 200 && res.data) {
          cachedHelp = res.data;
          applyHelp(cachedHelp);
        } else {
          state.list = [];
          state.total = 0;
          renderTabs();
          renderList();
          loadHot([]);
        }
      });
    } else {
      loadTypes(loadList);
    }
  }

  /* ---------- 搜索 ---------- */
  function bindSearch() {
    var input = $('#article-search-input');
    var btn = $('#article-search-btn');
    function go() {
      state.keyword = (input && input.value || '').trim();
      state.page = 1;
      load();
    }
    if (btn) btn.addEventListener('click', go);
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    $$('.hot-tag').forEach(function (b) {
      b.addEventListener('click', function () {
        if (input) input.value = b.textContent.trim();
        go();
      });
    });
  }

  function boot() {
    bindSearch();
    load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
