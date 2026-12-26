import type { ExtractedStream, MediaItem, StreamFormat } from '../types/media';

// Faithful port of https://github.com/a22621917-lgtm/ka (海斗tube InnerTube direct client)

const YT_API_BASES = [
  'https://www.googleapis.com/youtubei/v1',
  'https://youtubei.googleapis.com/youtubei/v1',
];

export type KaRegionKey = 'JP|ja' | 'US|en' | 'KR|ko' | 'GB|en' | 'TW|zh-TW';
export type KaCategoryKey = 'trend' | 'shorts' | 'music' | 'gaming' | 'anime' | 'live' | 'tech';

export const KA_REGIONS: Record<
  KaRegionKey,
  { gl: string; hl: string; trendQuery: string; label: string }
> = {
  'JP|ja': {
    gl: 'JP',
    hl: 'ja',
    trendQuery: '急上昇 トレンド 日本 人気動画',
    label: '日本',
  },
  'US|en': {
    gl: 'US',
    hl: 'en',
    trendQuery: 'trending popular videos today',
    label: 'アメリカ',
  },
  'KR|ko': {
    gl: 'KR',
    hl: 'ko',
    trendQuery: '인기 급상승 동영상',
    label: '韓国',
  },
  'GB|en': {
    gl: 'GB',
    hl: 'en',
    trendQuery: 'trending uk popular videos',
    label: 'イギリス',
  },
  'TW|zh-TW': {
    gl: 'TW',
    hl: 'zh-TW',
    trendQuery: '發燒影片 熱門',
    label: '台湾',
  },
};

export const KA_CATEGORY_TABS: Array<{ key: KaCategoryKey; label: string }> = [
  { key: 'trend', label: 'トレンド' },
  { key: 'shorts', label: 'ショート' },
  { key: 'music', label: '音楽' },
  { key: 'gaming', label: 'ゲーム' },
  { key: 'anime', label: 'アニメ' },
  { key: 'live', label: 'ライブ' },
  { key: 'tech', label: 'テクノロジー' },
];

export const KA_CATEGORY_QUERIES: Record<Exclude<KaCategoryKey, 'trend'>, Record<string, string>> = {
  shorts: {
    JP: '#shorts ショート動画 人気',
    US: '#shorts viral trending',
    KR: '#shorts 쇼츠 인기',
    GB: '#shorts trending uk',
    TW: '#shorts 熱門 短影音',
  },
  music: {
    JP: '音楽 MV 人気 J-POP ボカロ',
    US: 'music official video popular',
    KR: 'K-POP MV 인기 음악',
    GB: 'music video trending uk',
    TW: '華語流行音樂 MV',
  },
  gaming: {
    JP: 'ゲーム 実況 マイクラ Apex',
    US: 'gaming playthrough popular',
    KR: '게임 실황 인기',
    GB: 'gaming trending',
    TW: '遊戲實況 熱門',
  },
  anime: {
    JP: 'アニメ 公式 PV OP ED',
    US: 'anime official trailer pv',
    KR: '애니메이션 공식 PV',
    GB: 'anime official trailer',
    TW: '動畫 官方 PV',
  },
  live: {
    JP: 'ライブ配信 生放送 配信中',
    US: 'live stream now',
    KR: '실시간 스트리밍 라이브',
    GB: 'live stream now',
    TW: '直播中 實況',
  },
  tech: {
    JP: 'ガジェット プログラミング 解説',
    US: 'tech review programming',
    KR: 'IT 테크 리뷰',
    GB: 'tech review',
    TW: '科技 開箱 評測',
  },
};

function getClients(gl: string, hl: string) {
  return {
    WEB: {
      clientName: 'WEB',
      clientVersion: '2.20260708.00.00',
      hl,
      gl,
    },
    WEB_SAFARI: {
      clientName: 'WEB',
      clientVersion: '2.20260708.00.00',
      browserName: 'Safari',
      osName: 'Macintosh',
      hl,
      gl,
    },
    MWEB: {
      clientName: 'MWEB',
      clientVersion: '2.20260708.00.00',
      osName: 'iOS',
      osVersion: '18.3',
      hl,
      gl,
    },
    ANDROID_VR: {
      clientName: 'ANDROID_VR',
      clientVersion: '1.60.19',
      androidSdkVersion: 32,
      osName: 'Android',
      osVersion: '12L',
      deviceMake: 'Oculus',
      deviceModel: 'Quest 3',
      hl,
      gl,
    },
    ANDROID_VR_ALT: {
      clientName: 'ANDROID_VR',
      clientVersion: '1.56.21',
      androidSdkVersion: 32,
      osName: 'Android',
      osVersion: '12L',
      deviceMake: 'Oculus',
      deviceModel: 'Quest 3',
      hl,
      gl,
    },
    ANDROID: {
      clientName: 'ANDROID',
      clientVersion: '20.03.35',
      osName: 'Android',
      osVersion: '14',
      androidSdkVersion: 34,
      hl,
      gl,
    },
    ANDROID_SDKLESS: {
      clientName: 'ANDROID',
      clientVersion: '20.10.38',
      osName: 'Android',
      osVersion: '15',
      hl,
      gl,
    },
    IOS: {
      clientName: 'IOS',
      clientVersion: '20.03.02',
      deviceMake: 'Apple',
      deviceModel: 'iPhone16,2',
      osName: 'iPhone',
      osVersion: '18.2.1.22C161',
      hl,
      gl,
    },
    IOS_ALT: {
      clientName: 'IOS',
      clientVersion: '20.11.6',
      deviceMake: 'Apple',
      deviceModel: 'iPhone16,2',
      osName: 'iPhone',
      osVersion: '18.3.2.22D82',
      hl,
      gl,
    },
    VISIONOS: {
      clientName: 'VISIONOS',
      clientVersion: '1.02',
      deviceMake: 'Apple',
      deviceModel: 'RealityDevice17,1',
      osName: 'visionOS',
      osVersion: '26.5.23O471',
      hl,
      gl,
    },
    TVHTML5: {
      clientName: 'TVHTML5',
      clientVersion: '7.20260707.07.00',
      platform: 'TV',
      hl,
      gl,
    },
  } as const;
}

export type InnerTubeClientKey = keyof ReturnType<typeof getClients>;

// Origin:null sandboxed iframe bridge HTML (matches ka repo with base64 thumbnail support)
export const KA_BRIDGE_SRCDOC =
  "<!DOCTYPE html><html><head><meta name='referrer' content='no-referrer'></head><body><script>" +
  "function abToDataUrl(buf, ctRaw) {" +
  "  const bytes = new Uint8Array(buf);" +
  "  let bin = '';" +
  "  for (let i = 0; i < bytes.length; i += 8192) {" +
  "    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));" +
  "  }" +
  "  const ctClean = String(ctRaw || 'image/jpeg').split(';')[0].trim().toLowerCase();" +
  "  const ct = ctClean.indexOf('image/') === 0 ? ctClean : 'image/jpeg';" +
  "  return 'data:' + ct + ';base64,' + btoa(bin);" +
  "}" +
  "window.addEventListener('message', async (ev) => {" +
  "  const d = ev.data;" +
  "  if (!d || d.type !== 'KT_BRIDGE_FETCH') return;" +
  "  const ac = typeof AbortController === 'function' ? new AbortController() : null;" +
  "  const t = ac && d.timeoutMs ? setTimeout(() => ac.abort(), d.timeoutMs) : 0;" +
  "  try {" +
  "    const opts = { method: d.method || 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' };" +
  "    if (ac) opts.signal = ac.signal;" +
  "    if (d.body) {" +
  "      opts.headers = { 'Content-Type': 'text/plain;charset=UTF-8' };" +
  "      opts.body = typeof d.body === 'string' ? d.body : JSON.stringify(d.body);" +
  "    }" +
  "    const r = await fetch(d.url, opts);" +
  "    if (d.probeOnly) {" +
  "      if (r.body && typeof r.body.cancel === 'function') r.body.cancel().catch(() => {});" +
  "      if (r.ok) ev.source.postMessage({ type: 'KT_BRIDGE_RES', id: d.id, ok: true, status: r.status }, '*');" +
  "      else ev.source.postMessage({ type: 'KT_BRIDGE_RES', id: d.id, ok: false, status: r.status, error: 'HTTP ' + r.status }, '*');" +
  "      return;" +
  "    }" +
  "    if (d.asDataUrl) {" +
  "      if (!r.ok) { ev.source.postMessage({ type: 'KT_BRIDGE_RES', id: d.id, ok: false, status: r.status, error: 'HTTP ' + r.status }, '*'); return; }" +
  "      const ab = await r.arrayBuffer();" +
  "      const dataUrl = abToDataUrl(ab, r.headers.get('content-type'));" +
  "      ev.source.postMessage({ type: 'KT_BRIDGE_RES', id: d.id, ok: true, status: r.status, dataUrl }, '*');" +
  "      return;" +
  "    }" +
  "    const text = await r.text();" +
  "    let json = null;" +
  "    try { json = JSON.parse(text); } catch (_) {}" +
  "    ev.source.postMessage({ type: 'KT_BRIDGE_RES', id: d.id, ok: r.ok, status: r.status, text, json }, '*');" +
  "  } catch (err) {" +
  "    ev.source.postMessage({ type: 'KT_BRIDGE_RES', id: d.id, ok: false, error: String(err && err.message || err) }, '*');" +
  "  } finally {" +
  "    if (t) clearTimeout(t);" +
  "  }" +
  "});" +
  "window.parent.postMessage({ type: 'KT_BRIDGE_READY' }, '*');" +
  '</script></body></html>';

function getText(obj: any): string {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (typeof obj.content === 'string') return obj.content;
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r: any) => r?.text || '').join('');
  }
  return '';
}

function pickThumb(thumbs: unknown, vid: string): string {
  if (Array.isArray(thumbs) && thumbs.length > 0) {
    const valid = thumbs.filter((t: any) => t?.url && String(t.url).startsWith('http'));
    if (valid.length > 0) {
      valid.sort((a: any, b: any) => (b.width || 0) - (a.width || 0));
      return String(valid[0].url);
    }
  }
  return vid ? `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/hqdefault.jpg` : '';
}

function cleanMimeType(rawMime: unknown): string {
  return String(rawMime || '').split(';')[0].trim().toLowerCase();
}

function canPlayVideoMime(mimeType: unknown): boolean {
  const m = String(mimeType || '').toLowerCase();
  if (!m) return true;
  if (m.includes('av01') || m.includes('av1')) return false;
  try {
    const el = document.createElement('video');
    const ans = el.canPlayType(m);
    if (ans === 'probably' || ans === 'maybe') return true;
  } catch {
    // ignore
  }
  return m.includes('mp4') || m.includes('avc1') || m.includes('webm') || m.includes('vp9');
}

function canPlayAudioMime(mimeType: unknown): boolean {
  const m = String(mimeType || '').toLowerCase();
  if (!m) return true;
  try {
    const el = document.createElement('audio');
    const ans = el.canPlayType(m);
    if (ans === 'probably' || ans === 'maybe') return true;
  } catch {
    // ignore
  }
  return m.includes('mp4a') || m.includes('mp4') || m.includes('opus') || m.includes('webm');
}

function getCodecPriority(mimeType: unknown): number {
  const m = String(mimeType || '').toLowerCase();
  if (m.includes('avc1') || m.includes('mp4')) return 3;
  if (m.includes('vp9') || m.includes('webm')) return 2;
  return 1;
}

export function extractKaVideos(root: unknown): MediaItem[] {
  const items: MediaItem[] = [];
  const seen = new Set<string>();

  function walk(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const el of node) walk(el);
      return;
    }
    const obj = node as Record<string, any>;
    const vr = obj.videoRenderer || obj.compactVideoRenderer || obj.gridVideoRenderer;

    if (vr && vr.videoId && typeof vr.videoId === 'string') {
      const vid = vr.videoId;
      if (!seen.has(vid)) {
        seen.add(vid);
        const len = getText(vr.lengthText);
        const badgeLive =
          Array.isArray(vr.badges) &&
          vr.badges.some((b: any) => String(b?.metadataBadgeRenderer?.label || '').includes('LIVE'));
        const byline = vr.ownerText || vr.longBylineText || vr.shortBylineText;
        const channelId =
          byline?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId ||
          vr.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer
            ?.navigationEndpoint?.browseEndpoint?.browseId ||
          '';
        const avThumbs =
          vr.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer
            ?.thumbnail?.thumbnails || vr.channelThumbnail?.thumbnails;

        items.push({
          id: `youtube:${vid}`,
          platform: 'youtube',
          videoId: vid,
          url: `https://www.youtube.com/watch?v=${vid}`,
          title: getText(vr.title) || 'YouTube動画',
          channelName: getText(byline) || 'YouTube',
          channelId: channelId || undefined,
          channelAvatar: Array.isArray(avThumbs) && avThumbs[0]?.url ? String(avThumbs[0].url) : undefined,
          views: getText(vr.viewCountText || vr.shortViewCountText),
          published: getText(vr.publishedTimeText),
          duration: len,
          isLive: badgeLive || len === 'LIVE',
          thumbnail: pickThumb(vr.thumbnail?.thumbnails, vid),
          source: 'ka-innertube',
        });
      }
      return;
    }

    const reel = obj.reelItemRenderer;
    if (reel && reel.videoId && typeof reel.videoId === 'string') {
      const vid = reel.videoId;
      if (!seen.has(vid)) {
        seen.add(vid);
        items.push({
          id: `youtube:${vid}`,
          platform: 'youtube',
          videoId: vid,
          url: `https://www.youtube.com/shorts/${vid}`,
          title: getText(reel.headline) || 'ショート動画',
          channelName: 'YouTube',
          views: getText(reel.viewCountText),
          duration: 'Shorts',
          isLive: false,
          thumbnail: pickThumb(reel.thumbnail?.thumbnails, vid),
          source: 'ka-innertube',
        });
      }
      return;
    }

    const sl = obj.shortsLockupViewModel;
    if (sl) {
      const vid =
        sl?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
        String(sl?.entityId || '').replace(/^shorts-shelf-item-/, '');
      if (vid && /^[A-Za-z0-9_-]{11}$/.test(vid) && !seen.has(vid)) {
        seen.add(vid);
        const titleTxt =
          getText(sl?.overlayMetadata?.primaryText) ||
          String(sl?.accessibilityText || '').split(',')[0] ||
          'ショート動画';
        const viewsTxt = getText(sl?.overlayMetadata?.secondaryText);
        const thumbSources = sl?.thumbnail?.sources || sl?.thumbnailViewModel?.thumbnailViewModel?.image?.sources;
        items.push({
          id: `youtube:${vid}`,
          platform: 'youtube',
          videoId: vid,
          url: `https://www.youtube.com/shorts/${vid}`,
          title: titleTxt,
          channelName: 'YouTube',
          views: viewsTxt,
          duration: 'Shorts',
          isLive: false,
          thumbnail: pickThumb(thumbSources, vid),
          source: 'ka-innertube',
        });
      }
      return;
    }

    const lm = obj.lockupViewModel;
    if (
      lm &&
      lm.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' &&
      typeof lm.contentId === 'string' &&
      /^[A-Za-z0-9_-]{11}$/.test(lm.contentId)
    ) {
      const vid = lm.contentId;
      if (!seen.has(vid)) {
        seen.add(vid);
        const metaVm = lm.metadata?.lockupMetadataViewModel;
        const titleTxt = getText(metaVm?.title) || 'YouTube動画';
        const rows: any[] = metaVm?.metadata?.contentMetadataViewModel?.metadataRows || [];
        let viewsTxt = '';
        let publishedTxt = '';
        let channelName = 'YouTube';
        const partsFlat: string[] = [];
        for (const r of rows) {
          for (const p of r?.metadataParts || []) {
            const t = getText(p?.text);
            if (t) partsFlat.push(t);
          }
        }
        for (const t of partsFlat) {
          if (/(視聴|回再生|views|watching|人が視聴)/i.test(t) && !viewsTxt) viewsTxt = t;
          else if (/(前|ago|配信予定|Streamed|Premiered)/i.test(t) && !publishedTxt) publishedTxt = t;
          else if (channelName === 'YouTube' && !viewsTxt && !publishedTxt) channelName = t;
        }
        const overlays: any[] = lm.contentImage?.thumbnailViewModel?.overlays || [];
        let durTxt = '';
        let isLive = false;
        for (const ov of overlays) {
          const badges: any[] = ov?.thumbnailBottomOverlayViewModel?.badges || [];
          for (const b of badges) {
            const bvm = b?.thumbnailBadgeViewModel;
            const bt = String(bvm?.text || '').trim();
            if (bt === 'LIVE' || String(bvm?.badgeStyle || '').includes('LIVE')) {
              isLive = true;
              durTxt = 'LIVE';
            } else if (bt && !durTxt) {
              durTxt = bt;
            }
          }
        }
        const thumbSources = lm.contentImage?.thumbnailViewModel?.image?.sources;
        items.push({
          id: `youtube:${vid}`,
          platform: 'youtube',
          videoId: vid,
          url: `https://www.youtube.com/watch?v=${vid}`,
          title: titleTxt,
          channelName,
          views: viewsTxt,
          published: publishedTxt,
          duration: durTxt,
          isLive,
          thumbnail: pickThumb(thumbSources, vid),
          source: 'ka-innertube',
        });
      }
      return;
    }

    for (const k of Object.keys(obj)) {
      walk(obj[k]);
    }
  }

  walk(root);
  return items;
}

export function extractKaContinuationToken(node: unknown): string {
  let tok = '';
  function walk(n: unknown) {
    if (tok || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const el of n) {
        walk(el);
        if (tok) return;
      }
      return;
    }
    const obj = n as Record<string, any>;
    const token = obj?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
    if (typeof token === 'string' && token.length > 8) {
      tok = token;
      return;
    }
    for (const k of Object.keys(obj)) {
      walk(obj[k]);
      if (tok) return;
    }
  }
  walk(node);
  return tok;
}

export interface ChannelTabItem {
  title: string;
  params: string;
  selected: boolean;
}

export interface ChannelInfo {
  channelId: string;
  title: string;
  handle: string;
  subscribers: string;
  videoCount: string;
  description: string;
  avatar: string;
  banner: string;
  tabs: ChannelTabItem[];
  activeParams: string;
}

function parseChannelBrowse(
  data: any,
  channelId: string,
  fallbackTabParams = ''
): { info: ChannelInfo; videos: MediaItem[]; nextToken: string } {
  let title = '';
  let handle = '';
  let subscribers = '';
  let videoCount = '';
  let description = '';
  let avatar = '';
  let banner = '';

  const vm = data?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel;
  if (vm) {
    title =
      getText(vm.title?.dynamicTextViewModel?.text) ||
      data?.header?.pageHeaderRenderer?.pageTitle ||
      '';
    const rows: any[] = vm.metadata?.contentMetadataViewModel?.metadataRows || [];
    for (const r of rows) {
      const parts: any[] = r?.metadataParts || [];
      for (const p of parts) {
        const t = getText(p?.text);
        if (!t) continue;
        if (t.startsWith('@') && !handle) handle = t;
        else if ((t.includes('登録者') || t.includes('subscriber')) && !subscribers) {
          subscribers = t;
        } else if ((t.includes('動画') || t.includes('video')) && !videoCount) {
          videoCount = t;
        }
      }
    }
    description = vm.description?.descriptionPreviewViewModel?.description?.content || '';
    const avImgs =
      vm.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image?.sources || [];
    if (Array.isArray(avImgs) && avImgs.length > 0) {
      avatar = String(avImgs[avImgs.length - 1]?.url || '');
    }
    const bnImgs = vm.banner?.imageBannerViewModel?.image?.sources || [];
    if (Array.isArray(bnImgs) && bnImgs.length > 0) {
      banner = String(bnImgs[bnImgs.length - 1]?.url || '');
    }
  }

  const c4 = data?.header?.c4TabbedHeaderRenderer;
  if (c4) {
    title = title || c4.title || '';
    handle = handle || getText(c4.channelHandleText);
    subscribers = subscribers || getText(c4.subscriberCountText);
    videoCount = videoCount || getText(c4.videosCountText);
    const avs = c4.avatar?.thumbnails || [];
    if (!avatar && avs.length > 0) avatar = String(avs[avs.length - 1]?.url || '');
    const bns = c4.banner?.thumbnails || [];
    if (!banner && bns.length > 0) banner = String(bns[bns.length - 1]?.url || '');
  }

  const tabsRaw: any[] = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const tabs: ChannelTabItem[] = [];
  let activeParams = fallbackTabParams;
  let activeTabContent: any = null;
  for (const t of tabsRaw) {
    const tr = t?.tabRenderer;
    if (!tr?.title) continue;
    const params = String(tr?.endpoint?.browseEndpoint?.params || '');
    if (!params && !tr.selected) continue;
    tabs.push({
      title: String(tr.title),
      params,
      selected: Boolean(tr.selected),
    });
    if (tr.selected) {
      activeParams = params || activeParams;
      activeTabContent = tr.content;
    }
  }

  const videos = extractKaVideos(activeTabContent || data).map((v) => ({
    ...v,
    channelName: v.channelName === 'YouTube' && title ? title : v.channelName,
    channelId: v.channelId || channelId,
  }));
  const nextToken = extractKaContinuationToken(activeTabContent || data);

  return {
    info: {
      channelId,
      title: title || 'チャンネル',
      handle,
      subscribers,
      videoCount,
      description,
      avatar,
      banner,
      tabs,
      activeParams,
    },
    videos,
    nextToken,
  };
}

export type BridgeFetchFn = (
  url: string,
  method?: string,
  body?: unknown,
  timeoutMs?: number,
  asDataUrl?: boolean,
  probeOnly?: boolean
) => Promise<{ ok: boolean; status?: number; text?: string; json?: any; dataUrl?: string }>;

interface ClientParsed {
  clientKey: InnerTubeClientKey;
  videoDetails: any;
  combined: StreamFormat[];
  hqList: StreamFormat[];
  audioList: StreamFormat[];
  hlsManifestUrl: string;
  combinedOk?: boolean;
  hqTopOk?: boolean;
  hqLowOk?: boolean;
  hqAudioOk?: boolean;
  hlsOk?: boolean;
  status?: string;
}

const VD_STORAGE_KEY = 'ka_yt_vd_v1';
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const RELATED_CACHE_TTL_MS = 5 * 60 * 1000;

function loadSavedVisitorData(): Record<string, string> {
  try {
    const raw = window.sessionStorage.getItem(VD_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveVisitorData(map: Record<string, string>): void {
  try {
    window.sessionStorage.setItem(VD_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function createKaInnerTubeClient(bridgeFetch: BridgeFetchFn) {
  const visitorDataByClient: Record<string, string> = loadSavedVisitorData();
  const searchCache = new Map<
    string,
    { at: number; result: { items: MediaItem[]; continuation: string } }
  >();
  const relatedCache = new Map<string, { at: number; items: MediaItem[] }>();
  let feTrendingUnavailable = false;

  async function callInnerTube(
    endpoint: string,
    payload: Record<string, unknown>,
    clientKey: InnerTubeClientKey = 'WEB',
    regionKey: KaRegionKey = 'JP|ja',
    opts?: { skipVisitorData?: boolean; timeoutMs?: number; singleBase?: boolean }
  ) {
    const reg = KA_REGIONS[regionKey] || KA_REGIONS['JP|ja'];
    const clients = getClients(reg.gl, reg.hl);
    const client: Record<string, unknown> = { ...clients[clientKey] };

    if (!opts?.skipVisitorData) {
      const savedVd = visitorDataByClient[clientKey] || visitorDataByClient.WEB || '';
      if (savedVd && !client.visitorData) {
        client.visitorData = savedVd;
      }
    }

    const extraPayload: Record<string, unknown> = { ...payload };
    if (
      endpoint === 'player' &&
      !extraPayload.playbackContext &&
      (clientKey === 'WEB' ||
        clientKey === 'WEB_SAFARI' ||
        clientKey === 'MWEB' ||
        clientKey === 'TVHTML5')
    ) {
      extraPayload.playbackContext = {
        contentPlaybackContext: { signatureTimestamp: 20795 },
      };
    }

    const body = { context: { client }, ...extraPayload };
    const bases = opts?.singleBase ? [YT_API_BASES[0]] : YT_API_BASES;
    const timeoutMs = opts?.timeoutMs ?? 6500;
    let lastErr: unknown = null;

    for (const base of bases) {
      try {
        const res = await bridgeFetch(`${base}/${endpoint}?prettyPrint=false`, 'POST', body, timeoutMs);
        if (res?.json) {
          if (res.json.error) {
            const err = new Error(
              `HTTP ${res.json.error.code || ''} ${res.json.error.message || 'InnerTube Error'}`
            );
            lastErr = err;
            const code = Number(res.json.error.code || 0);
            if (code >= 400 && code < 500 && code !== 429) {
              throw err;
            }
            continue;
          }
          const vd = res.json?.responseContext?.visitorData;
          if (typeof vd === 'string' && vd && visitorDataByClient[clientKey] !== vd) {
            visitorDataByClient[clientKey] = vd;
            saveVisitorData(visitorDataByClient);
          }
          return res.json;
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : '';
        if (/HTTP 40[034]\b/.test(msg)) {
          break;
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('InnerTube API通信エラー');
  }

  async function probeRangeUrl(rawUrl: string): Promise<boolean> {
    if (!rawUrl) return false;
    try {
      const target = rawUrl.includes('range=')
        ? rawUrl
        : `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}range=0-1023`;
      await bridgeFetch(target, 'GET', null, 2200, false, true);
      return true;
    } catch {
      return false;
    }
  }

  async function probeHlsManifest(manifestUrl: string): Promise<boolean> {
    if (!manifestUrl) return false;
    try {
      const extractFirstUri = (txt: string, base: string): string => {
        const lines = String(txt || '').split(/\r?\n/);
        for (const raw of lines) {
          const line = raw.trim();
          if (!line) continue;
          if (line.startsWith('#')) {
            const m = line.match(/URI="([^"]+)"/i);
            if (m && m[1]) {
              try {
                return new URL(m[1], base).href;
              } catch {
                return m[1];
              }
            }
            continue;
          }
          try {
            return new URL(line, base).href;
          } catch {
            return line;
          }
        }
        return '';
      };
      const res1 = await bridgeFetch(manifestUrl, 'GET', null, 2200);
      const firstUri = extractFirstUri(res1?.text || '', manifestUrl);
      if (!firstUri) return true;
      if (firstUri.includes('.m3u8')) {
        const res2 = await bridgeFetch(firstUri, 'GET', null, 2200);
        const segUri = extractFirstUri(res2?.text || '', firstUri);
        if (!segUri) return true;
        return await probeRangeUrl(segUri);
      }
      return await probeRangeUrl(firstUri);
    } catch {
      return false;
    }
  }

  function parseClientPlayer(p: any, clientKey: InnerTubeClientKey): ClientParsed | null {
    const sd = p?.streamingData;
    if (!sd) return null;

    const combined: StreamFormat[] = [];
    for (const f of sd.formats || []) {
      if (f?.url && canPlayVideoMime(f.mimeType)) {
        combined.push({
          id: `ka-mux-${clientKey}-${f.itag || f.height || '0'}`,
          url: String(f.url),
          label: `${f.qualityLabel || (f.height ? `${f.height}p` : '360p')} (MP4)`,
          height: Number(f.height || 360),
          bitrate: f.bitrate ? Math.round(Number(f.bitrate) / 1000) : undefined,
          protocol: 'mp4',
          ext: 'mp4',
          hasAudio: true,
          hasVideo: true,
          mimeType: cleanMimeType(f.mimeType) || 'video/mp4',
          clientKey,
          source: 'ka-innertube',
        });
      }
    }
    combined.sort((a, b) => b.height - a.height);

    const adaptive: any[] = (sd.adaptiveFormats || []).filter((f: any) => f && f.url);
    const audioTracks = adaptive.filter((f) => {
      const m = String(f.mimeType || '');
      return m.startsWith('audio/') && canPlayAudioMime(m);
    });

    const audioList: StreamFormat[] = audioTracks
      .map((f) => {
        const m = String(f.mimeType || '').toLowerCase();
        const bitrate = Number(f.bitrate || f.averageBitrate || 0);
        const kbps = bitrate > 0 ? Math.round(bitrate / 1000) : 0;
        const isMp4 = m.includes('mp4a') || m.includes('mp4');
        const codecLabel = m.includes('mp4a') ? 'AAC' : m.includes('opus') ? 'Opus' : isMp4 ? 'M4A' : 'Audio';
        return {
          id: `ka-audio-${clientKey}-${f.itag || kbps}`,
          url: String(f.url),
          label: kbps > 0 ? `${kbps}kbps (${codecLabel})` : codecLabel,
          height: 0,
          bitrate: kbps || undefined,
          protocol: 'audio' as const,
          ext: isMp4 ? 'm4a' : 'webm',
          hasAudio: true,
          hasVideo: false,
          isAudioOnly: true,
          mimeType: cleanMimeType(f.mimeType) || (isMp4 ? 'audio/mp4' : 'audio/webm'),
          clientKey,
          source: 'ka-innertube' as const,
        };
      })
      .sort((a, b) => {
        const aMp4 = (a.mimeType || '').includes('mp4') ? 1 : 0;
        const bMp4 = (b.mimeType || '').includes('mp4') ? 1 : 0;
        if (aMp4 !== bMp4) return bMp4 - aMp4;
        return (b.bitrate || 0) - (a.bitrate || 0);
      });

    const bestAudio =
      audioTracks.find((f) => String(f.mimeType || '').includes('mp4a')) ||
      audioTracks.find((f) => String(f.mimeType || '').includes('mp4')) ||
      audioTracks[0] ||
      null;

    const byLabel = new Map<string, { fmt: StreamFormat; codecScore: number }>();
    for (const f of adaptive) {
      const mime = String(f.mimeType || '');
      if (mime.startsWith('video/') && canPlayVideoMime(mime)) {
        const label = f.qualityLabel || (f.height ? `${f.height}p` : '');
        if (!label) continue;
        const score = getCodecPriority(mime);
        const prev = byLabel.get(label);
        if (!prev || score > prev.codecScore) {
          byLabel.set(label, {
            codecScore: score,
            fmt: {
              id: `ka-hq-${clientKey}-${f.itag || f.height || label}`,
              url: String(f.url),
              audioUrl: bestAudio ? String(bestAudio.url) : '',
              label: `${label} (HD)`,
              height: Number(f.height || 0),
              bitrate: f.bitrate ? Math.round(Number(f.bitrate) / 1000) : undefined,
              protocol: 'adaptive',
              ext: mime.includes('webm') ? 'webm' : 'mp4',
              hasAudio: Boolean(bestAudio),
              hasVideo: true,
              mimeType: cleanMimeType(mime) || 'video/mp4',
              clientKey,
              source: 'ka-innertube',
            },
          });
        }
      }
    }

    const hqList = Array.from(byLabel.values())
      .map((x) => x.fmt)
      .sort((a, b) => b.height - a.height);

    return {
      clientKey,
      videoDetails: p.videoDetails || {},
      combined,
      hqList,
      audioList,
      hlsManifestUrl: String(sd.hlsManifestUrl || ''),
    };
  }

  function supportsNativeHls(): boolean {
    try {
      const v = document.createElement('video');
      return v.canPlayType('application/vnd.apple.mpegurl') !== '';
    } catch {
      return false;
    }
  }

  async function search(
    query: string,
    regionKey: KaRegionKey = 'JP|ja',
    continuation?: string,
    isTrend = false
  ): Promise<{ items: MediaItem[]; continuation: string }> {
    if (continuation) {
      const data = await callInnerTube('search', { continuation }, 'WEB', regionKey);
      return {
        items: extractKaVideos(data),
        continuation: extractKaContinuationToken(data),
      };
    }

    const cacheKey = `${regionKey}|${isTrend ? '1' : '0'}|${query}`;
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.at < SEARCH_CACHE_TTL_MS) {
      return cached.result;
    }

    let result: { items: MediaItem[]; continuation: string } | null = null;
    if (isTrend && !feTrendingUnavailable) {
      // Run FEtrending and search in parallel so deprecated 400 FEtrending adds 0ms latency
      const [browseRes, searchRes] = await Promise.allSettled([
        callInnerTube('browse', { browseId: 'FEtrending' }, 'WEB', regionKey, {
          singleBase: true,
          timeoutMs: 3500,
        }),
        callInnerTube('search', { query, params: 'EgIQAQ==' }, 'WEB', regionKey),
      ]);
      if (browseRes.status === 'fulfilled') {
        const browseItems = extractKaVideos(browseRes.value);
        if (browseItems.length > 0) {
          result = {
            items: browseItems,
            continuation: extractKaContinuationToken(browseRes.value),
          };
        } else {
          feTrendingUnavailable = true;
        }
      } else {
        feTrendingUnavailable = true;
      }
      if (!result && searchRes.status === 'fulfilled') {
        result = {
          items: extractKaVideos(searchRes.value),
          continuation: extractKaContinuationToken(searchRes.value),
        };
      } else if (!result) {
        throw searchRes.status === 'rejected'
          ? searchRes.reason
          : new Error('InnerTube API通信エラー');
      }
    } else {
      const data = await callInnerTube('search', { query, params: 'EgIQAQ==' }, 'WEB', regionKey);
      result = {
        items: extractKaVideos(data),
        continuation: extractKaContinuationToken(data),
      };
    }

    if (result.items.length > 0) {
      if (searchCache.size >= 30) {
        const firstKey = searchCache.keys().next().value;
        if (firstKey) searchCache.delete(firstKey);
      }
      searchCache.set(cacheKey, { at: Date.now(), result });
    }
    return result;
  }

  async function getRelated(
    videoId: string,
    regionKey: KaRegionKey = 'JP|ja'
  ): Promise<MediaItem[]> {
    const cacheKey = `${regionKey}|${videoId}`;
    const cached = relatedCache.get(cacheKey);
    if (cached && Date.now() - cached.at < RELATED_CACHE_TTL_MS) {
      return cached.items;
    }
    const data = await callInnerTube('next', { videoId }, 'WEB', regionKey, { timeoutMs: 5500 });
    const items = extractKaVideos(
      data?.contents?.twoColumnWatchNextResults?.secondaryResults || data
    );
    if (items.length > 0) {
      if (relatedCache.size >= 40) {
        const firstKey = relatedCache.keys().next().value;
        if (firstKey) relatedCache.delete(firstKey);
      }
      relatedCache.set(cacheKey, { at: Date.now(), items });
    }
    return items;
  }

  // Exact 3-step client waterfall + Range/HLS probing from original ka repo
  async function resolveStreams(
    videoId: string,
    regionKey: KaRegionKey = 'JP|ja'
  ): Promise<ExtractedStream | null> {
    const nativeHls = supportsNativeHls();
    const results: ClientParsed[] = [];
    const diag: string[] = [];

    const fetchClient = async (
      clientKey: InnerTubeClientKey,
      forceVisitorId = false
    ): Promise<ClientParsed | null> => {
      const tag = forceVisitorId ? `${clientKey}*` : clientKey;
      try {
        // Match GitHub ka: fetch dedicated visitor_id once per client (cached in sessionStorage across videos)
        const needsDedicatedVisitor =
          clientKey === 'ANDROID_VR' ||
          clientKey === 'ANDROID_VR_ALT' ||
          clientKey === 'VISIONOS';
        if (forceVisitorId || (needsDedicatedVisitor && !visitorDataByClient[clientKey])) {
          await callInnerTube('visitor_id', {}, clientKey, regionKey, {
            skipVisitorData: true,
            singleBase: true,
            timeoutMs: 3500,
          }).catch(() => null);
        }

        let p = await callInnerTube(
          'player',
          { videoId, contentCheckOk: true, racyCheckOk: true },
          clientKey,
          regionKey,
          { singleBase: true, timeoutMs: 5000 }
        );
        let status = p?.playabilityStatus?.status || 'NO_STATUS';

        // Refresh visitor_id once on LOGIN_REQUIRED / UNPLAYABLE (matches ka repo)
        if (!forceVisitorId && (status === 'LOGIN_REQUIRED' || status === 'UNPLAYABLE')) {
          const vRes = await callInnerTube('visitor_id', {}, clientKey, regionKey, {
            skipVisitorData: true,
            singleBase: true,
            timeoutMs: 3000,
          }).catch(() => null);
          if (vRes?.responseContext?.visitorData) {
            p = await callInnerTube(
              'player',
              { videoId, contentCheckOk: true, racyCheckOk: true },
              clientKey,
              regionKey,
              { singleBase: true, timeoutMs: 5000 }
            );
            status = p?.playabilityStatus?.status || 'NO_STATUS';
          }
        }

        const parsed = parseClientPlayer(p, clientKey);
        if (
          !parsed ||
          (parsed.combined.length === 0 &&
            parsed.hqList.length === 0 &&
            parsed.audioList.length === 0 &&
            !parsed.hlsManifestUrl)
        ) {
          diag.push(`${tag}:${status}`);
          return null;
        }

        let combinedOk = false;
        let hqTopOk = false;
        let hqLowOk = false;
        let hqAudioOk = true;
        let hlsOk = false;

        const probes: Array<Promise<void>> = [];
        if (parsed.combined.length > 0) {
          probes.push(
            probeRangeUrl(parsed.combined[0].url).then((ok) => {
              combinedOk = ok;
            })
          );
        }
        const audioProbeUrl =
          parsed.audioList[0]?.url || parsed.hqList[0]?.audioUrl || '';
        if (parsed.hqList.length > 0) {
          probes.push(
            probeRangeUrl(parsed.hqList[0].url).then((ok) => {
              hqTopOk = ok;
            })
          );
        }
        if (audioProbeUrl) {
          probes.push(
            probeRangeUrl(audioProbeUrl).then((ok) => {
              hqAudioOk = ok;
            })
          );
        } else if (parsed.audioList.length === 0) {
          hqAudioOk = false;
        }
        const isLiveStream =
          Boolean(parsed.videoDetails?.isLive) ||
          (parsed.combined.length === 0 && parsed.hqList.length === 0 && Boolean(parsed.hlsManifestUrl));
        if (parsed.hlsManifestUrl && (isLiveStream || (nativeHls && parsed.combined.length === 0))) {
          probes.push(
            probeHlsManifest(parsed.hlsManifestUrl).then((ok) => {
              hlsOk = ok;
            })
          );
        }

        await Promise.all(probes);

        // Only probe lower-res adaptive track when top track failed
        if (!hqTopOk && hqAudioOk && parsed.hqList.length > 1) {
          const lowTrack = parsed.hqList.find((f) => f.height > 0 && f.height <= 360);
          if (lowTrack && lowTrack.url !== parsed.hqList[0].url) {
            hqLowOk = await probeRangeUrl(lowTrack.url);
          }
        }

        parsed.status = status;
        parsed.combinedOk = combinedOk;
        parsed.hqTopOk = hqTopOk && hqAudioOk;
        parsed.hqLowOk = (hqTopOk || hqLowOk) && hqAudioOk;
        parsed.hqAudioOk = hqAudioOk;
        parsed.hlsOk = hlsOk;

        const anyHqOk = parsed.hqTopOk || parsed.hqLowOk;
        diag.push(
          `${tag}:${status}` +
            (parsed.combined.length ? `(mux:${combinedOk ? 'OK' : '403'})` : '') +
            (parsed.hlsManifestUrl ? `(hls:${hlsOk ? 'OK' : '403'})` : '') +
            (parsed.hqList.length ? `(hq:${anyHqOk ? 'OK' : hqAudioOk ? '403' : 'a403'})` : '')
        );
        return parsed;
      } catch {
        diag.push(`${tag}:ERR`);
        return null;
      }
    };

    const isFullyVerified = (x: ClientParsed) =>
      Boolean((x.combinedOk || x.hqTopOk || x.hlsOk) && (x.hqAudioOk || x.combinedOk || x.hlsOk));
    const hasVerifiedVideo = () =>
      results.some((r) => r.combinedOk || r.hqTopOk || r.hqLowOk || r.hlsOk);
    const hasVerifiedAudio = () =>
      results.some((r) => r.hqAudioOk || r.combinedOk || r.hlsOk);

    // Run a batch of clients in parallel and return immediately once one is fully verified
    const runBatchEarlyExit = async (keys: readonly InnerTubeClientKey[]) => {
      await new Promise<void>((resolve) => {
        let remaining = keys.length;
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        for (const k of keys) {
          fetchClient(k, false)
            .then((r) => {
              if (r) {
                results.push(r);
                if (isFullyVerified(r)) done();
              }
            })
            .finally(() => {
              remaining -= 1;
              if (remaining <= 0) done();
            });
        }
      });
    };

    // Step 1: Primary PO-token-free client (ANDROID_VR 1.60.19)
    const vrPrimary = await fetchClient('ANDROID_VR', false);
    if (vrPrimary) results.push(vrPrimary);

    // Step 2: Android / VR-alt / iOS fallbacks in parallel (early exit on first verified)
    if (!results.some(isFullyVerified)) {
      await runBatchEarlyExit(['ANDROID', 'ANDROID_VR_ALT', 'IOS']);
    }

    // Step 3: Extended fallbacks in parallel (early exit on first verified)
    if (!hasVerifiedVideo() || !hasVerifiedAudio()) {
      await runBatchEarlyExit(['VISIONOS', 'ANDROID_SDKLESS', 'IOS_ALT', 'TVHTML5']);
    }

    if (results.length === 0) {
      return null;
    }

    let bestDetails: any = {};
    for (const r of results) {
      if (r.videoDetails?.title) {
        bestDetails = r.videoDetails;
        break;
      }
    }

    const clientOrder: InnerTubeClientKey[] = [
      'ANDROID_VR',
      'ANDROID_VR_ALT',
      'ANDROID',
      'ANDROID_SDKLESS',
      'IOS',
      'IOS_ALT',
      'VISIONOS',
      'TVHTML5',
    ];
    results.sort(
      (a, b) => clientOrder.indexOf(a.clientKey) - clientOrder.indexOf(b.clientKey)
    );

    const verifiedCombined: StreamFormat[] = [];
    const unverifiedCombined: StreamFormat[] = [];
    for (const r of results) {
      if (r.combinedOk) {
        verifiedCombined.push(...r.combined.map((f) => ({ ...f, verified: true })));
      } else {
        unverifiedCombined.push(...r.combined);
      }
    }

    const verifiedHlsRes = results.find((r) => r.hlsManifestUrl && r.hlsOk);
    const anyHlsRes = results.find((r) => r.hlsManifestUrl);
    const bestHls = verifiedHlsRes?.hlsManifestUrl || anyHlsRes?.hlsManifestUrl || '';

    const verifiedHq: StreamFormat[] = [];
    const unverifiedHq: StreamFormat[] = [];
    for (const r of results) {
      if (r.hqTopOk) {
        verifiedHq.push(...r.hqList.map((f) => ({ ...f, verified: true })));
      } else if (r.hqLowOk) {
        for (const f of r.hqList) {
          if ((f.height || 0) <= 360) verifiedHq.push({ ...f, verified: true });
          else unverifiedHq.push(f);
        }
      } else {
        unverifiedHq.push(...r.hqList);
      }
    }

    const hasVodTracks = results.some((r) => r.combined.length > 0 || r.hqList.length > 0);
    const isLiveBroadcast =
      results.some((r) => Boolean(r.videoDetails?.isLive)) ||
      (Boolean(bestHls) && !hasVodTracks);

    // Verified-first ordering: live broadcasts put HLS first (playable via hls.js in all browsers);
    // VOD puts combined MP4 first for instant audio+video startup
    const rankedFormats: StreamFormat[] = [];
    const hlsVerifiedFormat: StreamFormat | null =
      verifiedHlsRes && bestHls
        ? {
            id: `ka-hls-verified-${verifiedHlsRes.clientKey}`,
            url: bestHls,
            label: isLiveBroadcast ? 'ライブ自動 (HLS)' : '自動 (HLS)',
            height: 1080,
            protocol: 'hls',
            ext: 'm3u8',
            hasAudio: true,
            hasVideo: true,
            mimeType: 'application/vnd.apple.mpegurl',
            clientKey: verifiedHlsRes.clientKey,
            verified: true,
            source: 'ka-innertube',
          }
        : null;

    if (isLiveBroadcast && hlsVerifiedFormat) {
      rankedFormats.push(hlsVerifiedFormat);
    }
    rankedFormats.push(...verifiedCombined);
    if (!isLiveBroadcast && nativeHls && hlsVerifiedFormat) {
      rankedFormats.push(hlsVerifiedFormat);
    }
    rankedFormats.push(...verifiedHq);

    // Unverified fallbacks only after verified streams
    const hlsUnverifiedFormat: StreamFormat | null =
      !verifiedHlsRes && bestHls && (nativeHls || isLiveBroadcast)
        ? {
            id: `ka-hls-unverified-${anyHlsRes?.clientKey || 'IOS'}`,
            url: bestHls,
            label: isLiveBroadcast ? 'ライブ自動 (HLS)' : '自動 (HLS)',
            height: 720,
            protocol: 'hls',
            ext: 'm3u8',
            hasAudio: true,
            hasVideo: true,
            mimeType: 'application/vnd.apple.mpegurl',
            clientKey: anyHlsRes?.clientKey || 'IOS',
            verified: false,
            source: 'ka-innertube',
          }
        : null;

    if (isLiveBroadcast && hlsUnverifiedFormat) {
      rankedFormats.push(hlsUnverifiedFormat);
    }
    rankedFormats.push(...unverifiedCombined);
    if (!isLiveBroadcast && hlsUnverifiedFormat) {
      rankedFormats.push(hlsUnverifiedFormat);
    }
    rankedFormats.push(...unverifiedHq);

    const verifiedAudio: StreamFormat[] = [];
    const unverifiedAudio: StreamFormat[] = [];
    for (const r of results) {
      if (r.hqAudioOk) {
        verifiedAudio.push(...r.audioList.map((f) => ({ ...f, verified: true })));
      } else {
        unverifiedAudio.push(...r.audioList);
      }
    }

    const dedupe = (list: StreamFormat[]) => {
      const seen = new Set<string>();
      return list.filter((f) => {
        if (!f.url || seen.has(f.url)) return false;
        seen.add(f.url);
        return true;
      });
    };

    const finalFormats = dedupe(rankedFormats);
    const finalAudio = dedupe([...verifiedAudio, ...unverifiedAudio]);

    if (finalFormats.length === 0 && finalAudio.length === 0) {
      return null;
    }

    const anyVerified = finalFormats.some((f) => f.verified);
    if (!anyVerified) {
      diag.push('no-verified');
    }

    const durSec = Number(bestDetails?.lengthSeconds || 0);
    const formatDur = (sec: number) => {
      if (!sec || sec <= 0) return '';
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      return `${m}:${String(s).padStart(2, '0')}`;
    };

    const viewsNum = Number(bestDetails?.viewCount || 0);
    const viewsTxt =
      viewsNum >= 10000
        ? `${(viewsNum / 10000).toFixed(1)}万回再生`
        : viewsNum > 0
          ? `${viewsNum.toLocaleString('ja-JP')}回再生`
          : '';

    const primaryClient = finalFormats[0]?.clientKey || results[0].clientKey;
    return {
      platform: 'youtube',
      sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
      videoId,
      title: String(bestDetails?.title || 'YouTube動画'),
      description: String(bestDetails?.shortDescription || '').slice(0, 1200),
      channelName: String(bestDetails?.author || 'YouTube'),
      channelId: bestDetails?.channelId ? String(bestDetails.channelId) : undefined,
      views: viewsTxt,
      duration: formatDur(durSec),
      durationSec: durSec || undefined,
      thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
      isLive: isLiveBroadcast,
      hlsManifestUrl: bestHls || undefined,
      formats: finalFormats,
      audioFormats: finalAudio,
      engine: 'ka-innertube',
      extractorNote: anyVerified
        ? `海斗tube InnerTube（${primaryClient}）で再生可能なストリームを確認しました`
        : `海斗tube InnerTube（${diag.join(' / ')}）— 再生できない場合は「yt-dlpで抽出」をお試しください`,
    };
  }

  async function browseChannel(
    channelId: string,
    tabParams = 'EgZ2aWRlb3PyBgQKAjoA',
    regionKey: KaRegionKey = 'JP|ja'
  ): Promise<{ info: ChannelInfo; videos: MediaItem[]; nextToken: string }> {
    let data = await callInnerTube(
      'browse',
      tabParams ? { browseId: channelId, params: tabParams } : { browseId: channelId },
      'WEB',
      regionKey,
      { timeoutMs: 8000 }
    );
    let parsed = parseChannelBrowse(data, channelId, tabParams);
    if (tabParams && parsed.videos.length === 0 && parsed.info.tabs.length === 0) {
      data = await callInnerTube('browse', { browseId: channelId }, 'WEB', regionKey, {
        timeoutMs: 8000,
      });
      parsed = parseChannelBrowse(data, channelId, '');
    }
    return parsed;
  }

  async function loadMoreChannel(
    continuation: string,
    channelId: string,
    channelTitle?: string,
    regionKey: KaRegionKey = 'JP|ja'
  ): Promise<{ videos: MediaItem[]; nextToken: string }> {
    const data = await callInnerTube('browse', { continuation }, 'WEB', regionKey, {
      timeoutMs: 8000,
    });
    const videos = extractKaVideos(data).map((v) => ({
      ...v,
      channelName: v.channelName === 'YouTube' && channelTitle ? channelTitle : v.channelName,
      channelId: v.channelId || channelId,
    }));
    const nextToken = extractKaContinuationToken(data);
    return { videos, nextToken: nextToken && nextToken !== continuation ? nextToken : '' };
  }

  async function resolveChannelId(
    videoId: string,
    regionKey: KaRegionKey = 'JP|ja'
  ): Promise<string> {
    const data = await callInnerTube('next', { videoId }, 'WEB', regionKey, { timeoutMs: 5500 });
    const contents =
      data?.contents?.twoColumnWatchNextResults?.results?.results?.contents || [];
    for (const c of contents) {
      const cid =
        c?.videoSecondaryInfoRenderer?.owner?.videoOwnerRenderer?.navigationEndpoint
          ?.browseEndpoint?.browseId;
      if (typeof cid === 'string' && cid.startsWith('UC')) return cid;
    }
    return '';
  }

  return {
    search,
    getRelated,
    resolveStreams,
    browseChannel,
    loadMoreChannel,
    resolveChannelId,
  };
}
