/* Wraeclast Terminal Mobile Runtime (Capacitor 8 — Android APK & iOS IPA) */
(function () {
  'use strict';

  var BUNDLED_VERSION = '7.10.2';
  var BUNDLED_DISPLAY = 'WCTa1.1.2';
  var OTA_MANIFEST_URL = 'https://raw.githubusercontent.com/mulpt/wraeclast-updates/main/version.json';
  var OTA_DB_NAME = 'wct_mobile_ota_v1';
  var OTA_STORE = 'bundles';
  var OTA_KEY = 'active';
  var USER_AGENT = 'WraeclastTerminal/7.10.2 (Mobile; Capacitor)';

  var origFetch = window.fetch.bind(window);
  var memCache = new Map();
  var cacheHits = 0;
  var diagSources = [];
  var ramPoeSessId = '';
  var lastTrade2SearchMs = 0;
  var activeOtaMeta = {
    version: BUNDLED_VERSION,
    displayVersion: BUNDLED_DISPLAY,
    isOta: false,
    notes: 'Bundled inside mobile app shell.'
  };
  var latestRemoteManifest = null;

  function getCap() {
    return window.Capacitor || null;
  }
  function getPlatform() {
    var cap = getCap();
    if (cap && typeof cap.getPlatform === 'function') return cap.getPlatform();
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return 'ios';
    if (/android/i.test(navigator.userAgent)) return 'android';
    return 'web';
  }
  function isNative() {
    var cap = getCap();
    return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  }
  function getCapHttp() {
    var cap = getCap();
    return (cap && cap.Plugins && cap.Plugins.CapacitorHttp) || null;
  }
  function getCapClipboard() {
    var cap = getCap();
    return (cap && cap.Plugins && cap.Plugins.Clipboard) || null;
  }

  function compareSemver(a, b) {
    var pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    for (var i = 0; i < 3; i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }

  function sha256Fallback(str) {
    function rr(n, x) { return (x >>> n) | (x << (32 - n)); }
    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var bytes = new TextEncoder().encode(str);
    var l = bytes.length;
    var bitLen = l * 8;
    var padLen = ((l + 9 + 63) >> 6) << 6;
    var buf = new Uint8Array(padLen);
    buf.set(bytes);
    buf[l] = 0x80;
    var dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 4294967296), false);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var W = new Uint32Array(64);
    for (var i = 0; i < padLen; i += 64) {
      for (var t = 0; t < 16; t++) W[t] = dv.getUint32(i + t * 4, false);
      for (var t2 = 16; t2 < 64; t2++) {
        var s0 = rr(7, W[t2 - 15]) ^ rr(18, W[t2 - 15]) ^ (W[t2 - 15] >>> 3);
        var s1 = rr(17, W[t2 - 2]) ^ rr(19, W[t2 - 2]) ^ (W[t2 - 2] >>> 10);
        W[t2] = (W[t2 - 16] + s0 + W[t2 - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (var j = 0; j < 64; j++) {
        var S1 = rr(6, e) ^ rr(11, e) ^ rr(25, e);
        var ch = (e & f) ^ ((~e) & g);
        var tmp1 = (h + S1 + ch + K[j] + W[j]) >>> 0;
        var S0 = rr(2, a) ^ rr(13, a) ^ rr(22, a);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var tmp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + tmp1) >>> 0;
        d = c; c = b; b = a; a = (tmp1 + tmp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(function (v) { return ('00000000' + v.toString(16)).slice(-8); }).join('');
  }

  async function computeSha256Hex(text) {
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === 'function') {
      try {
        var data = new TextEncoder().encode(text);
        var hashBuf = await window.crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hashBuf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      } catch (e) {}
    }
    return sha256Fallback(text);
  }

  function openOtaDb() {
    return new Promise(function (resolve, reject) {
      try {
        var req = indexedDB.open(OTA_DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(OTA_STORE)) db.createObjectStore(OTA_STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      } catch (e) { reject(e); }
    });
  }
  async function loadOtaBundle() {
    try {
      var db = await openOtaDb();
      return await new Promise(function (resolve) {
        var tx = db.transaction(OTA_STORE, 'readonly');
        var req = tx.objectStore(OTA_STORE).get(OTA_KEY);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    } catch (e) { return null; }
  }
  async function saveOtaBundle(obj) {
    var db = await openOtaDb();
    return await new Promise(function (resolve, reject) {
      var tx = db.transaction(OTA_STORE, 'readwrite');
      tx.objectStore(OTA_STORE).put(obj, OTA_KEY);
      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error); };
    });
  }
  async function clearOtaBundle() {
    var db = await openOtaDb();
    return await new Promise(function (resolve) {
      var tx = db.transaction(OTA_STORE, 'readwrite');
      tx.objectStore(OTA_STORE).delete(OTA_KEY);
      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { resolve(false); };
    });
  }

  function recordDiag(key, url, status, bytes, note, cached, rl) {
    var idx = diagSources.findIndex(function (s) { return s.key === key; });
    var row = {
      key: key,
      url: url,
      ok: status >= 200 && status < 300,
      status: status,
      bytes: bytes || 0,
      note: note || '',
      cached: !!cached,
      rateLimit: rl || ''
    };
    if (idx !== -1) diagSources[idx] = row;
    else diagSources.unshift(row);
    if (diagSources.length > 40) diagSources.length = 40;
  }

  async function nativeRequest(url, opts) {
    opts = opts || {};
    var method = String(opts.method || 'GET').toUpperCase();
    var headers = Object.assign({ 'Accept': 'application/json, text/plain, */*' }, opts.headers || {});
    var capHttp = getCapHttp();

    if (capHttp && isNative()) {
      if (!headers['User-Agent']) headers['User-Agent'] = USER_AGENT;
      var reqOpts = {
        url: url,
        method: method,
        headers: headers,
        connectTimeout: opts.timeout || 18000,
        readTimeout: opts.timeout || 22000,
        responseType: opts.responseType || 'text'
      };
      if (opts.body !== undefined && opts.body !== null) {
        reqOpts.data = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
      }
      var res = await capHttp.request(reqOpts);
      var status = Number(res.status) || 0;
      var text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data == null ? '' : res.data);
      return { status: status, headers: res.headers || {}, text: text };
    }

    var fOpts = { method: method, headers: headers, cache: 'no-store' };
    if (opts.body !== undefined && opts.body !== null) {
      fOpts.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }
    var r = await origFetch(url, fOpts);
    var t = await r.text();
    var hObj = {};
    try { r.headers.forEach(function (v, k) { hObj[k.toLowerCase()] = v; }); } catch (e) {}
    return { status: r.status, headers: hObj, text: t };
  }

  function makeJsonResponse(obj, status, extraHeaders) {
    var txt = typeof obj === 'string' ? obj : JSON.stringify(obj);
    var h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, extraHeaders || {});
    return new Response(txt, { status: status || 200, headers: h });
  }

  async function cachedUpstream(cacheKey, diagKey, url, ttlMs, opts) {
    var now = Date.now();
    var hit = memCache.get(cacheKey);
    if (hit && hit.exp > now) {
      cacheHits++;
      recordDiag(diagKey, url, hit.status, hit.text.length, 'memory cache', true, hit.rl);
      return new Response(hit.text, {
        status: hit.status,
        headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, hit.extraHeaders || {})
      });
    }
    try {
      var res = await nativeRequest(url, opts);
      var rl = (res.headers && (res.headers['x-rate-limit-account-state'] || res.headers['x-rate-limit-ip-state'] || '')) || '';
      var extraH = {};
      if (res.headers && res.headers['retry-after']) extraH['X-WT-RetryAfter'] = String(res.headers['retry-after']);
      if (diagKey === 'ggg_cx' && res.status === 200) {
        try {
          var parsedCx = JSON.parse(res.text);
          if (parsedCx && parsedCx.next_change_id) extraH['X-WT-CX-ID'] = String(parsedCx.next_change_id);
        } catch (e) {}
      }
      recordDiag(diagKey, url, res.status, res.text.length, res.status >= 200 && res.status < 300 ? 'native ok' : 'HTTP ' + res.status, false, rl);
      if (res.status >= 200 && res.status < 300 && ttlMs > 0) {
        memCache.set(cacheKey, { exp: now + ttlMs, status: res.status, text: res.text, rl: rl, extraHeaders: extraH });
      }
      return new Response(res.text, {
        status: res.status || 502,
        headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, extraH)
      });
    } catch (err) {
      recordDiag(diagKey, url, 0, 0, String(err && err.message || err), false, '');
      return makeJsonResponse({ error: String(err && err.message || err) }, 502);
    }
  }

  async function handleApiRoute(urlObj, init) {
    var p = urlObj.pathname;
    var q = urlObj.searchParams;
    var method = String((init && init.method) || 'GET').toUpperCase();

    if (p === '/api/health') {
      var plat = getPlatform();
      return makeJsonResponse({
        ok: true,
        port: plat === 'ios' ? 'iOS' : (plat === 'android' ? 'APK' : 'WEB'),
        hasSession: !!ramPoeSessId,
        mobile: true,
        platform: plat,
        version: activeOtaMeta.version
      });
    }

    if (p === '/api/clear-cache') {
      memCache.clear();
      return makeJsonResponse({ ok: true });
    }

    if (p === '/api/diagnostics') {
      var platLbl = getPlatform() === 'ios' ? 'iOS' : (getPlatform() === 'android' ? 'APK' : 'WEB');
      return makeJsonResponse({
        ok: true,
        port: platLbl,
        cacheItems: memCache.size,
        cacheHits: cacheHits,
        hasSession: !!ramPoeSessId,
        sources: diagSources
      });
    }

    if (p === '/api/session' && method === 'POST') {
      try {
        var sb = JSON.parse(String((init && init.body) || '{}'));
        ramPoeSessId = String(sb.poesessid || '').trim();
        return makeJsonResponse({ ok: true, hasSession: !!ramPoeSessId });
      } catch (e) {
        return makeJsonResponse({ ok: false }, 400);
      }
    }

    if (p === '/api/open-url' && method === 'POST') {
      try {
        var ob = JSON.parse(String((init && init.body) || '{}'));
        if (ob.url) window.open(ob.url, '_blank', 'noopener');
        return makeJsonResponse({ ok: true });
      } catch (e) {
        return makeJsonResponse({ ok: false }, 400);
      }
    }

    if (p === '/api/clipboard') {
      try {
        var clip = getCapClipboard();
        if (clip && typeof clip.read === 'function') {
          var r = await clip.read();
          return makeJsonResponse({ ok: true, text: String((r && r.value) || '') });
        }
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
          var txt = await navigator.clipboard.readText();
          return makeJsonResponse({ ok: true, text: String(txt || '') });
        }
        return makeJsonResponse({ ok: false, text: '' });
      } catch (e) {
        return makeJsonResponse({ ok: false, text: '', error: String(e && e.message || e) });
      }
    }

    if (p === '/api/ninja/exchange') {
      var lg = q.get('league') || 'Conquerors of Wraeclast';
      var tp = q.get('type') || 'Currency';
      var u = 'https://poe.ninja/poe2/api/economy/exchange/current/overview?league=' + encodeURIComponent(lg) + '&type=' + encodeURIComponent(tp);
      return await cachedUpstream('ninja:' + lg + ':' + tp, 'ninja_' + tp.toLowerCase(), u, 300000);
    }

    if (p === '/api/ninja/leagues') {
      return await cachedUpstream('ninja:leagues', 'ninja_leagues', 'https://poe.ninja/poe2/api/data/index-state', 600000);
    }

    if (p === '/api/scout/currencies' || p === '/api/scout/snapshot') {
      var lg2 = q.get('league') || 'Conquerors of Wraeclast';
      var u2 = 'https://poe2scout.com/api/items/currency/currency?league=' + encodeURIComponent(lg2);
      return await cachedUpstream('scout:' + lg2, 'poe2_scout', u2, 300000);
    }

    if (p === '/api/ggg/cx') {
      return await cachedUpstream('ggg:cx', 'ggg_cx', 'https://api.pathofexile.com/currency-exchange/poe2', 900000, { timeout: 24000 });
    }

    if (p === '/api/trade2/leagues') {
      return await cachedUpstream('t2:leagues', 'trade2_leagues', 'https://www.pathofexile.com/api/trade2/data/leagues', 900000);
    }

    if (p === '/api/trade2/stats') {
      return await cachedUpstream('t2:stats', 'trade2_stats', 'https://www.pathofexile.com/api/trade2/data/stats', 1800000, { timeout: 25000 });
    }

    if (p === '/api/trade2/items') {
      return await cachedUpstream('t2:items', 'trade2_items', 'https://www.pathofexile.com/api/trade2/data/items', 1800000, { timeout: 20000 });
    }

    if (p === '/api/trade2/search' && method === 'POST') {
      var lg3 = q.get('league') || 'Conquerors of Wraeclast';
      var gap = Date.now() - lastTrade2SearchMs;
      if (gap < 2100) await new Promise(function (r) { setTimeout(r, 2100 - gap); });
      lastTrade2SearchMs = Date.now();
      var hdrs = { 'Content-Type': 'application/json' };
      if (ramPoeSessId) hdrs['Cookie'] = 'POESESSID=' + ramPoeSessId;
      var u3 = 'https://www.pathofexile.com/api/trade2/search/poe2/' + encodeURIComponent(lg3);
      try {
        var sr = await nativeRequest(u3, { method: 'POST', headers: hdrs, body: init.body, timeout: 22000 });
        var extra = {};
        if (sr.headers && sr.headers['retry-after']) extra['X-WT-RetryAfter'] = String(sr.headers['retry-after']);
        recordDiag('trade2_search', u3, sr.status, sr.text.length, sr.status === 200 ? 'search ok' : 'HTTP ' + sr.status, false, '');
        return new Response(sr.text, { status: sr.status || 502, headers: Object.assign({ 'Content-Type': 'application/json' }, extra) });
      } catch (e) {
        recordDiag('trade2_search', u3, 0, 0, String(e && e.message || e), false, '');
        return makeJsonResponse({ error: String(e && e.message || e) }, 502);
      }
    }

    if (p === '/api/trade2/fetch') {
      var ids = q.get('ids') || '';
      var qid = q.get('query') || '';
      var hdrs2 = {};
      if (ramPoeSessId) hdrs2['Cookie'] = 'POESESSID=' + ramPoeSessId;
      var u4 = 'https://www.pathofexile.com/api/trade2/fetch/' + encodeURIComponent(ids) + '?query=' + encodeURIComponent(qid);
      return await cachedUpstream('t2:fetch:' + ids + ':' + qid, 'trade2_fetch', u4, 45000, { headers: hdrs2, timeout: 22000 });
    }

    return makeJsonResponse({ error: 'Unknown mobile route: ' + p }, 404);
  }

  window.fetch = function (input, init) {
    try {
      var rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
      if (rawUrl.indexOf('/api/') === 0) {
        return handleApiRoute(new URL(rawUrl, location.origin), init);
      }
      if (rawUrl.indexOf('https://raw.githubusercontent.com/mulpt/wraeclast-updates/main/mod-pools.json') === 0) {
        return (async function () {
          try {
            var res = await nativeRequest(rawUrl, { timeout: 12000, responseType: 'text' });
            if (res.status >= 200 && res.status < 300 && res.text) {
              recordDiag('mod_pools', rawUrl, res.status, res.text.length, 'GitHub live', false, '');
              return new Response(res.text, { status: 200, headers: { 'Content-Type': 'application/json' } });
            }
          } catch (e) {}
          return origFetch('./mod-pools.json');
        })();
      }
    } catch (e) {}
    return origFetch(input, init);
  };

  var WIKI_ICON_FALLBACK_MAP = {
    'divine orb': 'Divine_Orb_inventory_icon.png',
    'chaos orb': 'Chaos_Orb_inventory_icon.png',
    'exalted orb': 'Exalted_Orb_inventory_icon.png',
    'mirror of kalandra': 'Mirror_of_Kalandra_inventory_icon.png',
    "hinekora's lock": 'Hinekoras_Lock_inventory_icon.png',
    'orb of annulment': 'Orb_of_Annulment_inventory_icon.png',
    'fracturing orb': 'Fracturing_Orb_inventory_icon.png',
    'vaal orb': 'Vaal_Orb_inventory_icon.png',
    "yaomac's orb of sacrifice": 'Yaomacs_Orb_of_Sacrifice_inventory_icon.png',
    'regal orb': 'Regal_Orb_inventory_icon.png',
    'orb of alchemy': 'Orb_of_Alchemy_inventory_icon.png',
    'orb of augmentation': 'Orb_of_Augmentation_inventory_icon.png',
    'orb of transmutation': 'Orb_of_Transmutation_inventory_icon.png',
    "artificer's orb": 'Artificers_Orb_inventory_icon.png',
    "lesser jeweller's orb": 'Lesser_Jewellers_Orb_inventory_icon.png',
    "greater jeweller's orb": 'Greater_Jewellers_Orb_inventory_icon.png',
    "perfect jeweller's orb": 'Perfect_Jewellers_Orb_inventory_icon.png'
  };

  function buildWikiIconUrl(itemName) {
    var clean = String(itemName || '').trim();
    if (!clean) return '';
    var mapped = WIKI_ICON_FALLBACK_MAP[clean.toLowerCase()];
    var fileName = mapped || (clean.replace(/['"]/g, '').replace(/\s+/g, '_') + '_inventory_icon.png');
    return 'https://www.poe2wiki.net/wiki/Special:FilePath/' + encodeURIComponent(fileName);
  }

  function resolveMobileIconUrl(rawSrc) {
    try {
      var u = new URL(rawSrc, location.origin);
      if (u.pathname !== '/api/item-icon') return null;
      var nm = String(u.searchParams.get('name') || '').trim();
      if (!nm) return null;
      if (window.WraeclastIcons && typeof window.WraeclastIcons.getUrl === 'function') {
        var cached = window.WraeclastIcons.getUrl(nm, '');
        if (cached && cached.indexOf('/api/item-icon') === -1) return cached;
      }
      return buildWikiIconUrl(nm);
    } catch (e) { return null; }
  }

  function installIconResolver() {
    var rewriteImg = function (img) {
      if (!img || img.tagName !== 'IMG') return;
      if (img.classList && img.classList.contains('cur-ico')) {
        img.setAttribute('loading', 'eager');
        img.setAttribute('decoding', 'async');
      }
      var rawAttr = img.getAttribute('src') || '';
      if (rawAttr.indexOf('/api/item-icon') !== -1) {
        var direct = resolveMobileIconUrl(rawAttr);
        var nm = '';
        try { nm = new URL(rawAttr, location.origin).searchParams.get('name') || ''; } catch (e) {}
        if (nm) img.setAttribute('data-wct-icon-name', nm);
        if (direct) {
          img.setAttribute('data-wct-resolved', '1');
          img.setAttribute('src', direct);
        }
      }
      if (!img._wctFallbackBound) {
        img._wctFallbackBound = true;
        img.addEventListener('error', function () {
          var step = Number(img.getAttribute('data-wct-fb-step') || '0');
          var nm2 = img.getAttribute('data-wct-icon-name') || '';
          if (step === 0 && nm2) {
            var wikiUrl = buildWikiIconUrl(nm2);
            if (wikiUrl && img.getAttribute('src') !== wikiUrl) {
              img.setAttribute('data-wct-fb-step', '1');
              img.style.display = '';
              if (img.nextElementSibling && img.nextElementSibling.classList && img.nextElementSibling.classList.contains('cur-ico-fb')) {
                img.nextElementSibling.style.display = 'none';
              }
              img.setAttribute('src', wikiUrl);
              return;
            }
          }
          if (step === 1 && nm2) {
            var slugGuess = nm2.toLowerCase().replace(/\s+orb$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            if (slugGuess) {
              var ninjaCdn = 'https://web.poecdn.com/gen/image/Art/2DItems/Currency/' + slugGuess + '.png';
              img.setAttribute('data-wct-fb-step', '2');
              img.style.display = '';
              img.setAttribute('src', ninjaCdn);
            }
          }
        }, true);
      }
    };
    var mo = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === 'attributes' && m.attributeName === 'src') {
          rewriteImg(m.target);
        } else if (m.addedNodes) {
          m.addedNodes.forEach(function (n) {
            if (n.nodeType !== 1) return;
            if (n.tagName === 'IMG') rewriteImg(n);
            else if (n.querySelectorAll) n.querySelectorAll('img[src*="/api/item-icon"], img.cur-ico').forEach(rewriteImg);
          });
        }
      });
    });
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
    document.querySelectorAll('img[src*="/api/item-icon"], img.cur-ico').forEach(rewriteImg);
  }

  function installTouchChartSupport() {
    var box = document.getElementById('ddChartBox');
    if (!box || box._wctTouchReady) return;
    box._wctTouchReady = true;
    var mode = 'none';
    var lastDist = 0;
    var lastTap = 0;

    function dist(t1, t2) {
      var dx = t2.clientX - t1.clientX, dy = t2.clientY - t1.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    box.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        e.preventDefault();
        mode = 'pinch';
        lastDist = dist(e.touches[0], e.touches[1]);
      } else if (e.touches.length === 1) {
        var now = Date.now();
        if (now - lastTap < 300) {
          lastTap = 0;
          box.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          return;
        }
        lastTap = now;
        mode = 'drag';
        var t = e.touches[0];
        box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: t.clientX, clientY: t.clientY }));
      }
    }, { passive: false });

    box.addEventListener('touchmove', function (e) {
      if (mode === 'pinch' && e.touches.length === 2) {
        e.preventDefault();
        var d = dist(e.touches[0], e.touches[1]);
        if (lastDist > 10 && Math.abs(d - lastDist) > 4) {
          var midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          var midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          box.dispatchEvent(new WheelEvent('wheel', {
            bubbles: true, cancelable: true,
            clientX: midX, clientY: midY,
            deltaY: d > lastDist ? -120 : 120
          }));
          lastDist = d;
        }
      } else if (mode === 'drag' && e.touches.length === 1) {
        e.preventDefault();
        var t = e.touches[0];
        box.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: t.clientX, clientY: t.clientY }));
      }
    }, { passive: false });

    box.addEventListener('touchend', function (e) {
      if (mode === 'drag' && e.touches.length === 0) {
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      }
      if (e.touches.length === 0) mode = 'none';
    });
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function mountOtaOverlay() {
    var host = document.getElementById('wctOtaHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'wctOtaHost';
      document.body.appendChild(host);
    }
    host.innerHTML =
      '<button type="button" id="wctOtaPill" title="Check for Wraeclast Terminal OTA updates">' +
        '<span class="ota-dot"></span><span id="wctOtaPillLbl">v' + escHtml(activeOtaMeta.version) + '</span>' +
      '</button>' +
      '<div id="wctOtaModal" class="hidden">' +
        '<div class="wct-ota-card">' +
          '<div class="wct-ota-head">' +
            '<h3 class="wct-ota-title">Mobile OTA Updater</h3>' +
            '<button type="button" id="wctOtaClose" class="close-btn">&times;</button>' +
          '</div>' +
          '<div class="wct-ota-grid">' +
            '<div class="wct-ota-box"><div class="wct-ota-lbl">Installed UI</div><div id="wctOtaCurVal" class="wct-ota-val">v' + escHtml(activeOtaMeta.version) + ' (' + escHtml(activeOtaMeta.displayVersion) + ')</div></div>' +
            '<div class="wct-ota-box"><div class="wct-ota-lbl">Latest Remote</div><div id="wctOtaRemVal" class="wct-ota-val">Not checked</div></div>' +
          '</div>' +
          '<div id="wctOtaNotes" class="wct-ota-notes">' + escHtml(activeOtaMeta.notes || 'Pulls verified UI updates directly from mulpt/wraeclast-updates without rebuilding APK or IPA.') + '</div>' +
          '<div id="wctOtaStatus" class="wct-ota-status">Ready &middot; Source: mulpt/wraeclast-updates</div>' +
          '<div class="wct-ota-actions">' +
            '<button type="button" id="wctOtaRollback" class="btn btn-xs btn-rose' + (activeOtaMeta.isOta ? '' : ' hidden') + '">Rollback to Bundled (v' + escHtml(BUNDLED_VERSION) + ')</button>' +
            '<button type="button" id="wctOtaCheck" class="btn btn-sm btn-cyan">Check Now</button>' +
            '<button type="button" id="wctOtaApply" class="btn btn-sm btn-primary hidden">Update Now</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var pill = document.getElementById('wctOtaPill');
    var modal = document.getElementById('wctOtaModal');
    var closeBtn = document.getElementById('wctOtaClose');
    var checkBtn = document.getElementById('wctOtaCheck');
    var applyBtn = document.getElementById('wctOtaApply');
    var rbBtn = document.getElementById('wctOtaRollback');

    pill.addEventListener('click', function () {
      modal.classList.remove('hidden');
      checkForOtaUpdate(false);
    });
    closeBtn.addEventListener('click', function () { modal.classList.add('hidden'); });
    modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.add('hidden'); });
    checkBtn.addEventListener('click', function () { checkForOtaUpdate(false); });
    applyBtn.addEventListener('click', applyOtaUpdate);
    rbBtn.addEventListener('click', async function () {
      try { sessionStorage.setItem('wct_ota_skip_auto', '1'); } catch (e) {}
      await clearOtaBundle();
      location.reload();
    });
  }

  async function checkForOtaUpdate(silent) {
    var st = document.getElementById('wctOtaStatus');
    var remVal = document.getElementById('wctOtaRemVal');
    var notesEl = document.getElementById('wctOtaNotes');
    var applyBtn = document.getElementById('wctOtaApply');
    var pill = document.getElementById('wctOtaPill');
    if (!silent && st) st.textContent = 'Checking GitHub mulpt/wraeclast-updates...';
    try {
      var res = await nativeRequest(OTA_MANIFEST_URL + '?cb=' + Date.now(), { timeout: 12000, responseType: 'text' });
      if (res.status < 200 || res.status >= 300) throw new Error('HTTP ' + res.status);
      var m = JSON.parse(res.text);
      if (!m || !m.version || !m.url) throw new Error('Invalid version.json');
      latestRemoteManifest = m;
      var hasNew = compareSemver(m.version, activeOtaMeta.version) > 0;
      if (remVal) remVal.textContent = 'v' + m.version + (m.displayVersion ? ' (' + m.displayVersion + ')' : '');
      if (notesEl && m.notes) notesEl.textContent = m.notes;
      if (pill) pill.classList.toggle('has-update', hasNew);
      if (applyBtn) applyBtn.classList.toggle('hidden', !hasNew);
      if (st) st.textContent = hasNew ? ('Update available: v' + m.version + ' — tap Update Now') : ('Up to date (v' + activeOtaMeta.version + ')');
      if (hasNew && silent) {
        var autoOn = true;
        try { autoOn = localStorage.getItem('wct_mobile_auto_ota_v1') !== '0'; } catch (e) {}
        var skipAuto = false;
        try { skipAuto = sessionStorage.getItem('wct_ota_skip_auto') === '1' || sessionStorage.getItem('wct_auto_ota_tried') === ('v' + m.version); } catch (e) {}
        if (autoOn && !skipAuto) {
          try { sessionStorage.setItem('wct_auto_ota_tried', 'v' + m.version); } catch (e) {}
          applyOtaUpdate();
        }
      }
    } catch (e) {
      if (!silent && st) st.textContent = 'Check failed: ' + String(e && e.message || e);
    }
  }

  async function applyOtaUpdate() {
    if (!latestRemoteManifest || !latestRemoteManifest.url) return;
    var st = document.getElementById('wctOtaStatus');
    var applyBtn = document.getElementById('wctOtaApply');
    if (applyBtn) applyBtn.disabled = true;
    try {
      if (st) st.textContent = 'Downloading ' + (latestRemoteManifest.displayVersion || ('v' + latestRemoteManifest.version)) + '...';
      var res = await nativeRequest(latestRemoteManifest.url + '?cb=' + Date.now(), { timeout: 30000, responseType: 'text' });
      if (res.status < 200 || res.status >= 300 || !res.text || res.text.indexOf('</html>') === -1) {
        throw new Error('Download incomplete (HTTP ' + res.status + ')');
      }
      if (latestRemoteManifest.sha256) {
        if (st) st.textContent = 'Verifying SHA-256 checksum...';
        var gotSha = await computeSha256Hex(res.text);
        if (gotSha.toLowerCase() !== String(latestRemoteManifest.sha256).toLowerCase()) {
          throw new Error('SHA-256 mismatch! Update aborted for safety.');
        }
      }
      if (st) st.textContent = 'Saving verified OTA bundle...';
      await saveOtaBundle({
        version: latestRemoteManifest.version,
        displayVersion: latestRemoteManifest.displayVersion || ('v' + latestRemoteManifest.version),
        sha256: latestRemoteManifest.sha256 || '',
        notes: latestRemoteManifest.notes || '',
        html: res.text,
        savedAt: Date.now()
      });
      if (st) st.textContent = 'Updated! Reloading app...';
      setTimeout(function () { location.reload(); }, 300);
    } catch (e) {
      if (st) st.textContent = 'Update error: ' + String(e && e.message || e);
      if (applyBtn) applyBtn.disabled = false;
    }
  }

  async function boot() {
    var subEl = document.getElementById('wctBootSub');
    try {
      var htmlText = '';
      var ota = await loadOtaBundle();
      if (ota && ota.html && ota.version && compareSemver(ota.version, BUNDLED_VERSION) > 0) {
        if (subEl) subEl.textContent = 'Loading OTA ' + (ota.displayVersion || ('v' + ota.version)) + '...';
        htmlText = ota.html;
        activeOtaMeta = {
          version: ota.version,
          displayVersion: ota.displayVersion || ('v' + ota.version),
          isOta: true,
          notes: ota.notes || ''
        };
      } else {
        if (subEl) subEl.textContent = 'Loading bundled ' + BUNDLED_DISPLAY + '...';
        var r = await origFetch('./wraeclast-terminal.html');
        if (!r.ok) throw new Error('Bundled terminal missing (HTTP ' + r.status + ')');
        htmlText = await r.text();
      }

      var parser = new DOMParser();
      var doc = parser.parseFromString(htmlText, 'text/html');
      var themeLink = document.getElementById('wctMobileThemeLink');

      doc.head.querySelectorAll('style').forEach(function (stNode) {
        var copy = document.createElement('style');
        copy.textContent = stNode.textContent;
        document.head.insertBefore(copy, themeLink);
      });
      if (doc.title) document.title = doc.title;

      var scriptTexts = [];
      doc.body.querySelectorAll('script').forEach(function (sc) {
        scriptTexts.push(sc.textContent || '');
        sc.parentNode.removeChild(sc);
      });

      var otaHost = document.getElementById('wctOtaHost');
      var bootSplash = document.getElementById('wctBootSplash');
      var bootStyle = document.getElementById('wctBootStyle');
      document.body.className = doc.body.className || 'has-ticker';
      var frag = document.createDocumentFragment();
      while (doc.body.firstChild) frag.appendChild(doc.body.firstChild);
      document.body.insertBefore(frag, otaHost);

      installIconResolver();

      for (var i = 0; i < scriptTexts.length; i++) {
        var sEl = document.createElement('script');
        sEl.textContent = scriptTexts[i];
        document.body.appendChild(sEl);
      }

      var brandSub = document.querySelector('.brand-sub span:last-child');
      if (brandSub) {
        var pTag = getPlatform() === 'ios' ? 'iOS' : (getPlatform() === 'android' ? 'Android' : 'Mobile');
        brandSub.textContent = 'PoE 2 \u00b7 ' + activeOtaMeta.displayVersion + ' \u00b7 ' + pTag;
      }
      installTouchChartSupport();
      mountOtaOverlay();

      if (bootSplash && bootSplash.parentNode) bootSplash.parentNode.removeChild(bootSplash);
      if (bootStyle && bootStyle.parentNode) bootStyle.parentNode.removeChild(bootStyle);

      setTimeout(function () { checkForOtaUpdate(true); }, 5000);
    } catch (err) {
      var sp = document.getElementById('wctBootSplash');
      if (sp) {
        sp.innerHTML =
          '<div class="wct-boot-title">Startup Error</div>' +
          '<div class="wct-boot-err">' + escHtml(String(err && err.message || err)) + '</div>' +
          '<button type="button" id="wctBootResetBtn" class="wct-boot-btn">Rollback to Bundled &amp; Reload</button>';
        var rb = document.getElementById('wctBootResetBtn');
        if (rb) rb.addEventListener('click', async function () { await clearOtaBundle(); location.reload(); });
      }
    }
  }

  async function notifyNative(title, body, id) {
    try {
      var cap = getCap();
      var ln = cap && cap.Plugins && cap.Plugins.LocalNotifications;
      if (ln && typeof ln.schedule === 'function') {
        var perm = await ln.checkPermissions();
        if (!perm || perm.display !== 'granted') {
          perm = await ln.requestPermissions();
        }
        if (perm && perm.display === 'granted') {
          await ln.schedule({
            notifications: [{
              id: Number(id) || Math.floor(Date.now() % 100000),
              title: String(title || 'Wraeclast Terminal'),
              body: String(body || ''),
              smallIcon: 'ic_stat_wct',
              schedule: { at: new Date(Date.now() + 250) }
            }]
          });
          return true;
        }
      }
    } catch (e) {}
    return false;
  }

  async function syncWidgetSnapshot(snapshotObj) {
    try {
      var payload = JSON.stringify(snapshotObj || {});
      var cap = getCap();
      var prefs = cap && cap.Plugins && cap.Plugins.Preferences;
      if (prefs && typeof prefs.set === 'function') {
        await prefs.set({ key: 'wct_widget_snapshot', value: payload });
      }
      try { localStorage.setItem('wct_widget_snapshot', payload); } catch (e2) {}
    } catch (e) {}
  }

  window.WCT_MOBILE = {
    boot: boot,
    checkOta: function () { return checkForOtaUpdate(false); },
    rollbackOta: clearOtaBundle,
    version: function () { return activeOtaMeta; },
    notify: notifyNative,
    syncWidgetSnapshot: syncWidgetSnapshot
  };
})();
