(function () {
  'use strict';
  var box = document.getElementById('ht-announcements');
  if (!box) return;

  function render(list) {
    box.textContent = '';
    list.filter(function (item) {
      return item && /^[1-9]\d*$/.test(item.id) && typeof item.title === 'string' && item.title.trim();
    }).slice(0, 4).forEach(function (item) {
      var row = document.createElement('a');
      row.className = 'news-row';
      row.href = '/announce-details.html?id=' + encodeURIComponent(item.id);
      row.innerHTML = '<span class="news-tag">网站公告</span><strong class="news-title"></strong><time></time>';
      row.querySelector('strong').textContent = item.title;
      var date = new Date(Number(item.create_time) * 1000);
      if (date.getTime() > 0) {
        var time = row.querySelector('time');
        time.dateTime = date.toISOString();
        time.textContent = [date.getFullYear(), date.getMonth()+1, date.getDate()].map(function (n) {
          return n < 10 ? '0' + n : n;
        }).join('-');
      }
      box.appendChild(row);
    });
    if (!box.children.length) box.innerHTML = '<p class="ht-empty">暂无公告</p>';
  }

  function init() {
    box.textContent = '正在加载公告…';
    return window.HT_API.list('/console/v1/announcement?limit=4').then(function (result) {
      render(result.list);
    }).catch(function () {
      box.innerHTML = '<div class="ht-empty">公告加载失败<button type="button">重新加载</button></div>';
      box.querySelector('button').addEventListener('click', init);
    });
  }
  window.HT_Announcements = { render: render, init: init };
  init();
})();
