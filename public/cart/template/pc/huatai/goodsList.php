<link rel="stylesheet" href="/web/huatai/css/order-products.css?v=2.0.0">
</head>
<body>
<div class="ht-catalog">
  <header>
    <nav>
      <a class="ht-brand" href="/">首页</a>
      <a href="/document.html">帮助文档</a>
      <a href="/home.htm">控制台</a>
      <a href="/cart/shoppingCar.htm">购物车</a>
    </nav>
  </header>
  <main>
    <h1>选购产品</h1>
    <div class="ht-filters">
      <div hidden><strong>产品类型</strong><div id="ht-first"></div></div>
      <div hidden><strong>产品系列</strong><div id="ht-second"></div></div>
    </div>
    <div id="ht-order-state" role="status">正在加载商品…</div>
    <table hidden>
      <thead><tr><th>产品名称</th><th>产品分组</th><th>计费周期</th><th>价格</th></tr></thead>
      <tbody></tbody>
    </table>
    <button id="ht-more" type="button" hidden>加载更多产品</button>
    <section class="ht-selection" aria-live="polite" hidden>
      <div><small>当前选择</small><strong id="ht-chosen"></strong></div>
      <strong class="ht-price"></strong>
      <a id="ht-configure">选择配置</a>
    </section>
  </main>
</div>
<script src="/web/huatai/js/site-api.js?v=2.0.0"></script>
<script src="/web/huatai/js/products-api.js?v=2.0.0"></script>
<script src="/web/huatai/js/order-products.js?v=2.0.0"></script>
