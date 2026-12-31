// Run with Node.js and jsdom 26: node --test tests/huatai.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');
const read = name => readFileSync(join(__dirname, '../public', name), 'utf8');
const web = name => read('web/huatai/' + name);
const articlePage = mode => web('public/article-list.html').replaceAll('[mode]', mode);
const tick = () => new Promise(resolve => setImmediate(resolve));
const product = { id: 10, name: 'Cloud & <b>one</b>', product_group_name_first: 'A', price: 0 };
const next = { id: 22, name: 'Storage', product_group_name_first: 'B', price: '19.9', recommend: 1 };
const config = { currency_prefix: '$', currency_suffix: ' USD', website_name: 'Demo' };
const ok = data => ({status: 200, data});

function setup(t, html, respond, search = '') {
  const { window } = new JSDOM(html, {runScripts: 'outside-only', url: 'https://theme.test/' + search});
  t.after(() => window.close());
  const calls = [];
  window.matchMedia = () => ({matches: false});
  window.XMLHttpRequest = class {
    open(method, url) { this.url = url; this.method = method; }
    setRequestHeader() {}
    send(body) {
      calls.push(this.url);
      const reply = this.url.endsWith('/common') ? ok(config) : respond(this.url, this.method, body && JSON.parse(body));
      Promise.resolve(reply).then(value => {
        this.status = 200;
        this.response = value;
        this.responseText = JSON.stringify(value);
        this.readyState = 4;
        this.onload?.();
        this.onreadystatechange?.();
      });
    }
  };
  const run = (...scripts) => scripts.forEach(file => window.eval(web('js/' + file + '.js')));
  run('site-api');
  const $ = sel => window.document.querySelector(sel);
  return {window, run, calls, $, all: sel => [...window.document.querySelectorAll(sel)]};
}

test('products: backend fields, currency, missing prices and invalid IDs', async t => {
  const page = setup(t, web('products.html'), () => ok({list: [product, next, null, {id:0, name:'X'}]}));
  page.run('products-api');
  await tick();
  const api = page.window.HT_Products;
  assert.equal(page.all('.core-product-card').length, 2);
  assert.equal(page.$('.core-product-header h3').textContent, product.name);
  assert.equal(page.$('.core-product-header h3 b'), null);
  assert.equal(page.$('.core-product-purchase a').pathname, '/cart/goods.htm');
  assert.equal(page.$('.core-product-purchase a').search, '?id=10');
  assert.equal(page.$('.core-product-price').textContent, '$0.00 USD');
  for (const value of [null, '', ' ', 'bad', Infinity, false]) {
    assert.equal(api.formatPrice({price:value}, config), '价格咨询');
  }
  assert.equal(api.formatPrice(next, {currency_prefix:'',currency_suffix:' EUR'}), '19.90 EUR');
});

test('API errors do not show demo plans; retry and empty results are distinct', async t => {
  let result = {status: 500, data:{list:[product]}};
  const page = setup(t, web('products.html'), () => result);
  page.run('products-api');
  await tick();
  assert.equal(page.$('.core-product-card'), null);
  result = ok({list:[next]});
  page.$('.ht-retry').click();
  await tick();
  assert.equal(page.$('.core-product-price').textContent, '$19.90 USD');
  assert.equal(page.calls.filter(url => url.endsWith('/common')).length, 1);
  result = ok({list:[]});
  await page.window.HT_Products.render(page.$('#ht-core-products'));
  assert.equal(page.$('.core-product-card'), null);
  assert.equal(page.$('.ht-retry'), null);
});

test('activity uses backend recommendations, not every plan', async t => {
  const page = setup(t, web('activities.html').replace(/\{\$data\.activity_group_id[^}]+\}/, ''), () => ok({list:[product,next]}));
  page.run('products-api');
  await tick();
  assert.deepEqual(page.all('[data-product-id]').map(node => node.dataset.productId), ['22']);
});

test('activity checks later pages and honors the group provided by the hook', async t => {
  const html = web('activities.html').replace(/\{\$data\.activity_group_id[^}]+\}/, '');
  const page = setup(t, html, url => ok({list: url.includes('page=1&') ? [product] : [next], count:2}));
  page.run('products-api');
  const group = setup(t, html.replace('data-group=""', 'data-group="5"'), () => ok({list:[product]}));
  group.run('products-api');
  await tick();
  assert.equal(page.$('[data-product-id]').dataset.productId, '22');
  assert.ok(page.$('.ht-activity-more').hidden);
  assert.ok(group.calls.some(url => url.includes('&id=5')));
  assert.equal(group.$('[data-product-id]').dataset.productId, '10');
});

test('catalog loads more pages and selection always matches the chosen group', async t => {
  const page = setup(t, read('cart/template/pc/huatai/goodsList.php'), url =>
    ok({list: url.includes('page=1&') ? [product] : [next], count:2}));
  page.run('products-api', 'order-products');
  await tick();
  assert.equal(page.$('#ht-configure').search, '?id=10');
  page.$('#ht-more').click();
  await tick();
  assert.ok(page.$('#ht-more').hidden);
  page.$('#ht-first button:last-child').click();
  assert.equal(page.$('#ht-chosen').textContent, 'Storage');
  assert.equal(page.$('#ht-configure').search, '?id=22');
  assert.equal(page.$('.ht-price').textContent, '$19.90 USD');
  assert.equal(page.all('tbody tr').length, 1);
});

test('catalog never enables purchase when no data is available', async t => {
  let result = null;
  const page = setup(t, read('cart/template/pc/huatai/goodsList.php'), () => result);
  page.run('products-api', 'order-products');
  await tick();
  assert.match(page.$('#ht-order-state').textContent, /失败/);
  result = ok({list:[]});
  page.$('#ht-more').click();
  await tick();
  assert.ok(page.$('.ht-selection').hidden);
  assert.equal(page.$('#ht-configure').getAttribute('href'), null);
  assert.match(page.$('#ht-order-state').textContent, /暂无/);
});

test('home: shared config request, prices, escaped announcements and detail links', async t => {
  const page = setup(t, web('index.html') + '<aside class="service-dock"></aside>', url =>
    ok({list: url.includes('announcement') ? [{id:21, title:'<b>Info</b>'}] : [product]}));
  page.window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  page.run('products-api', 'announcements-api', 'index');
  await tick();
  assert.equal(page.$('.news-row').getAttribute('href'), '/announce-details.html?id=21');
  assert.equal(page.$('.news-title').textContent, '<b>Info</b>');
  assert.equal(page.$('.news-row time').textContent, '');
  assert.equal(page.$('.experience-related-links a').search, '?id=10');
  assert.equal(page.calls.filter(url => url.endsWith('/common')).length, 1);
  assert.equal(page.$('[data-legacy-why]'), null);
});

test('ticket ID follows the installed add-on; no plugin keeps original href', t => {
  const page = setup(t, '<html id="addons_js"><a href="/home.htm" data-ticket-link>Ticket</a></html>');
  page.run('ht-links');
  assert.equal(page.$('a').pathname, '/home.htm');
  page.$('html').setAttribute('addons_js', JSON.stringify([{name:'idcsmart_ticket', id: 753}]));
  page.run('ht-links');
  assert.equal(page.$('a').pathname, '/plugin/753/ticket.htm');
});

test('native sections: market filters, solution tabs, help groups and search', async t => {
  const market = setup(t, web('market.html'));
  market.run('site-sections');
  market.$('.category-bar button:nth-child(2)').click();
  const shown = market.all('.application-card:not([hidden])');
  assert.ok(shown.length > 0 && shown.length < market.all('.application-card').length);
  assert.equal(market.$('.catalog-caption [aria-live]').textContent, shown.length + ' 个应用方向');
  const solution = setup(t, web('solutions.html'));
  solution.run('site-sections');
  solution.$('#scenario-tab-2').click();
  assert.equal(solution.$('#scenario-panel-0').style.display, 'none');
  assert.equal(solution.$('#scenario-panel-2').style.display, '');
  const help = () => ok({list:[
    {name:'Server', helps:[{id:55, title:'Setup', search:'ssh'}]},
    {name:'Account', helps:[{id:9, title:'Profile'}]}
  ]});
  const support = setup(t, web('support.html'), help);
  support.run('site-sections');
  const docs = setup(t, articlePage('help'), help, '?keywords=ssh');
  docs.run('content-list', 'article');
  await tick();
  support.$('.support-topic-options button:last-child').click();
  assert.equal(support.$('.support-topic-checks a').search, '?id=9');
  assert.equal(docs.all('.article-row').length, 1);
  assert.equal(docs.$('.article-row').search, '?id=55');
});

test('mobile tabs follow the current URL even without installed plugins', t => {
  for (const [url, label] of [['index.html', '首页'], ['products.html#resources', '产品'], ['about.html', '']]) {
    const page = setup(t, web('footer.html'), null, url);
    page.run('ht-links');
    assert.equal(page.$('.mobile-tabbar-item.active[aria-current="page"]')?.textContent || '', label);
  }
});

test('article requests ignore stale results and retry failures without losing filters', async t => {
  let resolveFirst;
  let fail = true;
  const page = setup(t, articlePage('announcement'), url => {
    if (url.endsWith('/type')) return ok({list:[{name:'维护', id:'6'}]});
    if (!url.includes('_type_id=6')) return new Promise(resolve => { resolveFirst = resolve; });
    return fail ? {status: 500} : ok({count: 43, list:[{id: 70, title:'服务维护'}]});
  });
  page.run('content-list', 'article');
  await tick();
  page.$('#article-tabs button:last-child').click();
  await tick();
  fail = false;
  page.$('#article-list button').click();
  await tick();
  resolveFirst(ok({list:[{id: 30, title:'旧内容'}]}));
  await tick();
  assert.equal(page.$('.article-row').getAttribute('href'), '/announce-details.html?id=70');
  assert.equal(page.all('.pg-btn').length, 7);
  assert.equal(page.$('#article-tabs button.active').textContent, '维护');
});

test('detail views use the site name and plugin response; downloads respect login state', async t => {
  const html = web('public/article-detail.html').replaceAll('[mode]', 'announcement');
  const page = setup(t, html, () => ok({announcement:{id: 21, title:'通知',content:'<p>正文</p>'}}), '?id=21');
  page.$('[data-detail]').dataset.siteName = "O'Cloud";
  page.run('detail');
  const downloads = setup(t, articlePage('download'));
  downloads.run('content-list', 'download');
  await tick();
  assert.equal(page.window.document.title, "通知 - O'Cloud");
  assert.equal(page.$('#detail-content').textContent, '正文');
  assert.equal(page.$('.detail-meta').hidden, true);
  assert.equal(downloads.calls.length, 0);
  assert.equal(downloads.$('#article-list a').pathname, '/login.htm');
});

test('V10 Vue mount: plugin HTML is injected into the live root, and failure leaves a retry', async t => {
  for (const success of [true, false]) {
    const page = setup(t, read('cart/template/pc/huatai/goods.php'), null, '?id=10');
    const w = page.window;
    w.eval(read('clientarea/template/pc/huatai/js/common/vue.js'));
    w.eval(read('clientarea/template/pc/huatai/js/common/jquery.mini.js'));
    w.asideMenu = w.topMenu = w.pagination = {};
    w.getOrederConfig = async params => {
      assert.equal(params.id, '10');
      if (!success) throw new Error('offline');
      return {data:ok({content:'<div class="configured">Product 10</div>'})};
    };
    w.eval(read('cart/template/pc/huatai/js/goods.js'));
    await tick();
    await tick();
    assert.equal(page.$('.logo').textContent, 'Demo');
    assert.equal(page.$('.ht-config-state').hidden, success);
    if (success) assert.equal(page.$('.content .configured').textContent, 'Product 10');
    else assert.equal(page.$('[role="alert"] a').pathname, '/cart/goodsList.htm');
  }
});

test('cart: failed quotes do not look free; real zero prices remain valid', async t => {
  let failed = true;
  const page = setup(t, web('cart.html'), url => {
    if (url.endsWith('/cart')) return ok({list:[{product_id:10, qty:1}]});
    return failed ? {status:500} : ok({price:'0', price_total:0});
  });
  page.window.localStorage.setItem('jwt', 'test-only');
  page.run('cart-page');
  await tick();
  page.$('[data-sel]').click();
  assert.equal(page.$('.htc-total').textContent, '--');
  assert.equal(page.$('.htc-settle').disabled, true);
  failed = false;
  page.$('[data-retry]').click();
  await tick();
  assert.equal(page.$('.htc-total').textContent, '$0.00 USD');
  assert.equal(page.$('.htc-settle').disabled, false);
});

test('cart: independent quantity writes and recalculation for adjacent rows', async t => {
  const updates = [];
  const page = setup(t, web('cart.html'), (url, method, body) => {
    if (url.endsWith('/cart')) return ok({list:[{product_id:10, qty:1}, {product_id:22, qty:2}]});
    if (method === 'PUT') { updates.push([url, body.qty]); return ok({}); }
    return ok({price:body.qty * 12, price_total:body.qty * 10});
  });
  page.window.localStorage.setItem('jwt', 'test-only');
  page.run('cart-page');
  await tick();
  page.$('#htc-all').click();
  page.$('[data-qty="1"][data-pos="0"]').click();
  page.$('[data-qty="1"][data-pos="1"]').click();
  assert.equal(page.$('.htc-settle').disabled, true);
  await tick();
  assert.deepEqual(updates, [['/console/v1/cart/0/qty', 2], ['/console/v1/cart/1/qty', 3]]);
  assert.equal(page.$('.htc-total').textContent, '$50.00 USD');
});

test('account currency is applied even if orders arrive first; status is never guessed active', async t => {
  const page = setup(t, read('home/template/pc/huatai/home.php'));
  page.window.fetch = async url => {
    let data = {list:[]};
    if (url.endsWith('/account')) {
      await tick();
      data = {account: {...config, username:'Test', credit:0}};
    } else if (url.endsWith('host')) data = {list:[{id:4,status:'Pending'}], count:1};
    else if (url.includes('status=Unpaid')) data = {count:135};
    else if (url.includes('/order?')) data = {list:[{id:6, amount:'12.30'}]};
    return {status:200, json:async () => ok(data)};
  };
  page.window.eval(read('home/template/pc/huatai/js/home.js'));
  await tick();
  await tick();
  assert.equal(page.$('#htUnpaid').textContent, '135');
  assert.equal(page.$('.ht-order-amount').textContent, '$12.30 USD');
  assert.equal(page.$('#htCredit').textContent, '$0.00 USD');
  assert.equal(page.$('#htHostRows .ht-tag').textContent, 'Pending');
});
