/*!
 * huatai 购物车页脚本（自有代码，V10 接口）
 * 列表 GET /console/v1/cart；价格 POST /console/v1/product/:id/config_option；
 * 改数量 PUT /console/v1/cart/:pos/qty；删除 DELETE /console/v1/cart/batch；
 * 去结算：sessionStorage.shoppingCartList -> /cart/settlement.htm（V10 原生结算/支付）。
 */
(function () {
  'use strict';

  var API = '/console/v1';
  var root = null;
  var state = { items: [], selected: {}, prefix: '', suffix: '', removing: false };

  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function amount(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    var n = Number(value);
    return String(value).trim() && Number.isFinite(n) && n >= 0 ? n : null;
  }
  function money(n) {
    return n == null ? '--' : esc(state.prefix) + n.toFixed(2) + esc(state.suffix);
  }

  function token() { try { return localStorage.getItem('jwt') || ''; } catch (e) { return ''; } }

  function api(method, path, body) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open(method, API + path, true);
      x.timeout = 20000;
      var t = token();
      if (t) x.setRequestHeader('Authorization', 'Bearer ' + t);
      if (body) x.setRequestHeader('Content-Type', 'application/json');
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        var res = null;
        try { res = JSON.parse(x.responseText); } catch (e) {}
        if (res && typeof res.status !== 'undefined') {
          if (res.status === 200) return resolve(res);
          if (res.status === 401) return reject({ unauthorized: true, msg: res.msg });
          return reject({ msg: res.msg || '请求失败' });
        }
        if (x.status >= 200 && x.status < 300) return resolve(res || {});
        if (x.status === 401) return reject({ unauthorized: true, msg: '请先登录' });
        reject({ msg: 'HTTP ' + x.status });
      };
      x.onerror = function () { reject({ msg: '网络错误' }); };
      x.ontimeout = function () { reject({ msg: '请求超时' }); };
      x.send(body ? JSON.stringify(body) : null);
    });
  }

  function selectedPositions() {
    var arr = [];
    for (var k in state.selected) if (state.selected[k]) arr.push(Number(k));
    return arr.sort(function (a, b) { return a - b; });
  }

  function total() {
    var selected = state.items.filter(function (it) { return state.selected[it.position]; });
    if (selected.some(function (it) { return it.calcItemPrice == null; })) return null;
    return selected.reduce(function (sum, it) { return sum + it.calcItemPrice; }, 0);
  }

  function busy() {
    return state.removing || state.items.some(function (it) { return it.saving; });
  }

  function renderLoading() {
    root.innerHTML = '<div class="htc-skeleton"><i></i><i></i><i></i></div><div class="htc-skeleton" style="margin-top:14px"><i></i><i></i><i></i></div>';
  }

  function renderState(html) { root.innerHTML = '<div class="htc-state">' + html + '</div>'; }

  function renderLogin() {
    renderState('<strong>请先登录后查看购物车</strong><div>购物车与结算需要登录后使用。</div><a class="htc-btn" href="/login.htm">登录</a><a class="htc-btn htc-btn--ghost" href="/regist.htm">注册账号</a>');
  }

  function renderEmpty() {
    renderState('<strong>购物车还是空的</strong><div>先去挑一台合适的云服务器吧。</div><a class="htc-btn" href="/cart/goodsList.htm">去选购</a><a class="htc-btn htc-btn--ghost" href="/products.html">查看产品</a>');
  }

  function previewHtml(item) {
    var pv = (item.info && item.info.preview) || [];
    if (!pv.length) return '';
    return pv.map(function (p) {
      var n = p && p.name ? '<b>' + esc(p.name) + '：</b>' : '';
      var v = p && p.value != null ? esc(p.value) : '';
      return n || v ? '<span>' + n + v + '</span>' : '';
    }).filter(Boolean).join('');
  }

  function card(item) {
    var info = item.info || {};
    var qty = Number(item.qty) || 1;
    var price = amount(info.price);
    var unit = price == null ? null : price / qty;
    var cycle = info.billing_cycle || (item.customfield && item.customfield.billing_cycle) || '';
    var sub = item.calcItemPrice == null
      ? (item.failed ? '<button class="htc-edit" type="button" data-retry="' + item.position + '">计价失败，重试</button>' : '计价中…')
      : money(item.calcItemPrice);
    var checked = state.selected[item.position] ? ' checked' : '';
    var stock = Number(item.stock_control) === 1 ? '<div class="htc-stock">库存：' + esc(item.stock_qty) + '</div>' : '';
    return '<article class="htc-item" data-pos="' + item.position + '">' +
      '<div class="htc-check"><input type="checkbox" data-sel="' + item.position + '"' + checked + ' aria-label="选择"></div>' +
      '<div class="htc-name"><h3>' + esc(item.name || '商品') + '</h3>' +
      (item.description ? '<p class="htc-desc">' + esc(String(item.description).replace(/<[^>]+>/g, '')) + '</p>' : '') +
      '<div class="htc-config">' + previewHtml(item) + '</div>' +
      '<button type="button" class="htc-edit" data-edit="' + item.position + '">编辑配置</button></div>' +
      '<div class="htc-unit"><span class="htc-price">' + money(unit) + '</span>' +
      (cycle ? '<span class="htc-cycle"> / ' + esc(cycle) + '</span>' : '') + '<div class="htc-stock">单价</div></div>' +
      '<div><div class="htc-qty"><button type="button" data-qty="-1" data-pos="' + item.position + '">−</button>' +
      '<input type="number" min="1" step="1" value="' + qty + '" data-qty-input="' + item.position + '">' +
      '<button type="button" data-qty="1" data-pos="' + item.position + '">+</button></div>' + stock + '</div>' +
      '<div class="htc-subtotal">' + sub + '<small>小计</small></div>' +
      '<button type="button" class="htc-del" data-del="' + item.position + '">删除</button>' +
      '</article>';
  }

  function render() {
    var pos = selectedPositions();
    var allChecked = state.items.length && pos.length === state.items.length;
    var html = '<div class="htc-bar">' +
      '<label><input type="checkbox" id="htc-all"' + (allChecked ? ' checked' : '') + '>全选</label>' +
      '<span>已选 <b style="color:#f5405e">' + pos.length + '</b> 件</span>' +
      '<div class="htc-actions"><button type="button" data-act="del-sel">删除选中</button><button type="button" data-act="clear">清空购物车</button></div></div>' +
      '<div class="htc-list">' + state.items.map(card).join('') + '</div>' +
      '<div class="htc-foot"><span>已选 <b style="color:#f5405e">' + pos.length + '</b> 件</span>' +
      '<div class="htc-total-wrap"><span>合计</span><span class="htc-total">' + money(total()) + '</span></div>' +
      '<button type="button" class="htc-settle" data-act="settle"' + (pos.length && total() != null ? '' : ' disabled') + '>去结算</button></div>';
    root.innerHTML = html;
    if (busy()) root.querySelectorAll('[data-act], [data-del], [data-edit]').forEach(function (el) { el.disabled = true; });
    root.querySelectorAll('.htc-item').forEach(function (row) {
      var item = itemAt(Number(row.dataset.pos));
      if (state.removing || item.saving) row.querySelectorAll('input, button').forEach(function (el) { el.disabled = true; });
    });
    bind();
  }

  function bind() {
    root.querySelectorAll('[data-retry]').forEach(function (button) {
      button.addEventListener('click', function () {
        var item = itemAt(Number(button.dataset.retry));
        if (item) calc(item).then(render);
        render();
      });
    });
    var all = $('#htc-all', root);
    if (all) all.addEventListener('change', function () {
      state.selected = {};
      if (all.checked) state.items.forEach(function (it) { state.selected[it.position] = true; });
      render();
    });
    Array.prototype.forEach.call(root.querySelectorAll('input[data-sel]'), function (cb) {
      cb.addEventListener('change', function () {
        state.selected[Number(cb.getAttribute('data-sel'))] = cb.checked;
        render();
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-qty]'), function (b) {
      b.addEventListener('click', function () {
        var pos = Number(b.getAttribute('data-pos'));
        var it = itemAt(pos);
        if (!it) return;
        setQty(pos, Number(it.qty) + Number(b.getAttribute('data-qty')));
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll('input[data-qty-input]'), function (i) {
      i.addEventListener('change', function () {
        var v = parseInt(i.value, 10);
        setQty(Number(i.getAttribute('data-qty-input')), v > 0 ? v : 1);
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function () { remove([Number(b.getAttribute('data-del'))]); });
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-edit]'), function (a) {
      a.addEventListener('click', function () { edit(Number(a.getAttribute('data-edit'))); });
    });
    var delSel = $('[data-act="del-sel"]', root);
    if (delSel) delSel.addEventListener('click', function () {
      var p = selectedPositions();
      if (!p.length) return alert('请先勾选商品');
      remove(p);
    });
    var clear = $('[data-act="clear"]', root);
    if (clear) clear.addEventListener('click', clearCart);
    var settle = $('[data-act="settle"]', root);
    if (settle) settle.addEventListener('click', settleCart);
  }

  function itemAt(pos) { return state.items[pos]; }

  function calc(it) {
    it.failed = false;
    it.calcItemPrice = null;
    var revision = it.revision;
    var params = {
      config_options: Object.assign({}, it.config_options || {}, {
        promo_code: it.customfield && it.customfield.promo_code,
        event_promotion: it.customfield && it.customfield.event_promotion
      }),
      qty: Number(it.qty) || 1
    };
    return api('POST', '/product/' + encodeURIComponent(it.product_id) + '/config_option', params)
      .then(function (r) {
        if (revision !== it.revision) return;
        it.info = (r && r.data) || {};
        it.calcItemPrice = amount(it.info.price_total != null ? it.info.price_total : it.info.price);
        it.failed = it.calcItemPrice == null;
      })
      .catch(function () { if (revision === it.revision) it.failed = true; });
  }

  function load() {
    renderLoading();
    Promise.all([api('GET', '/cart'), api('GET', '/common').catch(function () { return {}; })])
      .then(function (r) {
        var cfg = (r[1] && r[1].data) || {};
        state.prefix = cfg.currency_prefix || '';
        state.suffix = cfg.currency_suffix || '';
        var list = r[0] && r[0].data && r[0].data.list;
        if (!Array.isArray(list)) throw new Error('购物车数据格式错误');
        state.items = list.map(function (it, i) {
          return Object.assign({}, it, { position: i, qty: Number(it.qty) || 1, revision: 0, calcItemPrice: null });
        });
        state.selected = {};
        if (!state.items.length) { renderEmpty(); return; }
        render();
        var items = state.items;
        Promise.all(items.map(calc)).then(function () {
          if (items === state.items) render();
        });
      })
      .catch(function (e) {
        if (e && e.unauthorized) { renderLogin(); return; }
        renderState('<strong>购物车加载失败</strong><div>' + esc(e && e.msg) + '</div><button type="button" class="htc-btn">重新加载</button>');
        root.querySelector('button').addEventListener('click', load);
      });
  }

  function setQty(pos, qty) {
    var it = itemAt(pos);
    if (!it || it.saving || state.removing) return;
    qty = Math.max(1, qty | 0);
    if (Number(it.stock_control) === 1 && qty > Number(it.stock_qty)) qty = Number(it.stock_qty) || 1;
    if (qty === it.qty) return render();
    var previous = it.qty;
    it.revision++;
    it.saving = true;
    it.info = null;
    it.calcItemPrice = null;
    it.failed = false;
    it.qty = qty;
    render();
    api('PUT', '/cart/' + pos + '/qty', { qty: qty })
      .catch(function (e) {
        it.qty = previous;
        alert((e && e.msg) || '修改数量失败');
      })
      .then(function () {
        it.saving = false;
        calc(it).then(function () { if (itemAt(pos) === it) render(); });
        render();
      });
  }

  function remove(positions) {
    if (!positions.length) return;
    if (!confirm('确定删除选中的 ' + positions.length + ' 件商品？')) return;
    deleteItems('/cart/batch', { positions: positions });
  }

  function clearCart() {
    if (!state.items.length) return;
    if (!confirm('确定清空购物车？')) return;
    deleteItems('/cart');
  }

  function deleteItems(path, params) {
    if (busy()) return;
    state.removing = true;
    render();
    api('DELETE', path, params).then(function () {
      state.items = [];
      state.removing = false;
      load();
    }).catch(function (e) {
      state.removing = false;
      render();
      alert((e && e.msg) || '删除失败');
    });
  }

  function edit(pos) {
    var it = itemAt(pos);
    if (!it) return;
    try {
      sessionStorage.setItem('product_information', JSON.stringify({
        config_options: it.config_options || {}, position: it.position, qty: it.qty,
        customfield: it.customfield || {}, self_defined_field: it.self_defined_field || {}
      }));
    } catch (e) {}
    location.href = '/cart/goods.htm?id=' + encodeURIComponent(it.product_id) + '&change=true&name=' + encodeURIComponent(it.name || '');
  }

  function settleCart() {
    if (busy() || total() == null) return;
    var p = selectedPositions();
    if (!p.length) return alert('请先勾选要结算的商品');
    try { sessionStorage.setItem('shoppingCartList', JSON.stringify(p)); }
    catch (e) { return alert('无法保存所选商品，请允许浏览器存储后重试。'); }
    location.href = '/cart/settlement.htm?cart=1';
  }

  function boot() {
    root = document.getElementById('htc-app');
    if (!root) return;
    if (!token()) { renderLogin(); return; }
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
