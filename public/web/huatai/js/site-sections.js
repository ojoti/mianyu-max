/* 官网栏目使用原生页面，面板由 aria-controls 关联。 */
(function () {
  'use strict';
  var control = document.querySelector('.sr-scene-control');
  if (control) {
    var scene = control.closest('.sr-scene');
    control.addEventListener('click', function () {
      var playing = scene.classList.toggle('is-running');
      control.setAttribute('aria-pressed', String(!playing));
      control.setAttribute('aria-label', playing ? '暂停背景动态效果' : '播放背景动态效果');
      control.lastChild.textContent = playing ? '暂停动态' : '播放动态';
      control.querySelector('path').setAttribute('d', playing ? 'M3.5 2v8M8.5 2v8' : 'M3 2l7 4-7 4Z');
    });
  }

  var nav = document.querySelectorAll('.sr-page-nav a[href^="#"]');
  function markSection() {
    var active = Array.prototype.find.call(nav, function (link) { return link.hash === location.hash; }) || nav[0];
    nav.forEach(function (link) {
      link.classList.toggle('is-active', link === active);
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  if (nav.length) {
    markSection();
    window.addEventListener('hashchange', markSection);
  }

  var tabs = document.querySelectorAll('.scenario-tabs [role="tab"]');
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (item) {
        var active = item === tab;
        item.classList.toggle('active', active);
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        document.getElementById(item.getAttribute('aria-controls')).style.display = active ? '' : 'none';
      });
    });
    tab.addEventListener('keydown', function (event) {
      var step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      var next = tabs[(i + step + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });

  var categories = document.querySelectorAll('.category-bar button');
  function filter(category) {
    var total = 0;
    categories.forEach(function (button) {
      button.classList.toggle('active', button === category);
      button.setAttribute('aria-pressed', String(button === category));
    });
    document.querySelectorAll('.application-card').forEach(function (card) {
      var label = card.querySelector('.application-category').textContent.trim();
      card.hidden = !category.hasAttribute('data-all') && label !== category.textContent.trim();
      if (!card.hidden) total++;
    });
    document.querySelector('.catalog-caption [aria-live]').textContent = total + ' 个应用方向';
  }
  categories.forEach(function (button) {
    button.addEventListener('click', function () { filter(button); });
  });
  if (categories.length) filter(categories[0]);

  var help = document.getElementById('help-groups');
  if (!help) return;
  window.HT_API.list('/console/v1/help').then(function (data) {
    var groups = data.list.filter(function (group) {
      return group && group.name && Array.isArray(group.helps) && group.helps.length;
    });
    if (!groups.length) return;
    var menu = document.createElement('div');
    menu.className = 'support-topic-options';
    var panel = document.createElement('article');
    panel.className = 'support-topic-content';
    panel.setAttribute('aria-live', 'polite');
    var list = document.createElement('ul');
    list.className = 'support-topic-checks';
    panel.appendChild(list);
    panel.appendChild(help.querySelector('a'));
    groups.forEach(function (group) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = group.name;
      button.addEventListener('click', function () {
        Array.prototype.forEach.call(menu.children, function (item) {
          item.classList.toggle('is-active', item === button);
          item.setAttribute('aria-pressed', String(item === button));
        });
        list.textContent = '';
        group.helps.forEach(function (item) {
          if (!item || !item.title || !/^[1-9]\d*$/.test(item.id)) return;
          var li = document.createElement('li');
          var link = document.createElement('a');
          link.href = '/document-view.html?id=' + encodeURIComponent(item.id);
          link.textContent = item.title;
          li.appendChild(link);
          list.appendChild(li);
        });
      });
      menu.appendChild(button);
    });
    help.appendChild(menu);
    help.appendChild(panel);
    menu.firstChild.click();
  }).catch(function () { /* 保留文档中心入口。 */ });
})();
