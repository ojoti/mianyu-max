<script src="/{$template_catalog}/template/{$themes}/js/common/jquery.mini.js"></script>
<style>
html,body{margin:0;background:#f5f7fb;font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2329;}
.goods{min-height:100vh;}
.ht-header{position:sticky;top:0;z-index:100;background:#fff;border-bottom:1px solid #e5e8ef;height:64px;display:flex;align-items:center;padding:0 max(24px, calc((100% - 1280px)/2 + 24px));gap:28px;}
.ht-header .logo{max-width:160px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:16px;font-weight:600;text-decoration:none;}
.ht-header .logo img{height:36px;max-width:100%;display:block;object-fit:contain;}
.ht-header .nav{display:flex;gap:26px;font-size:14px;color:#4e5969;flex:1;}
.ht-header .nav a{color:#4e5969;text-decoration:none;}
.ht-header .nav a:hover{color:#2b6fff;}
.ht-header .ops{display:flex;align-items:center;gap:14px;font-size:14px;}
.ht-header .ops a{color:#4e5969;text-decoration:none;}
.ht-header .ops .btn-console{background:#2b6fff;color:#fff;border-radius:8px;padding:8px 18px;}
.ht-container{max-width:1200px;margin:0 auto;padding:0 16px 0;}
.ht-config-state{padding:36px 0;text-align:center;font-size:15px;}
@media(max-width:820px){.ht-header{padding:0 14px;justify-content:space-between;gap:12px}.ht-header .nav,.ht-header .btn-console{display:none}.ht-header .ops{flex-shrink:0}}
</style>
</head>

<body>
  <div class="goods">
    <header class="ht-header">
      <a class="logo" href="/">首页</a>
      <nav class="nav">
        <a href="/">首页</a>
        <a href="/cart/goodsList.htm">产品与服务</a>
        <a href="/document.html">帮助文档</a>
      </nav>
      <div class="ops">
        <a href="/home.htm">控制台</a>
        <a href="/login.htm">登录</a>
        <a class="btn-console" href="/regist.htm">会员注册</a>
      </div>
    </header>
    <div class="ht-container">
      <div class="config-box">
        <div class="ht-config-state" role="status">正在加载商品配置… <a href="/cart/goodsList.htm">返回产品列表</a></div>
        <div class="content"></div>
      </div>
    </div>
  </div>
  <script src="/web/huatai/js/site-api.js?v=2.0.0"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/payDialog/payDialog.js"></script>
  <script src="/{$template_catalog_cart}/template/{$themes_cart}/api/product.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/pagination/pagination.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/discountCode/discountCode.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/eventCode/eventCode.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/customGoods/customGoods.js"></script>
  <script src="/{$template_catalog_cart}/template/{$themes_cart}/js/goods.js"></script>
