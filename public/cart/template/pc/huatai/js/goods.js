/* Both the standalone and embedded V10 templates use the plugin's configuration HTML. */
window.addEventListener('load', function () {
  'use strict';
  const root = document.querySelector('.goods');
  if (!root) return;

  function setBrand(link, config) {
    const name = config.website_name || '首页';
    const logo = config.official_website_logo || config.system_logo;
    link.textContent = name;
    if (!logo) return;
    const image = document.createElement('img');
    image.alt = name;
    image.onerror = function () { link.textContent = name; };
    image.src = logo;
    link.replaceChildren(image);
  }

  function showError(box, message) {
    const status = box.querySelector('.ht-config-state') || box.querySelector('.content');
    status.hidden = false;
    status.setAttribute('role', 'alert');
    status.textContent = message + ' ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = '重新加载';
    retry.addEventListener('click', function () { window.location.reload(); });
    const back = document.createElement('a');
    back.href = '/cart/goodsList.htm';
    back.textContent = '返回产品列表';
    status.append(retry, ' ', back);
  }

  async function loadConfig(box) {
    const id = new URLSearchParams(location.search).get('id');
    const mask = document.getElementById('mainLoading');
    try {
      if (!/^[1-9]\d*$/.test(id)) return showError(box, '请选择有效的商品。');
      const res = await getOrederConfig({ id, flag: window.self !== window.top });
      const body = res && res.data;
      const html = body && body.data && body.data.content;
      if (!body || Number(body.status) !== 200 || typeof html !== 'string' || !html.trim()) {
        return showError(box, '该商品暂时无法配置。');
      }
      // V10 plugins return scripts alongside their markup. Keep jQuery's script loader.
      $.ajaxSetup({ cache: true });
      $(box.querySelector('.content')).html(html);
      const status = box.querySelector('.ht-config-state');
      if (status) status.hidden = true;
    } catch (error) {
      showError(box, '商品配置加载失败，请稍后重试。');
    } finally {
      if (mask) mask.style.display = 'none';
      box.style.display = 'block';
    }
  }

  Vue.prototype.lang = window.lang;
  new Vue({
    components: { asideMenu, topMenu, pagination },
    data() {
      return { shoppingCarNum: 0 };
    },
    mounted() {
      const box = this.$el;
      const brand = box.querySelector('.ht-header .logo');
      if (brand && window.HT_API) window.HT_API.common().then(config => setBrand(brand, config));
      window.addEventListener('setItemEvent', event => {
        const match = /^cartNum-(\d+)$/.exec(event.newValue);
        if (match) this.shoppingCarNum = Number(match[1]);
      });
      loadConfig(box);
    }
  }).$mount(root);
});
