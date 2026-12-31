(function () {
  'use strict';
  document.querySelectorAll('.article-column-links a').forEach(function (link) {
    if (link.pathname === location.pathname) link.remove();
  });

  function bindSearch(state, load) {
    var input = document.getElementById('article-search-input');
    state.keyword = (new URLSearchParams(location.search).get('keywords') || '').trim();
    input.value = state.keyword;
    function search() {
      state.keyword = input.value.trim();
      state.page = 1;
      load();
    }
    document.getElementById('article-search-btn').addEventListener('click', search);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing) search();
    });
  }

  function paginate(state, limit, load) {
    var root = document.getElementById('article-pagination');
    root.textContent = '';
    var pages = Math.ceil(state.total / limit);
    if (!Number.isSafeInteger(pages) || pages <= 1) return;
    function button(page, label) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pg-btn';
      btn.textContent = label || page;
      btn.disabled = page < 1 || page > pages;
      if (page === state.page) {
        btn.classList.add('active');
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.addEventListener('click', function () {
          state.page = page;
          load();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }
      root.appendChild(btn);
    }
    button(state.page - 1, '‹');
    var previous = 0;
    var visible = pages <= 7 ? Array.from({ length: pages }, function (_, i) { return i + 1; })
      : [1, 2, state.page - 1, state.page, state.page + 1, pages - 1, pages];
    visible.sort(function (a, b) { return a - b; }).forEach(function (page) {
      if (page <= previous || page > pages) return;
      if (page > previous + 1) root.append('…');
      button(page);
      previous = page;
    });
    button(state.page + 1, '›');
  }

  window.HT_ContentList = { bindSearch: bindSearch, paginate: paginate };
})();
