/* Shared read-only V10 endpoints. Keep the config cache local to this page. */
(function (global) {
  'use strict';
  var pendingConfig;

  function get(url) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.timeout = 15000;
      xhr.responseType = 'json';
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.onload = function () {
        var body = xhr.response;
        if (xhr.status < 200 || xhr.status >= 300 || !body || Number(body.status) !== 200 ||
            !body.data || typeof body.data !== 'object') {
          reject(new Error('接口数据不可用'));
          return;
        }
        resolve(body.data);
      };
      xhr.onerror = xhr.ontimeout = xhr.onabort = function () { reject(new Error('网络请求失败')); };
      xhr.send();
    });
  }

  function list(url) {
    return get(url).then(function (data) {
      if (!Array.isArray(data.list)) throw new Error('列表格式错误');
      return data;
    });
  }

  function common() {
    if (!pendingConfig) {
      pendingConfig = get('/console/v1/common').catch(function () {
        pendingConfig = null;
        return {};
      });
    }
    return pendingConfig;
  }

  global.HT_API = { get: get, list: list, common: common };
})(window);
