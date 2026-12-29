/**
 * Shared ad/tracker domain blocklist and cosmetic injection payload.
 * Pure JS-compatible TypeScript so both Node (server.ts) and Vite client can import it directly.
 */

export const AD_DOMAIN_PATTERNS: readonly string[] = [
  // Google Ads & Analytics
  '(^|\\.)doubleclick\\.net$',
  '(^|\\.)googlesyndication\\.com$',
  '(^|\\.)googleadservices\\.com$',
  '(^|\\.)googletagservices\\.com$',
  '(^|\\.)googletagmanager\\.com$',
  '(^|\\.)google-analytics\\.com$',
  '(^|\\.)adservice\\.google\\.[a-z.]+$',
  '(^|\\.)pagead2\\.googlesyndication\\.com$',
  '(^|\\.)imasdk\\.googleapis\\.com$',
  '(^|\\.)fundingchoicesmessages\\.google\\.com$',

  // Major Ad Networks & SSPs/DSPs
  '(^|\\.)adnxs\\.com$',
  '(^|\\.)appnexus\\.com$',
  '(^|\\.)adsrvr\\.org$',
  '(^|\\.)criteo\\.(com|net)$',
  '(^|\\.)taboola\\.com$',
  '(^|\\.)outbrain\\.com$',
  '(^|\\.)pubmatic\\.com$',
  '(^|\\.)rubiconproject\\.com$',
  '(^|\\.)openx\\.net$',
  '(^|\\.)casalemedia\\.com$',
  '(^|\\.)indexww\\.com$',
  '(^|\\.)smartadserver\\.com$',
  '(^|\\.)adform\\.net$',
  '(^|\\.)amazon-adsystem\\.com$',
  '(^|\\.)media\\.net$',
  '(^|\\.)adroll\\.com$',
  '(^|\\.)teads\\.tv$',
  '(^|\\.)sharethrough\\.com$',
  '(^|\\.)triplelift\\.com$',
  '(^|\\.)33across\\.com$',
  '(^|\\.)bidswitch\\.net$',
  '(^|\\.)lijit\\.com$',
  '(^|\\.)sovrn\\.com$',
  '(^|\\.)yieldmo\\.com$',
  '(^|\\.)yieldlove\\.com$',
  '(^|\\.)ezoic\\.net$',
  '(^|\\.)ezodn\\.com$',
  '(^|\\.)playwire\\.com$',
  '(^|\\.)nitropay\\.com$',
  '(^|\\.)snigelweb\\.com$',
  '(^|\\.)adthrive\\.com$',
  '(^|\\.)mediavine\\.com$',
  '(^|\\.)setupad\\.com$',
  '(^|\\.)optad360\\.com$',
  '(^|\\.)adtelligent\\.com$',
  '(^|\\.)advertising\\.com$',
  '(^|\\.)turn\\.com$',
  '(^|\\.)bluekai\\.com$',
  '(^|\\.)demdex\\.net$',
  '(^|\\.)krxd\\.net$',
  '(^|\\.)moatads\\.com$',
  '(^|\\.)doubleverify\\.com$',
  '(^|\\.)adsafeprotected\\.com$',
  '(^|\\.)zedo\\.com$',
  '(^|\\.)undertone\\.com$',
  '(^|\\.)exponential\\.com$',
  '(^|\\.)tribalfusion\\.com$',
  '(^|\\.)mgid\\.com$',
  '(^|\\.)revcontent\\.com$',

  // Popunder / Interstitial / Gaming Web Ad Networks
  '(^|\\.)popads\\.net$',
  '(^|\\.)popcash\\.net$',
  '(^|\\.)propellerads\\.com$',
  '(^|\\.)adsterra\\.com$',
  '(^|\\.)exoclick\\.com$',
  '(^|\\.)juicyads\\.com$',
  '(^|\\.)clickadu\\.com$',
  '(^|\\.)hilltopads\\.net$',
  '(^|\\.)monetag\\.com$',
  '(^|\\.)alwingulla\\.com$',
  '(^|\\.)highperformanceformat\\.com$',
  '(^|\\.)effectivegatecpm\\.com$',
  '(^|\\.)profitabledisplaynetwork\\.com$',
  '(^|\\.)acscdn\\.com$',
  '(^|\\.)bidvertiser\\.com$',
  '(^|\\.)infolinks\\.com$',
  '(^|\\.)yllix\\.com$',
  '(^|\\.)a-ads\\.com$',
  '(^|\\.)coinzilla\\.com$',
  '(^|\\.)trafficjunky\\.net$',
  '(^|\\.)trafficstars\\.com$',
  '(^|\\.)plugrush\\.com$',
  '(^|\\.)adblade\\.com$',
  '(^|\\.)chitika\\.com$',

  // Mobile/Game SDK Ads
  '(^|\\.)applovin\\.com$',
  '(^|\\.)unityads\\.unity3d\\.com$',
  '(^|\\.)vungle\\.com$',
  '(^|\\.)ironsrc\\.com$',
  '(^|\\.)chartboost\\.com$',
  '(^|\\.)inmobi\\.com$',
  '(^|\\.)adcolony\\.com$',
  '(^|\\.)mopub\\.com$',

  // Trackers & Telemetry
  '(^|\\.)scorecardresearch\\.com$',
  '(^|\\.)quantserve\\.com$',
  '(^|\\.)hotjar\\.com$',
  '(^|\\.)clarity\\.ms$',
  '(^|\\.)ads-twitter\\.com$',
  '(^|\\.)analytics\\.tiktok\\.com$',
];

export const AD_DOMAIN_REGEXES: RegExp[] = AD_DOMAIN_PATTERNS.map((p) => new RegExp(p, 'i'));

const AD_PATH_PATTERNS: RegExp[] = [
  /\/pagead\//i,
  /\/adsense\//i,
  /\/adsbygoogle\.js/i,
  /\/gpt\.js/i,
  /\/prebid(\.min)?\.js/i,
  /\/popunder(\.min)?\.js/i,
  /\/adserver\//i,
  /\/ad-delivery\//i,
  /\/show_ads\.js/i,
];

export function isAdHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!normalized) return false;
  return AD_DOMAIN_REGEXES.some((re) => re.test(normalized));
}

export function isAdRequestUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (isAdHostname(parsed.hostname)) return true;
    const pathAndQuery = parsed.pathname + parsed.search;
    return AD_PATH_PATTERNS.some((re) => re.test(pathAndQuery));
  } catch {
    return false;
  }
}

/**
 * Static cosmetic stylesheet + lightweight runtime ad-slot suppressor injected
 * into proxied HTML documents. Contains zero interpolated untrusted data.
 */
export const ADBLOCK_INJECT_SNIPPET = `<style id="cm-clean-style">
  ins.adsbygoogle,
  .adsbygoogle,
  .adsbygoogle-noablate,
  [id^="google_ads_iframe"],
  [id^="div-gpt-ad"],
  [id^="aswift_"],
  [data-ad-slot],
  [data-ad-client],
  [data-google-query-id],
  .ad-banner,
  .ad-container,
  .ad-wrapper,
  .ad-overlay,
  .ad-sidebar,
  .ad-popup,
  .ad-interstitial,
  .sticky-ad,
  #sticky-ad,
  .banner-ad,
  .top-ad,
  .bottom-ad,
  .adsbox,
  #adsbox,
  .mgbox,
  .taboola,
  .outbrain,
  .fc-ab-root,
  iframe[src*="doubleclick.net"],
  iframe[src*="googlesyndication.com"],
  iframe[src*="googleadservices.com"],
  iframe[src*="adsterra.com"],
  iframe[src*="popads.net"],
  iframe[src*="popcash.net"],
  iframe[src*="exoclick.com"],
  iframe[src*="effectivegatecpm.com"],
  iframe[src*="highperformanceformat.com"],
  iframe[src*="propellerads.com"] {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
    width: 0 !important;
    height: 0 !important;
    max-width: 0 !important;
    max-height: 0 !important;
    overflow: hidden !important;
  }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
  }
</style><script id="cm-clean-script">(function () {
  if (window.__cmCleanApplied) return;
  window.__cmCleanApplied = true;
  try {
    if (!window.adsbygoogle) {
      window.adsbygoogle = { loaded: true, push: function () {} };
    }
  } catch (e) {}
  var adHostRe = /(doubleclick\\.net|googlesyndication\\.com|googleadservices\\.com|googletagservices\\.com|adsterra\\.com|popads\\.net|popcash\\.net|exoclick\\.com|propellerads\\.com|hilltopads\\.net|clickadu\\.com|monetag\\.com|alwingulla\\.com|highperformanceformat\\.com|effectivegatecpm\\.com|profitabledisplaynetwork\\.com|juicyads\\.com|trafficjunky\\.net|trafficstars\\.com)/i;
  try {
    var origOpen = window.open;
    window.open = function (url, target, features) {
      try {
        if (typeof url === "string" && adHostRe.test(url)) {
          return null;
        }
        if (!url || url === "about:blank") {
          return null;
        }
      } catch (e) {}
      return origOpen ? origOpen.apply(this, arguments) : null;
    };
  } catch (e) {}
  var adSelectors = [
    "ins.adsbygoogle",
    ".adsbygoogle",
    "[id^='google_ads_iframe']",
    "[id^='div-gpt-ad']",
    "[id^='aswift_']",
    "[data-ad-slot]",
    "[data-ad-client]",
    ".fc-ab-root",
    ".ad-interstitial",
    ".ad-popup",
    ".sticky-ad",
    "#sticky-ad"
  ].join(",");
  function purgeAds(root) {
    try {
      var scope = root && root.querySelectorAll ? root : document;
      var nodes = scope.querySelectorAll(adSelectors);
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].remove();
      }
      var iframes = scope.querySelectorAll("iframe[src]");
      for (var j = 0; j < iframes.length; j++) {
        var src = iframes[j].getAttribute("src") || "";
        if (adHostRe.test(src)) {
          iframes[j].remove();
        }
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { purgeAds(document); }, { once: true });
  } else {
    purgeAds(document);
  }
  try {
    var scheduled = false;
    var observer = new MutationObserver(function () {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(function () {
        scheduled = false;
        purgeAds(document);
      });
    });
    var attach = function () {
      if (document.documentElement) {
        observer.observe(document.documentElement, { childList: true, subtree: true });
      }
    };
    attach();
    document.addEventListener("DOMContentLoaded", attach, { once: true });
  } catch (e) {}
})();</script>`.trim();
