/**
 * Little Steps - api.js
 * Klien tunggal untuk memanggil backend. Dipakai semua halaman.
 * Token sesi disimpan di localStorage agar login bertahan saat aplikasi PWA ditutup dan dibuka lagi
 * (masa berlaku dibatasi server: 8 jam tidak aktif, maksimal 7 hari).
 */
(function (global) {
  var TOKEN_KEY = 'littlesteps.token';
  var SESSION_CODES = ['TIDAK_LOGIN', 'SESI_BERAKHIR'];

  function ApiError(code, message, fields) {
    this.name = 'ApiError';
    this.code = code;
    this.message = message;
    this.fields = fields || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function setToken(t) {
    try { localStorage.setItem(TOKEN_KEY, t); } catch (e) { /* penyimpanan diblokir: sesi hanya berlaku di halaman ini */ }
  }
  function clearToken() {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* abaikan */ }
  }

  var lastTiming = { serverMs: null, totalMs: null };

  function call(action, payload, opts) {
    opts = opts || {};
    if (typeof API_URL === 'undefined' || !API_URL || API_URL.indexOf('GANTI') === 0) {
      return Promise.reject(new ApiError('KONFIGURASI', 'API_URL belum diisi di config.js'));
    }
    if (!navigator.onLine) {
      return Promise.reject(new ApiError('OFFLINE', 'Perlu koneksi internet.'));
    }
    var body = { action: action, payload: payload || {} };
    var token = getToken();
    if (token && opts.auth !== false) body.token = token;

    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, opts.timeout || 60000);
    var t0 = performance.now();

    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      signal: ctrl.signal
    }).then(function (res) {
      return res.json();
    }).then(function (json) {
      clearTimeout(timer);
      lastTiming = { serverMs: json.ms, totalMs: Math.round(performance.now() - t0) };
      if (!json.ok) {
        var er = json.error || {};
        if (SESSION_CODES.indexOf(er.code) !== -1) {
          clearToken();
          global.dispatchEvent(new CustomEvent('littlesteps:session-expired', { detail: er }));
        }
        throw new ApiError(er.code || 'ERROR', er.message || 'Terjadi kesalahan.', er.fields);
      }
      return json.data;
    }, function (err) {
      clearTimeout(timer);
      if (err && err.name === 'AbortError') throw new ApiError('TIMEOUT', 'Server terlalu lama merespons. Coba lagi.');
      throw new ApiError('JARINGAN', 'Tidak dapat terhubung ke server.');
    });
  }

  function login(username, password) {
    return call('login', {
      username: username, password: password,
      deviceHint: (navigator.userAgent || '').substring(0, 100)
    }, { auth: false }).then(function (data) {
      setToken(data.token);
      return data;
    });
  }

  function logout() {
    return call('logout').then(function (r) { clearToken(); return r; }, function (e) { clearToken(); throw e; });
  }

  global.Api = {
    call: call, login: login, logout: logout,
    getToken: getToken, clearToken: clearToken,
    hasToken: function () { return !!getToken(); },
    timing: function () { return lastTiming; },
    ApiError: ApiError
  };
})(window);
