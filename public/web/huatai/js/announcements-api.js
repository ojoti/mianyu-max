/*!
 * huatai 主题 - 官网公告模块（读取 V10 真实公告）
 * v1.0.0
 *
 * 数据来源：GET /console/v1/announcement?limit=4   公告列表（公开接口，无需登录）
 *           字段：id / title / img / create_time(unix 秒)
 *
 * 用法：首页引入本文件后自动渲染 .news-list 内的 .news-row 列表。
 *       接口失败或无数据时保留页面里的静态兜底内容，不报错、不白屏。
 */
(function (global) {
  'use strict';

  var API = '/console/v1/announcement?limit=4';
  var LIST_LINK = '/news.html';
  var TIMEOUT = 15000;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(unix) {
    var d = new Date(Number(unix) * 1000);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function req(url) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.timeout = TIMEOUT;
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if (x.status >= 200 && x.status < 300) {
          var json;
          try { json = JSON.parse(x.responseText); } catch (e) { reject(new Error('接口返回不是合法 JSON')); return; }
          resolve(json);
        } else {
          reject(new Error('HTTP ' + x.status));
        }
      };
      x.onerror = function () { reject(new Error('网络错误')); };
      x.ontimeout = function () { reject(new Error('请求超时')); };
      x.send();
    });
  }

  function render(list) {
    var box = document.querySelector('.news-list');
    if (!box || !list || !list.length) return;
    var head = box.querySelector('.news-list-head');
    var headHtml = head ? head.outerHTML : '<div class="news-list-head"><strong>最新动态</strong><a href="' + LIST_LINK + '">更多公告</a></div>';
    var rows = list.map(function (item) {
      return '<a href="' + LIST_LINK + '" class="news-row">' +
        '<span class="news-tag">网站公告</span>' +
        '<strong class="news-title">' + esc(item.title) + '</strong>' +
        '<time>' + fmtDate(item.create_time) + '</time>' +
        '</a>';
    }).join('');
    box.innerHTML = headHtml + rows;
  }

  function init() {
    if (!document.querySelector('.news-list')) return;
    req(API).then(function (json) {
      if (json && json.status === 200 && json.data && json.data.list && json.data.list.length) {
        render(json.data.list);
      }
    }).catch(function () { /* 静默保留静态兜底 */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.HT_Announcements = { render: render, init: init };
})(window);
