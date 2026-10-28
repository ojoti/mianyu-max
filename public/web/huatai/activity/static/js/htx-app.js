/*!
 * huatai 活动页脚本（自有代码）
 * - 活动商品：从本系统 GET /console/v1/product 取真实数据渲染
 * - 活动标题/描述按命中分组自动生成
 * - CTA 跳转本系统页面（购买/咨询/注册/登录）
 * - iframe 高度上报 + 后台联系方式注入
 */
(function () {
  'use strict';

  var API = '/console/v1';
  var ACT_RE = /活动|特惠|促销|限时|秒杀|专场|优惠/i;
  var state = { currency: '¥', products: [], group: '' };

  function $(sel, root) { return (root || document).querySelector(sel); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function money(n) { n = Number(n); return isFinite(n) ? n.toFixed(2) : '0.00'; }

  function api(path) {
    return fetch(API + path, { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); });
  }

  /* ---------- iframe 高度 ---------- */
  function reportHeight() {
    // 只统计真实内容底部：document.documentElement.scrollHeight 会被 iframe 视口撑大，导致高度反馈环
    var maxBottom = 0;
    var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
    var list = document.body ? document.body.children : [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var tag = (el.tagName || '').toUpperCase();
      if (/^(SCRIPT|LINK|META|STYLE|TEMPLATE|NOSCRIPT|TITLE|BASE)$/.test(tag)) continue;
      var st = window.getComputedStyle(el);
      if (!st || st.display === 'none' || st.position === 'fixed') continue;
      var bottom = el.getBoundingClientRect().bottom + sy;
      if (bottom > maxBottom) maxBottom = bottom;
    }
    var h = Math.ceil(maxBottom + 8);
    try { parent.postMessage({ type: 'ht-activity-height', height: h }, '*'); } catch (e) {}
  }

  /* ---------- 后台配置（电话/邮箱） ---------- */
  function applyConfig(cfg) {
    if (!cfg) return;
    if (cfg.tel) {
      Array.prototype.forEach.call(document.querySelectorAll('a[href^="tel:"]'), function (a) {
        a.setAttribute('href', 'tel:' + String(cfg.tel).replace(/[^0-9+]/g, ''));
      });
    }
  }

  window.addEventListener('message', function (e) {
    var d = e && e.data;
    if (d && typeof d === 'object' && d.type === 'ht-activity-config') applyConfig(d.config);
  });

  /* ---------- CTA 跳转本系统 ---------- */
  var CTA_BUY = /(立即抢购|立即购买|马上抢购|立即选购|立即订购|去支付|提交订单|抢购|立即开通)/;
  var CTA_CONSULT = /(在线咨询|联系客服|立即咨询|咨询|客服|联系顾问)/;
  var CTA_REG = /(立即注册|免费注册|注册账号)/;
  var CTA_LOGIN = /^(登录|控制台|控制台登录)$/;

  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document.body && !/^(A|BUTTON)$/.test(el.tagName)) el = el.parentElement;
    if (!el || el === document.body) return;
    if (el.closest && el.closest('#ht-act-section')) return;
    var txt = (el.textContent || '').replace(/\s+/g, '');
    var url = '';
    if (CTA_BUY.test(txt)) url = '/cart/goodsList.htm';
    else if (CTA_CONSULT.test(txt)) url = '/support.html';
    else if (CTA_REG.test(txt)) url = '/regist.htm';
    else if (CTA_LOGIN.test(txt)) url = '/home.htm';
    if (!url) return;
    e.preventDefault();
    try { top.location.href = url; } catch (err) { location.href = url; }
  }, true);

  /* ---------- 活动商品 ---------- */
  function nameBlob(p) {
    return [p.name, p.description, p.product_group_name_first, p.product_group_name_second].join(' ');
  }

  function pickProducts(list) {
    var hit = list.filter(function (p) { return ACT_RE.test(nameBlob(p)); });
    if (hit.length) return { list: hit, group: (hit[0].product_group_name_first || hit[0].product_group_name_second || '') };
    var rec = list.filter(function (p) { return Number(p.recommend) === 1; });
    if (rec.length) return { list: rec, group: '' };
    return { list: list, group: '' };
  }

  function cardHtml(p) {
    var rows = [
      ['商品分组', p.product_group_name_second || p.product_group_name_first || ''],
      ['计费周期', p.cycle || ''],
      ['交付方式', p.module || '']
    ].filter(function (r) { return r[1]; });

    return '<div class="htx-act-card">' +
      '<div class="htx-act-card-head">' +
      '<p class="htx-act-card-title">' + esc(p.name || '商品') + '</p>' +
      (p.description ? '<p class="htx-act-card-desc">' + esc(String(p.description).replace(/<[^>]+>/g, '')) + '</p>' : '') +
      '</div>' +
      '<div class="htx-act-card-meta">' + rows.map(function (r) {
        return '<div class="htx-act-meta-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
      }).join('') + '</div>' +
      '<div class="htx-act-card-foot">' +
      '<span class="htx-act-badge">活动商品</span>' +
      '<div class="htx-act-price"><small>' + esc(state.currency) + '</small><b>' + money(p.price) + '</b>' +
      (p.cycle ? '<span>/' + esc(p.cycle) + '</span>' : '') + '</div>' +
      '<a class="htx-act-buy" href="/cart/goods.htm?id=' + encodeURIComponent(p.id) + '">立即抢购</a>' +
      '</div>' +
      '</div>';
  }

  function render() {
    var grid = $('#ht-act-grid');
    if (!grid) return;
    if (!state.products.length) {
      grid.innerHTML = '<div class="htx-act-empty">暂无可售商品，<a href="/cart/goodsList.htm">去选购</a> 或 <a href="/support.html">联系客服</a>。</div>';
      return;
    }
    grid.innerHTML = state.products.map(cardHtml).join('');
  }

  function setHead(count) {
    var title = $('#ht-act-title');
    var desc = $('#ht-act-desc');
    if (title) title.textContent = (state.group ? state.group + ' · ' : '') + '活动特惠';
    if (desc) desc.textContent = '共 ' + count + ' 款活动商品，价格与配置以本系统后台为准，最终以下单页为准。';
  }

  function boot() {
    var grid = $('#ht-act-grid');
    if (!grid) return;

    Promise.all([api('/product?page=1&limit=50'), api('/common')])
      .then(function (res) {
        var cfg = (res[1] && res[1].data) || {};
        state.currency = cfg.currency_prefix == null || cfg.currency_prefix === '' ? '¥' : String(cfg.currency_prefix);
        var list = (res[0] && res[0].data && res[0].data.list) || [];
        var picked = pickProducts(list);
        state.products = picked.list;
        state.group = picked.group || '';
        setHead(state.products.length);
        render();
        reportHeight();
      })
      .catch(function () {
        grid.innerHTML = '<div class="htx-act-empty">商品加载失败，请 <a href="/cart/goodsList.htm">进入产品列表</a> 查看。</div>';
        reportHeight();
      });

    window.addEventListener('resize', reportHeight);
    window.addEventListener('load', reportHeight);
    setTimeout(reportHeight, 800);
    setTimeout(reportHeight, 2000);
    setInterval(reportHeight, 3000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
