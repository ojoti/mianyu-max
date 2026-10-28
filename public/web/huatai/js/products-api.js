/*!
 * huatai 主题 - 商品数据模块（对接 V10 控制器公开接口）
 * v1.4.0
 *
 * 数据来源：GET /console/v1/product?page=1&limit=8     商品列表（公开接口，无需登录）
 *           GET /console/v1/common                    公共配置（币种前缀/后缀）
 *
 * 用法：
 *   <script src="/web/huatai/js/products-api.js?v=1.4.0"></script>
 *
 *   // 1) 完整渲染（products.html）：按主题现有 core-product-card 结构渲染
 *   HT_Products.render(document.getElementById('ht-core-products'), { variant: 'core', limit: 8 });
 *
 *   // 2) 只要数据（index.html 的相关产品文字链）
 *   HT_Products.fetch({ limit: 8 }).then(function (res) {
 *     res.list.forEach(function (p) { console.log(p.name, HT_Products.buyUrl(p), HT_Products.formatPrice(p)); });
 *   });
 *
 * 说明：
 *   - 接口字段真实可用：id / name / description / price / cycle / product_group_name_first /
 *     product_group_name_second / module / recommend。没有区域、规格、带宽等字段，因此不编造参数，
 *     卡片只展示接口里真实存在的字段。
 *   - 没有依赖，原生 XHR + Promise；失败时渲染空态（不弹 alert，不白屏）。
 */
(function (global) {
  'use strict';

  var API = '/console/v1/product';
  var COMMON_API = '/console/v1/common';
  var TIMEOUT = 15000;

  var configCache = null;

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

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getConfig() {
    if (!configCache) {
      configCache = req(COMMON_API).then(function (res) {
        return (res && res.data) || {};
      }).catch(function () {
        return {};
      });
    }
    return configCache;
  }

  function currency(cfg) {
    cfg = cfg || {};
    return {
      prefix: cfg.currency_prefix == null || cfg.currency_prefix === '' ? '¥' : String(cfg.currency_prefix),
      suffix: cfg.currency_suffix == null ? '' : String(cfg.currency_suffix)
    };
  }

  function formatPrice(p, cfgOrCur) {
    var cur = cfgOrCur && cfgOrCur.prefix !== undefined ? cfgOrCur : currency(cfgOrCur);
    var price = p && p.price != null && p.price !== '' ? Number(p.price) : null;
    if (price === null || isNaN(price)) return '价格咨询';
    return cur.prefix + price.toFixed(2) + cur.suffix;
  }

  function buyUrl(p) {
    return '/cart/goods.htm?id=' + encodeURIComponent(p && p.id != null ? p.id : '');
  }

  function cycleText(p) {
    if (!p) return '';
    var c = p.cycle ? String(p.cycle) : '';
    return c;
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

    return Promise.all([req(API + qs), getConfig()]).then(function (r) {
      var data = (r[0] && r[0].data) || {};
      var cfg = r[1] || {};
      return {
        list: data.list || [],
        count: data.count || 0,
        currency: currency(cfg),
        config: cfg
      };
    });
  }

  /* ---------------- core 卡片（products.html 的 .core-product-grid 结构） ----------------
   * 主题 site-rich.css 是 scoped 样式，节点必须带 data-v-51ad43f6 才有样式。
   */
  var SV = '0 0 48 48';
  function factItem(text) {
    return '<li data-v-51ad43f6=""><svg viewBox="' + SV + '" fill="none" stroke="currentColor" stroke-width="4">' +
      '<path d="M16 22v-4a8 8 0 1 1 16 0v4M12 22h24v16H12zM20 30h8"/></svg>' + esc(text) + '</li>';
  }

  function coreCard(p, cur) {
    var facts = [];
    if (groupText(p)) facts.push(groupText(p));
    if (cycleText(p)) facts.push('计费周期：' + cycleText(p));
    if (p.module) facts.push('交付方式：' + p.module);

    var factsHtml = facts.length
      ? '<ul data-v-51ad43f6="" class="core-product-facts" aria-label="套餐信息">' + facts.map(factItem).join('') + '</ul>'
      : '';

    var specs = [];
    if (p.product_group_name_first) specs.push(['产品分类', p.product_group_name_first]);
    if (p.product_group_name_second) specs.push(['产品分组', p.product_group_name_second]);
    if (cycleText(p)) specs.push(['计费周期', cycleText(p)]);
    var specsHtml = specs.length
      ? '<dl data-v-51ad43f6="" class="core-product-specs">' + specs.map(function (s) {
          return '<div data-v-51ad43f6=""><dt data-v-51ad43f6="">' + esc(s[0]) + '</dt>' +
            '<dd data-v-51ad43f6="">' + esc(s[1]) + '</dd></div>';
        }).join('') + '</dl>'
      : '';

    var name = p.name || '未命名商品';
    var desc = p.description || '';

    return '<article data-v-51ad43f6="" class="core-product-card" data-product-id="' + esc(p.id) + '">' +
      '<div data-v-51ad43f6="" class="core-product-header">' +
      '<h3 data-v-51ad43f6="">' + esc(name) + '</h3>' +
      (desc ? '<p data-v-51ad43f6="">' + esc(desc) + '</p>' : '') +
      factsHtml +
      '</div>' +
      '<div data-v-51ad43f6="" class="core-product-body">' +
      specsHtml +
      '<div data-v-51ad43f6="" class="core-product-purchase">' +
      '<span data-v-51ad43f6="" class="core-product-price">' +
      '<small data-v-51ad43f6="">' + esc(cur.prefix) + '</small>' +
      '<strong data-v-51ad43f6="">' + (p.price != null && p.price !== '' ? esc(Number(p.price).toFixed(2)) : '--') + '</strong>' +
      (cur.suffix ? '<small data-v-51ad43f6="" class="price-unit">' + esc(cur.suffix) + '</small>' : '') +
      '</span>' +
      '<a data-v-51ad43f6="" href="' + esc(buyUrl(p)) + '" aria-label="立即购买' + esc(name) + '">立即购买</a>' +
      '</div>' +
      '</div>' +
      '</article>';
  }

  function emptyHtml(text, extra) {
    return '<div class="core-product-empty ht-empty">' +
      '<strong>暂无可展示的商品</strong>' +
      '<span>' + esc(text || '后台还没有上架商品，或当前筛选条件下没有商品。') + '</span>' +
      (extra || '<a href="/cart/goodsList.htm">查看全部产品 →</a>') +
      '</div>';
  }

  /* ---------------- 通用渲染 ---------------- */
  function render(container, opts) {
    if (!container) return Promise.resolve(null);
    opts = opts || {};
    var variant = opts.variant || 'core';

    container.innerHTML = '<div class="core-product-empty ht-empty"><strong>正在加载商品…</strong></div>';

    return fetchProducts(opts).then(function (res) {
      var cur = res.currency;
      var list = res.list || [];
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
          return tpl
            .replace(/\{url\}/g, esc(buyUrl(p)))
            .replace(/\{name\}/g, esc(p.name || ''))
            .replace(/\{desc\}/g, esc(p.description || ''))
            .replace(/\{price\}/g, esc(formatPrice(p, cur)))
            .replace(/\{id\}/g, esc(p.id))
            .replace(/\{group\}/g, esc(groupText(p)));
        }).join('');
      }
      if (typeof opts.onRendered === 'function') opts.onRendered(res);
      return res;
    }).catch(function (err) {
      container.innerHTML = emptyHtml('商品数据加载失败（' + (err && err.message ? err.message : '未知错误') + '），请稍后重试。',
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
})(window);
