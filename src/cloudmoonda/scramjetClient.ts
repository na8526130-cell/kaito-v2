import EpoxyTransport from '@mercuryworkshop/epoxy-transport';
import { LibcurlClient } from '@mercuryworkshop/libcurl-transport';
import { ADBLOCK_INJECT_SNIPPET, isAdRequestUrl } from './adblockRules';

export const CLOUDMOON_URL = 'https://web.cloudmoonapp.com/';
const SC_PREFIX = '/~/sj/';

export interface ScramjetSession {
  dispose: () => void;
  reload: () => void;
}

function getWispUrl(): string {
  const configured = (import.meta.env.VITE_WISP_URL as string | undefined)?.trim();
  if (configured) {
    let parsed: URL;
    try {
      parsed = new URL(configured);
    } catch {
      throw new Error('VITE_WISP_URL の形式が正しくありません（例: wss://your-app.onrender.com/wisp/）。');
    }
    if (parsed.protocol !== 'wss:' && parsed.protocol !== 'ws:') {
      throw new Error('VITE_WISP_URL は ws:// または wss:// で始まる必要があります。');
    }
    if (!parsed.pathname.endsWith('/')) {
      parsed.pathname = `${parsed.pathname}/`;
    }
    return parsed.toString();
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/wisp/`;
}

function waitForActiveServiceWorker(registration: ServiceWorkerRegistration): Promise<ServiceWorker> {
  if (registration.active) {
    return Promise.resolve(registration.active);
  }
  const candidate = registration.installing || registration.waiting;
  if (!candidate) {
    return Promise.reject(new Error('Service Worker が利用できません。'));
  }
  return new Promise<ServiceWorker>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Service Worker の起動がタイムアウトしました。'));
    }, 15000);
    const onStateChange = () => {
      if (candidate.state === 'activated') {
        window.clearTimeout(timer);
        candidate.removeEventListener('statechange', onStateChange);
        resolve(registration.active || candidate);
      } else if (candidate.state === 'redundant') {
        window.clearTimeout(timer);
        candidate.removeEventListener('statechange', onStateChange);
        reject(new Error('Service Worker の登録が中断されました。'));
      }
    };
    candidate.addEventListener('statechange', onStateChange);
  });
}

function ensureGlobalsReady(): void {
  if (!window.$scramjet || !window.$scramjetController) {
    throw new Error('Scramjet スクリプトの読み込みに失敗しました。');
  }
}

async function createTransport(wispUrl: string) {
  // Prefer EpoxyTransport (fast WASM TLS over Wisp), fall back to LibcurlClient if needed.
  try {
    const epoxy = new EpoxyTransport({ wisp: wispUrl });
    await epoxy.init();
    return epoxy;
  } catch {
    try {
      const libcurl = new LibcurlClient({ wisp: wispUrl });
      await libcurl.init();
      return libcurl;
    } catch {
      const isVercelWithoutWisp =
        window.location.hostname.endsWith('.vercel.app') && !import.meta.env.VITE_WISP_URL;
      if (isVercelWithoutWisp) {
        throw new Error(
          'Vercel 上では WebSocket サーバーを動作できないため、Render 等の Wisp サーバー URL を環境変数 VITE_WISP_URL に設定してください。',
        );
      }
      throw new Error(`Wisp サーバー（${wispUrl}）への接続に失敗しました。`);
    }
  }
}

function createBlockedResponse(destination: string) {
  const { ScramjetHeaders } = window.$scramjet;
  const headers = new ScramjetHeaders();

  if (destination === 'script') {
    headers.set('content-type', 'application/javascript; charset=utf-8');
    headers.set('cache-control', 'no-store');
    return {
      body: '/* blocked */',
      headers,
      status: 200,
      statusText: 'OK',
    };
  }

  if (destination === 'style') {
    headers.set('content-type', 'text/css; charset=utf-8');
    return {
      body: '',
      headers,
      status: 200,
      statusText: 'OK',
    };
  }

  if (destination === 'image') {
    // 1x1 transparent GIF to prevent broken image icons inside layouts.
    const transparentGif = Uint8Array.from([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
      0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0x21, 0xf9, 0x04, 0x01, 0x00, 0x00, 0x00,
      0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02,
      0x44, 0x01, 0x00, 0x3b,
    ]).buffer;
    headers.set('content-type', 'image/gif');
    return {
      body: transparentGif,
      headers,
      status: 200,
      statusText: 'OK',
    };
  }

  headers.set('content-type', 'text/plain; charset=utf-8');
  return {
    body: '',
    headers,
    status: 200,
    statusText: 'OK',
  };
}

function injectAdblockIntoHtml(html: string): string {
  if (html.includes('id="cm-clean-style"')) {
    return html;
  }
  const headMatch = html.match(/<head(\s[^>]*)?>/i);
  if (headMatch && typeof headMatch.index === 'number') {
    const insertPos = headMatch.index + headMatch[0].length;
    return html.slice(0, insertPos) + ADBLOCK_INJECT_SNIPPET + html.slice(insertPos);
  }
  const bodyCloseMatch = html.match(/<\/body>/i);
  if (bodyCloseMatch && typeof bodyCloseMatch.index === 'number') {
    return (
      html.slice(0, bodyCloseMatch.index) +
      ADBLOCK_INJECT_SNIPPET +
      html.slice(bodyCloseMatch.index)
    );
  }
  return ADBLOCK_INJECT_SNIPPET + html;
}

async function readBodyAsText(body: unknown): Promise<string | null> {
  if (typeof body === 'string') return body;
  if (body instanceof ArrayBuffer) {
    return new TextDecoder('utf-8').decode(body);
  }
  if (body instanceof Blob) {
    return body.text();
  }
  if (body instanceof ReadableStream) {
    try {
      const response = new Response(body);
      return await response.text();
    } catch {
      return null;
    }
  }
  return null;
}

function attachAdblockPlugin(frame: InstanceType<Window['$scramjetController']['Frame']>): void {
  const { ManagedPlugin } = window.$scramjetController;

  class SilentAdblockPlugin extends ManagedPlugin {
    constructor() {
      super('silent-adblock', []);
    }

    override install(targetFrame: InstanceType<Window['$scramjetController']['Frame']>) {
      this.tap(targetFrame.hooks.fetch.intercept, (context, props) => {
        const targetUrl = context.parsed?.url?.href || context.request?.rawUrl?.href || '';
        if (targetUrl && isAdRequestUrl(targetUrl)) {
          const dest = context.parsed?.destination || context.request?.rawDestination || '';
          props.response = createBlockedResponse(dest);
        }
      });

      this.tap(targetFrame.hooks.fetch.response, async (context, props) => {
        const res = props.response;
        if (!res || res.status < 200 || res.status >= 300) return;
        const contentEncoding = res.headers.get('content-encoding');
        if (contentEncoding) return;
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const isHtml =
          contentType.includes('text/html') ||
          context.parsed?.destination === 'document' ||
          context.parsed?.destination === 'iframe';
        if (!isHtml) return;
        const html = await readBodyAsText(res.body);
        if (!html) return;
        res.body = injectAdblockIntoHtml(html);
        res.headers.delete('content-length');
      });
    }
  }

  const plugin = new SilentAdblockPlugin();
  plugin.install(frame);
}

export async function launchCloudMoon(
  iframe: HTMLIFrameElement,
  onFirstLoad: () => void,
): Promise<ScramjetSession> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('このブラウザは Service Worker に対応していません。');
  }

  ensureGlobalsReady();

  const registration = await navigator.serviceWorker.register('/cm-sw.js', {
    scope: SC_PREFIX,
    updateViaCache: 'none',
  });
  const serviceworker = await waitForActiveServiceWorker(registration);

  const wispUrl = getWispUrl();
  const transport = await createTransport(wispUrl);

  const { Controller } = window.$scramjetController;
  const controller = new Controller({
    serviceworker,
    transport,
    config: {
      prefix: SC_PREFIX,
      scramjetPath: '/cm-scramjet/scramjet.js',
      injectPath: '/cm-controller/controller.inject.js',
      wasmPath: '/cm-scramjet/scramjet.wasm',
      virtualWasmPath: 'scramjet.wasm.js',
    },
  });

  await controller.wait();

  const frame = controller.createFrame(iframe);
  attachAdblockPlugin(frame);

  let notified = false;
  const handleLoad = () => {
    if (!notified) {
      notified = true;
      onFirstLoad();
    }
  };
  iframe.addEventListener('load', handleLoad);
  frame.go(CLOUDMOON_URL);

  return {
    reload: () => frame.reload(),
    dispose: () => {
      iframe.removeEventListener('load', handleLoad);
    },
  };
}
