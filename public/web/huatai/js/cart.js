/*!
 * huatai 主题 - 购物车（cart.html）
 * v1.4.0
 *
 * 功能全部复用 V10 现有控制器/接口（不自己造逻辑）：
 *   购物车列表   GET    /console/v1/cart
 *   商品价格     POST   /console/v1/product/:id/config_option   { config_options, qty }
 *   改数量       PUT    /console/v1/cart/:position/qty           { qty }
 *   批量删除     DELETE /console/v1/cart/batch                  { positions: [] }
 *   清空购物车   DELETE /console/v1/cart
 *   去结算       → 复用 V10 结算页 /cart/settlement.htm?cart=1
 *   编辑配置     → 复用 V10 配置页 /cart/goods.htm?id=N&change=true
 *
 * 鉴权：Authorization: Bearer <localStorage.jwt>（与 V10 会员中心一致）；401/未登录显示登录引导。
 */
(function () {
  'use strict';

  var API = '/console/v1';
  var TOKEN_KEY = 'jwt';
  var state = {
    items: [],
    selected: {},
    currency: { prefix: '¥', suffix: '' },
    loading: true,
    logged: true,
    error: '',
    timer: null
  };

  var root = null;

  function $(sel, el) { return (el || document).querySelector(sel); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function money(n) {
    n = Number(n);
    if (!isFinite(n)) n = 0;
    return n.toFixed(2);
  }

  function token() {
    try { return window.localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function api(method, url, body) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open(method, API + url, true);
      x.timeout = 20000;
      var t = token();
      if (t) x.setRequestHeader('Authorization', 'Bearer ' + t);
      if (body !== undefined) x.setRequestHeader('Content-Type', 'application/json');

      function done() {
        var res = null;
        try { res = JSON.parse(x.responseText); } catch (e) {}
        if (res && typeof res.status !== 'undefined') {
          if (res.status === 200) { resolve(res); return; }
          if (res.status === 401) { reject({ unauthorized: true, msg: res.msg || '请先登录' }); return; }
          reject({ msg: res.msg || '请求失败', data: res });
          return;
        }
        if (x.status >= 200 && x.status < 300) { resolve(res || {}); return; }
        if (x.status === 401) { reject({ unauthorized: true, msg: '请先登录' }); return; }
        reject({ msg: 'HTTP ' + x.status });
      }

      x.onreadystatechange = function () { if (x.readyState === 4) done(); };
      x.onerror = function () { reject({ msg: '网络错误' }); };
      x.ontimeout = function () { reject({ msg: '请求超时' }); };
      x.send(body !== undefined ? JSON.stringify(body) : null);
    });
  }

  /* ---------------- 渲染：登录 / 空 / 加载 / 失败 ---------------- */
  function renderState(opts) {
    root.innerHTML =
      '<div class="ht-cart-state">' +
      (opts.icon ? '<div class="ht-cart-state-icon">' + opts.icon + '</div>' : '') +
      '<strong>' + esc(opts.title) + '</strong>' +
      '<span>' + esc(opts.desc || '') + '</span>' +
      (opts.actions || '') +
      '</div>';
  }

  function renderLoading() {
    root.innerHTML =
      '<div class="ht-cart-skeleton"><i></i><i></i><i></i></div>' +
      '<div class="ht-cart-skeleton" style="margin-top:14px"><i></i><i></i><i></i></div>';
  }

  function renderLogin() {
    renderState({
      title: '请先登录后查看购物车',
      desc: '购物车与订单需要登录后使用。',
      actions:
        '<div class="ht-cart-state-actions">' +
        '<a class="ht-cart-btn" href="/login.htm">登录</a>' +
        '<a class="ht-cart-btn ht-cart-btn--ghost" href="/regist.htm">注册账号</a>' +
        '</div>'
    });
  }

  function renderEmpty() {
    renderState({
      title: '购物车还是空的',
      desc: '去挑一台合适的云服务器吧。',
      actions:
        '<div class="ht-cart-state-actions">' +
        '<a class="ht-cart-btn" href="/cart/goodsList.htm">去选购</a>' +
        '<a class="ht-cart-btn ht-cart-btn--ghost" href="/products.html">查看产品</a>' +
        '</div>'
    });
  }

  function renderError(msg) {
    renderState({
      title: '购物车加载失败',
      desc: msg || '请稍后重试。',
      actions:
        '<div class="ht-cart-state-actions">' +
        '<button class="ht-cart-btn" type="button" data-act="reload">重新加载</button>' +
        '<a class="ht-cart-btn ht-cart-btn--ghost" href="/cart/goodsList.htm">去选购</a>' +
        '</div>'
    });
  }

  /* ---------------- 渲染：购物车主体 ---------------- */
  function selectedPositions() {
    var arr = [];
    for (var k in state.selected) {
      if (state.selected[k]) arr.push(Number(k));
    }
    return arr.sort(function (a, b) { return a - b; });
  }

  function totalPrice() {
    var sel = state.selected;
    var sum = 0;
    state.items.forEach(function (item) {
      if (sel[item.position]) sum += Number(item.calcItemPrice || 0);
    });
    return sum;
  }

  function previewHtml(item) {
    var preview = (item.info && item.info.preview) || [];
    if (!preview.length) return '';
    return preview.map(function (p) {
      var name = p && p.name ? '<b>' + esc(p.name) + '：</b>' : '';
      var value = p && p.value != null ? esc(p.value) : '';
      if (!name && !value) return '';
      return '<span>' + name + value + '</span>';
    }).filter(Boolean).join('');
  }

  function itemHtml(item) {
    var cur = state.currency;
    var info = item.info || {};
    var qty = Number(item.qty) || 1;
    var unit = info.price ? Number(info.price) / qty : 0;
    var cycle = info.billing_cycle || (item.customfield && item.customfield.billing_cycle) || '';
    var subtotal = Number(item.calcItemPrice || 0);
    var checked = state.selected[item.position] ? ' checked' : '';
    var stock = '';
    if (Number(item.stock_control) === 1) {
      stock = '<div class="ht-cart-stock">库存：' + esc(item.stock_qty) + '</div>';
    }
    return (
      '<article class="ht-cart-item" data-pos="' + item.position + '">' +
      '<div class="ht-cart-check"><input type="checkbox" data-sel="' + item.position + '"' + checked +
      ' aria-label="选择该商品"></div>' +
      '<div class="ht-cart-name">' +
      '<h3>' + esc(item.name || '未命名商品') + '</h3>' +
      (item.description ? '<p class="ht-cart-desc">' + esc(String(item.description).replace(/<[^>]+>/g, '')) + '</p>' : '') +
      '<div class="ht-cart-config">' + previewHtml(item) + '</div>' +
      '<a class="ht-cart-edit" href="javascript:void(0)" data-edit="' + item.position + '">编辑配置</a>' +
      '</div>' +
      '<div class="ht-cart-unit"><span class="ht-cart-price">' + esc(cur.prefix) + money(unit) + '</span>' +
      (cycle ? '<span class="ht-cart-cycle"> / ' + esc(cycle) + '</span>' : '') +
      '<div class="ht-cart-stock" style="color:#8a97ab">单价</div></div>' +
      '<div class="ht-cart-qty-wrap"><div class="ht-qty">' +
      '<button type="button" data-qty="-1" data-pos="' + item.position + '">−</button>' +
      '<input type="number" min="1" step="1" value="' + qty + '" data-qty-input="' + item.position + '">' +
      '<button type="button" data-qty="1" data-pos="' + item.position + '">+</button>' +
      '</div>' + stock + '</div>' +
      '<div class="ht-cart-subtotal">' + esc(cur.prefix) + money(subtotal) + '<small>小计</small></div>' +
      '<button type="button" class="ht-cart-del" data-del="' + item.position + '">删除</button>' +
      '</article>'
    );
  }

  function renderCart() {
    var cur = state.currency;
    var positions = selectedPositions();
    var allChecked = state.items.length > 0 && positions.length === state.items.length;
    var html = '';

    html += '<div class="ht-cart-toolbar">' +
      '<label><input type="checkbox" id="ht-sel-all"' + (allChecked ? ' checked' : '') + '>全选</label>' +
      '<span class="ht-cart-selected">已选 <b>' + positions.length + '</b> 件</span>' +
      '<div class="ht-cart-actions">' +
      '<button type="button" data-act="del-selected">删除选中</button>' +
      '<button type="button" data-act="clear">清空购物车</button>' +
      '</div></div>';

    html += '<div class="ht-cart-list">' + state.items.map(itemHtml).join('') + '</div>';

    html += '<div class="ht-cart-bar">' +
      '<span>已选 <b style="color:#f5405e">' + positions.length + '</b> 件</span>' +
      '<div class="ht-cart-bar-info"><span>合计</span>' +
      '<span class="ht-cart-total"><small>' + esc(cur.prefix) + '</small>' + money(totalPrice()) + '</span>' +
      '</div>' +
      '<button type="button" class="ht-cart-settle" data-act="settle"' +
      (positions.length ? '' : ' disabled') + '>去结算</button>' +
      '</div>';

    root.innerHTML = html;
    bindEvents();
  }

  function bindEvents() {
    var all = $('#ht-sel-all', root);
    if (all) {
      all.addEventListener('change', function () {
        state.selected = {};
        if (all.checked) {
          state.items.forEach(function (it) { state.selected[it.position] = true; });
        }
        renderCart();
      });
    }

    Array.prototype.forEach.call(root.querySelectorAll('input[data-sel]'), function (cb) {
      cb.addEventListener('change', function () {
        var pos = Number(cb.getAttribute('data-sel'));
        state.selected[pos] = cb.checked;
        renderCart();
      });
    });

    Array.prototype.forEach.call(root.querySelectorAll('[data-qty]'), function (btn) {
      btn.addEventListener('click', function () {
        var pos = Number(btn.getAttribute('data-pos'));
        var delta = Number(btn.getAttribute('data-qty'));
        changeQty(pos, delta);
      });
    });

    Array.prototype.forEach.call(root.querySelectorAll('input[data-qty-input]'), function (input) {
      input.addEventListener('change', function () {
        var pos = Number(input.getAttribute('data-qty-input'));
        var v = parseInt(input.value, 10);
        if (!v || v < 1) v = 1;
        setQty(pos, v);
      });
    });

    Array.prototype.forEach.call(root.querySelectorAll('[data-del]'), function (btn) {
      btn.addEventListener('click', function () {
        deletePositions([Number(btn.getAttribute('data-del'))]);
      });
    });

    Array.prototype.forEach.call(root.querySelectorAll('[data-edit]'), function (a) {
      a.addEventListener('click', function () {
        editItem(Number(a.getAttribute('data-edit')));
      });
    });

    var delSel = $('[data-act="del-selected"]', root);
    if (delSel) delSel.addEventListener('click', function () {
      var arr = selectedPositions();
      if (!arr.length) { alert('请先勾选要删除的商品'); return; }
      deletePositions(arr);
    });

    var clear = $('[data-act="clear"]', root);
    if (clear) clear.addEventListener('click', clearCart);

    var settle = $('[data-act="settle"]', root);
    if (settle) settle.addEventListener('click', settleCart);

    var reload = $('[data-act="reload"]', root);
    if (reload) reload.addEventListener('click', load);
  }

  /* ---------------- 数据 ---------------- */
  function fetchCommon() {
    return api('GET', '/common').then(function (res) {
      var cfg = (res && res.data) || {};
      return {
        prefix: cfg.currency_prefix == null || cfg.currency_prefix === '' ? '¥' : String(cfg.currency_prefix),
        suffix: cfg.currency_suffix == null ? '' : String(cfg.currency_suffix)
      };
    }).catch(function () {
      try {
        var c = JSON.parse(localStorage.getItem('common_set_before') || '{}');
        return {
          prefix: c.currency_prefix || '¥',
          suffix: c.currency_suffix || ''
        };
      } catch (e) {
        return { prefix: '¥', suffix: '' };
      }
    });
  }

  function calcPrice(item) {
    var params = {
      config_options: Object.assign({}, item.config_options || {}, {
        promo_code: item.customfield && item.customfield.promo_code,
        event_promotion: item.customfield && item.customfield.event_promotion
      }),
      qty: Number(item.qty) || 1
    };
    return api('POST', '/product/' + encodeURIComponent(item.product_id) + '/config_option', params)
      .then(function (res) {
        item.info = (res && res.data) || {};
        item.preview = item.info.preview || [];
        item.price = Number(item.info.price || 0);
        item.calcItemPrice = Number(item.info.price_total != null ? item.info.price_total : item.info.price || 0);
        return item;
      })
      .catch(function (err) {
        item.info = item.info || {};
        item.calcItemPrice = 0;
        item.calcError = err && err.msg ? err.msg : '价格计算失败';
        return item;
      });
  }

  function load() {
    state.loading = true;
    renderLoading();
    Promise.all([api('GET', '/cart'), fetchCommon()])
      .then(function (res) {
        state.currency = res[1];
        var list = (res[0] && res[0].data && res[0].data.list) || [];
        state.items = list.map(function (item, index) {
          return Object.assign({}, item, {
            position: index,
            qty: Number(item.qty) || 1,
            selected: false
          });
        });
        state.selected = {};
        state.loading = false;
        if (!state.items.length) { renderEmpty(); return; }
        renderCart();
        // 逐个拉取配置价格（V10 购物车页面同样逻辑）
        return Promise.all(state.items.map(calcPrice)).then(function () {
          if (!state.items.length) { renderEmpty(); return; }
          renderCart();
        });
      })
      .catch(function (err) {
        state.loading = false;
        if (err && err.unauthorized) { state.logged = false; renderLogin(); return; }
        renderError(err && err.msg);
      });
  }

  function findItem(pos) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].position === pos) return state.items[i];
    return null;
  }

  function changeQty(pos, delta) {
    var item = findItem(pos);
    if (!item) return;
    setQty(pos, Number(item.qty) + delta);
  }

  function setQty(pos, qty) {
    var item = findItem(pos);
    if (!item) return;
    if (qty < 1) qty = 1;
    if (Number(item.stock_control) === 1 && qty > Number(item.stock_qty)) {
      qty = Number(item.stock_qty) || 1;
    }
    if (qty === Number(item.qty)) return;
    item.qty = qty;
    renderCart();
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(function () {
      api('PUT', '/cart/' + item.position + '/qty', { qty: qty })
        .then(function () { return calcPrice(item); })
        .then(renderCart)
        .catch(function (err) {
          if (err && err.unauthorized) { renderLogin(); return; }
          alert((err && err.msg) || '修改数量失败');
          load();
        });
    }, 400);
  }

  function deletePositions(positions) {
    if (!positions || !positions.length) return;
    if (!confirm('确定删除选中的 ' + positions.length + ' 件商品？')) return;
    api('DELETE', '/cart/batch', { positions: positions })
      .then(function () { load(); })
      .catch(function (err) {
        if (err && err.unauthorized) { renderLogin(); return; }
        alert((err && err.msg) || '删除失败');
      });
  }

  function clearCart() {
    if (!state.items.length) return;
    if (!confirm('确定清空购物车？')) return;
    api('DELETE', '/cart')
      .then(function () { load(); })
      .catch(function (err) {
        if (err && err.unauthorized) { renderLogin(); return; }
        alert((err && err.msg) || '清空失败');
      });
  }

  function editItem(pos) {
    var item = findItem(pos);
    if (!item) return;
    try {
      sessionStorage.setItem('product_information', JSON.stringify({
        config_options: item.config_options || {},
        position: item.position,
        qty: item.qty,
        customfield: item.customfield || {},
        self_defined_field: item.self_defined_field || {}
      }));
    } catch (e) {}
    location.href = '/cart/goods.htm?id=' + encodeURIComponent(item.product_id) +
      '&change=true&name=' + encodeURIComponent(item.name || '');
  }

  function settleCart() {
    var positions = selectedPositions();
    if (!positions.length) { alert('请先勾选要结算的商品'); return; }
    if (!state.logged) { renderLogin(); return; }
    try { sessionStorage.setItem('shoppingCartList', JSON.stringify(positions)); } catch (e) {}
    // 复用 V10 自带结算页（选择读取 sessionStorage.shoppingCartList）
    location.href = '/cart/settlement.htm?cart=1';
  }

  function boot() {
    root = document.getElementById('ht-cart-app');
    if (!root) return;
    load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
