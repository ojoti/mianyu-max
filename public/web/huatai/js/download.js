/*!
 * huatai 主题 - 下载中心
 *
 * V10「文件下载」插件（idcsmart_file_download）接口需要登录态：
 *   文件夹  GET /console/v1/file/folder                       -> data.list[{id,name,default,file_num}] + data.count
 *   文件列表 GET /console/v1/file?page=&limit=&keywords=
 *                &addon_idcsmart_file_folder_id=               -> data.list[{id,name,filetype,filesize,create_time,description}] + data.count
 *   文件下载 GET /console/v1/file/:id/download                -> data{url}（本插件返回 JSON 里的对象存储 URL，不是文件流）
 *
 * 鉴权：前台接口从请求头读取 `Authorization: Bearer <localStorage.jwt>`（app/common.php::get_header_jwt）。
 * 未登录时接口返回 401 JSON，本页渲染登录引导。
 * 下载：先带 Authorization 头 XHR 请求下载接口拿到真实文件 URL，再由前端触发下载，绝不直接 <a href> 点未鉴权地址。
 */
(function () {
  'use strict';

  var APIBASE = window.ARTICLE_API_BASE || '';
  var PER_PAGE = 10;

  var state = { folderId: 0, keyword: '', page: 1, total: 0, folders: [], files: [] };
  var pending = false;

  function $(sel) { return document.querySelector(sel); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* localStorage.jwt 是前台登录令牌，请求头格式见 public/web/default/common/common.js */
  function authHeaders() {
    var jwt = '';
    try { jwt = window.localStorage.getItem('jwt') || ''; } catch (e) {}
    return jwt ? { Authorization: 'Bearer ' + jwt } : {};
  }

  function hasLogin() {
    try { return !!window.localStorage.getItem('jwt'); } catch (e) { return false; }
  }

  function fmtTime(ts) {
    var n = Number(ts);
    if (!ts || !isFinite(n) || n <= 0) return '';
    var d = new Date(n * 1000);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function fmtSize(bytes) {
    var n = Number(bytes);
    if (!isFinite(n) || n <= 0) return '';
    if (n >= 1024 * 1024 * 1024) return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return Math.max(1, Math.round(n / 1024)) + ' KB';
  }

  /* ---------- 登录引导（未登录 / 401） ---------- */
  function loginGuide() {
    var list = $('#article-list');
    var empty = $('#article-empty');
    if (empty) empty.style.display = 'none';
    if (list) {
      list.innerHTML =
        '<div data-v-b028ea9e class="article-row" style="cursor:default">' +
        '<h2 data-v-b028ea9e>文件下载需要登录</h2>' +
        '<div data-v-b028ea9e class="article-meta"><span data-v-b028ea9e>远程工具 / 建站面板 / 常用软件等资源，登录后即可查看与下载</span></div>' +
        '<div data-v-b028ea9e class="article-meta" style="margin-top:14px;gap:12px">' +
        '<a data-v-b028ea9e href="/login.htm" style="color:#0057fe">立即登录</a>' +
        '<a data-v-b028ea9e href="/regist.htm" style="color:#66758b">注册账号</a>' +
        '</div></div>';
    }
    var pg = $('#article-pagination');
    if (pg) pg.innerHTML = '';
    var tabs = $('#article-tabs');
    if (tabs) tabs.innerHTML = '';
  }

  /* ---------- 文件夹分类 Tab ---------- */
  function renderTabs() {
    var tabs = $('#article-tabs');
    if (!tabs) return;
    var html = '<button type="button" data-v-b028ea9e class="' + (state.folderId === 0 ? 'active' : '') + '" data-fid="0">全部文件</button>';
    state.folders.forEach(function (f) {
      html += '<button type="button" data-v-b028ea9e class="' + (Number(state.folderId) === Number(f.id) ? 'active' : '') + '" data-fid="' + esc(f.id) + '">' + esc(f.name) + '</button>';
    });
    tabs.innerHTML = html;
    Array.prototype.slice.call(tabs.querySelectorAll('button')).forEach(function (b) {
      b.addEventListener('click', function () {
        state.folderId = Number(b.getAttribute('data-fid')) || 0;
        state.page = 1;
        renderTabs();
        loadFiles();
      });
    });
  }

  /* ---------- 文件行（复用主题 article.css 的 .article-download-row 版式） ---------- */
  function rowHtml(f) {
    if (!f || f.id == null) return '';
    var meta = '';
    var type = f.filetype ? String(f.filetype).toUpperCase() : '';
    if (type) meta += '<span data-v-b028ea9e>' + esc(type) + '</span>';
    var size = fmtSize(f.filesize);
    if (size) meta += '<span data-v-b028ea9e>' + esc(size) + '</span>';
    var t = fmtTime(f.create_time);
    if (t) meta += '<time data-v-b028ea9e datetime="' + esc(new Date(Number(f.create_time) * 1000).toISOString()) + '">' + esc(t) + '</time>';
    var desc = f.description || '';
    return '<button type="button" class="article-download-row" data-id="' + esc(f.id) + '" data-v-b028ea9e>' +
      '<span class="download-file-icon" data-v-b028ea9e>' +
      '<svg class="arco-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4"><path d="M14 4h14l10 10v30H14z"/><path d="M28 4v10h10M24 22v12m-6-6 6 6 6-6"/></svg>' +
      '</span>' +
      '<span class="download-file-body" data-v-b028ea9e>' +
      '<h2 data-v-b028ea9e>' + esc(f.name || '未命名文件') + '</h2>' +
      (desc ? '<span class="download-file-description" data-v-b028ea9e>' + esc(desc) + '</span>' : '') +
      (meta ? '<span class="article-meta" data-v-b028ea9e>' + meta + '</span>' : '') +
      '</span>' +
      '<span class="download-action" data-v-b028ea9e>下载</span>' +
      '</button>';
  }

  function renderList() {
    var box = $('#article-list');
    var empty = $('#article-empty');
    if (!box) return;
    var files = state.files || [];
    box.innerHTML = files.map(rowHtml).join('');
    if (empty) empty.style.display = files.length ? 'none' : '';
    renderPagination();

    Array.prototype.slice.call(box.querySelectorAll('.article-download-row')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        downloadFile(btn);
      });
    });
  }

  /* ---------- 分页 ---------- */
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
    Array.prototype.slice.call(pg.querySelectorAll('.pg-btn')).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var p = Number(b.getAttribute('data-p'));
        if (!p || p < 1 || p > pages || p === state.page) return;
        state.page = p;
        loadFiles();
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      });
    });
  }

  /* ---------- 请求封装（自动带 Authorization） ---------- */
  function request(url, cb) {
    var x = new XMLHttpRequest();
    x.open('GET', url, true);
    var headers = authHeaders();
    for (var k in headers) { if (Object.prototype.hasOwnProperty.call(headers, k)) x.setRequestHeader(k, headers[k]); }
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(x.responseText); } catch (e) {}
      if (!res) res = { status: x.status || 0, msg: '接口异常' };
      if (!res.status) res.status = x.status;
      cb(res);
    };
    x.onerror = function () { cb({ status: 0, msg: '网络异常' }); };
    x.send();
  }

  /* ---------- 文件列表 ---------- */
  function loadFolders() {
    request(APIBASE + '/console/v1/file/folder', function (res) {
      if (res.status === 401) { loginGuide(); return; }
      if (res.status === 200 && res.data) {
        state.folders = res.data.list || [];
        renderTabs();
      }
      loadFiles();
    });
  }

  function loadFiles() {
    var url = APIBASE + '/console/v1/file?page=' + state.page + '&limit=' + PER_PAGE;
    if (state.folderId) url += '&addon_idcsmart_file_folder_id=' + encodeURIComponent(state.folderId);
    if (state.keyword) url += '&keywords=' + encodeURIComponent(state.keyword);

    request(url, function (res) {
      if (res.status === 401) { loginGuide(); return; }
      if (res.status === 200 && res.data) {
        state.files = res.data.list || [];
        state.total = Number(res.data.count) || state.files.length;
        renderList();
      } else {
        state.files = [];
        state.total = 0;
        renderList();
        var empty = $('#article-empty');
        if (empty && res.msg) empty.textContent = res.msg;
      }
    });
  }

  /* ---------- 下载：带鉴权头 XHR → 取真实文件 URL → 触发下载 ---------- */
  function downloadFile(btn) {
    if (pending) return;
    var id = btn.getAttribute('data-id');
    if (!id) return;
    pending = true;
    btn.disabled = true;

    request(APIBASE + '/console/v1/file/' + encodeURIComponent(id) + '/download', function (res) {
      btn.disabled = false;
      pending = false;
      if (res.status === 401) { loginGuide(); return; }
      var url = res && res.data && res.data.url;
      if (res.status === 200 && url) {
        // 插件接口返回的是对象存储文件地址，带 Authorization 的 XHR 已鉴权，此处再触发浏览器下载
        var a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        window.alert((res && res.msg) || '下载失败，请稍后重试');
      }
    });
  }

  /* ---------- 搜索 ---------- */
  function bindSearch() {
    var input = $('#article-search-input');
    var btn = $('#article-search-btn');
    function go() {
      state.keyword = (input && input.value || '').trim();
      state.page = 1;
      loadFiles();
    }
    if (btn) btn.addEventListener('click', go);
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    Array.prototype.slice.call(document.querySelectorAll('.hot-tag')).forEach(function (b) {
      b.addEventListener('click', function () {
        if (input) input.value = b.textContent.trim();
        go();
      });
    });
  }

  function boot() {
    bindSearch();
    if (!hasLogin()) { loginGuide(); return; } // 未登录直接给登录引导，避免无谓 401 请求
    loadFolders();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
