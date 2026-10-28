/* qjhl订购页模板：产品类型=第一分组，产品系列=第二分组，隐藏地区；数据来自系统商品 */
(function () {
  'use strict';
  var API = '/console/v1';
  var cur = '¥', all = [], groups1 = [], groups2 = [];
  var state = { first: '', second: '', selected: null };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function priceOf(p) { var n = p && p.price != null && p.price !== '' ? Number(p.price) : null; return n === null || isNaN(n) ? null : n; }
  function sections() { return Array.prototype.slice.call(document.querySelectorAll('.config-row')); }
  function labelOf(sec) { var l = sec.querySelector('.config-label'); return l ? (l.textContent || '').replace(/\s+/g, '') : ''; }

  function filtered() {
    return all.filter(function (p) {
      if (state.first && (p.product_group_name_first || '') !== state.first) return false;
      if (state.second && (p.product_group_name_second || '') !== state.second) return false;
      return true;
    });
  }

  function renderTable() {
    var tbody = document.querySelector('.quick-package-table tbody');
    if (!tbody) return;
    var list = filtered();
    if (!list.length) { tbody.innerHTML = '<tr data-v-f0dbb09a=""><td data-v-f0dbb09a="" colspan="9" style="padding:26px;text-align:center;color:#8a97ab">当前分组下暂无商品</td></tr>'; return; }
    if (!state.selected || !list.some(function (p) { return p.id === state.selected.id; })) state.selected = list[0];
    tbody.innerHTML = list.map(function (p, i) {
      var pr = priceOf(p), sel = state.selected && state.selected.id === p.id;
      return '<tr data-v-f0dbb09a="" data-id="' + esc(p.id) + '" class="' + (sel ? 'active' : '') + '">' +
        '<td data-v-f0dbb09a="" class="quick-radio-cell"><span data-v-f0dbb09a="" class="quick-radio' + (sel ? ' active' : '') + '"></span></td>' +
        '<td data-v-f0dbb09a="">' + esc(p.name || '') + '</td>' +
        '<td data-v-f0dbb09a="">' + esc(p.product_group_name_second || '-') + '</td>' +
        '<td data-v-f0dbb09a="">' + esc(p.cycle || '-') + '</td>' +
        '<td data-v-f0dbb09a="">-</td><td data-v-f0dbb09a="">-</td><td data-v-f0dbb09a="">-</td><td data-v-f0dbb09a="">-</td>' +
        '<td data-v-f0dbb09a="" class="quick-price">' + cur + (pr === null ? '--' : pr.toFixed(2)) + '/' + esc(p.cycle || '月') + '</td></tr>';
    }).join('');
    Array.prototype.forEach.call(tbody.querySelectorAll('tr[data-id]'), function (tr) {
      tr.addEventListener('click', function () {
        Array.prototype.forEach.call(tbody.querySelectorAll('tr'), function (x) { x.classList.remove('active'); var r = x.querySelector('.quick-radio'); if (r) r.classList.remove('active'); });
        tr.classList.add('active');
        var r = tr.querySelector('.quick-radio'); if (r) r.classList.add('active');
        state.selected = all.filter(function (p) { return String(p.id) === tr.getAttribute('data-id'); })[0] || null;
        updateSummary();
      });
    });
    updateSummary();
  }

  function updateSummary() {
    var p = state.selected; if (!p) return;
    var pr = priceOf(p);
    var priceEl = document.querySelector('.summary-price strong');
    if (priceEl) priceEl.textContent = cur + (pr === null ? '--' : pr.toFixed(2));
    var qc = document.querySelector('.quick-current');
    if (qc) { var sp = qc.querySelectorAll('span'); if (sp.length > 1) sp[1].textContent = (p.product_group_name_second || '') + ' · ' + (p.cycle || ''); var st = qc.querySelector('strong'); if (st) st.textContent = p.name || ''; }
    var detail = document.querySelector('.summary-detail');
    if (detail && detail.parentNode) {
      detail.parentNode.innerHTML = [
        ['产品：', p.product_group_name_first || '-'],
        ['实例：', p.name || '-'],
        ['产品分组：', p.product_group_name_second || '-'],
        ['计费周期：', p.cycle || '-']
      ].map(function (m) { return '<span data-v-f0dbb09a="" class="summary-detail"><small data-v-f0dbb09a="">' + esc(m[0]) + '</small><strong data-v-f0dbb09a="">' + esc(m[1]) + '</strong></span>'; }).join('');
    }
    var url = '/cart/goods.htm?id=' + encodeURIComponent(p.id);
    Array.prototype.forEach.call(document.querySelectorAll('.summary-buttons button'), function (b) { b.onclick = function (e) { e.preventDefault(); location.href = url; }; });
  }

  function buildTabs() {
    sections().forEach(function (sec) {
      var label = labelOf(sec) + ' ' + (sec.textContent || '');
      if (label.indexOf('地区') !== -1) { sec.style.display = 'none'; return; }
      if (label.indexOf('产品类型') !== -1) {
        var content = sec.querySelector('.config-content') || sec;
        var html = groups1.map(function (g) {
          return '<button data-v-f0dbb09a="" type="button" class="radio-card' + (state.first === g ? ' active' : '') + '" data-g="' + esc(g) + '"><span data-v-f0dbb09a="" class="radio-card-main">' + esc(g) + '</span></button>';
        }).join('');
        content.innerHTML = '<div data-v-f0dbb09a="" class="radio-grid">' + html + '</div>';
        Array.prototype.forEach.call(content.querySelectorAll('[data-g]'), function (b) {
          b.onclick = function () { state.first = b.getAttribute('data-g'); state.second = ''; buildTabs(); renderTable(); };
        });
      }
      if (label.indexOf('产品系列') !== -1) {
        var c2 = sec.querySelector('.config-content') || sec;
        var list2 = groups2.filter(function (g) { return !state.first || all.some(function (p) { return (p.product_group_name_first || '') === state.first && (p.product_group_name_second || '') === g; }); });
        c2.innerHTML = '<div data-v-f0dbb09a="" class="series-grid">' + list2.map(function (g) {
          return '<button data-v-f0dbb09a="" type="button" class="series-card' + (state.second === g ? ' active' : '') + '" data-g2="' + esc(g) + '"><span data-v-f0dbb09a="">' + esc(g) + '</span></button>';
        }).join('') + '</div>';
        Array.prototype.forEach.call(c2.querySelectorAll('[data-g2]'), function (b) {
          b.onclick = function () { state.second = (state.second === b.getAttribute('data-g2') ? '' : b.getAttribute('data-g2')); buildTabs(); renderTable(); };
        });
      }
    });
  }

  function boot() {
    fetch(API + '/common').then(function (r) { return r.json(); }).then(function (res) { var d = (res && res.data) || {}; cur = d.currency_prefix == null || d.currency_prefix === '' ? '¥' : d.currency_prefix; }).catch(function () {});
    fetch(API + '/product?page=1&limit=100', { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); }).then(function (res) {
      all = (res && res.data && res.data.list) || [];
      all.forEach(function (p) {
        if (p.product_group_name_first && groups1.indexOf(p.product_group_name_first) === -1) groups1.push(p.product_group_name_first);
        if (p.product_group_name_second && groups2.indexOf(p.product_group_name_second) === -1) groups2.push(p.product_group_name_second);
      });
      if (groups1.length) state.first = groups1[0];
      buildTabs(); renderTable();
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();