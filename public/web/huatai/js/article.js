/* Help returns grouped articles in one response; news and announcements are paged by V10. */
(function () {
  'use strict';
  var root = document.querySelector('[data-article]');
  if (!root) return;
  var mode = root.dataset.article;
  var detail = { help: 'document-view', news: 'news-details', announcement: 'announce-details' }[mode];
  var base = (window.ARTICLE_API_BASE || '') + '/console/v1/' + mode;
  var limit = 10;
  var state = { type: '', keyword: '', page: 1, total: 0 };
  var tabs = root.querySelector('#article-tabs');
  var list = root.querySelector('#article-list');
  var empty = root.querySelector('#article-empty');
  var requestId = 0;
  var help;

  function element(parent, tag, text) {
    var el = document.createElement(tag);
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function renderTypes(groups) {
    tabs.textContent = '';
    [{ id: '', name: '所有分类' }].concat(groups).forEach(function (group) {
      if (!group || group.id == null || !group.name) return;
      var button = element(tabs, 'button', group.name);
      button.type = 'button';
      button.classList.toggle('active', String(group.id) === state.type);
      button.addEventListener('click', function () {
        state.type = String(group.id);
        state.page = 1;
        renderTypes(groups);
        load();
      });
    });
  }

  function article(item) {
    if (!item || !/^[1-9]\d*$/.test(item.id)) return;
    var row = element(list, 'a');
    row.className = 'article-row';
    row.href = '/' + detail + '.html?id=' + item.id;
    var title = element(row, 'h2', item.title || '无标题');
    if (Number(item.is_top) === 1 || Number(item.istop) === 1) element(title, 'span', '置顶');
    var meta = element(row, 'div');
    meta.className = 'article-meta';
    if (item.type) element(meta, 'span', item.type);
    var date = new Date(Number(item.create_time || item.update_time) * 1000);
    if (date.getTime() > 0) {
      element(meta, 'time', date.toLocaleString('zh-CN', {hour12: false})).dateTime = date.toISOString();
    }
    var views = item.views == null ? item.read : item.views;
    if (views != null && views !== '') element(meta, 'span', '浏览量：' + views);
    if (!meta.children.length) meta.remove();
  }

  async function getPage() {
    if (mode === 'help') {
      if (!help) {
        help = window.HT_API.list(base).then(function (data) {
          renderTypes(data.list);
          return data.list;
        }).catch(function (error) { help = null; throw error; });
      }
      var groups = await help;
      var items = [];
      var term = state.keyword.toLowerCase();
      groups.forEach(function (group) {
        if (!group || !Array.isArray(group.helps) || (state.type && String(group.id) !== state.type)) return;
        group.helps.forEach(function (item) {
          if (!item || !/^[1-9]\d*$/.test(item.id)) return;
          if (term && ![group.name, item.title, item.search].join(' ').toLowerCase().includes(term)) return;
          items.push(Object.assign({type: group.name}, item));
        });
      });
      return { count: items.length, list: items.slice((state.page - 1) * limit, state.page * limit) };
    }
    var params = new URLSearchParams({page: state.page, limit: limit});
    if (state.type) params.set('addon_idcsmart_' + mode + '_type_id', state.type);
    if (state.keyword) params.set('keywords', state.keyword);
    return window.HT_API.list(base + '?' + params);
  }

  async function load() {
    var current = ++requestId;
    empty.style.display = 'none';
    list.textContent = '加载中…';
    try {
      var result = await getPage();
      if (current !== requestId) return;
      list.textContent = '';
      result.list.forEach(article);
      state.total = Number(result.count) || result.list.length;
      empty.style.display = list.children.length ? 'none' : '';
    } catch (error) {
      if (current !== requestId) return;
      state.total = 0;
      list.textContent = '内容加载失败。';
      var retry = element(list, 'button', '重新加载');
      retry.type = 'button';
      retry.addEventListener('click', load);
    }
    window.HT_ContentList.paginate(state, limit, load);
  }

  window.HT_ContentList.bindSearch(state, load);
  if (mode !== 'help') {
    window.HT_API.list(base + '/type').then(function (data) {
      renderTypes(data.list);
    }).catch(function () { tabs.hidden = true; });
  }
  load();
})();
