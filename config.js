(function () {
  'use strict';
  const host = (window.location && window.location.hostname) || '';
  const isLocalOrVercel =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.vercel.app');

  window.KIBERBAZA_CONFIG = {
    apiUrl: isLocalOrVercel
      ? '/api/generate'
      : 'https://functions.yandexcloud.net/d4e8f8grg0sb3p6pfnfj'
  };
})();
