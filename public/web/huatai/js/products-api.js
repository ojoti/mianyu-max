(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function currency(cfg) {
    cfg = cfg || {};
    return {
      prefix: cfg.currency_prefix == null ? '' : String(cfg.currency_prefix),
      suffix: cfg.currency_suffix == null ? '' : String(cfg.currency_suffix)
    };
  }

  function formatPrice(p, cfgOrCur) {
    var cur = cfgOrCur && cfgOrCur.prefix !== undefined ? cfgOrCur : currency(cfgOrCur);
    var raw = p && p.price;
    if ((typeof raw !== 'string' && typeof raw !== 'number') || !String(raw).trim() ||
        !isFinite(Number(raw)) || Number(raw) < 0) return '价格咨询';
    return (cur.prefix || '') + Number(raw).toFixed(2) + (cur.suffix || '');
  }

  function buyUrl(p) {
    return p && /^[1-9]\d*$/.test(p.id) ? '/cart/goods.htm?id=' + encodeURIComponent(p.id) : '/cart/goodsList.htm';
  }

  function cycleText(p) {
    return p && p.cycle ? String(p.cycle) : '';
  }

  function groupText(p) {
    if (!p) return '';
    return p.product_group_name_second || p.product_group_name_first || '';
  }

  function fetchProducts(opts) {
    opts = opts || {};
    var limit = parseInt(opts.limit, 10) > 0 ? parseInt(opts.limit, 10) : 8;
    var page = parseInt(opts.page, 10) > 0 ? parseInt(opts.page, 10) : 1;
    var qs = '?page=' + page + '&limit=' + limit;
    if (opts.groupId) qs += '&id=' + encodeURIComponent(opts.groupId);
    if (opts.productIds && opts.productIds.length) {
      for (var i = 0; i < opts.productIds.length; i++) qs += '&product_ids[]=' + encodeURIComponent(opts.productIds[i]);
    }
    if (opts.keywords) qs += '&keywords=' + encodeURIComponent(opts.keywords);

    return Promise.all([global.HT_API.list('/console/v1/product' + qs), global.HT_API.common()]).then(function (r) {
      var data = r[0];
      var cfg = r[1] || {};
      return {
        list: data.list.filter(function (p) {
          return p && /^[1-9]\d*$/.test(p.id) && typeof p.name === 'string' && p.name.trim();
        }),
        count: Number(data.count) || data.list.length,
        pageSize: data.list.length,
        currency: currency(cfg),
        config: cfg
      };
    });
  }

  function coreCard(p, cur) {
    var specs = [
      ['产品分类', p.product_group_name_first],
      ['产品分组', p.product_group_name_second],
      ['计费周期', cycleText(p)]
    ].filter(function (pair) { return pair[1]; }).map(function (pair) {
      return '<div><dt>' + pair[0] + '</dt><dd>' + esc(pair[1]) + '</dd></div>';
    }).join('');
    return '<article class="core-product-card" data-product-id="' + esc(p.id) + '">' +
      '<div class="core-product-header"><h3>' + esc(p.name) + '</h3>' +
      (p.description ? '<p>' + esc(p.description) + '</p>' : '') + '</div>' +
      '<div class="core-product-body"><dl class="core-product-specs">' + specs + '</dl>' +
      '<div class="core-product-purchase"><span class="core-product-price"><strong>' +
      esc(formatPrice(p, cur)) + '</strong></span>' +
      '<a href="' + buyUrl(p) + '" aria-label="立即购买' + esc(p.name) + '">立即购买</a>' +
      '</div></div></article>';
  }

  function emptyHtml(text, extra) {
    return '<div class="core-product-empty ht-empty">' +
      '<strong>暂无可展示的商品</strong>' +
      '<span>' + esc(text || '当前暂无上架商品。') + '</span>' +
      (extra || '<a href="/cart/goodsList.htm">查看全部产品 →</a>') +
      '</div>';
  }

  // 推荐标记是商品字段，不是独立接口。跳过无推荐的批次，不重复展示已加载的商品。
  function activityProducts(container, groupId) {
    var page = 1;
    var received = 0;
    var seen = new Set();
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'sr-button ht-activity-more';
    container.after(more);
    container.textContent = '';

    async function load() {
      more.disabled = true;
      more.textContent = '正在加载商品…';
      try {
        var hasMore, items;
        do {
          var result = await fetchProducts({groupId: groupId, page: page, limit: 100});
          var before = seen.size;
          items = result.list.filter(function (product) {
            var id = String(product.id);
            if (seen.has(id)) return false;
            seen.add(id);
            return groupId || Number(product.recommend) === 1;
          });
          received += result.pageSize;
          page++;
          hasMore = received < result.count && seen.size > before;
        } while (hasMore && !items.length);
        container.insertAdjacentHTML('beforeend', items.map(function (p) {
          return coreCard(p, result.currency);
        }).join(''));
        if (!container.children.length) container.innerHTML = emptyHtml('暂无推荐商品。');
        more.hidden = !hasMore;
        more.textContent = '加载更多';
      } catch (error) {
        more.textContent = '商品加载失败，重新加载';
      } finally {
        more.disabled = false;
      }
    }
    more.addEventListener('click', load);
    load();
  }

  function render(container, opts) {
    if (!container) return Promise.resolve(null);
    opts = opts || {};
    var variant = opts.variant || 'core';

    container.innerHTML = '<div class="core-product-empty ht-empty"><strong>正在加载商品…</strong></div>';

    return fetchProducts(opts).then(function (res) {
      var cur = res.currency;
      var list = res.list;
      if (!list.length) {
        container.innerHTML = emptyHtml(opts.emptyText, opts.emptyExtra);
        return res;
      }
      if (variant === 'core') {
        container.innerHTML = list.map(function (p) { return coreCard(p, cur); }).join('');
      } else {
        // 通用卡片：调用方可通过 template 提供自己的结构（支持 {url} {name} {desc} {price} {id} {group}）
        var tpl = opts.template || ('<a class="ht-product-card" href="{url}"><strong>{name}</strong>' +
          '<span>{desc}</span><em class="ht-product-price">{price}</em></a>');
        container.innerHTML = list.map(function (p) {
          var fields = { url: buyUrl(p), name: p.name, desc: p.description, price: formatPrice(p, cur), id: p.id, group: groupText(p) };
          return tpl.replace(/\{(url|name|desc|price|id|group)\}/g, function (_, key) { return esc(fields[key]); });
        }).join('');
      }
      if (typeof opts.onRendered === 'function') opts.onRendered(res);
      return res;
    }).catch(function () {
      container.innerHTML = emptyHtml('商品加载失败，请稍后重试。',
        '<button type="button" class="ht-retry">重新加载</button> <a href="/cart/goodsList.htm">查看全部产品 →</a>');
      var btn = container.querySelector('.ht-retry');
      if (btn) btn.addEventListener('click', function () { render(container, opts); });
      return null;
    });
  }

  /* 简单文字链渲染（index.html 相关产品用；调用方也可只用 fetch 自己渲染） */
  function renderLinks(container, opts) {
    if (!container) return Promise.resolve(null);
    opts = opts || {};
    var linkClass = opts.linkClass || '';
    return fetchProducts(opts).then(function (res) {
      var list = res.list || [];
      if (!list.length) return res;
      container.innerHTML = list.map(function (p) {
        return '<a class="' + esc(linkClass) + '" href="' + esc(buyUrl(p)) + '">' +
          '<span>' + esc(p.name || '') + '</span></a>';
      }).join('');
      return res;
    }).catch(function () {
      return null;
    });
  }

  global.HT_Products = {
    fetch: fetchProducts,
    render: render,
    renderLinks: renderLinks,
    buyUrl: buyUrl,
    formatPrice: formatPrice,
    groupText: groupText,
    cycleText: cycleText,
    currency: currency
  };

  var grid = document.getElementById('ht-core-products');
  if (grid) {
    var group = grid.getAttribute('data-group');
    if (grid.hasAttribute('data-activity')) activityProducts(grid, group);
    else render(grid, {groupId: group, limit: 8});
  }

  var boxes = document.querySelectorAll('.experience-related-links');
  if (boxes.length) {
    fetchProducts({limit: boxes.length * 2}).then(function (data) {
      Array.prototype.forEach.call(boxes, function (box, i) {
        var items = data.list.slice(i * 2, i * 2 + 2);
        items.forEach(function (p) {
          var link = document.createElement('a');
          link.href = buyUrl(p);
          link.textContent = p.name;
          link.title = p.name + ' · ' + formatPrice(p, data.currency);
          box.insertBefore(link, box.lastElementChild);
        });
      });
    }).catch(function () { /* 保留模板中的产品目录入口。 */ });
  }
})(window);
