/*!
 * huatai 主题 - 链接修正（v1.4.0）
 *
 * 解决的问题：V10 的工单等插件页面地址是 /plugin/{插件ID}/ticket.htm，
 * 插件 ID 由安装顺序决定（默认主题硬编码为 27，但换环境可能不同）。
 * 模板里为了可读性沿用 /plugin/27/ticket.htm，这里在浏览器端用
 * <html id="addons_js" addons_js="[...]"> 里控制器输出的插件清单，
 * 把工单链接纠正为真实插件 ID；找不到插件时退回会员中心 /home.htm。
 *
 * 说明：纯原生 JS，无依赖；只改 href，不动结构/样式。
 */
(function () {
  'use strict';

  function readAddons() {
    var root = document.getElementById('addons_js');
    if (!root) return [];
    var raw = root.getAttribute('addons_js');
    if (!raw) return [];
    try {
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function findTicketId(addons) {
    for (var i = 0; i < addons.length; i++) {
      var a = addons[i] || {};
      var name = String(a.name || '');
      if (name === 'IdcsmartTicket' || name === 'idcsmart_ticket') {
        return a.id;
      }
    }
    return 0;
  }

  function boot() {
    var addons = readAddons();
    var ticketId = findTicketId(addons);
    var links = document.querySelectorAll('a[href*="/plugin/"]');
    var needFix = false;

    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      if (href.indexOf('/ticket.htm') < 0) continue;
      needFix = true;
      if (ticketId) {
        links[i].setAttribute('href', '/plugin/' + ticketId + '/ticket.htm');
      } else {
        links[i].setAttribute('href', '/home.htm');
      }
    }

    // 会员中心里登录后再点工单会更顺；如果是插件链接则保留
    if (!needFix) return;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
