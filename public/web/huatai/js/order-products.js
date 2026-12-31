(function () {
  'use strict';
  var root = document.querySelector('.ht-catalog');
  if (!root) return;
  var products = window.HT_Products;
  var all = [], currency, page = 0, received = 0;
  var first = '', second = '', selected;
  var state = root.querySelector('#ht-order-state');
  var summary = root.querySelector('.ht-selection');
  var more = root.querySelector('#ht-more');
  var table = root.querySelector('table');
  var rows = table.querySelector('tbody');

  function choose(p) {
    selected = p;
    summary.hidden = !p;
    if (!p) {
      root.querySelector('#ht-configure').removeAttribute('href');
      return;
    }
    root.querySelector('#ht-chosen').textContent = p.name;
    root.querySelector('.ht-price').textContent = products.formatPrice(p, currency);
    root.querySelector('#ht-configure').href = products.buyUrl(p);
  }

  function filters(id, list, key, active, change) {
    var box = root.querySelector(id);
    var names = new Set(list.map(function (p) { return p[key]; }).filter(Boolean));
    box.parentNode.hidden = !names.size;
    box.textContent = '';
    [''].concat(Array.from(names)).forEach(function (name) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = name || '全部';
      button.setAttribute('aria-pressed', String(name === active));
      button.addEventListener('click', function () { change(name); render(); });
      box.appendChild(button);
    });
  }

  function render() {
    filters('#ht-first', all, 'product_group_name_first', first, function (name) {
      first = name;
      second = '';
    });
    var list = all.filter(function (p) { return !first || p.product_group_name_first === first; });
    filters('#ht-second', list, 'product_group_name_second', second, function (name) { second = name; });
    list = list.filter(function (p) { return !second || p.product_group_name_second === second; });
    choose(list.indexOf(selected) < 0 ? list[0] : selected);
    table.hidden = !list.length;
    rows.textContent = '';
    list.forEach(function (p) {
      var row = rows.insertRow();
      var label = document.createElement('label');
      var radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'product';
      radio.value = p.id;
      radio.checked = p === selected;
      radio.addEventListener('change', function () { choose(p); });
      label.appendChild(radio);
      label.appendChild(document.createTextNode(p.name));
      row.insertCell().appendChild(label);
      row.insertCell().textContent = products.groupText(p) || '-';
      row.insertCell().textContent = products.cycleText(p) || '-';
      row.insertCell().textContent = products.formatPrice(p, currency);
      row.addEventListener('click', function (event) {
        if (!label.contains(event.target)) radio.click();
      });
    });
  }

  function load() {
    more.disabled = true;
    state.textContent = '正在加载商品…';
    return products.fetch({ page: page + 1, limit: 100 }).then(function (result) {
      page++;
      currency = result.currency;
      var config = result.config;
      if (config.website_name) {
        root.querySelector('.ht-brand').textContent = config.website_name;
        document.title = '选购产品 - ' + config.website_name;
      }
      received += result.pageSize;
      all = all.concat(result.list);
      more.hidden = !result.pageSize || received >= result.count;
      more.textContent = '加载更多产品';
      state.textContent = all.length ? '' : '暂无可选商品';
      render();
    }).catch(function () {
      state.textContent = '商品加载失败，请稍后重试。';
      more.hidden = false;
      more.textContent = '重新加载';
    }).then(function () { more.disabled = false; });
  }

  more.addEventListener('click', load);
  load();
})();
