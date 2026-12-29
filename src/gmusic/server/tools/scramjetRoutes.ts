import type { Express, Request, Response } from 'express';
import express from 'express';
import fs from 'node:fs';
import type http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { baremuxPath } from '@mercuryworkshop/bare-mux/node';
import { scramjetPath } from '@mercuryworkshop/scramjet/path';
import { controllerPath } from '@mercuryworkshop/scramjet-controller/path';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';
import { AD_DOMAIN_REGEXES } from '../../../cloudmoonda/adblockRules.js';

const require = createRequire(import.meta.url);

function resolveLibcurlPath(): string {
  try {
    const entry = require.resolve('@mercuryworkshop/libcurl-transport');
    return path.dirname(entry);
  } catch {
    return path.resolve(
      process.cwd(),
      'node_modules',
      '@mercuryworkshop',
      'libcurl-transport',
      'dist'
    );
  }
}

function resolveEpoxyPath(): string {
  try {
    const entry = require.resolve('@mercuryworkshop/epoxy-transport');
    return path.dirname(entry);
  } catch {
    return path.resolve(
      process.cwd(),
      'node_modules',
      '@mercuryworkshop',
      'epoxy-transport',
      'dist'
    );
  }
}

function configureWispSafety(): void {
  // Restrict Wisp proxy strictly to public HTTP/HTTPS destinations (no loopback, private, or raw IPs)
  // and block ad/tracker domains for cloudmoonda and proxied sites.
  wisp.options.allow_udp_streams = false;
  wisp.options.allow_tcp_streams = true;
  wisp.options.allow_direct_ip = false;
  wisp.options.allow_private_ips = false;
  wisp.options.allow_loopback_ips = false;
  wisp.options.port_whitelist = [80, 443];
  wisp.options.hostname_blacklist = [
    /^localhost$/i,
    /^localhost\.localdomain$/i,
    /^ip6-localhost$/i,
    /^ip6-loopback$/i,
    /\.local$/i,
    /\.internal$/i,
    /^metadata(\.google\.internal)?$/i,
    ...AD_DOMAIN_REGEXES,
  ];
  wisp.options.stream_limit_per_host = 64;
  wisp.options.stream_limit_total = 256;
  wisp.options.parse_real_ip = true;
  wisp.options.wisp_version = 2;
}

function isAllowedWispOrigin(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  let originHost = '';
  try {
    originHost = new URL(origin).hostname.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');
  const host = String(req.headers.host || '')
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');

  if (forwardedHost && originHost === forwardedHost) return true;
  if (host && originHost === host) return true;
  return false;
}

const SCRAMJET_SW_JS = `/* Scramjet Service Worker */
importScripts('/scram/scramjet.all.js');

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function handleRequest(event) {
  try {
    await scramjet.loadConfig();
  } catch (_err) {
    // proceed with existing in-memory config
  }
  if (scramjet.route(event)) {
    return scramjet.fetch(event);
  }
  return fetch(event.request);
}

self.addEventListener('fetch', (event) => {
  event.respondWith(handleRequest(event));
});
`;

const SCRAMJET_APP_JS = `/* Scramjet-App Browser Shell */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var rawInitialUrl = (params.get('url') || '').trim();
  var rawFallback = (params.get('fallback') || '').trim();
  var rawTitle = (params.get('title') || 'Manga Viewer').trim();

  var urlForm = document.getElementById('sj-form');
  var urlInput = document.getElementById('sj-url');
  var backBtn = document.getElementById('sj-back');
  var fwdBtn = document.getElementById('sj-forward');
  var reloadBtn = document.getElementById('sj-reload');
  var fallbackBtn = document.getElementById('sj-fallback');
  var fallbackBtn2 = document.getElementById('sj-fallback-banner');
  var loadingEl = document.getElementById('sj-loading');
  var loadingTextEl = document.getElementById('sj-loading-text');
  var errorBox = document.getElementById('sj-error');
  var errorMsg = document.getElementById('sj-error-msg');
  var frameHost = document.getElementById('sj-frame-host');
  var titleEl = document.getElementById('sj-title');

  var activeFrame = null;
  var scramjetController = null;
  var swReady = false;

  if (titleEl && rawTitle) {
    titleEl.textContent = rawTitle;
    document.title = rawTitle + ' - Scramjet';
  }

  function withTimeout(promise, ms, label) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          reject(new Error(label + ' がタイムアウトしました (' + Math.round(ms / 1000) + '秒)'));
        }
      }, ms);
      Promise.resolve(promise).then(
        function (val) {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(val);
          }
        },
        function (err) {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(err);
          }
        }
      );
    });
  }

  function sanitizeHttpUrl(input) {
    var trimmed = String(input || '').trim();
    if (!trimmed) return '';
    if (!/^https?:\\/\\//i.test(trimmed)) {
      if (/^[a-z0-9-]+(\\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
        trimmed = 'https://' + trimmed;
      } else {
        return 'https://duckduckgo.com/?q=' + encodeURIComponent(trimmed);
      }
    }
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return '';
      }
      return parsed.href;
    } catch (_err) {
      return '';
    }
  }

  function sanitizeLocalFallback(pathStr) {
    if (!pathStr || !pathStr.startsWith('/') || pathStr.startsWith('//')) {
      return '';
    }
    return pathStr;
  }

  var safeFallback = sanitizeLocalFallback(rawFallback);
  if (safeFallback) {
    if (fallbackBtn) {
      fallbackBtn.hidden = false;
      fallbackBtn.addEventListener('click', function () {
        window.location.href = safeFallback;
      });
    }
    if (fallbackBtn2) {
      fallbackBtn2.hidden = false;
      fallbackBtn2.addEventListener('click', function () {
        window.location.href = safeFallback;
      });
    }
  }

  function showError(message) {
    if (loadingEl) loadingEl.hidden = true;
    if (errorMsg) errorMsg.textContent = message;
    if (errorBox) errorBox.hidden = false;
  }

  function hideError() {
    if (errorBox) errorBox.hidden = true;
  }

  function setStatus(text) {
    if (loadingTextEl) loadingTextEl.textContent = text;
  }

  function waitForRegistrationActive(reg) {
    return new Promise(function (resolve, reject) {
      if (reg.active && reg.active.state === 'activated') {
        resolve(reg);
        return;
      }
      var worker = reg.installing || reg.waiting || reg.active;
      if (!worker) {
        reject(new Error('Service Worker インスタンスが見つかりません。'));
        return;
      }
      if (worker.state === 'activated') {
        resolve(reg);
        return;
      }
      if (worker.state === 'redundant') {
        reject(new Error('Service Worker の登録が無効になりました。'));
        return;
      }
      var onStateChange = function () {
        if (worker.state === 'activated') {
          worker.removeEventListener('statechange', onStateChange);
          resolve(reg);
        } else if (worker.state === 'redundant') {
          worker.removeEventListener('statechange', onStateChange);
          reject(new Error('Service Worker の起動に失敗しました。'));
        }
      };
      worker.addEventListener('statechange', onStateChange);
    });
  }

  async function registerScramjetSW() {
    if (!window.isSecureContext) {
      throw new Error('Scramjet は HTTPS 環境でのみ利用できます。');
    }
    if (!('serviceWorker' in navigator)) {
      throw new Error('このブラウザ環境は Service Worker に対応していません。');
    }
    var reg = await withTimeout(
      navigator.serviceWorker.register('/scramjet/sw.js', {
        scope: '/scramjet/service/',
        updateViaCache: 'none',
      }),
      8000,
      'Service Worker 登録'
    );
    await withTimeout(waitForRegistrationActive(reg), 8000, 'Service Worker 有効化');
    return reg;
  }

  async function initTransport() {
    var BareMuxMod = await withTimeout(import('/baremux/index.mjs'), 8000, 'BareMux 読み込み');
    var BareMuxConnection = BareMuxMod.BareMuxConnection || (BareMuxMod.default && BareMuxMod.default.BareMuxConnection);
    if (!BareMuxConnection) {
      throw new Error('BareMux の初期化に失敗しました。');
    }
    var connection = new BareMuxConnection('/baremux/worker.js');
    var wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    var wispUrl = wsProto + '//' + window.location.host + '/wisp/';
    var currentTransport = '';
    try {
      currentTransport = await withTimeout(connection.getTransport(), 5000, '通信方式確認');
    } catch (_err) {
      currentTransport = '';
    }
    if (currentTransport !== '/scramjet/libcurl-shim.mjs') {
      await withTimeout(
        connection.setTransport('/scramjet/libcurl-shim.mjs', [{ wisp: wispUrl, websocket: wispUrl }]),
        10000,
        'libcurl 通信設定'
      );
    }
  }

  async function bootstrap() {
    var initialTarget = sanitizeHttpUrl(rawInitialUrl);
    if (initialTarget && urlInput) {
      urlInput.value = initialTarget;
    }

    try {
      hideError();
      setStatus('Scramjet を初期化しています...');

      if (typeof window.$scramjetLoadController !== 'function') {
        throw new Error('Scramjet スクリプトの読み込みに失敗しました。');
      }

      var ctrlMod = window.$scramjetLoadController();
      var ScramjetController = ctrlMod.ScramjetController;

      scramjetController = new ScramjetController({
        prefix: '/scramjet/service/',
        files: {
          wasm: '/scram/scramjet.wasm.wasm',
          all: '/scram/scramjet.all.js',
          sync: '/scram/scramjet.sync.js',
        },
      });

      await withTimeout(scramjetController.init(), 8000, 'Scramjet 初期化');

      setStatus('Service Worker を登録しています...');
      await registerScramjetSW();

      setStatus('Wisp / libcurl 通信を接続しています...');
      await initTransport();

      swReady = true;

      activeFrame = scramjetController.createFrame();
      activeFrame.frame.id = 'sj-iframe';
      activeFrame.frame.title = rawTitle;
      activeFrame.frame.className = 'sj-iframe';
      activeFrame.frame.setAttribute(
        'allow',
        'autoplay; fullscreen; clipboard-read; clipboard-write'
      );

      activeFrame.addEventListener('urlchange', function (ev) {
        if (ev && ev.url && urlInput) {
          urlInput.value = ev.url;
        }
        if (loadingEl) loadingEl.hidden = true;
      });

      activeFrame.frame.addEventListener('load', function () {
        if (loadingEl) loadingEl.hidden = true;
      });

      if (frameHost) {
        frameHost.appendChild(activeFrame.frame);
      }

      if (initialTarget) {
        setStatus('ページを読み込んでいます...');
        activeFrame.go(initialTarget);
        setTimeout(function () {
          if (loadingEl) loadingEl.hidden = true;
        }, 6000);
      } else {
        if (loadingEl) loadingEl.hidden = true;
      }
    } catch (err) {
      var msg = err && err.message ? err.message : 'Scramjet の起動に失敗しました。';
      showError(msg);
    }
  }

  if (urlForm) {
    urlForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!urlInput) return;
      var target = sanitizeHttpUrl(urlInput.value);
      if (!target) {
        showError('有効な HTTP / HTTPS の URL を入力してください。');
        return;
      }
      urlInput.value = target;
      if (!swReady || !activeFrame) {
        window.location.href =
          '/scramjet/?url=' +
          encodeURIComponent(target) +
          (safeFallback ? '&fallback=' + encodeURIComponent(safeFallback) : '') +
          '&title=' +
          encodeURIComponent(rawTitle);
        return;
      }
      hideError();
      if (loadingEl) {
        loadingEl.hidden = false;
        setStatus('ページを読み込んでいます...');
      }
      activeFrame.go(target);
      setTimeout(function () {
        if (loadingEl) loadingEl.hidden = true;
      }, 6000);
    });
  }

  if (backBtn) {
    backBtn.addEventListener('click', function () {
      if (activeFrame) activeFrame.back();
    });
  }
  if (fwdBtn) {
    fwdBtn.addEventListener('click', function () {
      if (activeFrame) activeFrame.forward();
    });
  }
  if (reloadBtn) {
    reloadBtn.addEventListener('click', function () {
      if (activeFrame) {
        if (loadingEl) {
          loadingEl.hidden = false;
          setStatus('再読み込みしています...');
        }
        activeFrame.reload();
        setTimeout(function () {
          if (loadingEl) loadingEl.hidden = true;
        }, 6000);
      } else {
        window.location.reload();
      }
    });
  }

  bootstrap();
})();
`;

const SCRAMJET_INDEX_HTML = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Scramjet Manga Proxy</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; width: 100%; background: #0a0a0d; color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; overflow: hidden; }
    .sj-shell { display: flex; flex-direction: column; height: 100%; width: 100%; }
    .sj-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 10px; background: #141418; border-bottom: 1px solid #27272a; flex-shrink: 0; }
    .sj-badge { font-size: 11px; font-weight: 700; color: #f87171; background: rgba(220, 38, 38, 0.14); border: 1px solid rgba(239, 68, 68, 0.35); padding: 2px 7px; border-radius: 6px; white-space: nowrap; }
    .sj-title { font-size: 12px; font-weight: 700; color: #e4e4e7; white-space: nowrap; max-width: 140px; overflow: hidden; text-overflow: ellipsis; }
    .sj-nav { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
    .sj-btn { background: #1f1f25; color: #e4e4e7; border: 1px solid #2e2e36; border-radius: 7px; height: 30px; min-width: 30px; padding: 0 9px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: background 0.15s; white-space: nowrap; }
    .sj-btn:hover { background: #2c2c35; }
    .sj-btn-accent { background: #dc2626; border-color: #ef4444; color: #fff; }
    .sj-btn-accent:hover { background: #b91c1c; }
    .sj-form { display: flex; align-items: center; gap: 6px; flex: 1 1 200px; min-width: 0; }
    .sj-url { flex: 1; min-width: 0; height: 30px; padding: 0 10px; border-radius: 7px; border: 1px solid #2e2e36; background: #0d0d11; color: #f4f4f5; font-size: 12px; outline: none; }
    .sj-url:focus { border-color: #ef4444; }
    .sj-stage { position: relative; flex: 1; min-height: 0; width: 100%; background: #0d0d10; }
    .sj-frame-host { width: 100%; height: 100%; }
    .sj-iframe { width: 100%; height: 100%; border: 0; display: block; background: #fff; }
    .sj-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; background: rgba(10, 10, 13, 0.94); text-align: center; z-index: 10; }
    .sj-overlay[hidden] { display: none; }
    .sj-spinner { width: 28px; height: 28px; border-radius: 50%; border: 3px solid #27272a; border-top-color: #ef4444; animation: sj-spin 0.8s linear infinite; }
    @keyframes sj-spin { to { transform: rotate(360deg); } }
    .sj-status { font-size: 13px; color: #d4d4d8; font-weight: 500; }
    .sj-error-title { font-size: 14px; color: #fca5a5; font-weight: 700; }
    .sj-error-msg { font-size: 12px; color: #d4d4d8; max-width: 440px; line-height: 1.5; }
    @media (max-width: 640px) {
      .sj-title { display: none; }
      .sj-form { order: 2; flex: 1 1 100%; }
      .sj-nav { order: 1; }
      #sj-fallback { order: 1; margin-left: auto; }
    }
  </style>
</head>
<body>
  <div class="sj-shell">
    <div class="sj-bar">
      <span class="sj-badge">Scramjet</span>
      <span id="sj-title" class="sj-title">Manga</span>
      <div class="sj-nav">
        <button id="sj-back" class="sj-btn" type="button" title="戻る">&larr;</button>
        <button id="sj-forward" class="sj-btn" type="button" title="進む">&rarr;</button>
        <button id="sj-reload" class="sj-btn" type="button" title="再読込">&#x21bb;</button>
      </div>
      <form id="sj-form" class="sj-form">
        <input id="sj-url" class="sj-url" type="text" placeholder="https://..." autocomplete="off" spellcheck="false" />
        <button class="sj-btn sj-btn-accent" type="submit">移動</button>
      </form>
      <button id="sj-fallback" class="sj-btn" type="button" hidden title="従来のプロキシへ切り替え">従来版</button>
    </div>

    <div class="sj-stage">
      <div id="sj-frame-host" class="sj-frame-host"></div>

      <div id="sj-loading" class="sj-overlay">
        <div class="sj-spinner"></div>
        <p id="sj-loading-text" class="sj-status">Scramjet を準備しています...</p>
      </div>

      <div id="sj-error" class="sj-overlay" hidden>
        <p class="sj-error-title">Scramjet で開けませんでした</p>
        <p id="sj-error-msg" class="sj-error-msg"></p>
        <button id="sj-fallback-banner" class="sj-btn sj-btn-accent" type="button" hidden>従来のプロキシで開く</button>
      </div>
    </div>
  </div>

  <script src="/scram/scramjet.all.js"></script>
  <script src="/scramjet/app.js"></script>
</body>
</html>
`;

const LIBCURL_SHIM_MJS = `import LibcurlClient from '/libcurl/index.mjs';

function toHeaderTuples(headers) {
  if (!headers) return [];
  if (headers instanceof Headers) return Array.from(headers.entries());
  if (Array.isArray(headers)) {
    return headers.map(function (pair) {
      return [String(pair[0]), Array.isArray(pair[1]) ? pair[1].join(', ') : String(pair[1])];
    });
  }
  if (typeof headers[Symbol.iterator] === 'function') {
    return Array.from(headers);
  }
  var out = [];
  var entries = Object.entries(headers);
  for (var i = 0; i < entries.length; i++) {
    var k = entries[i][0];
    var v = entries[i][1];
    if (Array.isArray(v)) {
      for (var j = 0; j < v.length; j++) out.push([k, String(v[j])]);
    } else if (v !== undefined && v !== null) {
      out.push([k, String(v)]);
    }
  }
  return out;
}

function toHeaderObject(headers) {
  if (!headers) return {};
  if (!Array.isArray(headers) && !(headers instanceof Headers) && typeof headers === 'object') {
    return headers;
  }
  var entries = headers instanceof Headers ? Array.from(headers.entries()) : headers;
  var out = {};
  for (var i = 0; i < entries.length; i++) {
    var key = String(entries[i][0]).toLowerCase();
    var val = String(entries[i][1]);
    if (Object.prototype.hasOwnProperty.call(out, key)) {
      if (Array.isArray(out[key])) out[key].push(val);
      else out[key] = [out[key], val];
    } else {
      out[key] = val;
    }
  }
  return out;
}

export class LibcurlCompatClient extends LibcurlClient {
  async request(remote, method, body, headers, signal) {
    var res = await super.request(remote, method, body, toHeaderTuples(headers), signal);
    return {
      body: res.body,
      headers: toHeaderObject(res.headers),
      status: res.status,
      statusText: res.statusText,
    };
  }

  connect(url, protocols, requestHeaders, onopen, onmessage, onclose, onerror) {
    return super.connect(url, protocols, toHeaderTuples(requestHeaders), onopen, onmessage, onclose, onerror);
  }
}

export default LibcurlCompatClient;
`;

export function registerScramjetRoutes(app: Express, server: http.Server): void {
  configureWispSafety();
  const libcurlPath = resolveLibcurlPath();
  const epoxyPath = resolveEpoxyPath();
  const isProd = process.env.NODE_ENV === 'production';
  const scramV1Path = path.resolve(process.cwd(), 'public', 'scram-v1');

  const applyCorpHeader = (_req: Request, res: Response, next: () => void) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    next();
  };

  // Scramjet v1.1.0 isolated assets for manga tools (MangaRW / Momon-ga)
  app.use('/scram', applyCorpHeader, express.static(scramV1Path, { maxAge: '1d' }));
  app.use('/baremux', applyCorpHeader, express.static(baremuxPath, { maxAge: '1d' }));
  app.use('/libcurl', applyCorpHeader, express.static(libcurlPath, { maxAge: '1d' }));
  app.use(
    '/epoxy',
    applyCorpHeader,
    express.static(epoxyPath, {
      maxAge: isProd ? '1d' : 0,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      },
    })
  );

  // Scramjet v2 + Scramjet Controller isolated assets for cloudmoonda
  app.use(
    '/cm-scramjet',
    applyCorpHeader,
    express.static(scramjetPath, {
      maxAge: isProd ? '1d' : 0,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      },
    })
  );
  app.use(
    '/cm-controller',
    applyCorpHeader,
    express.static(controllerPath, {
      maxAge: isProd ? '1d' : 0,
    })
  );

  const cmSwPath = isProd
    ? path.resolve(process.cwd(), 'dist', 'cm-sw.js')
    : path.resolve(process.cwd(), 'public', 'cm-sw.js');
  app.get('/cm-sw.js', (_req: Request, res: Response) => {
    const fallbackSw = path.resolve(process.cwd(), 'public', 'cm-sw.js');
    const targetSw = fs.existsSync(cmSwPath) ? cmSwPath : fallbackSw;
    if (!fs.existsSync(targetSw)) {
      res.status(404).type('text/plain').send('Service worker not found');
      return;
    }
    res.setHeader('Service-Worker-Allowed', '/~/sj/');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(targetSw);
  });

  app.get(['/cloudmoonda', '/cloudmoonda/'], (_req: Request, res: Response) => {
    if (isProd) {
      const htmlPath = path.resolve(process.cwd(), 'dist', 'cloudmoonda.html');
      if (fs.existsSync(htmlPath)) {
        res.sendFile(htmlPath);
        return;
      }
    }
    res.redirect(302, '/cloudmoonda.html');
  });

  app.use('/~/sj', (_req: Request, res: Response) => {
    res.status(503).type('text/plain').send('Service worker is initializing. Please reload.');
  });

  // Scramjet v2 isolated Service Worker & prefix fallback for unblock browser
  const unblockSwPath = isProd
    ? path.resolve(process.cwd(), 'dist', 'unblock-sw.js')
    : path.resolve(process.cwd(), 'public', 'unblock-sw.js');
  app.get('/unblock-sw.js', (_req: Request, res: Response) => {
    const fallbackSw = path.resolve(process.cwd(), 'public', 'unblock-sw.js');
    const targetSw = fs.existsSync(unblockSwPath) ? unblockSwPath : fallbackSw;
    if (!fs.existsSync(targetSw)) {
      res.status(404).type('text/plain').send('Service worker not found');
      return;
    }
    res.setHeader('Service-Worker-Allowed', '/~/ub/');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(targetSw);
  });

  app.use('/~/ub', (_req: Request, res: Response) => {
    res.status(503).type('text/plain').send('Service worker is initializing. Please reload.');
  });

  app.get('/scramjet/libcurl-shim.mjs', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.send(LIBCURL_SHIM_MJS);
  });

  app.get('/scramjet/sw.js', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Service-Worker-Allowed', '/scramjet/');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(SCRAMJET_SW_JS);
  });

  app.get('/scramjet/app.js', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(SCRAMJET_APP_JS);
  });

  app.get(['/scramjet', '/scramjet/', '/scramjet/index.html'], (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.send(SCRAMJET_INDEX_HTML);
  });

  server.on('upgrade', (req, socket, head) => {
    const rawUrl = req.url || '';
    const qIndex = rawUrl.indexOf('?');
    const reqPath = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
    const query = qIndex === -1 ? '' : rawUrl.slice(qIndex);
    if (reqPath !== '/wisp' && !reqPath.startsWith('/wisp/')) {
      return;
    }
    if (!isAllowedWispOrigin(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    // Wisp server requires a trailing slash for the multiplexed protocol endpoint.
    if (reqPath === '/wisp') {
      req.url = '/wisp/' + query;
    }
    wisp.routeRequest(req, socket as any, head);
  });
}
