<!-- =======公共======= -->
<script src="/{$template_catalog}/template/{$public_themes}/utils/directive.js"></script>
<script src="/{$template_catalog}/template/{$public_themes}/js/common/axios.min.js"></script>
<script src="/{$template_catalog}/template/{$public_themes}/utils/request.js"></script>
<script src="/{$template_catalog}/template/{$public_themes}/api/common.js"></script>
<script src="/{$template_catalog}/template/{$public_themes}/components/preSalesService/preSalesService.js"></script>
<script src="/{$template_catalog}/template/{$themes}/components/coinActive/coinActive.js"></script>
<script src="/{$template_catalog}/template/{$themes}/components/clientLevelDialog/clientLevelDialog.js"></script>
<script src="/{$template_catalog}/template/{$public_themes}/components/asideMenu/asideMenu.js"></script>
<script src="/{$template_catalog}/template/{$public_themes}/components/topMenu/topMenu.js"></script>
<script>
    /* 兜底：部分页面依赖 asideMenu 的 updated() 才能关掉加载遮罩，这里在整页加载完成后统一关闭 */
    window.addEventListener('load', function () {
        var mask = document.getElementById('mainLoading');
        if (mask) { mask.style.display = 'none'; }
        /* 产品详情页把加载层包在 .pro-des-loading 里，需一并关闭 */
        var wraps = document.querySelectorAll('.pro-des-loading');
        for (var i = 0; i < wraps.length; i++) { wraps[i].style.display = 'none'; }
        var tpl = document.querySelector('.template');
        if (tpl) { tpl.style.display = 'block'; }
    });
</script>
</body>

</html>
