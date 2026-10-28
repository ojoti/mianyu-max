/*!
 * huatai 主题 - 首页交互
 *
 * 设计说明：
 *  1. 全部原生 JS，IIFE 包裹，不依赖 jQuery，避免与 V10 的 common.js 冲突
 *  2. 只用 class 切换驱动，视觉表现全部交给 CSS（CSS 里已定义 is-active / is-current）
 *  3. 不绘制 canvas：原站的 .infrastructure-canvas / .network-map-canvas 默认 opacity:0，
 *     只有加 .is-ready 才显示。这里刻意不加，让纯 CSS 的 fallback（.fallback-island、
 *     mainland-map.svg）自动生效 —— 省掉 1.6MB 的 WebGL 依赖
 *  4. 悬浮坞的三个弹窗原站是 Vue 动态渲染的，静态模板里没有 DOM，这里动态创建
 *  5. 数据来源：hero 有 $data.banner 时由模板输出 data-hero-* 驱动；产品「相关产品」
 *     走 GET /console/v1/product?limit=8（优先 window.HT_Products，页面已引入 products-api.js）；
 *     反馈 / 咨询走 POST /console/v1/feedback、/console/v1/consult；
 *     联系方式读取 public/header.html 注入的 #ht-config（data-tel / data-mail /
 *     data-service-link / data-service-qr），并用 GET /console/v1/common 兜底。
 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ------------------------------------------------------------------
   * 0. V10 接口公共能力：登录 token / 公共配置 / JSON POST
   * ---------------------------------------------------------------- */
  var COMMON = null;          // GET /console/v1/common 的 data
  var commonXhr = null;
  var commonQueue = [];

  function getToken() {
    try { return localStorage.getItem('jwt') || ''; } catch (e) { return ''; }
  }

  function setAuthHeader(xhr) {
    var token = getToken();
    if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  }

  function loadCommon(cb) {
    if (COMMON) { if (cb) cb(COMMON); return; }
    if (cb) commonQueue.push(cb);
    if (commonXhr) return;
    var xhr = new XMLHttpRequest();
    commonXhr = xhr;
    function done() {
      commonXhr = null;
      var queue = commonQueue;
      commonQueue = [];
      queue.forEach(function (fn) { try { fn(COMMON); } catch (e) {} });
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(xhr.responseText); } catch (e) {}
      COMMON = (res && res.data) ? res.data : {};
      done();
    };
    xhr.onerror = function () { COMMON = {}; done(); };
    xhr.open('GET', '/console/v1/common', true);
    xhr.send();
  }

  /* POST JSON，回调 (errMsg, res)；成功时 status === 200 */
  function postJSON(url, payload, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    setAuthHeader(xhr);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(xhr.responseText); } catch (e) {}
      if (!res) { cb('网络异常，请稍后重试'); return; }
      if (res.status === 200) { cb(null, res); return; }
      cb(res.msg || '提交失败，请稍后重试');
    };
    xhr.onerror = function () { cb('网络异常，请稍后重试'); };
    xhr.send(JSON.stringify(payload));
  }

  /* #ht-config：public/header.html 由服务端注入，common 作为兜底 */
  function contactConfig() {
    var el = document.getElementById('ht-config');
    var cfg = {
      tel: el ? (el.getAttribute('data-tel') || '') : '',
      mail: el ? (el.getAttribute('data-mail') || '') : '',
      serviceLink: el ? (el.getAttribute('data-service-link') || '') : '',
      qr: el ? (el.getAttribute('data-service-qr') || '') : ''
    };
    var common = COMMON || {};
    if (!cfg.tel) cfg.tel = common.enterprise_telephone || '';
    if (!cfg.mail) cfg.mail = common.enterprise_mailbox || '';
    if (!cfg.serviceLink) cfg.serviceLink = common.online_customer_service_link || '';
    if (!cfg.qr) cfg.qr = common.enterprise_qrcode || '';
    return cfg;
  }

  /* ------------------------------------------------------------------
   * 1. 移动端菜单
   * ---------------------------------------------------------------- */
  function initMobileMenu() {
    var btn = $('.mobile-menu-button');
    var menu = $('.mobile-menu');
    if (!btn || !menu) return;

    btn.addEventListener('click', function () {
      var open = menu.classList.toggle('is-open');
      btn.classList.toggle('active', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    // 左侧分类切换右侧面板
    var cats = $$('.mobile-menu-category');
    var panels = $$('.mobile-menu-panel');
    cats.forEach(function (cat, i) {
      cat.addEventListener('click', function () {
        cats.forEach(function (c) { c.classList.remove('active'); });
        cat.classList.add('active');
        panels.forEach(function (p, j) {
          p.style.display = (j === i) ? '' : 'none';
        });
      });
    });
    if (panels.length > 1) {
      panels.forEach(function (p, j) { p.style.display = j === 0 ? '' : 'none'; });
    }
  }

  /* ------------------------------------------------------------------
   * 1.5 Hero 轮播：tab 切换文案 + 背景图/视频 + 自动播放
   *     有 $data.banner 时：图片/标题/链接来自模板输出的 banner 数据
   *     无 banner 时：沿用主题内置 5 张静态轮播文案（链接均为本站白名单页面）
   * ---------------------------------------------------------------- */
  var HERO_SLIDES = [
    { title: '降本增效', eyebrow: '轻量上云', headline: '降本增效 · 敏捷开服',
      summary: '围绕中小业务、开发测试和官网部署，提供可快速交付的云服务器组合，让资源上线更轻、更快。',
      primaryText: '查看活动', primaryPath: '/activities.html',
      secondaryText: '选购云服务器', secondaryPath: '/cart/goodsList.htm' },
    { title: 'SCDN 加速', eyebrow: 'SCDN · 内容分发网络', headline: 'SCDN · 加速与防护同行',
      summary: '面向中国大陆业务，将内容分发与 URL 级 DC 防护结合，统一管理加速域名、流量用量和服务套餐。',
      primaryText: '选购 SCDN 套餐', primaryPath: '/products.html',
      secondaryText: 'SCDN 控制中心', secondaryPath: '/home.htm' },
    { title: '高效计算', eyebrow: '企业计算', headline: '高效计算 · 快速建站',
      summary: '覆盖云服务器、物理服务器和安全能力，适配企业门户、业务系统、跨境访问等常见场景。',
      primaryText: '查看方案', primaryPath: '/solutions.html',
      secondaryText: '立即选购', secondaryPath: '/cart/goodsList.htm' },
    { title: '云端智造', eyebrow: '开云不难', headline: '云端智造 · 未来可期',
      summary: '用弹性计算和智能运维统一承载企业业务，降低上云门槛，让每个团队都能稳定、快速地构建应用。',
      primaryText: '立即体验', primaryPath: '/products.html',
      secondaryText: '查看方案', secondaryPath: '/solutions.html' },
    { title: '安全运维', eyebrow: '安全托管', headline: '安全运维 · 稳定可靠',
      summary: '围绕服务器托管、访问控制和运维响应，提供从基础资源到持续服务的完整保障。',
      primaryText: '了解托管', primaryPath: '/products.html',
      secondaryText: '提交工单', secondaryPath: '/support.html' }
  ];

  function initHeroCarousel() {
    var section = $('.hero-section');
    if (!section) return;
    var tabs = $$('.hero-tab', section);
    var videos = $$('.hero-bg-video', section);
    var images = $$('.hero-bg-image', section);
    var copy = $('.hero-copy', section);
    if (!tabs.length || !copy) return;

    var eyebrow = $('.eyebrow', copy);
    var h1 = $('h1', copy);
    var desc = $('.hero-description', copy);
    var cta = $('.hero-cta', copy);
    var ctaText = cta ? cta.firstChild : null; // 文本节点 "查看活动 "
    var mobileIndex = $('.hero-mobile-index', section);
    var DURATION = 8000;
    var timer = null;
    var current = 0;

    // banner 模式：模板在 .hero-bg-image 上输出 data-hero-title/-url/-desc
    var bannerMode = !!(images.length && images[0].hasAttribute('data-hero-title'));
    // 后台 banner 链接可能不带前导 /，归一化后再用，避免相对路径跳错目录
    function normUrl(u) {
      u = String(u || '');
      if (!u) return '/products.html';
      if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.charAt(0) === '/') return u;
      return '/' + u;
    }
    var slides = bannerMode ? images.map(function (img) {
      return {
        title: img.getAttribute('data-hero-title') || '',
        eyebrow: eyebrow ? eyebrow.textContent.trim() : '',
        headline: img.getAttribute('data-hero-title') || '',
        summary: img.getAttribute('data-hero-desc') || (desc ? desc.textContent.trim() : ''),
        primaryText: '了解详情',
        primaryPath: normUrl(img.getAttribute('data-hero-url') || '/products.html')
      };
    }) : HERO_SLIDES;

    var total = tabs.length;

    var videoOK = window.matchMedia('(min-width:821px)').matches &&
                  !(navigator.connection && navigator.connection.saveData);

    function playVideo(i) {
      videos.forEach(function (v, j) {
        var on = (j === i) && videoOK && v.getAttribute('data-src');
        v.classList.toggle('active', !!on);
        if (on) {
          if (!v.getAttribute('src')) v.setAttribute('src', v.getAttribute('data-src'));
          var p = v.play();
          if (p && p.catch) p.catch(function () {});
        } else {
          v.pause();
        }
      });
      images.forEach(function (img, j) {
        img.classList.toggle('active', j === i);
      });
    }

    function activate(i, user) {
      current = ((i % total) + total) % total;
      tabs.forEach(function (t, j) {
        var on = j === current;
        t.classList.toggle('active', on);
        t.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      // 进度条只存在于 active tab（同原站 v-if）：移动元素以重跑 CSS 动画
      var prog = $('.hero-tab-progress', section);
      var track = $('.hero-tab-track', tabs[current]);
      if (prog && track && prog.parentNode !== track) track.appendChild(prog);
      var d = slides[current];
      if (d) {
        if (!bannerMode && eyebrow && d.eyebrow) eyebrow.textContent = d.eyebrow;
        if (h1) h1.textContent = d.headline || d.title || '';
        if (desc) desc.textContent = d.summary || '';
        if (cta) {
          cta.setAttribute('href', d.primaryPath || '/products.html');
          if (ctaText && ctaText.nodeType === 3) ctaText.nodeValue = (d.primaryText || '了解详情') + ' ';
        }
        section.style.setProperty('--hero-active-index', current);
      }
      if (mobileIndex) mobileIndex.textContent = pad2(current + 1) + ' / ' + pad2(total);
      playVideo(current);
      restart(user);
    }

    function restart(user) {
      if (timer) { clearInterval(timer); timer = null; }
      // 用户点击后 16s 再恢复自动轮播，避免刚点完就被跳走
      timer = setInterval(function () { activate(current + 1); }, user ? 16000 : DURATION);
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { activate(i, true); });
    });
    var prev = $('.hero-arrow-left', section);
    var next = $('.hero-arrow-right', section);
    if (prev) prev.addEventListener('click', function () { activate(current - 1, true); });
    if (next) next.addEventListener('click', function () { activate(current + 1, true); });

    // 暂停/播放轮播（.is-hero-paused 样式原站 CSS 已带）
    var playback = $('.hero-playback', section);
    var paused = false;
    if (playback) {
      playback.addEventListener('click', function () {
        paused = !paused;
        section.classList.toggle('is-hero-paused', paused);
        playback.setAttribute('aria-pressed', paused ? 'true' : 'false');
        playback.setAttribute('aria-label', paused ? '播放轮播' : '暂停轮播');
        if (paused) {
          if (timer) { clearInterval(timer); timer = null; }
          videos.forEach(function (v) { v.pause(); });
        } else {
          playVideo(current);
          restart();
        }
      });
    }

    activate(0);
  }

  /* ------------------------------------------------------------------
   * 1.6 产品体验 4 Tab 的「相关产品」：GET /console/v1/product?limit=8
   *     每个 Tab 取 2 个商品（8 个商品正好分完），保留最后一条非商品栏目链接；
   *     接口为空 / 失败时保留模板里的静态链接（不出现空白）
   * ---------------------------------------------------------------- */
  var PRODUCTS_PER_TAB = 2;

  function productBuyUrl(p) {
    if (window.HT_Products && typeof window.HT_Products.buyUrl === 'function') {
      return window.HT_Products.buyUrl(p);
    }
    return '/cart/goods.htm?id=' + encodeURIComponent(p.id);
  }

  function productPriceText(p, currency) {
    if (window.HT_Products && typeof window.HT_Products.formatPrice === 'function') {
      return window.HT_Products.formatPrice(p);
    }
    var prefix = (currency && currency.prefix) || '¥';
    return prefix + (p.price || '');
  }

  function initProductLinks() {
    var boxes = $$('.experience-related-links');
    if (!boxes.length) return;

    function apply(data) {
      // products-api.js 的 fetch 会顺带返回 /console/v1/common 配置，直接复用给反馈/咨询
      if (!COMMON && data && data.config) COMMON = data.config;
      var list = (data && data.list) ? data.list : [];
      if (!list.length) return; // 空数据：保留静态回退
      var currency = data.currency || null;
      boxes.forEach(function (box, i) {
        var anchors = $$('a', box);
        if (!anchors.length) return;
        var items = list.slice(i * PRODUCTS_PER_TAB, i * PRODUCTS_PER_TAB + PRODUCTS_PER_TAB);
        if (!items.length) return;
        var sample = anchors[0];
        var arrow = sample.querySelector('svg');
        var frag = document.createDocumentFragment();
        items.forEach(function (p) {
          var a = document.createElement('a');
          a.className = sample.className;
          a.href = productBuyUrl(p);
          a.title = p.name +
            (p.description ? ' · ' + p.description : '') +
            (p.price ? ' · ' + productPriceText(p, currency) : '');
          a.setAttribute('aria-label', '了解 ' + p.name);
          a.innerHTML = escapeHtml(p.name) + (arrow ? ' ' + arrow.outerHTML : '');
          frag.appendChild(a);
        });
        // 保留原最后一条栏目链接（如企业建站套餐 / 技术支持，非商品）
        if (anchors.length > PRODUCTS_PER_TAB) frag.appendChild(anchors[anchors.length - 1]);
        box.innerHTML = '';
        box.appendChild(frag);
      });
    }

    if (window.HT_Products && typeof window.HT_Products.fetch === 'function') {
      window.HT_Products.fetch({ limit: 8 }).then(apply).catch(function () {});
      return;
    }
    // 兜底：products-api.js 未加载时自行请求（同一接口，返回结构一致）
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/console/v1/product?page=1&limit=8', true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(xhr.responseText); } catch (e) {}
      if (res && res.status === 200 && res.data) apply(res.data);
    };
    xhr.send();
  }

  /* ------------------------------------------------------------------
   * 2. 场景卡展开（手风琴）
   * ---------------------------------------------------------------- */
  function initScenarioCards() {
    $$('.scenario-card-trigger').forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var card = trigger.closest('.scenario-card');
        if (!card) return;
        var wasActive = card.classList.contains('is-active');
        $$('.scenario-card').forEach(function (c) { c.classList.remove('is-active'); });
        if (!wasActive) card.classList.add('is-active');
      });
    });
    // PC 端鼠标悬停即展开（与原站一致）；触屏设备仍用点击
    if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.scenario-card').forEach(function (card) {
        card.addEventListener('mouseenter', function () {
          $$('.scenario-card').forEach(function (c) { c.classList.remove('is-active'); });
          card.classList.add('is-active');
        });
      });
    }
  }

  /* ------------------------------------------------------------------
   * 3. 产品体验 4Tab
   *    tab: .experience-tab  (aria-controls -> panel id)
   *    panel: .experience-detail，内部 .experience-detail-content 加 is-current
   * ---------------------------------------------------------------- */
  function initExperienceTabs() {
    var tabs = $$('.experience-tab');
    if (!tabs.length) return;

    function activate(tab) {
      tabs.forEach(function (t) {
        var on = (t === tab);
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
      });

      var pid = tab.getAttribute('aria-controls');
      $$('.experience-detail').forEach(function (p) {
        var on = (p.id === pid);
        p.hidden = !on;
        /* 面板初始带有内联 display:none，切换时需要一并复位 */
        p.style.display = on ? '' : 'none';
        $$('.experience-detail-content', p).forEach(function (c) {
          c.classList.toggle('is-current', on);
        });
      });
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () { activate(t); });
    });

    var first = tabs.filter(function (t) {
      return t.classList.contains('is-active');
    })[0] || tabs[0];
    activate(first);
  }

  /* ------------------------------------------------------------------
   * 4. 全球网络 区域切换
   * ---------------------------------------------------------------- */
  function initNetworkRegions() {
    var tabs = $$('.network-region-tab');
    if (!tabs.length) return;

    function activate(tab) {
      tabs.forEach(function (t) {
        var on = (t === tab);
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
      });
      var pid = tab.getAttribute('aria-controls');
      $$('.network-region-panel').forEach(function (p) {
        var on = (p.id === pid);
        p.hidden = !on;
        /* 面板初始带有内联 display:none，切换时需要一并复位 */
        p.style.display = on ? '' : 'none';
      });

      /* 地图与节点标签跟随区域切换 */
      var key = String(pid || '').replace('network-region-panel-', '') || 'mainland';
      $$('.network-map-plate').forEach(function (img) {
        img.classList.toggle('is-active', img.getAttribute('data-map') === key);
      });
      $$('.map-node-labels').forEach(function (box) {
        box.classList.toggle('is-active', box.getAttribute('data-map') === key);
      });
      var scene = document.querySelector('.network-map-scene');
      if (scene) scene.setAttribute('data-active-id', key);
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () { activate(t); });
    });

    var first = tabs.filter(function (t) {
      return t.classList.contains('is-active');
    })[0] || tabs[0];
    activate(first);
  }

  /* ------------------------------------------------------------------
   * 5. 悬浮坞：咨询 / 客服 / 评价 三个弹窗 + 反馈 / 咨询表单
   *    原站由 Vue 渲染，这里用原生 DOM 复刻结构与 class，复用原站 CSS
   *    联系方式不硬编码：取 #ht-config（服务端注入）/console/v1/common
   * ---------------------------------------------------------------- */
  var CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  var popState = { current: null, node: null };

  function closePopover() {
    if (popState.node) {
      popState.node.remove();
      popState.node = null;
    }
    if (popState.current) {
      popState.current.setAttribute('aria-expanded', 'false');
      popState.current.classList.remove('is-active');
      popState.current = null;
    }
  }

  function contactLinkHtml(href, target, svgPath, title, desc) {
    return '<a href="' + escapeHtml(href) + '"' +
      (target ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="' +
      svgPath + '"/></svg>' +
      '<div><strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(desc) + '</span></div></a>';
  }

  function buildPopover(kind, anchor) {
    var cfg = contactConfig();
    var box = document.createElement('div');
    box.className = 'service-popover service-popover--' + kind;

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'service-popover-close';
    close.setAttribute('aria-label', '关闭');
    close.innerHTML = CLOSE_SVG;
    close.addEventListener('click', closePopover);
    box.appendChild(close);

    var links = '';
    if (cfg.tel) {
      links += contactLinkHtml('tel:' + cfg.tel, false,
        'M8 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-4l-5-2-2 2a14 14 0 0 1-6-6l2-2-2-5Z',
        '服务热线', cfg.tel);
    }
    if (cfg.serviceLink) {
      links += contactLinkHtml(cfg.serviceLink, true,
        'M12 3c-4.4 0-8 3.1-8 7 0 2.2 1.2 4.2 3 5.5V21l3.2-1.8c.6.1 1.2.2 1.8.2 4.4 0 8-3.1 8-7s-3.6-7-8-7Z',
        '在线咨询', '7×24 小时在线');
    }
    if (cfg.mail) {
      links += contactLinkHtml('mailto:' + cfg.mail, false,
        'M3 6h18v12H3zM3 6l9 7 9-7',
        '电子邮箱', cfg.mail);
    }

    if (kind === 'consult') {
      box.insertAdjacentHTML('beforeend',
        '<h3 class="service-popover-heading">联系咨询</h3>' +
        '<p class="service-popover-intro">留下需求或直接联系，我们会在第一时间响应。</p>' +
        (links ? '<div class="service-contact-links">' + links + '</div>' : '') +
        '<button type="button" class="service-panel-button" data-action="consult">提交咨询需求</button>'
      );
    } else if (kind === 'customer') {
      var qr = cfg.qr || '/web/huatai/assets/img/gzh.jpg';
      box.insertAdjacentHTML('beforeend',
        '<h3 class="service-popover-heading">在线客服</h3>' +
        '<p class="service-popover-intro">扫码或点击下列方式，快速接入人工客服。</p>' +
        '<div class="service-qr">' +
        '<img src="' + escapeHtml(qr) + '" alt="客服二维码">' +
        '<div><strong>微信扫码咨询</strong><p>工作日 9:00-18:00 实时响应，非工作时间留言次日处理。</p></div>' +
        '</div>' +
        '<div class="service-contact-details">' +
        (cfg.tel ? '<div><dt>服务热线</dt><dd><a href="tel:' + escapeHtml(cfg.tel) + '">' +
          escapeHtml(cfg.tel) + '</a></dd></div>' : '') +
        (cfg.mail ? '<div><dt>电子邮箱</dt><dd><a href="mailto:' + escapeHtml(cfg.mail) + '">' +
          escapeHtml(cfg.mail) + '</a></dd></div>' : '') +
        '</div>'
      );
    } else {
      box.insertAdjacentHTML('beforeend',
        '<h3 class="service-popover-heading">为我们的服务打个分</h3>' +
        '<div class="service-rating-options">' +
        [['非常差', 'frown'], ['较差', 'meh-1'], ['一般', 'meh'], ['满意', 'smile-1'], ['非常满意', 'smile']]
          .map(function (r) {
            return '<button type="button" class="service-rating-choice" data-score="' +
              r[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">' +
              '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.2 1.5 3.5 1.5 3.5-1.5 3.5-1.5M9 9h.01M15 9h.01"/></svg>' +
              '<span>' + r[0] + '</span></button>';
          }).join('') +
        '</div>' +
        '<div class="service-rating-caption"><span>非常差</span><span>非常满意</span></div>'
      );
      $$('.service-rating-choice', box).forEach(function (b) {
        b.addEventListener('click', function () {
          $$('.service-rating-choice', box).forEach(function (x) { x.classList.remove('is-selected'); });
          b.classList.add('is-selected');
          setTimeout(function () { closePopover(); openFeedback(b.dataset.score); }, 260);
        });
      });
    }

    anchor.appendChild(box);
    var consultBtn = box.querySelector('[data-action="consult"]');
    if (consultBtn) consultBtn.addEventListener('click', function () { closePopover(); openConsult(); });
    return box;
  }

  function togglePopover(kind, trigger) {
    if (popState.current === trigger) { closePopover(); return; }
    closePopover();
    var holder = trigger.parentNode;
    holder.style.position = 'relative';
    popState.node = buildPopover(kind, holder);
    popState.current = trigger;
    trigger.setAttribute('aria-expanded', 'true');
    trigger.classList.add('is-active');
  }

  /* 表单弹窗外壳（反馈 / 咨询共用，复用原站 .service-form-* 样式） */
  function openFormModal(headingHtml, bodyHtml) {
    var mask = document.createElement('div');
    mask.className = 'service-mask';
    mask.innerHTML =
      '<div class="service-form-modal" role="dialog" aria-modal="true">' +
      '<button type="button" class="service-form-close" aria-label="关闭">' + CLOSE_SVG + '</button>' +
      headingHtml +
      '<div class="service-form-body">' + bodyHtml + '</div></div>';
    document.body.appendChild(mask);

    function close() { mask.remove(); }
    mask.querySelector('.service-form-close').addEventListener('click', close);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    return { mask: mask, close: close };
  }

  function formError(mask, msg) {
    var form = mask.querySelector('form');
    var err = mask.querySelector('.service-form-error');
    if (!err) {
      err = document.createElement('p');
      err.className = 'service-form-error';
      form.appendChild(err);
    }
    err.textContent = msg;
  }

  function formSuccess(mask, title, text) {
    mask.querySelector('.service-form-body').innerHTML =
      '<div class="service-form-success">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
      '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/></svg>' +
      '<h3>' + title + '</h3><p>' + text + '</p>' +
      '<button type="button">好的</button></div>';
    mask.querySelector('.service-form-success button')
      .addEventListener('click', function () { mask.remove(); });
  }

  function setSubmitState(mask, pending, idleText) {
    var btn = mask.querySelector('.service-form-submit');
    if (!btn) return;
    btn.disabled = !!pending;
    btn.textContent = pending ? '提交中…' : idleText;
  }

  /* 意见反馈：POST /console/v1/feedback
   *   type 取 GET /console/v1/common 的 data.feedback_type[0].id
   *   title / description 必填，attachment:[]，contact 选填
   *   有 localStorage.jwt 时带 Authorization: Bearer
   */
  function openFeedback(score) {
    var modal = openFormModal(
      '<h3 class="service-form-heading">意见反馈</h3>',
      '<p class="service-form-intro">' +
      (score ? '感谢您的评价：' + escapeHtml(score) + '。欢迎补充具体建议，我们会认真跟进。'
             : '请描述您遇到的问题或建议，我们会尽快处理。') + '</p>' +
      '<form>' +
      '<div class="service-form-row">' +
      '<div class="service-field"><label for="fb-title">反馈标题</label>' +
      '<input id="fb-title" name="title" maxlength="255" placeholder="一句话概括问题或建议"></div>' +
      '<div class="service-field"><label for="fb-contact">联系方式</label>' +
      '<input id="fb-contact" name="contact" maxlength="255" placeholder="选填，手机号 / QQ / 邮箱"></div>' +
      '</div>' +
      '<div class="service-field"><label for="fb-content">反馈内容</label>' +
      '<textarea id="fb-content" name="description" placeholder="请简要描述……"></textarea></div>' +
      '<p class="service-field-hint">提交即表示同意我们用于服务改进，不会对外披露。</p>' +
      '<button type="submit" class="service-form-submit">提交反馈</button>' +
      '</form>'
    );
    var mask = modal.mask;

    mask.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = mask.querySelector('#fb-title').value.trim();
      var description = mask.querySelector('#fb-content').value.trim();
      var contact = mask.querySelector('#fb-contact').value.trim();
      if (!title) { formError(mask, '请填写反馈标题'); return; }
      if (!description) { formError(mask, '请填写反馈内容'); return; }

      setSubmitState(mask, true);
      loadCommon(function (common) {
        var types = (common && common.feedback_type) ? common.feedback_type : [];
        var type = types.length ? parseInt(types[0].id, 10) : 0;
        if (!type) {
          setSubmitState(mask, false, '提交反馈');
          formError(mask, '反馈类型未配置，暂时无法提交，请通过右侧咨询或客服联系我们');
          return;
        }
        postJSON('/console/v1/feedback', {
          type: type,
          title: title,
          description: description,
          attachment: [],
          contact: contact
        }, function (err) {
          if (err) {
            setSubmitState(mask, false, '提交反馈');
            formError(mask, err);
            return;
          }
          formSuccess(mask, '提交成功', '感谢您的反馈，我们会尽快处理。');
        });
      });
    });
  }

  /* 方案咨询：POST /console/v1/consult
   *   contact / matter 必填，phone 或 email 至少一项
   */
  function openConsult() {
    var modal = openFormModal(
      '<h3 class="service-form-heading">方案咨询</h3>',
      '<p class="service-form-intro">留下联系方式与需求，我们会尽快与您联系。</p>' +
      '<form>' +
      '<div class="service-form-row">' +
      '<div class="service-field"><label for="cs-contact">联系人</label>' +
      '<input id="cs-contact" name="contact" maxlength="255" placeholder="您的称呼"></div>' +
      '<div class="service-field"><label for="cs-company">公司名称</label>' +
      '<input id="cs-company" name="company" maxlength="255" placeholder="选填"></div>' +
      '</div>' +
      '<div class="service-form-row">' +
      '<div class="service-field"><label for="cs-phone">手机号码</label>' +
      '<input id="cs-phone" name="phone" maxlength="20" placeholder="手机号或邮箱至少填一项"></div>' +
      '<div class="service-field"><label for="cs-email">电子邮箱</label>' +
      '<input id="cs-email" name="email" maxlength="255" placeholder="选填"></div>' +
      '</div>' +
      '<div class="service-field"><label for="cs-matter">咨询内容</label>' +
      '<textarea id="cs-matter" name="matter" maxlength="1000" placeholder="请简单描述您的需求，如产品、配置、预算等"></textarea></div>' +
      '<p class="service-field-hint">提交即表示同意我们通过上述方式与您联系。</p>' +
      '<button type="submit" class="service-form-submit">提交咨询</button>' +
      '</form>'
    );
    var mask = modal.mask;

    mask.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var contact = mask.querySelector('#cs-contact').value.trim();
      var company = mask.querySelector('#cs-company').value.trim();
      var phone = mask.querySelector('#cs-phone').value.trim();
      var email = mask.querySelector('#cs-email').value.trim();
      var matter = mask.querySelector('#cs-matter').value.trim();
      if (!contact) { formError(mask, '请填写联系人'); return; }
      if (!matter) { formError(mask, '请填写咨询内容'); return; }
      if (!phone && !email) { formError(mask, '请至少填写手机号或电子邮箱'); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        formError(mask, '请填写正确的电子邮箱');
        return;
      }
      if (phone && !/^[\d\s+\-()]{5,20}$/.test(phone)) {
        formError(mask, '请填写正确的手机号码');
        return;
      }

      setSubmitState(mask, true);
      postJSON('/console/v1/consult', {
        contact: contact,
        company: company,
        phone: phone,
        email: email,
        matter: matter
      }, function (err) {
        if (err) {
          setSubmitState(mask, false, '提交咨询');
          formError(mask, err);
          return;
        }
        formSuccess(mask, '提交成功', '您的咨询已提交，我们会尽快与您联系。');
      });
    });
  }

  function initServiceDock() {
    var map = {
      'service-consult-panel': 'consult',
      'service-customer-panel': 'customer',
      'service-rating-panel': 'rating'
    };
    Object.keys(map).forEach(function (pid) {
      var btn = document.querySelector('[aria-controls="' + pid + '"]');
      if (!btn) return;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        togglePopover(map[pid], btn);
      });
    });

    document.addEventListener('click', function (e) {
      if (popState.node && !popState.node.contains(e.target)) closePopover();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closePopover();
    });

    var back = $('.service-dock-backtop');
    if (back) {
      back.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      window.addEventListener('scroll', function () {
        back.style.visibility = window.scrollY > 400 ? 'visible' : 'hidden';
      });
      back.style.visibility = 'hidden';
    }
  }

  /* ------------------------------------------------------------------
   * 5.5 CTA 背景视频：进入视口才加载播放（.is-ready 淡入，原站同逻辑）
   * ---------------------------------------------------------------- */
  function initCtaVideo() {
    var v = $('.cloud-cta-video');
    if (!v) return;
    var src = v.getAttribute('data-src');
    if (!src) return;
    if (navigator.connection && navigator.connection.saveData) return;

    var started = false;
    function start() {
      if (started) return;
      started = true;
      v.setAttribute('src', src);
      v.addEventListener('canplay', function () { v.classList.add('is-ready'); }, { once: true });
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { start(); io.disconnect(); } });
      }, { rootMargin: '200px' });
      io.observe(v);
    } else {
      start();
    }
  }

  /* ------------------------------------------------------------------
   * 5.5 镜像过渡页：隐藏 iframe 里烘焙的旧导航（父页已有固定导航）
   * ---------------------------------------------------------------- */
  function initMirrorFrames() {
    var frame = document.getElementById('mirror-frame');
    if (!frame) return;
    function strip() {
      try {
        var doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
        if (!doc) return;
        ['.website-header', '.mobile-header', '.mobile-menu', '.mobile-tabbar'].forEach(function (sel) {
          var el = doc.querySelector(sel);
          if (el) el.style.display = 'none';
        });
        if (doc.body) doc.body.style.paddingTop = '0px';
        var shell = doc.querySelector('.website-shell');
        if (shell) shell.style.paddingTop = '0px';
      } catch (e) { /* 同源异常时静默跳过 */ }
    }
    frame.addEventListener('load', strip);
    if (frame.contentDocument && frame.contentDocument.readyState !== 'loading') strip();
  }

  /* ------------------------------------------------------------------
   * 5.6 暗色模式切换（.theme-action）
   * ---------------------------------------------------------------- */
  function initThemeToggle() {
    var btns = document.querySelectorAll('.website-header .theme-action, .mobile-header .theme-action');
    if (!btns.length) return;
    function apply(theme) {
      document.documentElement.setAttribute('arco-theme', theme);
      document.body.setAttribute('arco-theme', theme);
      var shell = document.querySelector('.website-shell');
      if (shell) shell.classList.toggle('dark-theme', theme === 'dark');
      try { localStorage.setItem('arco-theme', theme); } catch (e) { /* 隐私模式忽略 */ }
    }
    Array.prototype.forEach.call(btns, function (btn) {
      btn.addEventListener('click', function () {
        var dark = document.documentElement.getAttribute('arco-theme') === 'dark' || document.body.getAttribute('arco-theme') === 'dark';
        apply(dark ? 'light' : 'dark');
      });
    });
  }

  /* ------------------------------------------------------------------
   * 5.7 站内搜索浮层（.header-search-link）→ 跳帮助中心关键词搜索
   * ---------------------------------------------------------------- */
  function initSearchOverlay() {
    var btn = document.querySelector('.website-header .header-search-link');
    if (!btn || document.getElementById('ht-search-overlay')) return;
    var overlay = document.createElement('div');
    overlay.id = 'ht-search-overlay';
    overlay.innerHTML =
      '<div class="ht-search-inner">' +
      '<div class="ht-search-box">' +
      '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M33.072 33.071c6.248-6.248 6.248-16.379 0-22.627-6.249-6.249-16.38-6.249-22.628 0-6.248 6.248-6.248 16.379 0 22.627 6.248 6.248 16.38 6.248 22.628 0Zm0 0 8.485 8.485"></path></svg>' +
      '<input class="ht-search-input" type="text" placeholder="搜索帮助文档、常见问题..." maxlength="60">' +
      '<button class="ht-search-go" type="button">搜索</button>' +
      '</div>' +
      '<p class="ht-search-tip">支持搜索帮助文档与常见问题，回车直接搜索</p>' +
      '</div>';
    document.body.appendChild(overlay);
    var input = overlay.querySelector('.ht-search-input');
    function open() { overlay.classList.add('is-open'); setTimeout(function () { try { input.focus(); } catch (e) {} }, 80); }
    function close() { overlay.classList.remove('is-open'); }
    function go() {
      var q = input.value.trim();
      if (q) location.href = '/plugin/26/helpTotal.htm?keywords=' + encodeURIComponent(q);
    }
    btn.addEventListener('click', function () { open(); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    overlay.querySelector('.ht-search-go').addEventListener('click', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }

  /* ------------------------------------------------------------------
   * 5.8 站点名称/LOGO 读系统配置（后台 website_name / official_website_logo）
   * ---------------------------------------------------------------- */
  function initSiteName() {
    var els = document.querySelectorAll('[data-site-name]');
    if (!els.length) return;
    var name = '';
    try {
      var d = JSON.parse(localStorage.getItem('common_set_before') || '{}');
      name = d.website_name || '';
    } catch (e) { /* 忽略 */ }
    if (!name) return;
    Array.prototype.forEach.call(els, function (e) { e.textContent = name; });
  }


  /* ------------------------------------------------------------------
   * 6. 启动
   * ---------------------------------------------------------------- */
  function boot() {
    // /console/v1/common 由 initProductLinks 随商品接口一并取回（见 apply）；
    // 反馈 / 咨询提交时会再按需 loadCommon，避免重复请求公共配置
    try { initHeroCarousel(); } catch (e) { console.warn('[huatai] hero', e); }
    try { initMobileMenu(); } catch (e) { console.warn('[huatai] mobile menu', e); }
    try { initScenarioCards(); } catch (e) { console.warn('[huatai] scenario', e); }
    try { initExperienceTabs(); } catch (e) { console.warn('[huatai] experience tabs', e); }
    try { initProductLinks(); } catch (e) { console.warn('[huatai] products', e); }
    try { initNetworkRegions(); } catch (e) { console.warn('[huatai] network regions', e); }
    try { initServiceDock(); } catch (e) { console.warn('[huatai] service dock', e); }
    try { initCtaVideo(); } catch (e) { console.warn('[huatai] cta video', e); }
    try { initMirrorFrames(); } catch (e) { console.warn('[huatai] mirror frames', e); }
    try { initThemeToggle(); } catch (e) { console.warn('[huatai] theme toggle', e); }
    try { initSearchOverlay(); } catch (e) { console.warn('[huatai] search overlay', e); }
    try { initSiteName(); } catch (e) { console.warn('[huatai] site name', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
