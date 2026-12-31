/* 插件编号取自当前安装，未安装时使用模板的普通链接。 */
(function () {
  'use strict';
  var root = document.getElementById('addons_js');
  var addons;
  try { addons = JSON.parse(root && root.getAttribute('addons_js')); } catch (e) { addons = []; }
  var ticket = Array.isArray(addons) && addons.find(function (item) {
    return item && /^idcsmart_?ticket$/i.test(item.name) && /^[1-9]\d*$/.test(item.id);
  });
  if (ticket) {
    document.querySelectorAll('[data-ticket-link]').forEach(function (link) {
      link.href = '/plugin/' + ticket.id + '/ticket.htm';
    });
  }

  var path = location.pathname === '/index.html' ? '/' : location.pathname;
  document.querySelectorAll('.mobile-tabbar-item').forEach(function (link) {
    var active = link.pathname === path && (ticket || !link.hasAttribute('data-ticket-link'));
    link.classList.toggle('active', !!active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
})();
