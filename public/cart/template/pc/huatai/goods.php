<script src="/{$template_catalog}/template/{$themes}/js/common/jquery.mini.js"></script>
<style>
/* huatai 订购页壳：qjhl 风格页头 + 浅色版心（配置区由插件模板输出） */
html,body{margin:0;background:#f5f7fb;font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2329;}
.goods{display:none;min-height:100vh;}
.ht-header{position:sticky;top:0;z-index:100;background:#fff;border-bottom:1px solid #e5e8ef;height:64px;display:flex;align-items:center;padding:0 max(24px, calc((100% - 1280px)/2 + 24px));gap:28px;}
.ht-header .logo img{height:36px;display:block;}
.ht-header .nav{display:flex;gap:26px;font-size:14px;color:#4e5969;flex:1;}
.ht-header .nav a{color:#4e5969;text-decoration:none;}
.ht-header .nav a:hover{color:#2b6fff;}
.ht-header .ops{display:flex;align-items:center;gap:14px;font-size:14px;}
.ht-header .ops a{color:#4e5969;text-decoration:none;}
.ht-header .ops .btn-console{background:#2b6fff;color:#fff;border-radius:8px;padding:8px 18px;}
.ht-container{max-width:1200px;margin:0 auto;padding:0 16px 0;}
#mainLoading{position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;background:#f5f7fb;}
#mainLoading .ddr{width:12px;height:12px;border-radius:50%;background:#2b6fff;display:inline-block;margin:0 5px;opacity:.25;animation:htDdr 1.2s infinite;}
#mainLoading .ddr2{animation-delay:.15s}#mainLoading .ddr3{animation-delay:.3s}#mainLoading .ddr4{animation-delay:.45s}#mainLoading .ddr5{animation-delay:.6s}
@keyframes htDdr{0%,100%{opacity:.15;transform:translateY(0)}50%{opacity:1;transform:translateY(-6px)}}
</style>
</head>

<body>
  <!-- mounted之前显示 -->
  <div id="mainLoading">
    <div class="ddr ddr1"></div>
    <div class="ddr ddr2"></div>
    <div class="ddr ddr3"></div>
    <div class="ddr ddr4"></div>
    <div class="ddr ddr5"></div>
  </div>
  <div class="goods">
    <header class="ht-header">
      <a class="logo" href="/"><img src="/web/huatai/assets/img/logo-small.png" alt="logo"></a>
      <nav class="nav">
        <a href="/">首页</a>
        <a href="/cart.htm">产品与服务</a>
        <a href="/plugin/26/helpTotal.htm">帮助文档</a>
      </nav>
      <div class="ops">
        <a href="/home.htm">控制台</a>
        <a href="/login.htm">登录</a>
        <a class="btn-console" href="/regist.htm">会员注册</a>
      </div>
    </header>
    <div class="ht-container">
      <!-- 后端渲染出来的配置页面（mf_cloud 插件 huatai 变体） -->
      <div class="config-box">
        <div class="content"></div>
      </div>
    </div>
  </div>
  <script>
  // 兜底：配置内容注入后立即显示页面（不依赖壳应用 updated 钩子）
  (function () {
    try { var d = JSON.parse(localStorage.getItem('common_set_before') || '{}'); var lg = d.official_website_logo || (d.config && d.config.official_website_logo); var im = document.querySelector('.ht-header .logo img'); if (lg && im) im.src = lg; } catch (e) {}
    var n = 0;
    var t = setInterval(function () {
      n++;
      var c = document.querySelector(".config-box .content");
      var g = document.getElementsByClassName("goods")[0];
      var m = document.getElementById("mainLoading");
      if ((c && c.children.length > 0) || n > 75) {
        clearInterval(t);
        if (g) g.style.display = "block";
        if (m) m.style.display = "none";
      }
    }, 200);
  })();
  </script>
  <!-- =======页面独有======= -->
  <script src="/{$template_catalog}/template/{$themes}/components/payDialog/payDialog.js"></script>
  <script src="/{$template_catalog_cart}/template/{$themes_cart}/api/product.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/pagination/pagination.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/discountCode/discountCode.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/eventCode/eventCode.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/customGoods/customGoods.js"></script>
  <script src="/{$template_catalog_cart}/template/{$themes_cart}/js/goods.js"></script>
