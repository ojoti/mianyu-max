/*!
 * 会员中心首页（原生主题模板）数据绑定
 * 依赖：clientarea huatai 主题的 asideMenu / topMenu 组件（footer 中加载）
 */
(function () {
  'use strict';

  var API = '/console/v1';
  var prefix = '', suffix = '';
  var HOSTS = [];
  var ACTIVE_TAB = '全部';

  function getJwt() {
    var m = document.cookie.match(/(?:^|;\s*)idcsmart_jwt=([^;]+)/);
    if (m && m[1]) return decodeURIComponent(m[1]);
    try { return localStorage.getItem('jwt') || ''; } catch (e) { return ''; }
  }

  function api(path) {
    return fetch(API + path, {
      headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + getJwt() },
      credentials: 'same-origin'
    }).then(function (r) {
      if (r.status === 401) throw new Error('unauthorized');
      return r.json();
    }).then(function (x) {
      if (!x || (x.status && x.status !== 200)) throw new Error((x && x.msg) || 'api error');
      return x.data || {};
    });
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function text(el, v) { if (el) el.textContent = v; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtDate(t) {
    var n = Number(t);
    if (!t || isNaN(n) || n <= 0) return '-';
    var d = new Date(n * 1000);
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate());
  }
  function money(v) {
    if (v == null || String(v).trim() === '' || !isFinite(Number(v))) return '--';
    return prefix + Number(v).toFixed(2) + suffix;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 账户 ---------- */
  function renderAccount(acc) {
    var name = acc.username || '用户';
    prefix = acc.currency_prefix || '';
    suffix = acc.currency_suffix || '';
    text($('#htUserName'), name);
    text($('#htUserId'), acc.id || '-');
    text($('#htAvatar'), name.charAt(0));
    text($('#htCredit'), money(acc.credit));
  }

  /* ---------- 产品 ---------- */
  var HOST_STATUS = {
    Active: ['已开通', 'ht-tag-green'],
    Suspended: ['已暂停', 'ht-tag-orange'],
    Deleted: ['已删除', 'ht-tag-gray']
  };

  function renderTabs() {
    var box = $('#htTabs');
    if (!box) return;
    var types = ['全部'];
    HOSTS.forEach(function (h) {
      var t = h.type || '通用产品';
      if (types.indexOf(t) === -1) types.push(t);
    });
    box.innerHTML = types.map(function (t) {
      return '<span class="ht-tab' + (t === ACTIVE_TAB ? ' is-active' : '') + '" data-type="' + esc(t) + '">' + esc(t) + '</span>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('.ht-tab'), function (tab) {
      tab.addEventListener('click', function () {
        ACTIVE_TAB = tab.getAttribute('data-type');
        renderTabs();
        renderHosts();
      });
    });
  }

  function renderHosts() {
    var tbody = $('#htHostRows');
    if (!tbody) return;
    var list = HOSTS.filter(function (h) {
      return ACTIVE_TAB === '全部' || (h.type || '通用产品') === ACTIVE_TAB;
    });
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="ht-empty">暂无产品</td></tr>';
      return;
    }
    tbody.innerHTML = list.slice(0, 8).map(function (h) {
      var st = HOST_STATUS[h.status] || [h.status_name || h.status || '状态未知', 'ht-tag-gray'];
      return '<tr>' +
        '<td><a href="/productdetail.htm?id=' + encodeURIComponent(h.id) + '">' + esc(h.product_name || h.name || '产品') + '</a></td>' +
        '<td>' + fmtDate(h.due_time) + '</td>' +
        '<td class="ht-right"><span class="ht-tag ' + st[1] + '">' + esc(st[0]) + '</span></td>' +
        '</tr>';
    }).join('');
  }

  /* ---------- 订单 ---------- */
  var ORDER_STATUS = {
    Paid: ['已付款', 'ht-tag-green'],
    Unpaid: ['未付款', 'ht-tag-orange'],
    Refunded: ['已退款', 'ht-tag-gray'],
    Cancelled: ['已取消', 'ht-tag-gray'],
    Finish: ['已完成', 'ht-tag-green']
  };
  function orderTitle(o) {
    return o.host_name || o.description || (o.product_names && o.product_names[0]) || '订单 #' + o.id;
  }

  function renderOrders(orders) {
    var box = $('#htOrders');
    if (!box) return;
    if (!orders.length) { box.innerHTML = '<div class="ht-empty">暂无订单</div>'; return; }
    box.innerHTML = orders.slice(0, 5).map(function (o) {
      var st = ORDER_STATUS[o.status] || [o.status_name || o.status || '状态未知', 'ht-tag-blue'];
      return '<a class="ht-order-item" href="/orderDetail.htm?id=' + encodeURIComponent(o.id) + '">' +
        '<span class="ht-order-main"><span class="ht-tag ht-tag-blue">' + esc(o.type_name || '订单') + '</span>' +
        '<span class="ht-order-title" title="' + esc(orderTitle(o)) + '">' + esc(orderTitle(o)) + '</span>' +
        '<span class="ht-order-date">' + fmtDate(o.create_time) + '</span></span>' +
        '<span class="ht-order-side"><span class="ht-tag ' + st[1] + '">' + esc(st[0]) + '</span>' +
        '<span class="ht-order-amount">' + esc(money(o.amount)) + '</span></span></a>';
    }).join('');
  }

  /* ---------- 工单 ---------- */
  function renderTickets(list) {
    var box = $('#htTicketList');
    if (!box) return;
    if (!list.length) { box.innerHTML = '<div class="ht-empty">暂无工单</div>'; return; }
    box.innerHTML = list.slice(0, 4).map(function (t) {
      return '<div class="ht-ticket-item">' +
        '<span class="ht-ticket-title" title="' + esc(t.title) + '">' + esc(t.title || '工单 #' + t.id) + '</span>' +
        '<span class="ht-ticket-meta"><span class="ht-tag ht-tag-blue">' + esc(t.status_name || t.status || '状态未知') + '</span>' +
        '<span>' + fmtDate(t.post_time || t.create_time) + '</span></span></div>';
    }).join('');
  }

  /* ---------- 公告 ---------- */
  function renderNotices(list) {
    var box = $('#htNotices');
    if (!box) return;
    if (!list.length) { box.innerHTML = '<div class="ht-empty">暂无公告</div>'; return; }
    box.innerHTML = list.slice(0, 5).map(function (n) {
      return '<a class="ht-notice-item" href="/announce-details.html?id=' + encodeURIComponent(n.id) + '">' +
        '<span class="ht-tag ht-tag-blue">通知</span>' +
        '<span title="' + esc(n.title) + '">' + esc(n.title) + '</span>' +
        '<span class="ht-notice-date">' + fmtDate(n.create_time) + '</span></a>';
    }).join('');
  }

  /* ---------- 数据加载 ---------- */
  function load() {
    var account = api('/account').then(function (d) {
      renderAccount(d.account || {});
    }).catch(function () { text($('#htUserName'), '账户信息暂不可用'); });

    api('/client/host').then(function (d) {
      HOSTS = d.list || [];
      if (d.using_count != null) text($('#htUsing'), d.using_count);
      else if (Number(d.count) === HOSTS.length) {
        text($('#htUsing'), HOSTS.filter(function (h) { return h.status === 'Active'; }).length);
      }
      renderTabs();
      renderHosts();
    }).catch(function () {
      var tbody = $('#htHostRows');
      if (tbody) tbody.innerHTML = '<tr><td colspan="3" class="ht-empty">产品加载失败</td></tr>';
    });

    // 订单可先返回，但金额需要等账户币种确定后再显示。
    Promise.all([account, api('/order?limit=5')]).then(function (results) {
      renderOrders(results[1].list || []);
    }).catch(function () { text($('#htOrders'), '订单加载失败'); });
    api('/order?status=Unpaid&limit=1').then(function (d) {
      if (d.count != null) text($('#htUnpaid'), d.count);
    }).catch(function () { text($('#htUnpaid'), '--'); });

    api('/ticket/statistic').then(function (s) {
      var n = Number(s['1'] || 0) + Number(s['2'] || 0) + Number(s['3'] || 0);
      text($('#htTickets'), n);
    }).catch(function () {});

    api('/ticket?limit=5').then(function (d) { renderTickets(d.list || []); })
      .catch(function () { text($('#htTicketList'), '工单暂不可用'); });

    api('/announcement?limit=5').then(function (d) { renderNotices(d.list || []); })
      .catch(function () { text($('#htNotices'), '公告加载失败'); });
  }

  function bindActions() {
    var refresh = $('#htRefresh');
    if (refresh) refresh.addEventListener('click', function () { window.location.reload(); });
    var account = $('#htAccount');
    if (account) account.addEventListener('click', function () { window.location.href = '/account.htm'; });
  }

  /* ---------- 启动 ---------- */
  function boot() {
    /* 主题约定：组件通过 Vue.prototype.lang 读取语言包 */
    if (window.Vue && window.lang) { Vue.prototype.lang = window.lang; }
    if (window.Vue && typeof asideMenu !== 'undefined' && typeof topMenu !== 'undefined') {
      var opts = {
        el: '.home',
        components: { asideMenu: asideMenu, topMenu: topMenu },
        data: function () {
          return {
            commonData: {},
            menuActiveId: '',
            lang: (typeof lang !== 'undefined' ? lang : {})
          };
        }
      };
      if (typeof mixin !== 'undefined') opts.mixins = [mixin];
      new Vue(opts);
    }
    bindActions();
    load();
  }

  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot);
})();
