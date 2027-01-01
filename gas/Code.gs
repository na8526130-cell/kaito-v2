/**
 * 海斗tube / kaito-nico / IPTV — Google Apps Script Web App Backend
 * UI・表記・デザイン・機能構成はWeb版（同一ビルド）と完全一致します。
 * UrlFetchApp 呼び出し回数を最小化するため、多層キャッシュ・リダイレクト記憶・
 * v3_guest 共有キャッシュ・失敗キャッシュ・ローカル署名エンドポイントを備えています。
 */

var GAS_INDEX_HTML_URL = 'https://raw.githubusercontent.com/na8526130-cell/kaito-v2/refs/heads/main/gas/index.html';
var IPTV_REPO_CONTENTS_URL = 'https://api.github.com/repos/na8526130-cell/IPTV/contents/playlists';
var IPTV_RAW_BASE_URL = 'https://raw.githubusercontent.com/na8526130-cell/IPTV/master/playlists';
var NICO_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
var NICO_API_HEADERS = {
  'User-Agent': NICO_UA,
  'X-Frontend-Id': '6',
  'X-Frontend-Version': '0',
  'X-Niconico-Language': 'ja-jp',
  'Referer': 'https://www.nicovideo.jp/'
};

var IPTV_COUNTRY_META = {
  japan: { label: '日本 (Japan)', flag: '🇯🇵', priority: 1, group: 'アジア' },
  korea: { label: '韓国 (South Korea)', flag: '🇰🇷', priority: 2, group: 'アジア' },
  taiwan: { label: '台湾 (Taiwan)', flag: '🇹🇼', priority: 3, group: 'アジア' },
  hong_kong: { label: '香港 (Hong Kong)', flag: '🇭🇰', priority: 4, group: 'アジア' },
  hongkong: { label: '香港2 (Hong Kong)', flag: '🇭🇰', priority: 5, group: 'アジア' },
  china: { label: '中国 (China)', flag: '🇨🇳', priority: 6, group: 'アジア' },
  usa: { label: 'アメリカ (USA)', flag: '🇺🇸', priority: 7, group: '英語圏' },
  uk: { label: 'イギリス (UK)', flag: '🇬🇧', priority: 8, group: '英語圏' },
  canada: { label: 'カナダ (Canada)', flag: '🇨🇦', priority: 9, group: '英語圏' },
  australia: { label: 'オーストラリア (Australia)', flag: '🇦🇺', priority: 10, group: '英語圏' },
  france: { label: 'フランス (France)', flag: '🇫🇷', priority: 11, group: 'ヨーロッパ' },
  germany: { label: 'ドイツ (Germany)', flag: '🇩🇪', priority: 12, group: 'ヨーロッパ' },
  italy: { label: 'イタリア (Italy)', flag: '🇮🇹', priority: 13, group: 'ヨーロッパ' },
  spain: { label: 'スペイン (Spain)', flag: '🇪🇸', priority: 14, group: 'ヨーロッパ' },
  india: { label: 'インド (India)', flag: '🇮🇳', group: 'アジア' },
  indonesia: { label: 'インドネシア (Indonesia)', flag: '🇮🇩', group: 'アジア' },
  macau: { label: 'マカオ (Macau)', flag: '🇲🇴', group: 'アジア' },
  mongolia: { label: 'モンゴル (Mongolia)', flag: '🇲🇳', group: 'アジア' },
  north_korea: { label: '北朝鮮 (North Korea)', flag: '🇰🇵', group: 'アジア' },
  kazakhstan: { label: 'カザフスタン (Kazakhstan)', flag: '🇰🇿', group: 'アジア' },
  turkmenistan: { label: 'トルクメニスタン (Turkmenistan)', flag: '🇹🇲', group: 'アジア' },
  ireland: { label: 'アイルランド (Ireland)', flag: '🇮🇪', group: '英語圏' },
  brazil: { label: 'ブラジル (Brazil)', flag: '🇧🇷', group: '中南米' },
  mexico: { label: 'メキシコ (Mexico)', flag: '🇲🇽', group: '中南米' },
  argentina: { label: 'アルゼンチン (Argentina)', flag: '🇦🇷', group: '中南米' },
  chile: { label: 'チリ (Chile)', flag: '🇨🇱', group: '中南米' },
  peru: { label: 'ペルー (Peru)', flag: '🇵🇪', group: '中南米' },
  paraguay: { label: 'パラグアイ (Paraguay)', flag: '🇵🇾', group: '中南米' },
  venezuela: { label: 'ベネズエラ (Venezuela)', flag: '🇻🇪', group: '中南米' },
  costa_rica: { label: 'コスタリカ (Costa Rica)', flag: '🇨🇷', group: '中南米' },
  dominican_republic: { label: 'ドミニカ共和国', flag: '🇩🇴', group: '中南米' },
  trinidad: { label: 'トリニダード・トバゴ', flag: '🇹🇹', group: '中南米' },
  netherlands: { label: 'オランダ (Netherlands)', flag: '🇳🇱', group: 'ヨーロッパ' },
  belgium: { label: 'ベルギー (Belgium)', flag: '🇧🇪', group: 'ヨーロッパ' },
  luxembourg: { label: 'ルクセンブルク', flag: '🇱🇺', group: 'ヨーロッパ' },
  switzerland: { label: 'スイス (Switzerland)', flag: '🇨🇭', group: 'ヨーロッパ' },
  austria: { label: 'オーストリア (Austria)', flag: '🇦🇹', group: 'ヨーロッパ' },
  sweden: { label: 'スウェーデン (Sweden)', flag: '🇸🇪', group: 'ヨーロッパ' },
  norway: { label: 'ノルウェー (Norway)', flag: '🇳🇴', group: 'ヨーロッパ' },
  finland: { label: 'フィンランド (Finland)', flag: '🇫🇮', group: 'ヨーロッパ' },
  denmark: { label: 'デンマーク (Denmark)', flag: '🇩🇰', group: 'ヨーロッパ' },
  iceland: { label: 'アイスランド (Iceland)', flag: '🇮🇸', group: 'ヨーロッパ' },
  faroe_islands: { label: 'フェロー諸島', flag: '🇫🇴', group: 'ヨーロッパ' },
  greenland: { label: 'グリーンランド', flag: '🇬🇱', group: 'ヨーロッパ' },
  portugal: { label: 'ポルトガル (Portugal)', flag: '🇵🇹', group: 'ヨーロッパ' },
  poland: { label: 'ポーランド (Poland)', flag: '🇵🇱', group: 'ヨーロッパ' },
  czech_republic: { label: 'チェコ (Czech Republic)', flag: '🇨🇿', group: 'ヨーロッパ' },
  slovakia: { label: 'スロバキア (Slovakia)', flag: '🇸🇰', group: 'ヨーロッパ' },
  hungary: { label: 'ハンガリー (Hungary)', flag: '🇭🇺', group: 'ヨーロッパ' },
  romania: { label: 'ルーマニア (Romania)', flag: '🇷🇴', group: 'ヨーロッパ' },
  bulgaria: { label: 'ブルガリア (Bulgaria)', flag: '🇧🇬', group: 'ヨーロッパ' },
  greece: { label: 'ギリシャ (Greece)', flag: '🇬🇷', group: 'ヨーロッパ' },
  cyprus: { label: 'キプロス (Cyprus)', flag: '🇨🇾', group: 'ヨーロッパ' },
  russia: { label: 'ロシア (Russia)', flag: '🇷🇺', group: 'ヨーロッパ' },
  ukraine: { label: 'ウクライナ (Ukraine)', flag: '🇺🇦', group: 'ヨーロッパ' },
  belarus: { label: 'ベラルーシ (Belarus)', flag: '🇧🇾', group: 'ヨーロッパ' },
  estonia: { label: 'エストニア (Estonia)', flag: '🇪🇪', group: 'ヨーロッパ' },
  latvia: { label: 'ラトビア (Latvia)', flag: '🇱🇻', group: 'ヨーロッパ' },
  lithuania: { label: 'リトアニア (Lithuania)', flag: '🇱🇹', group: 'ヨーロッパ' },
  moldova: { label: 'モルドバ (Moldova)', flag: '🇲🇩', group: 'ヨーロッパ' },
  croatia: { label: 'クロアチア (Croatia)', flag: '🇭🇷', group: 'ヨーロッパ' },
  serbia: { label: 'セルビア (Serbia)', flag: '🇷🇸', group: 'ヨーロッパ' },
  slovenia: { label: 'スロベニア (Slovenia)', flag: '🇸🇮', group: 'ヨーロッパ' },
  bosnia_and_herzegovina: { label: 'ボスニア・ヘルツェゴビナ', flag: '🇧🇦', group: 'ヨーロッパ' },
  montenegro: { label: 'モンテネグロ', flag: '🇲🇪', group: 'ヨーロッパ' },
  north_macedonia: { label: '北マケドニア', flag: '🇲🇰', group: 'ヨーロッパ' },
  albania: { label: 'アルバニア (Albania)', flag: '🇦🇱', group: 'ヨーロッパ' },
  kosovo: { label: 'コソボ (Kosovo)', flag: '🇽🇰', group: 'ヨーロッパ' },
  armenia: { label: 'アルメニア (Armenia)', flag: '🇦🇲', group: 'ヨーロッパ' },
  azerbaijan: { label: 'アゼルバイジャン', flag: '🇦🇿', group: 'ヨーロッパ' },
  georgia: { label: 'ジョージア (Georgia)', flag: '🇬🇪', group: 'ヨーロッパ' },
  andorra: { label: 'アンドラ (Andorra)', flag: '🇦🇩', group: 'ヨーロッパ' },
  malta: { label: 'マルタ (Malta)', flag: '🇲🇹', group: 'ヨーロッパ' },
  monaco: { label: 'モナコ (Monaco)', flag: '🇲🇨', group: 'ヨーロッパ' },
  san_marino: { label: 'サンマリノ (San Marino)', flag: '🇸🇲', group: 'ヨーロッパ' },
  turkey: { label: 'トルコ (Turkey)', flag: '🇹🇷', group: '中東' },
  israel: { label: 'イスラエル (Israel)', flag: '🇮🇱', group: '中東' },
  egypt: { label: 'エジプト (Egypt)', flag: '🇪🇬', group: '中東' },
  iran: { label: 'イラン (Iran)', flag: '🇮🇷', group: '中東' },
  iraq: { label: 'イラク (Iraq)', flag: '🇮🇶', group: '中東' },
  lebanon: { label: 'レバノン (Lebanon)', flag: '🇱🇧', group: '中東' },
  qatar: { label: 'カタール (Qatar)', flag: '🇶🇦', group: '中東' },
  saudi_arabia: { label: 'サウジアラビア', flag: '🇸🇦', group: '中東' },
  united_arab_emirates: { label: 'アラブ首長国連邦', flag: '🇦🇪', group: '中東' },
  kenya: { label: 'ケニア (Kenya)', flag: '🇰🇪', group: 'アフリカ' },
  nigeria: { label: 'ナイジェリア (Nigeria)', flag: '🇳🇬', group: 'アフリカ' },
  somalia: { label: 'ソマリア (Somalia)', flag: '🇸🇴', group: 'アフリカ' },
  chad: { label: 'チャド (Chad)', flag: '🇹🇩', group: 'アフリカ' },
  usa_vod: { label: 'アメリカ VOD', flag: '🇺🇸', group: 'その他・ジャンル' },
  spain_vod: { label: 'スペイン VOD', flag: '🇪🇸', group: 'その他・ジャンル' },
  zz_news_en: { label: 'ニュース (英語)', flag: '📰', group: 'その他・ジャンル' },
  zz_news_es: { label: 'ニュース (スペイン語)', flag: '📰', group: 'その他・ジャンル' },
  zz_news_ar: { label: 'ニュース (アラビア語)', flag: '📰', group: 'その他・ジャンル' },
  zz_movies: { label: '映画 (Movies)', flag: '🎬', group: 'その他・ジャンル' },
  zz_music_en: { label: '音楽 (Music)', flag: '🎵', group: 'その他・ジャンル' },
  zz_documentaries_en: { label: 'ドキュメンタリー (英語)', flag: '🌍', group: 'その他・ジャンル' },
  zz_documentaries_ar: { label: 'ドキュメンタリー (アラビア語)', flag: '🌍', group: 'その他・ジャンル' },
  zz_vod_it: { label: 'VOD (イタリア語)', flag: '🇮🇹', group: 'その他・ジャンル' }
};

var GAS_ASSETS_COVERS_BASE_URL = 'https://raw.githubusercontent.com/na8526130-cell/kaito-v2/refs/heads/main/public/assets/covers/';

function buildGasMusicClientBridgeScript_() {
  var js = [
    '(function(){',
    '  if (typeof window === "undefined" || window.__KAITO_MUSIC_BRIDGE__) return;',
    '  window.__KAITO_MUSIC_BRIDGE__ = true;',
    '  var realFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;',
    '  if (!realFetch) return;',
    '  var innerFetch = realFetch;',
    '  var BASES = ["https://www.googleapis.com/youtubei/v1", "https://youtubei.googleapis.com/youtubei/v1"];',
    '  var frame = null, ready = false, queue = [], seq = 0, pending = {};',
    '  function ensureFrame(){',
    '    if (frame && frame.isConnected) return frame;',
    '    var f = document.createElement("iframe");',
    '    f.setAttribute("sandbox", "allow-scripts");',
    '    f.setAttribute("referrerpolicy", "no-referrer");',
    '    f.style.cssText = "display:none;width:0;height:0;border:0;position:absolute;pointer-events:none;";',
    '    f.srcdoc = "<!DOCTYPE html><html><head><meta name=\\"referrer\\" content=\\"no-referrer\\"></head><body><scr" + "ipt>" +',
    '      "window.addEventListener(\\"message\\", async function(ev){" +',
    '      "  var d = ev.data; if (!d || d.type !== \\"__KMB_REQ__\\") return;" +',
    '      "  var out = { type: \\"__KMB_RES__\\", id: d.id, ok: false, json: null };" +',
    '      "  for (var i = 0; i < d.urls.length; i++) {" +',
    '      "    try {" +',
    '      "      var r = await fetch(d.urls[i], { method: \\"POST\\", credentials: \\"omit\\", headers: { \\"Content-Type\\": \\"text/plain;charset=UTF-8\\" }, body: d.body });" +',
    '      "      var tx = await r.text();" +',
    '      "      if (r.ok && tx && tx.trim().charAt(0) === \\"{\\") {" +',
    '      "        var j = JSON.parse(tx);" +',
    '      "        if (j && !j.error && (j.contents || j.header || j.videoDetails || j.responseContext)) {" +',
    '      "          out.ok = true; out.json = j;" +',
    '      "          if (d.needContents && !(j.contents || j.header || j.videoDetails)) { out.ok = false; continue; }" +',
    '      "          break;" +',
    '      "        }" +',
    '      "      }" +',
    '      "    } catch (e) {}" +',
    '      "  }" +',
    '      "  try { ev.source.postMessage(out, \\"*\\"); } catch (e) {}" +',
    '      "});" +',
    '      "try { parent.postMessage({ type: \\"__KMB_READY__\\" }, \\"*\\"); } catch (e) {}" +',
    '      "</scr" + "ipt></body></html>";',
    '    (document.body || document.documentElement).appendChild(f);',
    '    frame = f;',
    '    ready = false;',
    '    return f;',
    '  }',
    '  window.addEventListener("message", function(ev){',
    '    var d = ev.data; if (!d) return;',
    '    if (d.type === "__KMB_READY__" && frame && ev.source === frame.contentWindow) {',
    '      ready = true;',
    '      var q = queue.splice(0);',
    '      for (var i = 0; i < q.length; i++) { try { frame.contentWindow.postMessage(q[i], "*"); } catch (e) {} }',
    '      return;',
    '    }',
    '    if (d.type === "__KMB_RES__" && pending[d.id] && (!frame || ev.source === frame.contentWindow)) {',
    '      var p = pending[d.id]; delete pending[d.id]; clearTimeout(p.t);',
    '      if (d.ok && d.json) p.res(d.json); else p.rej(new Error("bridge_empty"));',
    '    }',
    '  });',
    '  function ytPost(endpoint, payload, gl, needContents){',
    '    var r = String(gl || "JP").toUpperCase();',
    '    if (r === "GLOBAL") r = "US";',
    '    if (r !== "JP" && r !== "US" && r !== "KR" && r !== "GB") r = "JP";',
    '    var hl = r === "JP" ? "ja" : (r === "KR" ? "ko" : "en");',
    '    var bodyObj = Object.assign({ context: { client: { clientName: "WEB_REMIX", clientVersion: "1.20261208.11.00", hl: hl, gl: r } } }, payload || {});',
    '    var id = ++seq;',
    '    var urls = BASES.map(function(b){ return b + "/" + endpoint + "?prettyPrint=false"; });',
    '    var msg = { type: "__KMB_REQ__", id: id, urls: urls, body: JSON.stringify(bodyObj), needContents: !!needContents };',
    '    return new Promise(function(resolve, reject){',
    '      var f = ensureFrame();',
    '      var t = setTimeout(function(){ if (pending[id]) { delete pending[id]; reject(new Error("bridge_timeout")); } }, 9000);',
    '      pending[id] = { res: resolve, rej: reject, t: t };',
    '      if (ready && f.contentWindow) { try { f.contentWindow.postMessage(msg, "*"); } catch (e) { clearTimeout(t); delete pending[id]; reject(e); } }',
    '      else queue.push(msg);',
    '    });',
    '  }',
    '  function txt(n){ if (!n) return ""; if (typeof n === "string") return n; if (typeof n.simpleText === "string") return n.simpleText; if (Array.isArray(n.runs)) return n.runs.map(function(r){ return (r && r.text) || ""; }).join(""); return ""; }',
    '  function durSec(s){ var p = String(s || "").trim().split(":"); if (p.length === 2) return (parseInt(p[0],10)||0)*60 + (parseInt(p[1],10)||0); if (p.length === 3) return (parseInt(p[0],10)||0)*3600 + (parseInt(p[1],10)||0)*60 + (parseInt(p[2],10)||0); return 0; }',
    '  function pickThumb(obj){',
    '    var list = (obj && obj.musicThumbnailRenderer && obj.musicThumbnailRenderer.thumbnail && obj.musicThumbnailRenderer.thumbnail.thumbnails) ||',
    '      (obj && obj.croppedSquareThumbnailRenderer && obj.croppedSquareThumbnailRenderer.thumbnail && obj.croppedSquareThumbnailRenderer.thumbnail.thumbnails) ||',
    '      (obj && obj.thumbnails) || (Array.isArray(obj) ? obj : []);',
    '    if (!list.length) return "";',
    '    var best = list[list.length - 1], maxW = Number(best && best.width) || 0;',
    '    for (var i = 0; i < list.length; i++) { var w = Number(list[i] && list[i].width) || 0; if (w >= maxW) { maxW = w; best = list[i]; } }',
    '    var u = String((best && best.url) || (list[0] && list[0].url) || "");',
    '    if (u.indexOf("googleusercontent.com") >= 0 || u.indexOf("ggpht.com") >= 0) {',
    '      u = u.replace(/=w\\d+-h\\d+[^/?&]*/i, "=w1000-h1000-l90-rj").replace(/=s\\d+([^/?&]*)/i, "=s1000$1");',
    '    }',
    '    return u;',
    '  }',
    '  function runBrowseId(runs){ if (!Array.isArray(runs)) return ""; for (var i=0;i<runs.length;i++){ var b=runs[i]&&runs[i].navigationEndpoint&&runs[i].navigationEndpoint.browseEndpoint&&runs[i].navigationEndpoint.browseEndpoint.browseId; if (b) return String(b); } return ""; }',
    '  function parseRespItem(r, defArtist, defArtistId){',
    '    if (!r) return null;',
    '    var vid = (r.playlistItemData && r.playlistItemData.videoId) ||',
    '      (r.navigationEndpoint && r.navigationEndpoint.watchEndpoint && r.navigationEndpoint.watchEndpoint.videoId) ||',
    '      (r.overlay && r.overlay.musicItemThumbnailOverlayRenderer && r.overlay.musicItemThumbnailOverlayRenderer.content && r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer && r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint && r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint && r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint.videoId) || "";',
    '    var navBid = (r.navigationEndpoint && r.navigationEndpoint.browseEndpoint && r.navigationEndpoint.browseEndpoint.browseId) || "";',
    '    var flex = Array.isArray(r.flexColumns) ? r.flexColumns : [];',
    '    var title = txt(flex[0] && flex[0].musicResponsiveListItemFlexColumnRenderer && flex[0].musicResponsiveListItemFlexColumnRenderer.text);',
    '    var subRuns = (flex[1] && flex[1].musicResponsiveListItemFlexColumnRenderer && flex[1].musicResponsiveListItemFlexColumnRenderer.text && flex[1].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];',
    '    var tokens = [], artistId = "", albumId = "", albumName = "", views = "";',
    '    for (var k = 0; k < subRuns.length; k++) {',
    '      var sr = subRuns[k], tk = String((sr && sr.text) || "").trim();',
    '      if (!tk || tk === "•" || tk === "·" || tk === "・") continue;',
    '      var bid = (sr && sr.navigationEndpoint && sr.navigationEndpoint.browseEndpoint && sr.navigationEndpoint.browseEndpoint.browseId) || "";',
    '      if (bid) { if (bid.indexOf("UC") === 0 && !artistId) artistId = bid; if (bid.indexOf("MPREb_") === 0 && !albumId) { albumId = bid; albumName = tk; } }',
    '      if (/再生|views|回視聴/i.test(tk)) { views = tk; continue; }',
    '      if (/^(曲|ビデオ|動画|song|songs|video|videos|アルバム|album|シングル|single|ep|アーティスト|artist|プレイリスト|playlist|ライブ|live)$/i.test(tk)) continue;',
    '      tokens.push(tk);',
    '    }',
    '    if (!artistId && defArtistId) artistId = defArtistId;',
    '    var dur = txt(r.fixedColumns && r.fixedColumns[0] && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer.text);',
    '    if (!/^\\d{1,2}:\\d{2}(:\\d{2})?$/.test(dur)) { if (tokens.length && /^\\d{1,2}:\\d{2}(:\\d{2})?$/.test(tokens[tokens.length-1])) dur = tokens.pop(); else dur = ""; }',
    '    var thumb = pickThumb(r.thumbnail) || (vid ? ("https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg") : "");',
    '    if (vid && /^[A-Za-z0-9_-]{6,20}$/.test(vid)) {',
    '      var subRaw = txt(flex[1] && flex[1].musicResponsiveListItemFlexColumnRenderer && flex[1].musicResponsiveListItemFlexColumnRenderer.text);',
    '      var isVid = /^(ビデオ|動画|video|videos)\\b/i.test(subRaw.trim());',
    '      var tr = { id: vid, title: title || vid, artist: tokens[0] || defArtist || "YouTube Music", duration: dur, durationSeconds: durSec(dur), thumbnail: thumb };',
    '      if (artistId) tr.artistId = artistId;',
    '      if (albumName || (tokens.length >= 2 && !/^\\d{4}$/.test(tokens[1]))) tr.album = albumName || tokens[1];',
    '      if (albumId) tr.albumId = albumId;',
    '      if (views) tr.views = views;',
    '      return { kind: isVid ? "video" : "track", item: tr };',
    '    }',
    '    if (navBid) {',
    '      if (navBid.indexOf("UC") === 0) return { kind: "artist", item: { id: navBid, name: title || "Artist", subscribers: tokens[0] || "", thumbnail: thumb } };',
    '      if (navBid.indexOf("MPREb_") === 0) return { kind: "album", item: { id: navBid, title: title || "Album", artist: tokens[0] || "Artist", artistId: artistId || undefined, year: tokens[1] || "", thumbnail: thumb } };',
    '      if (navBid.indexOf("VL") === 0 || navBid.indexOf("PL") === 0 || navBid.indexOf("RD") === 0) return { kind: "playlist", item: { id: navBid, title: title || "Playlist", author: tokens[0] || "", itemCount: tokens[1] || "", thumbnail: thumb } };',
    '    }',
    '    return null;',
    '  }',
    '  function parseTwoRow(t){',
    '    if (!t) return null;',
    '    var title = txt(t.title), sub = txt(t.subtitle), sr = (t.subtitle && t.subtitle.runs) || [];',
    '    var artist = "", artistId = "", year = "";',
    '    for (var i = 0; i < sr.length; i++) {',
    '      var x = sr[i], tx = String((x && x.text) || "").trim(); if (!tx || tx === "•" || tx === "·") continue;',
    '      var b = (x && x.navigationEndpoint && x.navigationEndpoint.browseEndpoint && x.navigationEndpoint.browseEndpoint.browseId) || "";',
    '      if (b && b.indexOf("UC") === 0 && !artistId) artistId = b;',
    '      if (/^\\d{4}$/.test(tx)) { year = tx; continue; }',
    '      if (!artist && !/^(アルバム|album|シングル|single|ep|曲|song|ビデオ|video)$/i.test(tx)) artist = tx;',
    '    }',
    '    var vid = (t.navigationEndpoint && t.navigationEndpoint.watchEndpoint && t.navigationEndpoint.watchEndpoint.videoId) || "";',
    '    var bid = (t.navigationEndpoint && t.navigationEndpoint.browseEndpoint && t.navigationEndpoint.browseEndpoint.browseId) || "";',
    '    var th = pickThumb(t.thumbnailRenderer) || (vid ? ("https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg") : "");',
    '    if (vid && /^[A-Za-z0-9_-]{6,20}$/.test(vid)) return { kind: "video", item: { id: vid, title: title || vid, artist: artist || sub || "YouTube Music", artistId: artistId || undefined, thumbnail: th, views: sub || "" } };',
    '    if (bid) {',
    '      if (bid.indexOf("MPREb_") === 0) return { kind: "album", item: { id: bid, title: title || "Album", artist: artist || "Artist", artistId: artistId || undefined, year: year, thumbnail: th } };',
    '      if (bid.indexOf("UC") === 0) return { kind: "artist", item: { id: bid, name: title || "Artist", thumbnail: th } };',
    '      return { kind: "playlist", item: { id: bid, title: title || "Playlist", author: artist || "", thumbnail: th } };',
    '    }',
    '    return null;',
    '  }',
    '  async function doSearch(q, type, gl, limit){',
    '    var cleanQ = String(q || "").trim();',
    '    if (!cleanQ) return { results: [], songs: [], videos: [], albums: [], artists: [], playlists: [], type: type || "all", region: gl || "JP", query: "" };',
    '    var norm = String(type || "all").toLowerCase(), sq = cleanQ, params = "";',
    '    if (norm === "song" || norm === "songs") params = "EgWKAQIIAWoKEAMQBBAJEAoQBQ==";',
    '    else if (norm === "video" || norm === "videos") params = "EgWKAQIQAWoKEAMQBBAJEAoQBQ==";',
    '    else if (norm === "album" || norm === "albums") params = "EgWKAQIYAWoKEAMQBBAJEAoQBQ==";',
    '    else if (norm === "artist" || norm === "artists") params = "EgWKAQIgAWoKEAMQBBAJEAoQBQ==";',
    '    else if (norm === "playlist" || norm === "playlists") params = "EgWKAQIoAWoKEAMQBBAJEAoQBQ==";',
    '    else if (norm === "unofficial") { if (!/(歌ってみた|cover|live|ライブ|弾き語り|remix)/i.test(sq)) sq += " 歌ってみた ライブ"; params = "EgWKAQIQAWoKEAMQBBAJEAoQBQ=="; }',
    '    var payload = { query: sq }; if (params) payload.params = params;',
    '    var data = await ytPost("search", payload, gl, true);',
    '    var secs = (data.contents && data.contents.tabbedSearchResultsRenderer && data.contents.tabbedSearchResultsRenderer.tabs && data.contents.tabbedSearchResultsRenderer.tabs[0] && data.contents.tabbedSearchResultsRenderer.tabs[0].tabRenderer && data.contents.tabbedSearchResultsRenderer.tabs[0].tabRenderer.content && data.contents.tabbedSearchResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer && data.contents.tabbedSearchResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];',
    '    var songs=[], videos=[], albums=[], artists=[], playlists=[], seen={}, cap=Math.min(40, Math.max(5, Number(limit)||25));',
    '    function push(p){',
    '      if (!p || !p.item || !p.item.id) return;',
    '      var k = p.kind + ":" + p.item.id; if (seen[k]) return; seen[k] = true;',
    '      if (p.kind === "track" || p.kind === "video") {',
    '        if (norm === "video" || norm === "videos" || norm === "unofficial") {',
    '          if (norm === "unofficial") { p.item.isUnofficial = true; p.item.unofficialKind = /live|ライブ/i.test(p.item.title) ? "live" : (/remix/i.test(p.item.title) ? "remix" : "cover"); }',
    '          if (videos.length < cap) videos.push(p.item);',
    '        } else if (p.kind === "video") { if (videos.length < cap) videos.push(p.item); }',
    '        else if (songs.length < cap) songs.push(p.item);',
    '      } else if (p.kind === "album" && albums.length < cap) albums.push(p.item);',
    '      else if (p.kind === "artist" && artists.length < cap) artists.push(p.item);',
    '      else if (p.kind === "playlist" && playlists.length < cap) playlists.push(p.item);',
    '    }',
    '    for (var i = 0; i < secs.length; i++) {',
    '      var s = secs[i]; if (!s) continue;',
    '      if (s.musicCardShelfRenderer) {',
    '        var c = s.musicCardShelfRenderer, ct = txt(c.title), cs = txt(c.subtitle), cth = pickThumb(c.thumbnail);',
    '        var cbid = (c.onTap && c.onTap.browseEndpoint && c.onTap.browseEndpoint.browseId) || (c.title && runBrowseId(c.title.runs)) || "";',
    '        var cvid = (c.onTap && c.onTap.watchEndpoint && c.onTap.watchEndpoint.videoId) || "";',
    '        var da = "", daid = "";',
    '        if (cbid.indexOf("UC") === 0) { da = ct; daid = cbid; push({ kind: "artist", item: { id: cbid, name: ct || "Artist", subscribers: cs, thumbnail: cth } }); }',
    '        else if (cbid.indexOf("MPREb_") === 0) push({ kind: "album", item: { id: cbid, title: ct || "Album", artist: cs || "Artist", thumbnail: cth } });',
    '        else if (cbid.indexOf("VL") === 0 || cbid.indexOf("PL") === 0) push({ kind: "playlist", item: { id: cbid, title: ct || "Playlist", author: cs || "", thumbnail: cth } });',
    '        else if (cvid && /^[A-Za-z0-9_-]{6,20}$/.test(cvid)) push({ kind: "track", item: { id: cvid, title: ct || cvid, artist: cs || "YouTube Music", duration: "", durationSeconds: 0, thumbnail: cth || ("https://i.ytimg.com/vi/" + cvid + "/hqdefault.jpg") } });',
    '        var cl = Array.isArray(c.contents) ? c.contents : [];',
    '        for (var ci = 0; ci < cl.length; ci++) push(parseRespItem(cl[ci] && cl[ci].musicResponsiveListItemRenderer, da, daid));',
    '        continue;',
    '      }',
    '      var ls = (s.musicShelfRenderer && s.musicShelfRenderer.contents) || (s.itemSectionRenderer && s.itemSectionRenderer.contents) || [];',
    '      for (var j = 0; j < ls.length; j++) {',
    '        var e = ls[j]; if (!e) continue;',
    '        if (e.musicShelfRenderer && Array.isArray(e.musicShelfRenderer.contents)) {',
    '          for (var m = 0; m < e.musicShelfRenderer.contents.length; m++) {',
    '            var n = e.musicShelfRenderer.contents[m];',
    '            if (n && n.musicResponsiveListItemRenderer) push(parseRespItem(n.musicResponsiveListItemRenderer));',
    '            else if (n && n.musicTwoRowItemRenderer) push(parseTwoRow(n.musicTwoRowItemRenderer));',
    '          }',
    '        } else if (e.musicResponsiveListItemRenderer) push(parseRespItem(e.musicResponsiveListItemRenderer));',
    '        else if (e.musicTwoRowItemRenderer) push(parseTwoRow(e.musicTwoRowItemRenderer));',
    '      }',
    '    }',
    '    var results = (norm === "video" || norm === "videos" || norm === "unofficial") ? videos : (norm === "album" || norm === "albums" ? albums : (norm === "artist" || norm === "artists" ? artists : (norm === "playlist" || norm === "playlists" ? playlists : songs.concat(videos, albums, artists, playlists))));',
    '    return { results: results, songs: songs, videos: videos, albums: albums, artists: artists, playlists: playlists, type: type || "all", region: gl || "JP", query: cleanQ };',
    '  }',
    '  async function doBrowseEntity(kind, rawId){',
    '    var id = String(rawId || "").trim(); if (!id) throw new Error("empty_id");',
    '    var bid = (kind === "playlist" && id.indexOf("PL") === 0) ? ("VL" + id) : id;',
    '    var data = await ytPost("browse", { browseId: bid }, "JP", true);',
    '    var two = (data.contents && data.contents.twoColumnBrowseResultsRenderer) || null;',
    '    var twoTab = (two && two.tabs && two.tabs[0] && two.tabs[0].tabRenderer && two.tabs[0].tabRenderer.content && two.tabs[0].tabRenderer.content.sectionListRenderer && two.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];',
    '    var twoSec2 = (two && two.secondaryContents && two.secondaryContents.sectionListRenderer && two.secondaryContents.sectionListRenderer.contents) || [];',
    '    var sc = (data.contents && data.contents.singleColumnBrowseResultsRenderer && data.contents.singleColumnBrowseResultsRenderer.tabs && data.contents.singleColumnBrowseResultsRenderer.tabs[0] && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];',
    '    var h = (data.header && (data.header.musicImmersiveHeaderRenderer || data.header.musicDetailHeaderRenderer || data.header.musicResponsiveHeaderRenderer)) || {};',
    '    if (!h.title) { for (var hi=0; hi<twoTab.length; hi++) { var hs=twoTab[hi]; if (hs&&hs.musicResponsiveHeaderRenderer){h=hs.musicResponsiveHeaderRenderer;break;} if (hs&&hs.musicDetailHeaderRenderer){h=hs.musicDetailHeaderRenderer;break;} if (hs&&hs.musicEditablePlaylistDetailHeaderRenderer&&hs.musicEditablePlaylistDetailHeaderRenderer.header&&hs.musicEditablePlaylistDetailHeaderRenderer.header.musicResponsiveHeaderRenderer){h=hs.musicEditablePlaylistDetailHeaderRenderer.header.musicResponsiveHeaderRenderer;break;} } }',
    '    if (!h.title) { for (var si=0; si<sc.length; si++) { var sh=sc[si]; if (sh&&sh.musicResponsiveHeaderRenderer){h=sh.musicResponsiveHeaderRenderer;break;} if (sh&&sh.musicDetailHeaderRenderer){h=sh.musicDetailHeaderRenderer;break;} } }',
    '    var mf = (data.microformat && data.microformat.microformatDataRenderer) || {};',
    '    var mfTitle = String(mf.title || "").replace(/\\s*-\\s*YouTube Music$/i, "").trim();',
    '    var mfThumb = (mf.thumbnail && Array.isArray(mf.thumbnail.thumbnails) && mf.thumbnail.thumbnails.length) ? String(mf.thumbnail.thumbnails[mf.thumbnail.thumbnails.length-1].url || "") : "";',
    '    var title = txt(h.title) || mfTitle || id;',
    '    var strap = txt(h.straplineTextOne), strapAid = runBrowseId(h.straplineTextOne && h.straplineTextOne.runs);',
    '    var sub = txt(h.subtitle || h.secondSubtitle), sRuns = (h.subtitle && h.subtitle.runs) || [];',
    '    var ym = sub.match(/\\b(19|20)\\d{2}\\b/), year = ym ? ym[0] : "", sArt = "", sAid = "";',
    '    for (var sri=0; sri<sRuns.length; sri++){ var sr=sRuns[sri], st=String((sr&&sr.text)||"").trim(); if(!st||st==="•"||st==="·") continue; var sb=sr&&sr.navigationEndpoint&&sr.navigationEndpoint.browseEndpoint&&sr.navigationEndpoint.browseEndpoint.browseId; if(sb&&sb.indexOf("UC")===0&&!sAid){sAid=sb;sArt=st;break;} if(!sArt&&!/^(アルバム|album|シングル|single|ep|プレイリスト|playlist)$/i.test(st)&&!/^(19|20)\\d{2}年?$/.test(st)) sArt=st; }',
    '    var artName = strap || sArt || (kind === "album" ? "Artist" : ""), artId = strapAid || sAid || "";',
    '    var thumb = pickThumb(h.thumbnail) || mfThumb || "";',
    '    var secs = sc.length ? sc : twoSec2.concat(twoTab);',
    '    var tracks=[], albums=[], singles=[];',
    '    for (var i=0;i<secs.length;i++){',
    '      var sec=secs[i]; if(!sec) continue;',
    '      var stitle = txt((sec.musicCarouselShelfRenderer&&sec.musicCarouselShelfRenderer.header&&sec.musicCarouselShelfRenderer.header.musicCarouselShelfBasicHeaderRenderer&&sec.musicCarouselShelfRenderer.header.musicCarouselShelfBasicHeaderRenderer.title)||(sec.musicShelfRenderer&&sec.musicShelfRenderer.title)).toLowerCase();',
    '      var isCar = !!sec.musicCarouselShelfRenderer;',
    '      var ls=(sec.musicShelfRenderer&&sec.musicShelfRenderer.contents)||(sec.musicPlaylistShelfRenderer&&sec.musicPlaylistShelfRenderer.contents)||(sec.musicCarouselShelfRenderer&&sec.musicCarouselShelfRenderer.contents)||[];',
    '      for (var j=0;j<ls.length;j++){',
    '        var it=ls[j]; if(!it) continue;',
    '        if (it.musicResponsiveListItemRenderer){',
    '          if (kind==="album"&&isCar) continue;',
    '          var p=parseRespItem(it.musicResponsiveListItemRenderer, kind==="album"?artName:(kind==="artist"?title:""), kind==="album"?artId:(kind==="artist"?id:""));',
    '          if (p&&(p.kind==="track"||p.kind==="video")){ p.item.index=tracks.length+1; if(kind==="album"){ p.item.album=title; p.item.albumId=id; if((!p.item.thumbnail||p.item.thumbnail.indexOf("i.ytimg.com")>=0)&&thumb) p.item.thumbnail=thumb; } else if(!p.item.thumbnail&&thumb) p.item.thumbnail=thumb; tracks.push(p.item); }',
    '        } else if (it.musicTwoRowItemRenderer){',
    '          var p2=parseTwoRow(it.musicTwoRowItemRenderer);',
    '          if (p2&&p2.kind==="album"){ if(/シングル|single/i.test(stitle)||/シングル|single/i.test(String(p2.item.year||""))) singles.push(p2.item); else albums.push(p2.item); }',
    '        }',
    '      }',
    '    }',
    '    if (!tracks.length && !albums.length && !singles.length) throw new Error("empty_browse");',
    '    if (kind === "artist") return { header: { id: id, name: title, subscribers: sub, thumbnail: thumb, description: txt(h.description) }, topSongs: tracks.slice(0,20), albums: albums.slice(0,20), singles: singles.slice(0,20) };',
    '    if (kind === "album") return { header: { id: id, title: title, artist: artName, artistId: artId || undefined, year: year, thumbnail: thumb, trackCount: tracks.length }, tracks: tracks };',
    '    return { header: { id: id, title: title, author: artName || sub || "", itemCount: String(tracks.length), thumbnail: thumb }, tracks: tracks };',
    '  }',
    '  function toOricon(songs, rtype, label){ return songs.slice(0,20).map(function(s, idx){ return { id: s.id, rank: idx+1, title: s.title, artist: s.artist, artistId: s.artistId, album: s.album, duration: s.duration||"", durationSeconds: s.durationSeconds||0, thumbnail: s.thumbnail, metric: label+" #"+(idx+1), rankType: rtype }; }); }',
    '  async function handleMusic(apiPath){',
    '    var qi = apiPath.indexOf("?"), path = qi>=0 ? apiPath.slice(0, qi) : apiPath, qs = new URLSearchParams(qi>=0 ? apiPath.slice(qi+1) : "");',
    '    if (path === "/api/music/explore") {',
    '      var gl = qs.get("gl") || "JP", trending=[], newReleases=[], moods=[], mvs=[];',
    '      try {',
    '        var data = await ytPost("browse", { browseId: "FEmusic_explore" }, gl, true);',
    '        var sc = (data.contents && data.contents.singleColumnBrowseResultsRenderer && data.contents.singleColumnBrowseResultsRenderer.tabs && data.contents.singleColumnBrowseResultsRenderer.tabs[0] && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer && data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];',
    '        for (var i=0;i<sc.length;i++){',
    '          var cr = sc[i] && sc[i].musicCarouselShelfRenderer; if (!cr) continue;',
    '          var ht = txt(cr.header && cr.header.musicCarouselShelfBasicHeaderRenderer && cr.header.musicCarouselShelfBasicHeaderRenderer.title).toLowerCase();',
    '          var cs = Array.isArray(cr.contents) ? cr.contents : [];',
    '          var isM=/mood|genre|ムード|気分|ジャンル/.test(ht), isN=/new|release|新作|新着|アルバム|リリース/.test(ht), isV=/video|ビデオ|動画|mv/.test(ht);',
    '          for (var j=0;j<cs.length;j++){',
    '            var c=cs[j];',
    '            if (isM && c.musicNavigationButtonRenderer){ var lbl=txt(c.musicNavigationButtonRenderer.buttonText); var prm=(c.musicNavigationButtonRenderer.clickCommand&&c.musicNavigationButtonRenderer.clickCommand.browseEndpoint&&c.musicNavigationButtonRenderer.clickCommand.browseEndpoint.params)||""; if(lbl) moods.push({title:lbl,params:prm}); }',
    '            else if (c.musicResponsiveListItemRenderer){ var p=parseRespItem(c.musicResponsiveListItemRenderer); if(p&&p.kind==="track"){ if(isV) mvs.push(p.item); else trending.push(p.item); } else if(p&&p.kind==="album") newReleases.push(p.item); }',
    '            else if (c.musicTwoRowItemRenderer){ var p2=parseTwoRow(c.musicTwoRowItemRenderer); if(p2&&p2.kind==="album") newReleases.push(p2.item); else if(p2&&p2.kind==="video") mvs.push(p2.item); }',
    '          }',
    '        }',
    '      } catch (e) {}',
    '      if (!trending.length) { var fb = await doSearch(gl==="JP"?"J-POP ヒット チャート":"Top Hits", "song", gl, 20); trending = fb.songs; }',
    '      if (!trending.length) throw new Error("empty_explore");',
    '      return { trending: trending.slice(0,25), newReleases: newReleases.slice(0,20), moodsAndGenres: moods.slice(0,16), musicVideos: mvs.slice(0,20), oriconRanking: toOricon(trending,"streaming","急上昇"), oriconDigital: toOricon(trending,"digital","デジタル人気"), region: gl };',
    '    }',
    '    if (path === "/api/music/oricon") {',
    '      var tp = qs.get("type")==="digital"?"digital":"streaming";',
    '      var found = await doSearch(tp==="digital"?"日本 最新 ダウンロード ヒット曲":"J-POP ランキング ヒット曲", "song", "JP", 20);',
    '      return { type: tp, chartName: tp==="streaming"?"日本人気ランキング":"日本ダウンロードランキング", updatedAt: new Date().toISOString(), items: toOricon(found.songs, tp, tp==="digital"?"デジタル人気":"急上昇") };',
    '    }',
    '    if (path === "/api/music/search") return await doSearch(qs.get("q")||"", qs.get("type")||"all", qs.get("gl")||"JP", 25);',
    '    if (path === "/api/music/spotify/search") { var sf = await doSearch(qs.get("q")||"", "song", qs.get("gl")||"JP", 20); return { tracks: sf.songs, query: qs.get("q")||"", region: qs.get("gl")||"JP" }; }',
    '    if (path === "/api/music/suggestions") {',
    '      var iq = (qs.get("q")||"").trim(); if (!iq) return { suggestions: [], conversions: [] };',
    '      var sgd = await ytPost("music/get_search_suggestions", { input: iq }, "JP", false);',
    '      var sg = [], sec = (sgd && sgd.contents) || [];',
    '      for (var i=0;i<sec.length;i++){ var ls=(sec[i].searchSuggestionsSectionRenderer&&sec[i].searchSuggestionsSectionRenderer.contents)||[]; for(var j=0;j<ls.length;j++){ var tx=txt(ls[j].searchSuggestionRenderer&&ls[j].searchSuggestionRenderer.suggestion); if(tx&&sg.indexOf(tx)<0) sg.push(tx); } }',
    '      return { suggestions: sg.slice(0,8), conversions: [] };',
    '    }',
    '    if (path === "/api/music/featured/higedan") { var hf = await doSearch("Official髭男dism 人気曲", "song", "JP", 15); return { artist: "Official髭男dism", tagline: "人気代表曲ピックアップ", songs: hf.songs }; }',
    '    if (path === "/api/music/mood-recommend") { var md = qs.get("mood")||"chill", ar = qs.get("artist")||""; var mf = await doSearch((ar?ar+" ":"")+md+" J-POP", "song", "JP", 15); return { success: true, mood: { id: md, name: md, icon: "🎵", tagline: md+" におすすめのプレイリスト" }, artist: ar||null, title: ar?(ar+" · "+md):(md+" セレクション"), tagline: "YouTube Music から自動選曲", cover: (mf.songs[0]&&mf.songs[0].thumbnail)||"", tracks: mf.songs }; }',
    '    var mA = path.match(/^\\/api\\/music\\/album\\/([^\\/]+)$/); if (mA) return await doBrowseEntity("album", decodeURIComponent(mA[1]));',
    '    var mR = path.match(/^\\/api\\/music\\/artist\\/([^\\/]+)$/); if (mR) return await doBrowseEntity("artist", decodeURIComponent(mR[1]));',
    '    var mP = path.match(/^\\/api\\/music\\/playlist\\/([^\\/]+)$/); if (mP) return await doBrowseEntity("playlist", decodeURIComponent(mP[1]));',
    '    var mRel = path.match(/^\\/api\\/music\\/related\\/([^\\/]+)$/);',
    '    if (mRel) {',
    '      var rv = decodeURIComponent(mRel[1]);',
    '      var nd = await ytPost("next", { videoId: rv, playlistId: "RDAMVM"+rv, isAudioOnly: true }, "JP", true);',
    '      var rc = (nd.contents&&nd.contents.singleColumnMusicWatchNextResultsRenderer&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0]&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer.content&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer.content.playlistPanelRenderer&&nd.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer.content.playlistPanelRenderer.contents)||[];',
    '      var rel=[], rseen={}; rseen[rv]=true;',
    '      for (var ri=0;ri<rc.length;ri++){ var pr=rc[ri]&&rc[ri].playlistPanelVideoRenderer, vid=pr&&pr.videoId; if(!vid||rseen[vid]) continue; rseen[vid]=true; var dr=txt(pr.lengthText), by=(pr.shortBylineText&&pr.shortBylineText.runs)||[]; rel.push({ id: vid, title: txt(pr.title)||vid, artist: (by[0]&&by[0].text)||"YouTube Music", duration: dr, durationSeconds: durSec(dr), thumbnail: pickThumb(pr.thumbnail)||("https://i.ytimg.com/vi/"+vid+"/hqdefault.jpg") }); if(rel.length>=20) break; }',
    '      return { related: rel };',
    '    }',
    '    var mT = path.match(/^\\/api\\/music\\/track\\/([^\\/]+)$/);',
    '    if (mT) {',
    '      var tv = decodeURIComponent(mT[1]);',
    '      var pd = await ytPost("player", { videoId: tv }, "JP", false);',
    '      var vd = (pd && pd.videoDetails) || {};',
    '      var ds = parseInt(vd.lengthSeconds, 10) || 0, mm = Math.floor(ds/60), ss = ds%60;',
    '      return { track: { id: tv, title: String(vd.title||tv), artist: String(vd.author||"YouTube Music"), artistId: vd.channelId||undefined, duration: ds>0?(mm+":"+(ss<10?"0":"")+ss):"", durationSeconds: ds, thumbnail: pickThumb(vd.thumbnail)||("https://i.ytimg.com/vi/"+tv+"/hqdefault.jpg"), views: vd.viewCount?String(vd.viewCount):"" }, details: { viewCount: vd.viewCount?Number(vd.viewCount):undefined, viewCountText: vd.viewCount?String(vd.viewCount):undefined, description: String(vd.shortDescription||""), channelId: vd.channelId||undefined, keywords: Array.isArray(vd.keywords)?vd.keywords.slice(0,12):[] } };',
    '    }',
    '    return undefined;',
    '  }',
    '  function toApiPath(input){',
    '    try {',
    '      var raw = typeof input === "string" ? input : (input instanceof URL ? input.toString() : input.url);',
    '      if (!raw) return null;',
    '      if (raw.indexOf("/api/") === 0) return raw;',
    '      if (raw.indexOf("api/") === 0) return "/" + raw;',
    '      var u = new URL(raw, window.location.href);',
    '      if (u.origin === window.location.origin && u.pathname.indexOf("/api/") === 0) return u.pathname + u.search;',
    '    } catch (e) {}',
    '    return null;',
    '  }',
    '  var outerFetch = function(input, init){',
    '    var apiPath = toApiPath(input);',
    '    if (!apiPath) return realFetch(input, init);',
    '    var method = String((init && init.method) || (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET")).toUpperCase();',
    '    if (method === "GET" && apiPath.indexOf("/api/music/") === 0) {',
    '      return handleMusic(apiPath).then(function(data){',
    '        if (data === undefined) return innerFetch(input, init);',
    '        return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } });',
    '      }).catch(function(){',
    '        return innerFetch(input, init);',
    '      });',
    '    }',
    '    return innerFetch(input, init);',
    '  };',
    '  try {',
    '    Object.defineProperty(window, "fetch", {',
    '      configurable: true,',
    '      enumerable: true,',
    '      get: function(){ return outerFetch; },',
    '      set: function(fn){ if (typeof fn === "function" && fn !== outerFetch) innerFetch = fn; }',
    '    });',
    '  } catch (e) {',
    '    innerFetch = window.fetch.bind(window);',
    '    window.fetch = outerFetch;',
    '  }',
    '})();'
  ].join('\n');
  return '<script>\n' + js + '\n</' + 'script>';
}

function rewriteGasRemoteAssetUrls_(html) {
  var out = String(html || '').replace(
    /(["'`])\/assets\/covers\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp))\1/g,
    function (_m, quote, file) {
      return quote + GAS_ASSETS_COVERS_BASE_URL + file + quote;
    }
  );
  var bridgeScript = buildGasMusicClientBridgeScript_();
  if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/<head[^>]*>/i, function (m) {
      return m + '\n' + bridgeScript;
    });
  } else {
    out = bridgeScript + '\n' + out;
  }
  return out;
}

function fetchRemoteGasIndexHtml_() {
  var resp = UrlFetchApp.fetch(GAS_INDEX_HTML_URL, {
    method: 'get',
    muteHttpExceptions: true,
    followRedirects: true,
    headers: {
      'Cache-Control': 'no-cache'
    }
  });
  var code = resp.getResponseCode();
  if (code !== 200) {
    throw new Error('HTTP ' + code);
  }
  var html = resp.getContentText('UTF-8');
  if (!html || html.length < 100 || !/<!doctype|<html/i.test(html.slice(0, 512))) {
    throw new Error('Invalid HTML response');
  }
  return rewriteGasRemoteAssetUrls_(html);
}

function escapeHtmlBasic_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (params.s) {
    return handleOsShortRedirectHtml_(String(params.s));
  }
  if (params.l) {
    return handleOsLinkPageHtml_(String(params.l));
  }
  var output;
  var fetchError = null;
  try {
    var remoteHtml = fetchRemoteGasIndexHtml_();
    output = HtmlService.createHtmlOutput(remoteHtml);
  } catch (err) {
    fetchError = err;
    try {
      output = HtmlService.createHtmlOutputFromFile('index');
    } catch (localErr) {
      var msg = escapeHtmlBasic_(fetchError && fetchError.message ? fetchError.message : String(fetchError || 'Unknown error'));
      output = HtmlService.createHtmlOutput(
        '<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><title>読み込みエラー</title></head>' +
        '<body style="font-family:sans-serif;padding:24px;line-height:1.6;">' +
        '<h1 style="font-size:18px;">index.html を取得できませんでした</h1>' +
        '<p>取得元: ' + escapeHtmlBasic_(GAS_INDEX_HTML_URL) + '</p>' +
        '<p>詳細: ' + msg + '</p>' +
        '<p>GitHub に最新の gas/index.html が公開されているか確認してください。</p>' +
        '</body></html>'
      );
    }
  }
  return output
    .setTitle('海斗tube')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- Cache Helpers (chunked for large playlists/JSON) ---------- */

var CACHE_CHUNK_SIZE = 90000;
var CACHE_MAX_CHUNKS = 5;

function hashKey_(str) {
  return base64UrlEncode_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(str || ''))).slice(0, 40);
}

function cacheGetChunked_(key) {
  var cache = CacheService.getScriptCache();
  var meta = cache.get(key + '_m');
  if (meta !== null) {
    var count = parseInt(meta, 10);
    if (!count || count < 1 || count > CACHE_MAX_CHUNKS) return null;
    var keys = [];
    for (var i = 0; i < count; i++) keys.push(key + '_' + i);
    var parts = cache.getAll(keys);
    var joined = '';
    for (var j = 0; j < count; j++) {
      var val = parts[key + '_' + j];
      if (val === undefined || val === null) return null;
      joined += val;
    }
    return joined;
  }
  return cache.get(key);
}

function cachePutChunked_(key, value, ttlSec) {
  var cache = CacheService.getScriptCache();
  var ttl = Math.min(21600, Math.max(1, ttlSec || 300));
  var str = String(value || '');
  if (str.length <= CACHE_CHUNK_SIZE) {
    try { cache.put(key, str, ttl); } catch (e) {}
    return;
  }
  var count = Math.ceil(str.length / CACHE_CHUNK_SIZE);
  if (count > CACHE_MAX_CHUNKS) return;
  var batch = {};
  for (var i = 0; i < count; i++) {
    batch[key + '_' + i] = str.slice(i * CACHE_CHUNK_SIZE, (i + 1) * CACHE_CHUNK_SIZE);
  }
  batch[key + '_m'] = String(count);
  try { cache.putAll(batch, ttl); } catch (e) {}
}

/* ---------- Utility & Security Helpers ---------- */

function getSigningSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('KAITO_HMAC_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('KAITO_HMAC_SECRET', secret);
  }
  return secret;
}

function base64UrlEncode_(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function base64UrlDecodeStr_(str) {
  var padded = str.replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4 !== 0) padded += '=';
  return Utilities.newBlob(Utilities.base64Decode(padded)).getDataAsString('UTF-8');
}

function timingSafeEq_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sealToken_(payload) {
  try {
    var obj = {};
    for (var k in payload) {
      if (payload.hasOwnProperty(k)) obj[k] = payload[k];
    }
    obj.exp = Date.now() + 6 * 60 * 60 * 1000;
    var bodyStr = JSON.stringify(obj);
    var bodyB64 = base64UrlEncode_(Utilities.newBlob(bodyStr, 'application/json').getBytes());
    var sigBytes = Utilities.computeHmacSha256Signature(bodyB64, getSigningSecret_());
    var sigB64 = base64UrlEncode_(sigBytes);
    return bodyB64 + '.' + sigB64;
  } catch (e) {
    return '';
  }
}

function unsealToken_(token) {
  try {
    if (!token || typeof token !== 'string') return null;
    var dot = token.indexOf('.');
    if (dot <= 0) return null;
    var bodyB64 = token.slice(0, dot);
    var sigB64 = token.slice(dot + 1);
    var expected = base64UrlEncode_(Utilities.computeHmacSha256Signature(bodyB64, getSigningSecret_()));
    if (!timingSafeEq_(sigB64, expected)) return null;
    var parsed = JSON.parse(base64UrlDecodeStr_(bodyB64));
    if (parsed && parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function parseUrlParts_(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  var m = rawUrl.trim().match(/^(https?):\/\/([^\/?#]+)(\/[^?#]*)?(\?[^#]*)?(?:#.*)?$/i);
  if (!m) return null;
  var protocol = m[1].toLowerCase() + ':';
  var authority = m[2];
  if (authority.indexOf('@') !== -1) return null;
  var host = authority;
  var port = '';
  if (authority.charAt(0) === '[') {
    var closeIdx = authority.indexOf(']');
    if (closeIdx < 0) return null;
    host = authority.slice(1, closeIdx).toLowerCase();
    port = authority.slice(closeIdx + 1).replace(/^:/, '');
  } else {
    var colonIdx = authority.lastIndexOf(':');
    if (colonIdx >= 0) {
      host = authority.slice(0, colonIdx).toLowerCase();
      port = authority.slice(colonIdx + 1);
    } else {
      host = authority.toLowerCase();
    }
  }
  if (!host) return null;
  if (port && !/^\d{1,5}$/.test(port)) return null;
  var path = m[3] || '/';
  var search = m[4] || '';
  var origin = protocol + '//' + (host.indexOf(':') !== -1 ? '[' + host + ']' : host) + (port ? ':' + port : '');
  return { protocol: protocol, host: host, port: port, origin: origin, path: path, search: search, href: origin + path + search };
}

function isPrivateOrReservedIp_(ip) {
  var clean = String(ip || '').trim().toLowerCase();
  if (!clean) return true;
  var v4m = clean.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4m) return isPrivateOrReservedIp_(v4m[1]);
  if (clean.indexOf(':') !== -1) {
    return (
      clean === '::' ||
      clean === '::1' ||
      clean.indexOf('fc') === 0 ||
      clean.indexOf('fd') === 0 ||
      clean.indexOf('fe80:') === 0 ||
      clean.indexOf('ff') === 0
    );
  }
  var parts = clean.split('.');
  if (parts.length !== 4) return true;
  var nums = [];
  for (var i = 0; i < 4; i++) {
    if (!/^\d+$/.test(parts[i])) return true;
    var n = Number(parts[i]);
    if (n < 0 || n > 255) return true;
    nums.push(n);
  }
  var a = nums[0], b = nums[1];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function validatePublicUrl_(rawUrl) {
  var parsed = parseUrlParts_(rawUrl);
  if (!parsed) throw new Error('無効なURLです');
  var h = parsed.host;
  if (h === 'localhost' || h.slice(-6) === '.local' || h.slice(-9) === '.internal') {
    throw new Error('許可されていないホストです');
  }
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(h) || h.indexOf(':') !== -1) {
    if (isPrivateOrReservedIp_(h)) throw new Error('許可されていないIPアドレスです');
  }
  return parsed;
}

function resolveUrl_(baseUrl, relative) {
  if (!relative) return baseUrl;
  var rel = String(relative).trim();
  if (/^https?:\/\//i.test(rel)) return rel;
  var base = parseUrlParts_(baseUrl);
  if (!base) return rel;
  if (rel.indexOf('//') === 0) return base.protocol + rel;
  if (rel.charAt(0) === '/') return base.origin + rel;
  if (rel.charAt(0) === '?') return base.origin + base.path + rel;
  var dir = base.path.slice(0, base.path.lastIndexOf('/') + 1);
  var combined = (dir + rel).split('/');
  var out = [];
  for (var i = 0; i < combined.length; i++) {
    var seg = combined[i];
    if (seg === '.' || (seg === '' && i > 0 && i < combined.length - 1)) continue;
    if (seg === '..') {
      if (out.length > 1) out.pop();
      continue;
    }
    out.push(seg);
  }
  var resPath = out.join('/');
  if (resPath.charAt(0) !== '/') resPath = '/' + resPath;
  return base.origin + resPath;
}

function fetchWithRedirects_(rawUrl, options, maxHops) {
  var method = String(options.method || 'get').toLowerCase();
  var cache = CacheService.getScriptCache();
  var redirKey = method === 'get' ? 'redir_' + hashKey_(rawUrl) : '';
  var current = rawUrl;
  var usedCachedRedir = false;

  if (redirKey) {
    var cachedFinal = cache.get(redirKey);
    if (cachedFinal) {
      current = cachedFinal;
      usedCachedRedir = true;
    }
  }

  var limit = maxHops || 5;
  for (var hop = 0; hop < limit; hop++) {
    var parsed = validatePublicUrl_(current);
    var opts = {
      method: method,
      headers: options.headers || {},
      muteHttpExceptions: true,
      followRedirects: false
    };
    if (options.contentType) opts.contentType = options.contentType;
    if (options.payload !== undefined && options.payload !== null) opts.payload = options.payload;
    var resp = UrlFetchApp.fetch(parsed.href, opts);
    var code = resp.getResponseCode();

    if (code >= 300 && code < 400) {
      var hdrs = resp.getHeaders() || {};
      var loc = hdrs['Location'] || hdrs['location'] || '';
      if (!loc) return { resp: resp, finalUrl: parsed.href };
      current = resolveUrl_(parsed.href, loc);
      usedCachedRedir = false;
      continue;
    }

    // If a cached redirect target expired/failed, clear it and retry from original URL once
    if (usedCachedRedir && (code === 403 || code === 404 || code === 410)) {
      try { cache.remove(redirKey); } catch (e) {}
      current = rawUrl;
      usedCachedRedir = false;
      hop = -1;
      continue;
    }

    if (redirKey && parsed.href !== rawUrl && code >= 200 && code < 300) {
      try { cache.put(redirKey, parsed.href, 1800); } catch (e) {}
    }
    return { resp: resp, finalUrl: parsed.href };
  }
  throw new Error('リダイレクト回数が上限を超えました');
}

function getHeaderCaseInsensitive_(headers, target) {
  if (!headers) return '';
  var lower = target.toLowerCase();
  for (var k in headers) {
    if (headers.hasOwnProperty(k) && k.toLowerCase() === lower) {
      return String(headers[k]);
    }
  }
  return '';
}

function parseQuery_(qs) {
  var out = {};
  if (!qs) return out;
  var clean = qs.charAt(0) === '?' ? qs.slice(1) : qs;
  if (!clean) return out;
  var pairs = clean.split('&');
  for (var i = 0; i < pairs.length; i++) {
    var eq = pairs[i].indexOf('=');
    var k = eq >= 0 ? pairs[i].slice(0, eq) : pairs[i];
    var v = eq >= 0 ? pairs[i].slice(eq + 1) : '';
    try {
      k = decodeURIComponent(k.replace(/\+/g, ' '));
      v = decodeURIComponent(v.replace(/\+/g, ' '));
    } catch (e) {}
    if (k) out[k] = v;
  }
  return out;
}

function jsonRes_(status, obj) {
  return {
    status: status,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify(obj),
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  };
}

function textRes_(status, text, contentType, extraHeaders) {
  var hdrs = extraHeaders || {};
  hdrs['Content-Type'] = contentType || 'text/plain; charset=utf-8';
  return { status: status, contentType: hdrs['Content-Type'], body: text, headers: hdrs };
}

function bytesRes_(status, bytes, contentType, extraHeaders) {
  var hdrs = extraHeaders || {};
  hdrs['Content-Type'] = contentType || 'application/octet-stream';
  return {
    status: status,
    contentType: hdrs['Content-Type'],
    bodyBase64: Utilities.base64Encode(bytes),
    headers: hdrs
  };
}

function formatSecToDuration_(sec) {
  var total = Math.max(0, Math.floor(Number(sec) || 0));
  var h = Math.floor(total / 3600);
  var m = Math.floor((total % 3600) / 60);
  var s = total % 60;
  var ss = s < 10 ? '0' + s : '' + s;
  if (h > 0) {
    var mm = m < 10 ? '0' + m : '' + m;
    return h + ':' + mm + ':' + ss;
  }
  return m + ':' + ss;
}

function stripHtmlTags_(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function decodeXmlEntities_(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractXmlTag_(xml, tag) {
  var m = String(xml || '').match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
  return m ? decodeXmlEntities_(m[1].trim()) : '';
}

/* ---------- Thumbnail Base64 Handler (6h cache + 10m negative cache) ---------- */

function handleThumb_(rawUrl, asJson) {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    return jsonRes_(400, { ok: false, success: false, error: '有効な画像URLを指定してください' });
  }
  var parsed;
  try {
    parsed = validatePublicUrl_(rawUrl);
  } catch (e) {
    return jsonRes_(403, { ok: false, success: false, error: e.message || '許可されていないURLです' });
  }

  var cache = CacheService.getScriptCache();
  var cacheKey = 'thumb_' + hashKey_(rawUrl);
  if (asJson) {
    var cachedVal = cache.get(cacheKey);
    if (cachedVal) {
      if (cachedVal.indexOf('__NEG__:') === 0) {
        var negCode = parseInt(cachedVal.slice(8), 10) || 404;
        return jsonRes_(negCode, { ok: false, success: false, error: 'サムネイルの取得に失敗しました' });
      }
      return jsonRes_(200, { ok: true, success: true, cached: true, dataUrl: cachedVal });
    }
  }

  var h = parsed.host;
  var isNico =
    h === 'nicovideo.jp' || h.slice(-13) === '.nicovideo.jp' ||
    h === 'nimg.jp' || h.slice(-8) === '.nimg.jp' ||
    h === 'nicoseiga.jp' || h.slice(-13) === '.nicoseiga.jp';

  var reqHeaders = { 'User-Agent': NICO_UA };
  if (isNico) reqHeaders['Referer'] = 'https://www.nicovideo.jp/';

  var resInfo = fetchWithRedirects_(parsed.href, { method: 'get', headers: reqHeaders }, 4);
  var resp = resInfo.resp;
  var code = resp.getResponseCode();
  if (code < 200 || code >= 300) {
    if (code === 403 || code === 404 || code === 410) {
      try { cache.put(cacheKey, '__NEG__:' + code, 600); } catch (e) {}
    }
    return jsonRes_(code || 502, { ok: false, success: false, error: 'サムネイルの取得に失敗しました' });
  }
  var blob = resp.getBlob();
  var ct = String(blob.getContentType() || 'image/jpeg').split(';')[0].trim().toLowerCase();
  if (ct.indexOf('image/') !== 0) {
    try { cache.put(cacheKey, '__NEG__:415', 600); } catch (e) {}
    return jsonRes_(415, { ok: false, success: false, error: '画像以外のレスポンスです' });
  }
  var bytes = blob.getBytes();
  if (bytes.length > 2 * 1024 * 1024) {
    return jsonRes_(413, { ok: false, success: false, error: '画像サイズが大きすぎます' });
  }
  if (!asJson) {
    return bytesRes_(200, bytes, ct, { 'Cache-Control': 'public, max-age=21600' });
  }
  var dataUrl = 'data:' + ct + ';base64,' + Utilities.base64Encode(bytes);
  if (dataUrl.length < 95000) {
    try { cache.put(cacheKey, dataUrl, 21600); } catch (e) {}
  }
  return jsonRes_(200, { ok: true, success: true, cached: false, dataUrl: dataUrl });
}

/* ---------- IPTV Handlers ---------- */

function formatIptvCountryEntry_(id) {
  var meta = IPTV_COUNTRY_META[id];
  if (meta) {
    return {
      id: id,
      label: meta.label,
      flag: meta.flag,
      group: meta.group || 'その他',
      priority: meta.priority !== undefined ? meta.priority : 999
    };
  }
  var pretty = id.replace(/^zz_/, '').split('_').map(function(w) {
    return w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
  }).join(' ');
  return { id: id, label: pretty || id, flag: '📺', group: 'その他', priority: 999 };
}

function buildCountryListFromIds_(ids) {
  var seen = {};
  var uniq = [];
  for (var j = 0; j < ids.length; j++) {
    if (!seen[ids[j]]) {
      seen[ids[j]] = true;
      uniq.push(formatIptvCountryEntry_(ids[j]));
    }
  }
  uniq.sort(function(a, b) {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.label < b.label ? -1 : a.label > b.label ? 1 : 0;
  });
  return uniq;
}

// 0 UrlFetchApp calls in steady state: 6h CacheService + 24h PropertiesService + built-in fallback
function handleIptvCountries_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('iptv_countries_v2');
  if (cached) {
    try {
      return jsonRes_(200, { ok: true, defaultCountry: 'japan', countries: JSON.parse(cached) });
    } catch (e) {}
  }

  var props = PropertiesService.getScriptProperties();
  var propRaw = props.getProperty('IPTV_COUNTRIES_CACHE');
  var propTs = Number(props.getProperty('IPTV_COUNTRIES_TS') || '0');
  if (propRaw && Date.now() - propTs < 24 * 60 * 60 * 1000) {
    try {
      cache.put('iptv_countries_v2', propRaw, 21600);
      return jsonRes_(200, { ok: true, defaultCountry: 'japan', countries: JSON.parse(propRaw) });
    } catch (e) {}
  }

  // Serve complete built-in 98-country metadata directly with 0 UrlFetchApp calls.
  var uniq = buildCountryListFromIds_(Object.keys(IPTV_COUNTRY_META));
  var serialized = JSON.stringify(uniq);
  try {
    cache.put('iptv_countries_v2', serialized, 21600);
    if (serialized.length < 8500) {
      props.setProperty('IPTV_COUNTRIES_CACHE', serialized);
      props.setProperty('IPTV_COUNTRIES_TS', String(Date.now()));
    }
  } catch (e) {}
  return jsonRes_(200, { ok: true, defaultCountry: 'japan', countries: uniq });
}

// Local HMAC signing endpoint: 0 UrlFetchApp calls!
function handleIptvSign_(body) {
  try {
    var parsed = JSON.parse(String(body || '{}'));
    var items = Array.isArray(parsed && parsed.items) ? parsed.items : [];
    var limited = items.slice(0, 500);
    var urls = [];
    for (var i = 0; i < limited.length; i++) {
      var item = limited[i];
      var u = item && typeof item.u === 'string' ? item.u : '';
      var r = item && typeof item.r === 'string' ? item.r : '';
      try {
        var valid = validatePublicUrl_(u);
        var tk = sealToken_(r ? { u: valid.href, r: r } : { u: valid.href });
        urls.push(tk ? '/api/iptv/hls?tk=' + encodeURIComponent(tk) : '');
      } catch (e) {
        urls.push('');
      }
    }
    return jsonRes_(200, { ok: true, urls: urls });
  } catch (e) {
    return jsonRes_(400, { ok: false, error: '署名リクエストが不正です' });
  }
}

function getM3uAttr_(line, attr) {
  var m = line.match(new RegExp(attr + '="([^"]*)"', 'i'));
  return m ? m[1].trim() : '';
}

function parseIptvM3u_(content) {
  var lines = String(content || '').replace(/\r/g, '').split('\n');
  var channels = [];
  var unavailableCount = 0;
  var pendingMeta = null;

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    if (line.indexOf('#EXTINF') === 0) {
      var commaIdx = line.lastIndexOf(',');
      var rawTitle = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
      var geoBlocked = rawTitle.indexOf('Ⓖ') !== -1;
      var cleanedTitle = rawTitle.replace(/\s*Ⓖ\s*/g, ' ').replace(/\s+/g, ' ').trim();
      var tvgName = getM3uAttr_(line, 'tvg-name').replace(/\s*Ⓖ\s*/g, ' ').trim();
      pendingMeta = {
        name: cleanedTitle || tvgName || '無名チャンネル',
        logo: getM3uAttr_(line, 'tvg-logo'),
        tvgId: getM3uAttr_(line, 'tvg-id'),
        chno: getM3uAttr_(line, 'tvg-chno'),
        country: getM3uAttr_(line, 'tvg-country'),
        groupTitle: getM3uAttr_(line, 'group-title'),
        geoBlocked: geoBlocked
      };
      continue;
    }
    if (line.charAt(0) === '#') continue;
    if (!pendingMeta) continue;

    if (line.indexOf('NO PUBLIC STREAM') !== -1 || !/^https?:\/\//i.test(line)) {
      unavailableCount++;
      pendingMeta = null;
      continue;
    }

    var origParsed = parseUrlParts_(line);
    if (!origParsed) {
      pendingMeta = null;
      continue;
    }
    var origHost = origParsed.host;
    var resolvedUrl = line;
    if (origHost === 'cdn-live1.qvc.jp' || pendingMeta.tvgId.toLowerCase() === 'qvc.jp') {
      resolvedUrl = 'https://d1flvb4iqlercm.cloudfront.net/live/live_1080p_2nd.m3u8';
    } else if (
      origHost === 'gstv-tnz-gsmediastreaming.preview-jpea.channel.media.azure.net' ||
      pendingMeta.tvgId.toLowerCase() === 'gstv.jp'
    ) {
      resolvedUrl = 'https://japaneast.av.mk.io/mediakindcdn-mediakind/ca01a143-f823-4432-b670-c22ff9643ce4/index.qfm/manifest(format=m3u8-aapl)';
    }

    var parsed = parseUrlParts_(resolvedUrl);
    if (!parsed) {
      pendingMeta = null;
      continue;
    }
    var host = parsed.host;
    var isMov3 = host === 'mov3.co' || host.slice(-8) === '.mov3.co';
    var preferProxy =
      isMov3 ||
      host === 'd1flvb4iqlercm.cloudfront.net' ||
      host === 'stream3.shopch.jp' ||
      host === 'media-osa.hls.nhkworld.jp';
    var referer = isMov3 ? 'https://mov3.co/' : '';
    var safeLogo = /^https?:\/\//i.test(pendingMeta.logo) ? pendingMeta.logo : '';
    var lower = resolvedUrl.toLowerCase();
    var isDash = lower.indexOf('format=m3u8') === -1 &&
      (lower.indexOf('format=mpd') !== -1 || lower.indexOf('.mpd') !== -1 || lower.indexOf('.ism/manifest') !== -1);
    var isHls = !isDash && (lower.indexOf('.m3u8') !== -1 || lower.indexOf('format=m3u8') !== -1 || lower.indexOf('/hls/') !== -1);
    var tk = sealToken_(referer ? { u: parsed.href, r: referer } : { u: parsed.href });

    channels.push({
      id: (pendingMeta.tvgId || pendingMeta.chno || channels.length) + '-' + channels.length,
      name: pendingMeta.name,
      logo: safeLogo,
      tvgId: pendingMeta.tvgId,
      chno: pendingMeta.chno,
      country: pendingMeta.country,
      groupTitle: pendingMeta.groupTitle,
      geoBlocked: pendingMeta.geoBlocked,
      url: parsed.href,
      proxyUrl: tk ? '/api/iptv/hls?tk=' + encodeURIComponent(tk) : '',
      preferProxy: preferProxy,
      format: isDash ? 'dash' : isHls ? 'hls' : 'stream'
    });
    pendingMeta = null;
  }

  return { channels: channels, unavailableCount: unavailableCount };
}

function handleIptvChannels_(query) {
  var rawCountry = String(query.country || 'japan').trim().toLowerCase();
  if (!/^[a-z0-9_]{2,40}$/.test(rawCountry)) {
    return jsonRes_(400, { ok: false, error: '有効な国コードを指定してください' });
  }
  var force = query.refresh === '1';
  var cacheKey = 'iptv_pl_' + rawCountry;
  if (!force) {
    var cached = cacheGetChunked_(cacheKey);
    if (cached) {
      try {
        var parsedCache = JSON.parse(cached);
        return jsonRes_(200, {
          ok: true,
          country: rawCountry,
          meta: formatIptvCountryEntry_(rawCountry),
          channels: parsedCache.channels,
          unavailableCount: parsedCache.unavailableCount,
          cached: true
        });
      } catch (e) {}
    }
  }

  var playlistUrl = IPTV_RAW_BASE_URL + '/playlist_' + rawCountry + '.m3u8';
  var resp = UrlFetchApp.fetch(playlistUrl, {
    method: 'get',
    headers: { 'User-Agent': 'kaito-iptv-viewer/1.0' },
    muteHttpExceptions: true
  });
  var code = resp.getResponseCode();
  if (code !== 200) {
    return jsonRes_(code === 404 ? 404 : 502, {
      ok: false,
      error: code === 404 ? '指定された国のプレイリストが見つかりません' : 'プレイリストの取得に失敗しました (HTTP ' + code + ')'
    });
  }
  var parsed = parseIptvM3u_(resp.getContentText('UTF-8'));
  cachePutChunked_(cacheKey, JSON.stringify(parsed), 3600);
  return jsonRes_(200, {
    ok: true,
    country: rawCountry,
    meta: formatIptvCountryEntry_(rawCountry),
    channels: parsed.channels,
    unavailableCount: parsed.unavailableCount,
    cached: false
  });
}

function handleIptvHls_(query, reqHeaders) {
  var rawTk = String(query.tk || '').trim();
  var payload = unsealToken_(rawTk);
  if (!payload || typeof payload.u !== 'string') {
    return jsonRes_(400, { error: 'Invalid stream token' });
  }
  var targetUrl = payload.u;
  var derivedReferer = typeof payload.r === 'string' ? payload.r : '';
  if (!derivedReferer) {
    var tp = parseUrlParts_(targetUrl);
    if (tp && (tp.host === 'mov3.co' || tp.host.slice(-8) === '.mov3.co')) {
      derivedReferer = 'https://mov3.co/';
    }
  }

  var cache = CacheService.getScriptCache();
  var urlLower = targetUrl.toLowerCase().split('?')[0];
  var maybePlaylist =
    urlLower.slice(-5) === '.m3u8' ||
    urlLower.indexOf('.m3u8(') !== -1 ||
    (urlLower.indexOf('manifest(') !== -1 && urlLower.indexOf('m3u8') !== -1);
  var m3uCacheKey = maybePlaylist ? 'hls_m3u_' + hashKey_(targetUrl + '|' + derivedReferer) : '';
  if (m3uCacheKey) {
    var cachedM3u = cache.get(m3uCacheKey);
    if (cachedM3u) {
      return textRes_(200, cachedM3u, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache' });
    }
  }

  var headers = { 'User-Agent': NICO_UA };
  if (derivedReferer) {
    headers['Referer'] = derivedReferer;
    var rp = parseUrlParts_(derivedReferer);
    if (rp) headers['Origin'] = rp.origin;
  }
  var rangeHdr = getHeaderCaseInsensitive_(reqHeaders, 'range');
  if (rangeHdr) headers['Range'] = rangeHdr;

  var resInfo = fetchWithRedirects_(targetUrl, { method: 'get', headers: headers }, 5);
  var resp = resInfo.resp;
  var finalUrl = resInfo.finalUrl;
  var status = resp.getResponseCode();

  if (status === 403 && !headers['Referer']) {
    var fp = parseUrlParts_(finalUrl);
    if (fp) {
      var retryHdrs = { 'User-Agent': NICO_UA, 'Referer': fp.origin + '/', 'Origin': fp.origin };
      var retryInfo = fetchWithRedirects_(finalUrl, { method: 'get', headers: retryHdrs }, 5);
      if (retryInfo.resp.getResponseCode() >= 200 && retryInfo.resp.getResponseCode() < 300) {
        resp = retryInfo.resp;
        finalUrl = retryInfo.finalUrl;
        status = resp.getResponseCode();
        derivedReferer = fp.origin + '/';
      }
    }
  }

  var respHdrs = resp.getHeaders() || {};
  var ct = String(getHeaderCaseInsensitive_(respHdrs, 'content-type') || '').toLowerCase();
  var urlPath = finalUrl.toLowerCase().split('?')[0];
  var looksLikeM3u8 =
    ct.indexOf('mpegurl') !== -1 ||
    ct.indexOf('m3u8') !== -1 ||
    urlPath.slice(-5) === '.m3u8' ||
    urlPath.indexOf('.m3u8(') !== -1 ||
    (urlPath.indexOf('manifest(') !== -1 && urlPath.indexOf('m3u8') !== -1);

  if (status >= 200 && status < 300 && looksLikeM3u8) {
    var text = resp.getContentText('UTF-8');
    if (text.trim().indexOf('#EXTM3U') === 0) {
      var isMaster = text.indexOf('#EXT-X-STREAM-INF') !== -1;
      var wrapUri = function(uri) {
        var abs = resolveUrl_(finalUrl, uri);
        if (!/^https?:\/\//i.test(abs)) return uri;
        var tk = sealToken_(derivedReferer ? { u: abs, r: derivedReferer } : { u: abs });
        return tk ? '/api/iptv/hls?tk=' + encodeURIComponent(tk) : uri;
      };
      var rewritten = text.replace(/(URI=")([^"]+)(")/g, function(_m, p1, uri, p3) {
        return p1 + wrapUri(uri) + p3;
      });
      var outLines = rewritten.split(/\r?\n/);
      for (var i = 0; i < outLines.length; i++) {
        var trimmed = outLines[i].trim();
        if (trimmed && trimmed.charAt(0) !== '#') {
          outLines[i] = wrapUri(trimmed);
        }
      }
      var finalPlaylist = outLines.join('\n');
      if (m3uCacheKey && finalPlaylist.length < 95000) {
        // Master playlists rarely change (cache 60s); live media playlists change frequently (cache 3s)
        try { cache.put(m3uCacheKey, finalPlaylist, isMaster ? 60 : 3); } catch (e) {}
      }
      return textRes_(200, finalPlaylist, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache' });
    }
    return textRes_(status, text, getHeaderCaseInsensitive_(respHdrs, 'content-type') || 'text/plain');
  }

  var outCt = getHeaderCaseInsensitive_(respHdrs, 'content-type') || '';
  if (!outCt || outCt.indexOf('octet-stream') !== -1) {
    if (/\.ts(\(|$)/i.test(urlPath)) outCt = 'video/mp2t';
    else if (/\.m4s(\(|$)/i.test(urlPath)) outCt = 'video/iso.segment';
    else if (/\.aac(\(|$)/i.test(urlPath)) outCt = 'audio/aac';
  }
  return bytesRes_(status, resp.getContent(), outCt || 'application/octet-stream', { 'Cache-Control': 'no-store' });
}

/* ---------- Niconico Handlers (shared v3_guest + aggressive CacheService) ---------- */

function mapSnapshotItemToVideo_(item) {
  var id = String(item.contentId || '');
  var thumb = item.thumbnailUrl || ('https://nicovideo.cdn.nimg.jp/thumbnails/' + id.replace(/\D/g, '') + '/' + id.replace(/\D/g, ''));
  return {
    id: id,
    nicoId: id,
    title: String(item.title || id),
    channel: 'ニコニコ動画',
    channelAvatar: 'https://img.nicoprofile.nimg.jp/usericon/defaults/blank.jpg',
    thumbnail: thumb,
    duration: formatSecToDuration_(Number(item.lengthSeconds || 0)),
    views: Number(item.viewCounter || 0),
    commentCount: Number(item.commentCounter || 0),
    mylistCount: Number(item.mylistCounter || 0),
    likeCount: Number(item.likeCounter || 0),
    url: 'https://www.nicovideo.jp/watch/' + id,
    platform: 'niconico',
    category: String(item.genre || item.categoryTags || '総合'),
    description: stripHtmlTags_(item.description || ''),
    uploadedAt: item.startTime ? String(item.startTime).slice(0, 10).replace(/-/g, '/') : ''
  };
}

function mapNvapiEssentialToVideo_(item) {
  var id = String(item.id || '');
  var owner = item.owner || {};
  var thumbObj = item.thumbnail || {};
  var thumb = thumbObj.listingUrl || thumbObj.largeUrl || thumbObj.middleUrl || thumbObj.url ||
    ('https://nicovideo.cdn.nimg.jp/thumbnails/' + id.replace(/\D/g, '') + '/' + id.replace(/\D/g, ''));
  var count = item.count || {};
  return {
    id: id,
    nicoId: id,
    title: String(item.title || id),
    channel: String(owner.name || 'ニコニコ動画'),
    userId: owner.ownerType === 'user' && owner.id ? String(owner.id) : undefined,
    channelId: owner.ownerType === 'channel' && owner.id ? String(owner.id) : undefined,
    channelAvatar: owner.iconUrl || 'https://img.nicoprofile.nimg.jp/usericon/defaults/blank.jpg',
    thumbnail: thumb,
    duration: formatSecToDuration_(Number(item.duration || 0)),
    views: Number(count.view || 0),
    commentCount: Number(count.comment || 0),
    mylistCount: Number(count.mylist || 0),
    likeCount: Number(count.like || 0),
    url: 'https://www.nicovideo.jp/watch/' + id,
    platform: 'niconico',
    category: '総合',
    description: stripHtmlTags_(item.shortDescription || ''),
    uploadedAt: item.registeredAt ? String(item.registeredAt).slice(0, 10).replace(/-/g, '/') : ''
  };
}

function searchNicoSnapshot_(q, sort, order, page, limit, genre) {
  var offset = (page - 1) * limit;
  var sortPrefix = order === 'a' ? '+' : '-';
  var sortFieldMap = { v: 'viewCounter', f: 'startTime', r: 'commentCounter', m: 'mylistCounter', l: 'likeCounter' };
  var sortField = sortFieldMap[sort] || 'viewCounter';
  var url = 'https://snapshot.search.nicovideo.jp/api/v2/snapshot/video/contents/search' +
    '?q=' + encodeURIComponent(q || '') +
    '&targets=title,description,tags' +
    '&fields=contentId,title,description,viewCounter,mylistCounter,likeCounter,lengthSeconds,thumbnailUrl,startTime,commentCounter,genre,categoryTags' +
    '&_sort=' + encodeURIComponent(sortPrefix + sortField) +
    '&_offset=' + offset +
    '&_limit=' + limit +
    '&_context=kaito-tube';
  if (genre && genre !== 'all') {
    url += '&' + encodeURIComponent('filters[genre][0]') + '=' + encodeURIComponent(genre);
  }
  var resp = UrlFetchApp.fetch(url, { method: 'get', headers: { 'User-Agent': NICO_UA }, muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) return { items: [], total: 0, hasNext: false };
  var json = JSON.parse(resp.getContentText('UTF-8'));
  var raw = Array.isArray(json.data) ? json.data : [];
  var total = Number((json.meta && json.meta.totalCount) || raw.length);
  return {
    items: raw.map(mapSnapshotItemToVideo_),
    total: total,
    hasNext: offset + raw.length < total
  };
}

// Shared cache between handleNicoVideo_ and handleNicoComments_ (halves watch/v3_guest calls)
function fetchNicoWatchV3_(id) {
  var safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  var cache = CacheService.getScriptCache();
  var cacheKey = 'nico_v3_' + safeId;
  var cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  var url = 'https://www.nicovideo.jp/api/watch/v3_guest/' + encodeURIComponent(safeId) +
    '?actionTrackId=kaito_' + Date.now();
  var resp = UrlFetchApp.fetch(url, { method: 'get', headers: NICO_API_HEADERS, muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) return null;
  var json = JSON.parse(resp.getContentText('UTF-8'));
  var d = (json && json.data) ? json.data : null;
  if (!d) return null;

  var trimmed = {
    video: d.video ? {
      title: d.video.title,
      description: d.video.description,
      duration: d.video.duration,
      registeredAt: d.video.registeredAt,
      thumbnail: d.video.thumbnail,
      count: d.video.count
    } : null,
    owner: d.owner || null,
    channel: d.channel || null,
    genre: d.genre || null,
    tag: d.tag || null,
    series: d.series || null,
    comment: (d.comment && d.comment.nvComment) ? { nvComment: d.comment.nvComment } : null
  };
  var s = JSON.stringify(trimmed);
  if (s.length < 95000) {
    try { cache.put(cacheKey, s, 300); } catch (e) {}
  }
  return trimmed;
}

function handleNicoSearch_(query) {
  var q = String(query.q || '').trim();
  var sort = String(query.sort || 'v').trim();
  var order = String(query.order || 'd').trim();
  var page = Math.max(1, parseInt(query.page || '1', 10) || 1);
  var cacheKey = 'nico_s_' + hashKey_(q + '|' + sort + '|' + order + '|' + page);
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  try {
    var snap = searchNicoSnapshot_(q, sort, order, page, 20, '');
    if (snap.items.length > 0) {
      var outSnap = { success: true, items: snap.items, total: snap.total, hasNext: snap.hasNext };
      cachePutChunked_(cacheKey, JSON.stringify(outSnap), 300);
      return jsonRes_(200, outSnap);
    }
  } catch (e) {}

  if (q) {
    try {
      var sortKeyMap = { v: 'viewCount', f: 'registeredAt', r: 'commentCount', m: 'mylistCount', l: 'likeCount' };
      var nvUrl = 'https://nvapi.nicovideo.jp/v2/search/video?keyword=' + encodeURIComponent(q) +
        '&sortKey=' + (sortKeyMap[sort] || 'viewCount') +
        '&sortOrder=' + (order === 'a' ? 'asc' : 'desc') +
        '&pageSize=20&page=' + page;
      var nvResp = UrlFetchApp.fetch(nvUrl, { method: 'get', headers: NICO_API_HEADERS, muteHttpExceptions: true });
      if (nvResp.getResponseCode() === 200) {
        var nvJson = JSON.parse(nvResp.getContentText('UTF-8'));
        var items = ((nvJson.data && nvJson.data.items) || []).map(mapNvapiEssentialToVideo_);
        var outNv = {
          success: true,
          items: items,
          total: Number((nvJson.data && nvJson.data.totalCount) || items.length),
          hasNext: Boolean(nvJson.data && nvJson.data.hasNext)
        };
        cachePutChunked_(cacheKey, JSON.stringify(outNv), 300);
        return jsonRes_(200, outNv);
      }
    } catch (e) {}
  }
  return jsonRes_(200, { success: true, items: [], total: 0, hasNext: false });
}

function handleNicoRanking_(query) {
  var genre = String(query.genre || 'all').trim();
  var term = String(query.term || '24h').trim();
  var validTerms = { hour: 1, '24h': 1, week: 1, month: 1, total: 1 };
  if (!validTerms[term]) term = '24h';
  var page = Math.max(1, parseInt(query.page || '1', 10) || 1);
  var limit = Math.min(100, Math.max(12, parseInt(query.limit || '60', 10) || 60));

  var cacheKey = 'nico_rk_' + hashKey_(genre + '|' + term + '|' + page + '|' + limit);
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var nvGenreMap = { all: 'all', game: 'game', anime: 'anime', music_sound: 'music_sound', entertainment: 'entertainment', dance: 'dance' };
  if (nvGenreMap[genre]) {
    try {
      var resp = UrlFetchApp.fetch(
        'https://nvapi.nicovideo.jp/v1/ranking/genre/' + encodeURIComponent(nvGenreMap[genre]) + '?term=' + encodeURIComponent(term),
        { method: 'get', headers: NICO_API_HEADERS, muteHttpExceptions: true }
      );
      if (resp.getResponseCode() === 200) {
        var json = JSON.parse(resp.getContentText('UTF-8'));
        var allRaw = (json.data && Array.isArray(json.data.items)) ? json.data.items : [];
        var offset = (page - 1) * limit;
        var items = allRaw.slice(offset, offset + limit).map(mapNvapiEssentialToVideo_);
        if (items.length > 0 || page > 1) {
          var outNv = {
            success: true, items: items, total: allRaw.length,
            hasMore: offset + items.length < allRaw.length,
            source: 'nvapi', term: term, page: page
          };
          cachePutChunked_(cacheKey, JSON.stringify(outNv), 900);
          return jsonRes_(200, outNv);
        }
      }
    } catch (e) {}
  }

  try {
    var snap = searchNicoSnapshot_('', 'v', 'd', page, Math.min(50, limit), genre);
    var outSnap = {
      success: true, items: snap.items, total: snap.total,
      hasMore: snap.hasNext, source: 'snapshot', term: term, page: page
    };
    cachePutChunked_(cacheKey, JSON.stringify(outSnap), 900);
    return jsonRes_(200, outSnap);
  } catch (e) {
    return jsonRes_(200, { success: true, items: [], total: 0, hasMore: false });
  }
}

function handleNicoVideo_(rawId) {
  var id = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!id) return jsonRes_(400, { success: false, error: '動画IDが不正です' });

  var cacheKey = 'nico_vid_' + id;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  try {
    var d = fetchNicoWatchV3_(id);
    if (d && d.video) {
      var v = d.video;
      var owner = d.owner;
      var ch = d.channel;
      var isChannel = Boolean(ch && !owner);
      var ownerId = (owner && owner.id) ? String(owner.id) : (ch && ch.id) ? String(ch.id) : '';
      var tn = v.thumbnail || {};
      var thumb = tn.ogp || tn.player || tn.largeUrl || tn.url ||
        ('https://nicovideo.cdn.nimg.jp/thumbnails/' + id.replace(/\D/g, '') + '/' + id.replace(/\D/g, ''));
      var tags = (d.tag && Array.isArray(d.tag.items))
        ? d.tag.items.map(function(t) { return { name: String(t.name), isLocked: Boolean(t.isLocked) }; })
        : [];
      var outObj = {
        success: true,
        source: 'v3_guest',
        video: {
          id: id,
          nicoId: id,
          title: String(v.title || ('動画 ' + id)),
          channel: String((owner && owner.nickname) || (ch && ch.name) || 'ニコニコ動画'),
          userId: !isChannel && ownerId ? ownerId : undefined,
          channelId: isChannel && ownerId ? ownerId : undefined,
          channel_url: ownerId ? (isChannel ? 'https://ch.nicovideo.jp/' + ownerId : 'https://www.nicovideo.jp/user/' + ownerId) : '',
          channelAvatar: (owner && owner.iconUrl) || (ch && ch.thumbnail && ch.thumbnail.url) || 'https://img.nicoprofile.nimg.jp/usericon/defaults/blank.jpg',
          thumbnail: thumb,
          duration: formatSecToDuration_(Number(v.duration || 0)),
          views: Number((v.count && v.count.view) || 0),
          commentCount: Number((v.count && v.count.comment) || 0),
          mylistCount: Number((v.count && v.count.mylist) || 0),
          likeCount: Number((v.count && v.count.like) || 0),
          url: 'https://www.nicovideo.jp/watch/' + id,
          platform: 'niconico',
          category: String((d.genre && d.genre.label) || '総合'),
          description: stripHtmlTags_(v.description || ''),
          uploadedAt: v.registeredAt ? String(v.registeredAt).slice(0, 10).replace(/-/g, '/') : '2026/01/01',
          tags: tags,
          series: d.series ? { id: Number(d.series.id), title: String(d.series.title) } : null,
          subscribers: 0
        }
      };
      cachePutChunked_(cacheKey, JSON.stringify(outObj), 600);
      return jsonRes_(200, outObj);
    }
  } catch (e) {}

  try {
    var xmlResp = UrlFetchApp.fetch('https://ext.nicovideo.jp/api/getthumbinfo/' + encodeURIComponent(id), {
      method: 'get', muteHttpExceptions: true
    });
    if (xmlResp.getResponseCode() === 200) {
      var xml = xmlResp.getContentText('UTF-8');
      if (xml.indexOf('<nicovideo_thumb_response status="ok">') !== -1) {
        var userId = extractXmlTag_(xml, 'user_id');
        var outXml = {
          success: true,
          source: 'getthumbinfo',
          video: {
            id: id,
            nicoId: id,
            title: extractXmlTag_(xml, 'title') || ('動画 ' + id),
            channel: extractXmlTag_(xml, 'user_nickname') || extractXmlTag_(xml, 'ch_name') || 'ニコニコ動画',
            userId: userId || undefined,
            channel_url: userId ? 'https://www.nicovideo.jp/user/' + userId : '',
            channelAvatar: extractXmlTag_(xml, 'user_icon_url') || 'https://img.nicoprofile.nimg.jp/usericon/defaults/blank.jpg',
            thumbnail: extractXmlTag_(xml, 'thumbnail_url'),
            duration: extractXmlTag_(xml, 'length') || '04:00',
            views: parseInt(extractXmlTag_(xml, 'view_counter') || '0', 10),
            commentCount: parseInt(extractXmlTag_(xml, 'comment_num') || '0', 10),
            mylistCount: parseInt(extractXmlTag_(xml, 'mylist_counter') || '0', 10),
            likeCount: 0,
            url: 'https://www.nicovideo.jp/watch/' + id,
            platform: 'niconico',
            category: '総合',
            description: extractXmlTag_(xml, 'description'),
            uploadedAt: extractXmlTag_(xml, 'first_retrieve').slice(0, 10).replace(/-/g, '/') || '2026/01/01',
            tags: [],
            subscribers: 0
          }
        };
        cachePutChunked_(cacheKey, JSON.stringify(outXml), 600);
        return jsonRes_(200, outXml);
      }
    }
  } catch (e) {}
  return jsonRes_(404, { success: false, error: '動画情報を取得できませんでした' });
}

function handleNicoComments_(rawId) {
  var id = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!id) return jsonRes_(200, { success: true, source: 'nvcomment', count: 0, comments: [] });

  var cacheKey = 'nico_cmt_' + id;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  try {
    var d = fetchNicoWatchV3_(id);
    var nvc = d && d.comment && d.comment.nvComment;
    if (nvc && nvc.server && nvc.threadKey && nvc.params) {
      var resp = UrlFetchApp.fetch(nvc.server + '/v1/threads', {
        method: 'post',
        headers: NICO_API_HEADERS,
        contentType: 'application/json',
        payload: JSON.stringify({ params: nvc.params, threadKey: nvc.threadKey, additionals: {} }),
        muteHttpExceptions: true
      });
      if (resp.getResponseCode() === 200) {
        var json = JSON.parse(resp.getContentText('UTF-8'));
        var threads = (json.data && Array.isArray(json.data.threads)) ? json.data.threads : [];
        var comments = [];
        for (var i = 0; i < threads.length; i++) {
          var th = threads[i];
          var fork = String((th && th.fork) || 'main');
          var arr = Array.isArray(th && th.comments) ? th.comments : [];
          for (var j = 0; j < arr.length; j++) {
            var c = arr[j];
            if (!c || !c.body) continue;
            if (typeof c.score === 'number' && c.score <= -10000) continue;
            comments.push({
              id: String(c.id || (c.vposMs + '-' + c.body)),
              text: String(c.body),
              timeMs: Number(c.vposMs || 0),
              commands: Array.isArray(c.commands) ? c.commands : [],
              color: '#ffffff',
              position: 'naka',
              size: 'medium',
              postedAt: c.postedAt || '',
              score: Number(c.score || 0),
              nicoruCount: Number(c.nicoruCount || 0),
              fork: fork
            });
          }
        }
        comments.sort(function(a, b) { return a.timeMs - b.timeMs; });
        var outObj = { success: true, source: 'nvcomment', count: comments.length, comments: comments.slice(0, 800) };
        cachePutChunked_(cacheKey, JSON.stringify(outObj), 300);
        return jsonRes_(200, outObj);
      }
    }
  } catch (e) {}
  return jsonRes_(200, { success: true, source: 'nvcomment', count: 0, comments: [] });
}

function handleNicoRelated_(rawId) {
  var id = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  var cacheKey = 'nico_rel_' + id;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  try {
    var resp = UrlFetchApp.fetch(
      'https://nvapi.nicovideo.jp/v1/recommend?recipeId=video_watch_recommendation&v=' + encodeURIComponent(id) + '&site=nicovideo',
      { method: 'get', headers: NICO_API_HEADERS, muteHttpExceptions: true }
    );
    if (resp.getResponseCode() === 200) {
      var json = JSON.parse(resp.getContentText('UTF-8'));
      var raw = (json.data && Array.isArray(json.data.items)) ? json.data.items : [];
      var items = [];
      for (var i = 0; i < raw.length; i++) {
        if (raw[i] && raw[i].content) items.push(mapNvapiEssentialToVideo_(raw[i].content));
      }
      var outObj = { success: true, items: items };
      cachePutChunked_(cacheKey, JSON.stringify(outObj), 600);
      return jsonRes_(200, outObj);
    }
  } catch (e) {}
  return jsonRes_(200, { success: true, items: [] });
}

function handleNicoLiveSearch_(query) {
  var q = String(query.q || '').trim();
  var cacheKey = 'nico_live_' + hashKey_(q);
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  try {
    var url = 'https://snapshot.search.nicovideo.jp/api/v2/snapshot/live/contents/search' +
      '?q=' + encodeURIComponent(q) +
      '&targets=title,description,tags' +
      '&fields=contentId,title,description,viewCounter,commentCounter,startTime,liveStatus,thumbnailUrl' +
      '&_sort=-viewCounter&_offset=0&_limit=20&_context=kaito-tube';
    var resp = UrlFetchApp.fetch(url, { method: 'get', headers: { 'User-Agent': NICO_UA }, muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) {
      var json = JSON.parse(resp.getContentText('UTF-8'));
      var outObj = { success: true, items: Array.isArray(json.data) ? json.data : [] };
      cachePutChunked_(cacheKey, JSON.stringify(outObj), 60);
      return jsonRes_(200, outObj);
    }
  } catch (e) {}
  return jsonRes_(200, { success: true, items: [] });
}

function handleNicoDic_(word) {
  try {
    var decoded = decodeURIComponent(word || '');
    var cacheKey = 'nico_dic_' + hashKey_(decoded);
    var cached = cacheGetChunked_(cacheKey);
    if (cached) return jsonRes_(200, JSON.parse(cached));

    var url = 'https://dic.nicovideo.jp/a/' + encodeURIComponent(decoded);
    var resp = UrlFetchApp.fetch(url, { method: 'get', headers: { 'User-Agent': NICO_UA }, muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) {
      return jsonRes_(404, { success: false, error: '記事が見つかりません' });
    }
    var html = resp.getContentText('UTF-8');
    var m = html.match(/<div[^>]+class="[^"]*article[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    var summary = stripHtmlTags_(m ? m[1] : '').slice(0, 600);
    var outObj = { success: true, word: decoded, url: url, summary: summary };
    cachePutChunked_(cacheKey, JSON.stringify(outObj), 21600);
    return jsonRes_(200, outObj);
  } catch (e) {
    return jsonRes_(502, { success: false, error: e.message });
  }
}

/* ---------- Kaito Music (YouTube Music REST + Charts + LRCLIB) ---------- */

function gmusicText_(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) {
    var out = '';
    for (var i = 0; i < node.runs.length; i++) out += (node.runs[i] && node.runs[i].text) ? node.runs[i].text : '';
    return out;
  }
  return '';
}

function gmusicUpgradeThumb_(rawUrl) {
  var url = String(rawUrl || '').trim();
  if (!url) return '';
  if (/https?:\/\/(?:i\d*|img)\.ytimg\.com\/vi(?:_webp)?\/([A-Za-z0-9_-]{11})\//i.test(url)) {
    return url.replace(/\/vi(?:_webp)?\/([A-Za-z0-9_-]{11})\/[^/?#]+/i, '/vi/$1/hqdefault.jpg');
  }
  if (/(?:googleusercontent\.com|ggpht\.com)\//i.test(url)) {
    if (/=w\d+-h\d+[^/?&]*/i.test(url)) return url.replace(/=w\d+-h\d+[^/?&]*/i, '=w544-h544-l90-rj');
    if (/=s\d+[^/?&]*/i.test(url)) return url.replace(/=s\d+([^/?&]*)/i, '=s544$1');
  }
  return url;
}

function gmusicPickThumb_(thumbObj) {
  var list = (thumbObj && thumbObj.musicThumbnailRenderer && thumbObj.musicThumbnailRenderer.thumbnail && thumbObj.musicThumbnailRenderer.thumbnail.thumbnails) ||
    (thumbObj && thumbObj.thumbnails) ||
    (Array.isArray(thumbObj) ? thumbObj : []);
  if (!Array.isArray(list) || !list.length) return '';
  var best = list[list.length - 1];
  var maxW = Number((best && best.width) || 0);
  for (var i = 0; i < list.length; i++) {
    var w = Number((list[i] && list[i].width) || 0);
    if (w > maxW) { maxW = w; best = list[i]; }
  }
  return gmusicUpgradeThumb_((best && best.url) || (list[0] && list[0].url) || '');
}

function gmusicParseDurSec_(txt) {
  if (!txt) return 0;
  var p = String(txt).trim().split(':');
  if (p.length === 2) return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  if (p.length === 3) return (parseInt(p[0], 10) || 0) * 3600 + (parseInt(p[1], 10) || 0) * 60 + (parseInt(p[2], 10) || 0);
  return 0;
}

function handleGmusicSearch_(query) {
  var q = String(query.q || '').trim();
  var type = String(query.type || 'song').toLowerCase() === 'video' ? 'video' : 'song';
  var gl = String(query.gl || 'JP').toUpperCase() === 'US' ? 'US' : 'JP';
  if (!q) return jsonRes_(200, { ok: true, items: [] });

  var cacheKey = 'gm_s_' + hashKey_(type + '|' + gl + '|' + q.toLowerCase());
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var params = type === 'video' ? 'EgWKAQIQAWoKEAMQBBAJEAoQBQ==' : 'EgWKAQIIAWoKEAMQBBAJEAoQBQ==';
  var resp = UrlFetchApp.fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'User-Agent': NICO_UA, 'Origin': 'https://music.youtube.com', 'Referer': 'https://music.youtube.com/' },
    payload: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20250101.01.00', hl: gl === 'JP' ? 'ja' : 'en', gl: gl } },
      query: q,
      params: params
    }),
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) return jsonRes_(502, { ok: false, error: '音楽検索に失敗しました' });
  var data = JSON.parse(resp.getContentText('UTF-8'));
  var tabs = (data && data.contents && data.contents.tabbedSearchResultsRenderer && data.contents.tabbedSearchResultsRenderer.tabs) || [];
  var sections = (tabs[0] && tabs[0].tabRenderer && tabs[0].tabRenderer.content && tabs[0].tabRenderer.content.sectionListRenderer && tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];
  var items = [];
  var seen = {};
  for (var i = 0; i < sections.length; i++) {
    var sec = sections[i];
    var list = (sec && sec.musicShelfRenderer && sec.musicShelfRenderer.contents) || (sec && sec.musicCardShelfRenderer && sec.musicCardShelfRenderer.contents) || [];
    for (var j = 0; j < list.length; j++) {
      var r = list[j] && list[j].musicResponsiveListItemRenderer;
      if (!r) continue;
      var vid = (r.playlistItemData && r.playlistItemData.videoId) || (r.navigationEndpoint && r.navigationEndpoint.watchEndpoint && r.navigationEndpoint.watchEndpoint.videoId) || '';
      if (!vid || seen[vid] || !/^[A-Za-z0-9_-]{6,20}$/.test(vid)) continue;
      seen[vid] = true;
      var flex = Array.isArray(r.flexColumns) ? r.flexColumns : [];
      var title = gmusicText_(flex[0] && flex[0].musicResponsiveListItemFlexColumnRenderer && flex[0].musicResponsiveListItemFlexColumnRenderer.text) || vid;
      var runs = (flex[1] && flex[1].musicResponsiveListItemFlexColumnRenderer && flex[1].musicResponsiveListItemFlexColumnRenderer.text && flex[1].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
      var tokens = [];
      for (var k = 0; k < runs.length; k++) {
        var tk = String((runs[k] && runs[k].text) || '').trim();
        if (!tk || tk === '•' || tk === '·' || /^(曲|ビデオ|動画|song|songs|video|videos|ライブ|live)$/i.test(tk)) continue;
        tokens.push(tk);
      }
      var dur = gmusicText_(r.fixedColumns && r.fixedColumns[0] && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer.text);
      if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(dur)) {
        dur = (tokens.length > 0 && /^\d{1,2}:\d{2}(:\d{2})?$/.test(tokens[tokens.length - 1])) ? tokens.pop() : '';
      }
      items.push({
        id: vid,
        title: title,
        artist: tokens[0] || 'Unknown Artist',
        album: (tokens.length >= 2 && !/^\d/.test(tokens[1])) ? tokens[1] : '',
        duration: dur,
        durationSec: gmusicParseDurSec_(dur),
        thumbnail: gmusicPickThumb_(r.thumbnail) || ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg')
      });
    }
  }
  var outObj = { ok: true, items: items };
  cachePutChunked_(cacheKey, JSON.stringify(outObj), 600);
  return jsonRes_(200, outObj);
}

function handleGmusicSuggestions_(query) {
  var q = String(query.q || '').trim();
  if (!q) return jsonRes_(200, { ok: true, suggestions: [] });
  var cacheKey = 'gm_sg_' + hashKey_(q.toLowerCase());
  var cached = CacheService.getScriptCache().get(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));
  var resp = UrlFetchApp.fetch('https://music.youtube.com/youtubei/v1/music/get_search_suggestions?prettyPrint=false', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'User-Agent': NICO_UA, 'Origin': 'https://music.youtube.com' },
    payload: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20250101.01.00', hl: 'ja', gl: 'JP' } },
      input: q
    }),
    muteHttpExceptions: true
  });
  var suggestions = [];
  if (resp.getResponseCode() === 200) {
    var data = JSON.parse(resp.getContentText('UTF-8'));
    var contents = (data && data.contents) || [];
    for (var i = 0; i < contents.length; i++) {
      var list = (contents[i] && contents[i].searchSuggestionsSectionRenderer && contents[i].searchSuggestionsSectionRenderer.contents) || [];
      for (var j = 0; j < list.length; j++) {
        var txt = gmusicText_(list[j] && list[j].searchSuggestionRenderer && list[j].searchSuggestionRenderer.suggestion);
        if (txt && suggestions.indexOf(txt) === -1) suggestions.push(txt);
      }
    }
  }
  var outObj = { ok: true, suggestions: suggestions.slice(0, 8) };
  try { CacheService.getScriptCache().put(cacheKey, JSON.stringify(outObj), 600); } catch (e) {}
  return jsonRes_(200, outObj);
}

function handleGmusicRelated_(query) {
  var id = String(query.id || '').trim();
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return jsonRes_(200, { ok: true, items: [] });
  var cacheKey = 'gm_rel_' + id;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var resp = UrlFetchApp.fetch('https://music.youtube.com/youtubei/v1/next?prettyPrint=false', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'User-Agent': NICO_UA, 'Origin': 'https://music.youtube.com' },
    payload: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20250101.01.00', hl: 'ja', gl: 'JP' } },
      videoId: id,
      playlistId: 'RDAMVM' + id,
      isAudioOnly: true
    }),
    muteHttpExceptions: true
  });
  var items = [];
  if (resp.getResponseCode() === 200) {
    var data = JSON.parse(resp.getContentText('UTF-8'));
    var contents = (data && data.contents && data.contents.singleColumnMusicWatchNextResultsRenderer &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0] &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer.content &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer.content.playlistPanelRenderer &&
      data.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer.content.musicQueueRenderer.content.playlistPanelRenderer.contents) || [];
    var seen = {};
    seen[id] = true;
    for (var i = 0; i < contents.length; i++) {
      var pr = contents[i] && contents[i].playlistPanelVideoRenderer;
      var vid = pr && pr.videoId;
      if (!vid || seen[vid]) continue;
      seen[vid] = true;
      var dur = gmusicText_(pr.lengthText);
      var byRuns = (pr.shortBylineText && pr.shortBylineText.runs) || [];
      items.push({
        id: vid,
        title: gmusicText_(pr.title) || vid,
        artist: (byRuns[0] && byRuns[0].text) || 'Unknown Artist',
        album: '',
        duration: dur,
        durationSec: gmusicParseDurSec_(dur),
        thumbnail: gmusicPickThumb_(pr.thumbnail) || ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg')
      });
      if (items.length >= 20) break;
    }
  }
  var outObj = { ok: true, items: items };
  cachePutChunked_(cacheKey, JSON.stringify(outObj), 900);
  return jsonRes_(200, outObj);
}

function handleGmusicCharts_(query) {
  var country = String(query.country || 'jp').toLowerCase() === 'us' ? 'us' : 'jp';
  var cacheKey = 'gm_ch_' + country;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var resp = UrlFetchApp.fetch('https://itunes.apple.com/' + country + '/rss/topsongs/limit=30/json', {
    method: 'get',
    headers: { 'User-Agent': NICO_UA },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) return jsonRes_(502, { ok: false, error: 'チャート取得に失敗しました' });
  var data = JSON.parse(resp.getContentText('UTF-8'));
  var entries = (data && data.feed && Array.isArray(data.feed.entry)) ? data.feed.entry : [];
  var items = [];
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    var imgs = Array.isArray(e && e['im:image']) ? e['im:image'] : [];
    var rawArt = String((imgs.length ? imgs[imgs.length - 1].label : '') || '');
    items.push({
      rank: i + 1,
      chartId: String((e && e.id && e.id.attributes && e.id.attributes['im:id']) || i),
      title: String((e && e['im:name'] && e['im:name'].label) || ''),
      artist: String((e && e['im:artist'] && e['im:artist'].label) || ''),
      album: String((e && e['im:collection'] && e['im:collection']['im:name'] && e['im:collection']['im:name'].label) || ''),
      genre: String((e && e.category && e.category.attributes && e.category.attributes.label) || ''),
      thumbnail: rawArt.replace(/\/\d+x\d+bb\./, '/400x400bb.')
    });
  }
  var outObj = { ok: true, items: items };
  cachePutChunked_(cacheKey, JSON.stringify(outObj), 3600);
  return jsonRes_(200, outObj);
}

function handleGmusicLyrics_(query) {
  var title = String(query.title || '').trim();
  var artist = String(query.artist || '').trim();
  var duration = Number(query.duration || 0);
  if (!title) return jsonRes_(200, { ok: true, syncedLyrics: '', plainLyrics: '' });

  var cleanTitle = title.replace(/\s*[\(\[【（](?:official|mv|music video|lyric|audio|feat\.?|ft\.?|cover|live|ver\.?)[^)\]}】）]*[\)\]】）]/gi, '').trim();
  var cacheKey = 'gm_ly_' + hashKey_(cleanTitle.toLowerCase() + '|' + artist.toLowerCase());
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var url = 'https://lrclib.net/api/get?track_name=' + encodeURIComponent(cleanTitle || title);
  if (artist) url += '&artist_name=' + encodeURIComponent(artist);
  if (duration > 0) url += '&duration=' + encodeURIComponent(String(Math.round(duration)));
  var best = null;
  var r1 = UrlFetchApp.fetch(url, { method: 'get', headers: { 'User-Agent': 'kaito-music/1.0' }, muteHttpExceptions: true });
  if (r1.getResponseCode() === 200) best = JSON.parse(r1.getContentText('UTF-8'));
  if (!best || (!best.syncedLyrics && !best.plainLyrics)) {
    var sq = (cleanTitle || title) + (artist ? ' ' + artist : '');
    var r2 = UrlFetchApp.fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(sq), {
      method: 'get', headers: { 'User-Agent': 'kaito-music/1.0' }, muteHttpExceptions: true
    });
    if (r2.getResponseCode() === 200) {
      var list = JSON.parse(r2.getContentText('UTF-8'));
      if (Array.isArray(list) && list.length > 0) {
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].syncedLyrics) { best = list[i]; break; }
        }
        if (!best) {
          for (var j = 0; j < list.length; j++) {
            if (list[j] && list[j].plainLyrics) { best = list[j]; break; }
          }
        }
        if (!best) best = list[0];
      }
    }
  }
  var outObj = {
    ok: true,
    syncedLyrics: String((best && best.syncedLyrics) || ''),
    plainLyrics: String((best && best.plainLyrics) || ''),
    trackName: String((best && best.trackName) || title),
    artistName: String((best && best.artistName) || artist)
  };
  cachePutChunked_(cacheKey, JSON.stringify(outObj), 21600);
  return jsonRes_(200, outObj);
}

/* ---------- kaito-music (/api/music/*) Pure-HTTP GAS Handlers ---------- */

function musicNormGl_(raw) {
  var gl = String(raw || 'JP').toUpperCase();
  if (gl === 'GLOBAL') return 'US';
  if (gl === 'JP' || gl === 'US' || gl === 'KR' || gl === 'GB') return gl;
  return 'JP';
}

function musicGlToHl_(gl) {
  if (gl === 'JP') return 'ja';
  if (gl === 'KR') return 'ko';
  return 'en';
}

function musicGetClientConfig_() {
  var cacheKey = 'gm_ytm_cfg_v1';
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      var parsed = JSON.parse(cached);
      if (parsed && parsed.clientVersion) return parsed;
    }
  } catch (e) {}
  var cfg = { clientVersion: '1.20261208.11.00', visitorData: '' };
  try {
    var vResp = UrlFetchApp.fetch('https://youtubei.googleapis.com/youtubei/v1/visitor_id?prettyPrint=false', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' },
      payload: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: cfg.clientVersion,
            hl: 'ja',
            gl: 'JP'
          }
        }
      }),
      muteHttpExceptions: true
    });
    if (vResp.getResponseCode() === 200) {
      var vJson = JSON.parse(vResp.getContentText('UTF-8'));
      var vd = (vJson && (vJson.visitorData || (vJson.responseContext && vJson.responseContext.visitorData))) || '';
      if (vd) cfg.visitorData = String(vd);
    }
  } catch (e) {}
  try {
    if (cfg.visitorData) CacheService.getScriptCache().put(cacheKey, JSON.stringify(cfg), 1800);
  } catch (e) {}
  return cfg;
}

function musicYtPost_(endpoint, payload, gl, isValidFn) {
  var region = musicNormGl_(gl);
  var hl = musicGlToHl_(region);
  var cfg = musicGetClientConfig_();
  var hosts = ['youtubei.googleapis.com', 'www.googleapis.com', 'music.youtube.com'];
  var lastErr = null;
  var lastValidEmpty = null;
  var tries = cfg.visitorData
    ? [{ v: cfg.visitorData, g: region, h: hl }, { v: '', g: region, h: hl }, { v: '', g: 'US', h: 'en' }]
    : [{ v: '', g: region, h: hl }, { v: '', g: 'US', h: 'en' }];

  for (var t = 0; t < tries.length; t++) {
    var tr = tries[t];
    for (var h = 0; h < hosts.length; h++) {
      var host = hosts[h];
      var isGoogleApis = host.indexOf('googleapis.com') >= 0;
      var clientObj = {
        clientName: 'WEB_REMIX',
        clientVersion: cfg.clientVersion || '1.20261208.11.00',
        hl: tr.h,
        gl: tr.g
      };
      if (tr.v) clientObj.visitorData = tr.v;
      var body = Object.assign({ context: { client: clientObj } }, payload || {});
      var headers = {
        'Accept-Language': tr.h + ',en-US;q=0.9,en;q=0.8'
      };
      if (tr.v) headers['X-Goog-Visitor-Id'] = tr.v;
      if (!isGoogleApis) {
        headers['User-Agent'] = NICO_UA;
        headers['Origin'] = 'https://music.youtube.com';
        headers['Referer'] = 'https://music.youtube.com/';
        headers['X-Origin'] = 'https://music.youtube.com';
        headers['X-Goog-Api-Format-Version'] = '2';
        headers['Cookie'] = 'SOCS=CAI';
      }
      try {
        var resp = UrlFetchApp.fetch('https://' + host + '/youtubei/v1/' + endpoint + '?prettyPrint=false', {
          method: 'post',
          contentType: 'application/json',
          headers: headers,
          payload: JSON.stringify(body),
          muteHttpExceptions: true
        });
        var rawText = String(resp.getContentText('UTF-8') || '').trim();
        if (resp.getResponseCode() === 200 && rawText.charAt(0) === '{') {
          var parsed = JSON.parse(rawText);
          if (parsed && !parsed.error) {
            if (!isValidFn || isValidFn(parsed)) return parsed;
            lastValidEmpty = parsed;
            lastErr = new Error('Empty InnerTube response from ' + host);
          } else {
            lastErr = new Error((parsed && parsed.error && parsed.error.message) || 'InnerTube API error');
          }
        } else {
          lastErr = new Error('YouTube Music API HTTP ' + resp.getResponseCode());
        }
      } catch (err) {
        lastErr = err;
      }
    }
  }
  if (lastValidEmpty && !isValidFn) return lastValidEmpty;
  throw lastErr || new Error('YouTube Music API request failed');
}

function musicExtractBrowseIdFromRuns_(runs) {
  if (!Array.isArray(runs)) return '';
  for (var i = 0; i < runs.length; i++) {
    var bid = runs[i] && runs[i].navigationEndpoint && runs[i].navigationEndpoint.browseEndpoint && runs[i].navigationEndpoint.browseEndpoint.browseId;
    if (bid) return String(bid);
  }
  return '';
}

function musicParseResponsiveItem_(r, defaultArtist, defaultArtistId) {
  if (!r) return null;
  var vid = (r.playlistItemData && r.playlistItemData.videoId) ||
    (r.navigationEndpoint && r.navigationEndpoint.watchEndpoint && r.navigationEndpoint.watchEndpoint.videoId) ||
    (r.overlay && r.overlay.musicItemThumbnailOverlayRenderer && r.overlay.musicItemThumbnailOverlayRenderer.content &&
      r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer &&
      r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint &&
      r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint &&
      r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint.videoId) || '';
  var navBrowseId = (r.navigationEndpoint && r.navigationEndpoint.browseEndpoint && r.navigationEndpoint.browseEndpoint.browseId) || '';
  var flex = Array.isArray(r.flexColumns) ? r.flexColumns : [];
  var titleRuns = (flex[0] && flex[0].musicResponsiveListItemFlexColumnRenderer && flex[0].musicResponsiveListItemFlexColumnRenderer.text && flex[0].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
  var title = gmusicText_(flex[0] && flex[0].musicResponsiveListItemFlexColumnRenderer && flex[0].musicResponsiveListItemFlexColumnRenderer.text) || '';
  var subRuns = (flex[1] && flex[1].musicResponsiveListItemFlexColumnRenderer && flex[1].musicResponsiveListItemFlexColumnRenderer.text && flex[1].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
  var tokens = [];
  var artistId = '';
  var albumId = '';
  var albumName = '';
  var views = '';
  for (var k = 0; k < subRuns.length; k++) {
    var sr = subRuns[k];
    var tk = String((sr && sr.text) || '').trim();
    if (!tk || tk === '•' || tk === '·' || tk === '・') continue;
    var bid = (sr && sr.navigationEndpoint && sr.navigationEndpoint.browseEndpoint && sr.navigationEndpoint.browseEndpoint.browseId) || '';
    if (bid) {
      if (bid.indexOf('UC') === 0 && !artistId) artistId = bid;
      if (bid.indexOf('MPREb_') === 0 && !albumId) { albumId = bid; albumName = tk; }
    }
    if (/再生|views|回視聴/i.test(tk)) { views = tk; continue; }
    if (/^(曲|ビデオ|動画|song|songs|video|videos|アルバム|album|シングル|single|ep|アーティスト|artist|プレイリスト|playlist|ライブ|live)$/i.test(tk)) continue;
    tokens.push(tk);
  }
  if (!artistId && defaultArtistId) artistId = defaultArtistId;
  var dur = gmusicText_(r.fixedColumns && r.fixedColumns[0] && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer.text);
  if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(dur)) {
    if (tokens.length > 0 && /^\d{1,2}:\d{2}(:\d{2})?$/.test(tokens[tokens.length - 1])) {
      dur = tokens.pop();
    } else {
      dur = '';
    }
  }
  var thumb = gmusicPickThumb_(r.thumbnail) || (vid ? ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg') : '');
  if (vid && /^[A-Za-z0-9_-]{6,20}$/.test(vid)) {
    var subTextRaw = gmusicText_(flex[1] && flex[1].musicResponsiveListItemFlexColumnRenderer && flex[1].musicResponsiveListItemFlexColumnRenderer.text);
    var isVideoItem = /^(ビデオ|動画|video|videos)\b/i.test(String(subTextRaw || '').trim());
    var tr = {
      id: vid,
      title: title || vid,
      artist: tokens[0] || defaultArtist || 'YouTube Music',
      duration: dur,
      durationSeconds: gmusicParseDurSec_(dur),
      thumbnail: thumb
    };
    if (artistId) tr.artistId = artistId;
    if (albumName || (tokens.length >= 2 && !/^\d{4}$/.test(tokens[1]))) tr.album = albumName || tokens[1];
    if (albumId) tr.albumId = albumId;
    if (views) tr.views = views;
    return { kind: isVideoItem ? 'video' : 'track', item: tr };
  }
  if (navBrowseId) {
    if (navBrowseId.indexOf('UC') === 0) {
      return { kind: 'artist', item: { id: navBrowseId, name: title || 'Artist', subscribers: tokens[0] || '', thumbnail: thumb } };
    }
    if (navBrowseId.indexOf('MPREb_') === 0) {
      return { kind: 'album', item: { id: navBrowseId, title: title || 'Album', artist: tokens[0] || 'Artist', artistId: artistId || undefined, year: tokens[1] || '', thumbnail: thumb } };
    }
    if (navBrowseId.indexOf('VL') === 0 || navBrowseId.indexOf('PL') === 0 || navBrowseId.indexOf('RD') === 0) {
      return { kind: 'playlist', item: { id: navBrowseId, title: title || 'Playlist', author: tokens[0] || '', itemCount: tokens[1] || '', thumbnail: thumb } };
    }
  }
  return null;
}

function musicParseTwoRowItem_(t) {
  if (!t) return null;
  var title = gmusicText_(t.title);
  var subtitle = gmusicText_(t.subtitle);
  var subRuns = (t.subtitle && t.subtitle.runs) || [];
  var artist = '';
  var artistId = '';
  var year = '';
  for (var i = 0; i < subRuns.length; i++) {
    var sr = subRuns[i];
    var tx = String((sr && sr.text) || '').trim();
    if (!tx || tx === '•' || tx === '·') continue;
    var bid = (sr && sr.navigationEndpoint && sr.navigationEndpoint.browseEndpoint && sr.navigationEndpoint.browseEndpoint.browseId) || '';
    if (bid && bid.indexOf('UC') === 0 && !artistId) artistId = bid;
    if (/^\d{4}$/.test(tx)) { year = tx; continue; }
    if (!artist && !/^(アルバム|album|シングル|single|ep|曲|song|ビデオ|video)$/i.test(tx)) artist = tx;
  }
  var vid = (t.navigationEndpoint && t.navigationEndpoint.watchEndpoint && t.navigationEndpoint.watchEndpoint.videoId) || '';
  var browseId = (t.navigationEndpoint && t.navigationEndpoint.browseEndpoint && t.navigationEndpoint.browseEndpoint.browseId) || '';
  var thumb = gmusicPickThumb_(t.thumbnailRenderer) || (vid ? ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg') : '');
  if (vid && /^[A-Za-z0-9_-]{6,20}$/.test(vid)) {
    return {
      kind: 'video',
      item: {
        id: vid,
        title: title || vid,
        artist: artist || subtitle || 'YouTube Music',
        artistId: artistId || undefined,
        thumbnail: thumb,
        views: subtitle || ''
      }
    };
  }
  if (browseId) {
    if (browseId.indexOf('MPREb_') === 0) {
      return {
        kind: 'album',
        item: { id: browseId, title: title || 'Album', artist: artist || 'Artist', artistId: artistId || undefined, year: year, thumbnail: thumb }
      };
    }
    if (browseId.indexOf('UC') === 0) {
      return {
        kind: 'artist',
        item: { id: browseId, name: title || 'Artist', thumbnail: thumb }
      };
    }
    return {
      kind: 'playlist',
      item: { id: browseId, title: title || 'Playlist', author: artist || '', thumbnail: thumb }
    };
  }
  return null;
}

function musicSearchWebFallback_(q, gl, cap) {
  var out = [];
  var region = musicNormGl_(gl);
  try {
    var resp = UrlFetchApp.fetch('https://youtubei.googleapis.com/youtubei/v1/search?prettyPrint=false', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'Accept-Language': musicGlToHl_(region) + ',en-US;q=0.9' },
      payload: JSON.stringify({
        context: {
          client: { clientName: 'WEB', clientVersion: '2.20250101.01.00', hl: musicGlToHl_(region), gl: region }
        },
        query: q
      }),
      muteHttpExceptions: true
    });
    if (resp.getResponseCode() === 200) {
      var data = JSON.parse(resp.getContentText('UTF-8'));
      var secs = (data && data.contents && data.contents.twoColumnSearchResultsRenderer &&
        data.contents.twoColumnSearchResultsRenderer.primaryContents &&
        data.contents.twoColumnSearchResultsRenderer.primaryContents.sectionListRenderer &&
        data.contents.twoColumnSearchResultsRenderer.primaryContents.sectionListRenderer.contents) || [];
      for (var i = 0; i < secs.length; i++) {
        var items = (secs[i] && secs[i].itemSectionRenderer && secs[i].itemSectionRenderer.contents) || [];
        for (var j = 0; j < items.length; j++) {
          var v = items[j] && items[j].videoRenderer;
          if (!v || !v.videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(v.videoId)) continue;
          var dur = gmusicText_(v.lengthText);
          out.push({
            id: String(v.videoId),
            title: gmusicText_(v.title) || String(v.videoId),
            artist: gmusicText_(v.ownerText || v.longBylineText) || 'YouTube',
            duration: dur,
            durationSeconds: gmusicParseDurSec_(dur),
            thumbnail: 'https://i.ytimg.com/vi/' + v.videoId + '/hqdefault.jpg',
            views: gmusicText_(v.shortViewCountText || v.viewCountText)
          });
          if (out.length >= cap) return out;
        }
      }
    }
  } catch (e) {}
  return out;
}

function musicSearchInvidiousFallback_(q, cap) {
  var out = [];
  if (typeof DL_INVIDIOUS_INSTANCES_ === 'undefined' || !Array.isArray(DL_INVIDIOUS_INSTANCES_)) return out;
  for (var i = 0; i < DL_INVIDIOUS_INSTANCES_.length && i < 3; i++) {
    try {
      var url = DL_INVIDIOUS_INSTANCES_[i] + '/api/v1/search?q=' + encodeURIComponent(q) + '&type=video';
      var resp = UrlFetchApp.fetch(url, {
        method: 'get',
        muteHttpExceptions: true,
        headers: { 'User-Agent': NICO_UA }
      });
      if (resp.getResponseCode() !== 200) continue;
      var arr = JSON.parse(resp.getContentText('UTF-8'));
      if (!Array.isArray(arr) || arr.length === 0) continue;
      for (var j = 0; j < arr.length; j++) {
        var it = arr[j];
        var vid = String((it && it.videoId) || '');
        if (!/^[A-Za-z0-9_-]{6,20}$/.test(vid)) continue;
        var durSec = Number(it.lengthSeconds) || 0;
        var mm = Math.floor(durSec / 60);
        var ss = durSec % 60;
        out.push({
          id: vid,
          title: String(it.title || vid),
          artist: String(it.author || 'YouTube'),
          duration: durSec > 0 ? (mm + ':' + (ss < 10 ? '0' : '') + ss) : '',
          durationSeconds: durSec,
          thumbnail: 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'
        });
        if (out.length >= cap) return out;
      }
      if (out.length > 0) return out;
    } catch (e) {}
  }
  return out;
}

function musicSearchInternal_(q, type, gl, limit) {
  var cleanQ = String(q || '').trim();
  if (!cleanQ) return { results: [], songs: [], videos: [], albums: [], artists: [], playlists: [] };
  var region = musicNormGl_(gl);
  var normType = String(type || 'all').toLowerCase();
  var searchQuery = cleanQ;
  var params = '';
  if (normType === 'song' || normType === 'songs') params = 'EgWKAQIIAWoKEAMQBBAJEAoQBQ==';
  else if (normType === 'video' || normType === 'videos') params = 'EgWKAQIQAWoKEAMQBBAJEAoQBQ==';
  else if (normType === 'album' || normType === 'albums') params = 'EgWKAQIYAWoKEAMQBBAJEAoQBQ==';
  else if (normType === 'artist' || normType === 'artists') params = 'EgWKAQIgAWoKEAMQBBAJEAoQBQ==';
  else if (normType === 'playlist' || normType === 'playlists') params = 'EgWKAQIoAWoKEAMQBBAJEAoQBQ==';
  else if (normType === 'unofficial') {
    if (!/(歌ってみた|cover|live|ライブ|弾き語り|remix)/i.test(searchQuery)) {
      searchQuery = searchQuery + ' 歌ってみた ライブ';
    }
    params = 'EgWKAQIQAWoKEAMQBBAJEAoQBQ==';
  }

  var songs = [];
  var videos = [];
  var albums = [];
  var artists = [];
  var playlists = [];
  var seen = {};
  var cap = Math.min(40, Math.max(5, Number(limit) || 25));

  function pushParsed(parsed) {
    if (!parsed || !parsed.item || !parsed.item.id) return;
    var dedupeKey = parsed.kind + ':' + parsed.item.id;
    if (seen[dedupeKey]) return;
    seen[dedupeKey] = true;
    if (parsed.kind === 'track' || parsed.kind === 'video') {
      if (normType === 'video' || normType === 'videos' || normType === 'unofficial') {
        if (normType === 'unofficial') {
          parsed.item.isUnofficial = true;
          parsed.item.unofficialKind = /live|ライブ/i.test(parsed.item.title) ? 'live' : (/remix/i.test(parsed.item.title) ? 'remix' : 'cover');
        }
        if (videos.length < cap) videos.push(parsed.item);
      } else if (parsed.kind === 'video') {
        if (videos.length < cap) videos.push(parsed.item);
      } else {
        if (songs.length < cap) songs.push(parsed.item);
      }
    } else if (parsed.kind === 'album' && albums.length < cap) {
      albums.push(parsed.item);
    } else if (parsed.kind === 'artist' && artists.length < cap) {
      artists.push(parsed.item);
    } else if (parsed.kind === 'playlist' && playlists.length < cap) {
      playlists.push(parsed.item);
    }
  }

  try {
    var payload = { query: searchQuery };
    if (params) payload.params = params;
    var data = musicYtPost_('search', payload, region);
    var tabs = (data && data.contents && data.contents.tabbedSearchResultsRenderer && data.contents.tabbedSearchResultsRenderer.tabs) || [];
    var sections = (tabs[0] && tabs[0].tabRenderer && tabs[0].tabRenderer.content && tabs[0].tabRenderer.content.sectionListRenderer && tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];

    for (var i = 0; i < sections.length; i++) {
      var sec = sections[i];
      if (!sec) continue;
      if (sec.musicCardShelfRenderer) {
        var card = sec.musicCardShelfRenderer;
        var cardTitle = gmusicText_(card.title);
        var cardSub = gmusicText_(card.subtitle);
        var cardThumb = gmusicPickThumb_(card.thumbnail);
        var cardBrowseId = (card.onTap && card.onTap.browseEndpoint && card.onTap.browseEndpoint.browseId) ||
          (card.title && card.title.runs && musicExtractBrowseIdFromRuns_(card.title.runs)) || '';
        var cardVid = (card.onTap && card.onTap.watchEndpoint && card.onTap.watchEndpoint.videoId) || '';
        var cardDefaultArtist = '';
        var cardDefaultArtistId = '';
        if (cardBrowseId.indexOf('UC') === 0) {
          cardDefaultArtist = cardTitle;
          cardDefaultArtistId = cardBrowseId;
          pushParsed({ kind: 'artist', item: { id: cardBrowseId, name: cardTitle || 'Artist', subscribers: cardSub, thumbnail: cardThumb } });
        } else if (cardBrowseId.indexOf('MPREb_') === 0) {
          pushParsed({ kind: 'album', item: { id: cardBrowseId, title: cardTitle || 'Album', artist: cardSub || 'Artist', thumbnail: cardThumb } });
        } else if (cardBrowseId.indexOf('VL') === 0 || cardBrowseId.indexOf('PL') === 0) {
          pushParsed({ kind: 'playlist', item: { id: cardBrowseId, title: cardTitle || 'Playlist', author: cardSub || '', thumbnail: cardThumb } });
        } else if (cardVid && /^[A-Za-z0-9_-]{6,20}$/.test(cardVid)) {
          pushParsed({ kind: 'track', item: { id: cardVid, title: cardTitle || cardVid, artist: cardSub || 'YouTube Music', duration: '', durationSeconds: 0, thumbnail: cardThumb || ('https://i.ytimg.com/vi/' + cardVid + '/hqdefault.jpg') } });
        }
        var cList = Array.isArray(card.contents) ? card.contents : [];
        for (var c = 0; c < cList.length; c++) {
          pushParsed(musicParseResponsiveItem_(cList[c] && cList[c].musicResponsiveListItemRenderer, cardDefaultArtist, cardDefaultArtistId));
        }
        continue;
      }
      var list = (sec.musicShelfRenderer && sec.musicShelfRenderer.contents) ||
        (sec.itemSectionRenderer && sec.itemSectionRenderer.contents) || [];
      for (var j = 0; j < list.length; j++) {
        var entry = list[j];
        if (!entry) continue;
        if (entry.musicShelfRenderer && Array.isArray(entry.musicShelfRenderer.contents)) {
          for (var m = 0; m < entry.musicShelfRenderer.contents.length; m++) {
            var nested = entry.musicShelfRenderer.contents[m];
            if (nested && nested.musicResponsiveListItemRenderer) {
              pushParsed(musicParseResponsiveItem_(nested.musicResponsiveListItemRenderer));
            } else if (nested && nested.musicTwoRowItemRenderer) {
              pushParsed(musicParseTwoRowItem_(nested.musicTwoRowItemRenderer));
            }
          }
        } else if (entry.musicResponsiveListItemRenderer) {
          pushParsed(musicParseResponsiveItem_(entry.musicResponsiveListItemRenderer));
        } else if (entry.musicTwoRowItemRenderer) {
          pushParsed(musicParseTwoRowItem_(entry.musicTwoRowItemRenderer));
        }
      }
    }
  } catch (e) {}

  var totalFound = songs.length + videos.length + albums.length + artists.length + playlists.length;
  if (totalFound === 0) {
    var fbTracks = musicSearchWebFallback_(searchQuery, region, cap);
    if (fbTracks.length === 0) fbTracks = musicSearchInvidiousFallback_(searchQuery, cap);
    for (var f = 0; f < fbTracks.length; f++) {
      if (normType === 'video' || normType === 'videos' || normType === 'unofficial') videos.push(fbTracks[f]);
      else songs.push(fbTracks[f]);
    }
  }

  var results = [];
  if (normType === 'video' || normType === 'videos' || normType === 'unofficial') results = videos;
  else if (normType === 'album' || normType === 'albums') results = albums;
  else if (normType === 'artist' || normType === 'artists') results = artists;
  else if (normType === 'playlist' || normType === 'playlists') results = playlists;
  else results = songs.concat(videos, albums, artists, playlists);

  return { results: results, songs: songs, videos: videos, albums: albums, artists: artists, playlists: playlists };
}

function musicToOriconList_(songs, rankType, label) {
  var out = [];
  for (var i = 0; i < songs.length && i < 20; i++) {
    var s = songs[i];
    out.push({
      id: s.id,
      rank: i + 1,
      title: s.title,
      artist: s.artist,
      artistId: s.artistId,
      album: s.album,
      duration: s.duration || '',
      durationSeconds: s.durationSeconds || 0,
      thumbnail: s.thumbnail,
      metric: label + ' #' + (i + 1),
      rankType: rankType
    });
  }
  return out;
}

function handleMusicOricon_(query) {
  var type = String(query.type || 'streaming').toLowerCase() === 'digital' ? 'digital' : 'streaming';
  var cacheKey = 'gm_ori_v1_' + type;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var q = type === 'digital' ? '日本 最新 ダウンロード ヒット曲' : 'J-POP ランキング ヒット曲';
  var found = musicSearchInternal_(q, 'song', 'JP', 20);
  var items = musicToOriconList_(found.songs, type, type === 'digital' ? 'デジタル人気' : '急上昇');
  var outObj = {
    type: type,
    chartName: type === 'streaming' ? '日本人気ランキング' : '日本ダウンロードランキング',
    updatedAt: new Date().toISOString(),
    items: items
  };
  if (items.length > 0) cachePutChunked_(cacheKey, JSON.stringify(outObj), 21600);
  return jsonRes_(200, outObj);
}

function handleMusicExplore_(query) {
  var region = musicNormGl_(query.gl);
  var cacheKey = 'gm_exp_v1_' + region;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var trending = [];
  var newReleases = [];
  var moodsAndGenres = [];
  var musicVideos = [];

  try {
    var data = musicYtPost_('browse', { browseId: 'FEmusic_explore' }, region);
    var secs = (data && data.contents && data.contents.singleColumnBrowseResultsRenderer &&
      data.contents.singleColumnBrowseResultsRenderer.tabs &&
      data.contents.singleColumnBrowseResultsRenderer.tabs[0] &&
      data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer &&
      data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content &&
      data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer &&
      data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];

    for (var i = 0; i < secs.length; i++) {
      var carousel = secs[i] && secs[i].musicCarouselShelfRenderer;
      if (!carousel) continue;
      var headerTitle = gmusicText_(carousel.header && carousel.header.musicCarouselShelfBasicHeaderRenderer && carousel.header.musicCarouselShelfBasicHeaderRenderer.title).toLowerCase();
      var contents = Array.isArray(carousel.contents) ? carousel.contents : [];
      var isMood = /mood|genre|ムード|気分|ジャンル/.test(headerTitle);
      var isNew = /new|release|新作|新着|アルバム|リリース/.test(headerTitle);
      var isVideo = /video|ビデオ|動画|mv/.test(headerTitle);

      for (var j = 0; j < contents.length; j++) {
        var c = contents[j];
        if (isMood && c.musicNavigationButtonRenderer) {
          var btn = c.musicNavigationButtonRenderer;
          var label = gmusicText_(btn.buttonText);
          var params = (btn.clickCommand && btn.clickCommand.browseEndpoint && btn.clickCommand.browseEndpoint.params) || '';
          if (label) moodsAndGenres.push({ title: label, params: params });
          continue;
        }
        if (c.musicResponsiveListItemRenderer) {
          var pr = musicParseResponsiveItem_(c.musicResponsiveListItemRenderer);
          if (pr && pr.kind === 'track') {
            if (isVideo) musicVideos.push(pr.item);
            else trending.push(pr.item);
          } else if (pr && pr.kind === 'album') {
            newReleases.push(pr.item);
          }
          continue;
        }
        if (c.musicTwoRowItemRenderer) {
          var p2 = musicParseTwoRowItem_(c.musicTwoRowItemRenderer);
          if (!p2) continue;
          if (p2.kind === 'album' || isNew) {
            if (p2.kind === 'album') newReleases.push(p2.item);
          } else if (p2.kind === 'video') {
            musicVideos.push(p2.item);
          }
        }
      }
    }
  } catch (e) {}

  if (trending.length === 0) {
    var seedQ = region === 'JP' ? 'J-POP ヒット チャート' : (region === 'KR' ? 'K-POP Top Hits' : 'Top Hits');
    var fallback = musicSearchInternal_(seedQ, 'song', region, 20);
    trending = fallback.songs;
  }

  var oriconRanking = musicToOriconList_(trending, 'streaming', '急上昇');
  var oriconDigital = musicToOriconList_(trending.slice(0, 20), 'digital', 'デジタル人気');

  var outObj = {
    trending: trending.slice(0, 25),
    newReleases: newReleases.slice(0, 20),
    moodsAndGenres: moodsAndGenres.slice(0, 16),
    musicVideos: musicVideos.slice(0, 20),
    oriconRanking: oriconRanking,
    oriconDigital: oriconDigital,
    region: region
  };
  if (outObj.trending.length > 0) cachePutChunked_(cacheKey, JSON.stringify(outObj), 3600);
  return jsonRes_(200, outObj);
}

function musicParseLrcLines_(syncedStr) {
  var lines = String(syncedStr || '').split(/\r?\n/);
  var out = [];
  for (var i = 0; i < lines.length; i++) {
    var m = lines[i].match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/);
    if (!m) continue;
    var min = parseInt(m[1], 10) || 0;
    var sec = parseInt(m[2], 10) || 0;
    var frac = m[3] ? parseInt(m[3].padEnd ? m[3].padEnd(3, '0') : (m[3] + '00').slice(0, 3), 10) : 0;
    out.push({ time: min * 60 + sec + frac / 1000, text: m[4] || '' });
  }
  return out;
}

function handleMusicLyricsById_(videoId, query) {
  var title = String(query.title || '').trim();
  var artist = String(query.artist || '').trim();
  var duration = Number(query.duration || 0);
  var rawRes = handleGmusicLyrics_({ title: title, artist: artist, duration: duration });
  var parsed = JSON.parse(rawRes.body || '{}');
  var syncedLines = parsed.syncedLyrics ? musicParseLrcLines_(parsed.syncedLyrics) : [];
  var plain = String(parsed.plainLyrics || '');
  var available = syncedLines.length > 0 || plain.length > 0;
  return jsonRes_(200, {
    available: available,
    isSynced: syncedLines.length > 0,
    syncedLyrics: syncedLines.length > 0 ? syncedLines : undefined,
    lyrics: plain || syncedLines.map(function (l) { return l.text; }).join('\n'),
    source: available ? 'LRCLIB' : '',
    matchedTitle: parsed.trackName || title,
    matchedArtist: parsed.artistName || artist
  });
}

function handleMusicRelatedById_(videoId) {
  var rawRes = handleGmusicRelated_({ id: videoId });
  var parsed = JSON.parse(rawRes.body || '{}');
  var items = Array.isArray(parsed.items) ? parsed.items : [];
  var related = items.map(function (x) {
    return {
      id: x.id,
      title: x.title,
      artist: x.artist,
      album: x.album || '',
      duration: x.duration || '',
      durationSeconds: x.durationSec || gmusicParseDurSec_(x.duration),
      thumbnail: x.thumbnail
    };
  });
  return jsonRes_(200, { related: related });
}

function handleMusicTrackDetails_(videoId) {
  var vid = String(videoId || '').trim();
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(vid)) return jsonRes_(404, { error: 'Invalid videoId' });
  var cacheKey = 'gm_trk_' + vid;
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var data = musicYtPost_('player', { videoId: vid }, 'JP');
  var vd = (data && data.videoDetails) || {};
  var thumbs = (vd.thumbnail && vd.thumbnail.thumbnails) || [];
  var bestThumb = thumbs.length ? String(thumbs[thumbs.length - 1].url || '') : ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg');
  var durSec = parseInt(vd.lengthSeconds, 10) || 0;
  var mm = Math.floor(durSec / 60);
  var ss = durSec % 60;
  var outObj = {
    track: {
      id: vid,
      title: String(vd.title || vid),
      artist: String(vd.author || 'YouTube Music'),
      artistId: vd.channelId ? String(vd.channelId) : undefined,
      duration: durSec > 0 ? (mm + ':' + (ss < 10 ? '0' : '') + ss) : '',
      durationSeconds: durSec,
      thumbnail: bestThumb,
      views: vd.viewCount ? String(vd.viewCount) : ''
    },
    details: {
      viewCount: vd.viewCount ? Number(vd.viewCount) : undefined,
      viewCountText: vd.viewCount ? String(vd.viewCount) : undefined,
      description: String(vd.shortDescription || ''),
      channelId: vd.channelId ? String(vd.channelId) : undefined,
      keywords: Array.isArray(vd.keywords) ? vd.keywords.slice(0, 12) : []
    }
  };
  cachePutChunked_(cacheKey, JSON.stringify(outObj), 3600);
  return jsonRes_(200, outObj);
}

function handleMusicBrowseEntity_(kind, entityId) {
  var id = String(entityId || '').trim();
  if (!id || id.length > 100) return jsonRes_(400, { error: 'Invalid ID' });
  var browseId = (kind === 'playlist' && id.indexOf('PL') === 0) ? ('VL' + id) : id;
  var cacheKey = 'gm_br_v2_' + kind + '_' + hashKey_(browseId);
  var cached = cacheGetChunked_(cacheKey);
  if (cached) return jsonRes_(200, JSON.parse(cached));

  var data = musicYtPost_('browse', { browseId: browseId }, 'JP', function (d) {
    return Boolean(d && (d.contents || d.header));
  });
  var twoCol = (data && data.contents && data.contents.twoColumnBrowseResultsRenderer) || null;
  var twoColTabSecs = (twoCol && twoCol.tabs && twoCol.tabs[0] && twoCol.tabs[0].tabRenderer &&
    twoCol.tabs[0].tabRenderer.content && twoCol.tabs[0].tabRenderer.content.sectionListRenderer &&
    twoCol.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];
  var twoColSec2 = (twoCol && twoCol.secondaryContents && twoCol.secondaryContents.sectionListRenderer &&
    twoCol.secondaryContents.sectionListRenderer.contents) || [];
  var singleColSecs = (data && data.contents && data.contents.singleColumnBrowseResultsRenderer &&
    data.contents.singleColumnBrowseResultsRenderer.tabs &&
    data.contents.singleColumnBrowseResultsRenderer.tabs[0] &&
    data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer &&
    data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content &&
    data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer &&
    data.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];

  var hObj = (data && data.header && (data.header.musicImmersiveHeaderRenderer || data.header.musicDetailHeaderRenderer || data.header.musicResponsiveHeaderRenderer)) || {};
  if (!hObj.title) {
    for (var hi = 0; hi < twoColTabSecs.length; hi++) {
      var hs = twoColTabSecs[hi];
      if (hs && hs.musicResponsiveHeaderRenderer) { hObj = hs.musicResponsiveHeaderRenderer; break; }
      if (hs && hs.musicDetailHeaderRenderer) { hObj = hs.musicDetailHeaderRenderer; break; }
      if (hs && hs.musicEditablePlaylistDetailHeaderRenderer && hs.musicEditablePlaylistDetailHeaderRenderer.header && hs.musicEditablePlaylistDetailHeaderRenderer.header.musicResponsiveHeaderRenderer) {
        hObj = hs.musicEditablePlaylistDetailHeaderRenderer.header.musicResponsiveHeaderRenderer;
        break;
      }
    }
  }
  if (!hObj.title) {
    for (var si = 0; si < singleColSecs.length; si++) {
      var shs = singleColSecs[si];
      if (shs && shs.musicResponsiveHeaderRenderer) { hObj = shs.musicResponsiveHeaderRenderer; break; }
      if (shs && shs.musicDetailHeaderRenderer) { hObj = shs.musicDetailHeaderRenderer; break; }
    }
  }

  var micro = (data && data.microformat && data.microformat.microformatDataRenderer) || {};
  var microTitle = String(micro.title || '').replace(/\s*-\s*YouTube Music$/i, '').trim();
  var microThumb = (micro.thumbnail && Array.isArray(micro.thumbnail.thumbnails) && micro.thumbnail.thumbnails.length > 0)
    ? String(micro.thumbnail.thumbnails[micro.thumbnail.thumbnails.length - 1].url || '')
    : '';
  var title = gmusicText_(hObj.title) || microTitle || id;
  var straplineRuns = (hObj.straplineTextOne && hObj.straplineTextOne.runs) || [];
  var straplineText = gmusicText_(hObj.straplineTextOne);
  var straplineArtistId = musicExtractBrowseIdFromRuns_(straplineRuns);
  var subtitle = gmusicText_(hObj.subtitle || hObj.secondSubtitle);
  var subRuns = (hObj.subtitle && hObj.subtitle.runs) || [];
  var subArtist = '';
  var subArtistId = '';
  var yearMatch = String(subtitle || '').match(/\b(19|20)\d{2}\b/);
  var year = yearMatch ? yearMatch[0] : '';
  for (var srIdx = 0; srIdx < subRuns.length; srIdx++) {
    var sRun = subRuns[srIdx];
    var sTxt = String((sRun && sRun.text) || '').trim();
    if (!sTxt || sTxt === '•' || sTxt === '·') continue;
    var sBid = (sRun && sRun.navigationEndpoint && sRun.navigationEndpoint.browseEndpoint && sRun.navigationEndpoint.browseEndpoint.browseId) || '';
    if (sBid && sBid.indexOf('UC') === 0 && !subArtistId) { subArtistId = sBid; subArtist = sTxt; break; }
    if (!subArtist && !/^(アルバム|album|シングル|single|ep|プレイリスト|playlist)$/i.test(sTxt) && !/^(19|20)\d{2}年?$/.test(sTxt)) {
      subArtist = sTxt;
    }
  }
  var resolvedArtist = straplineText || subArtist || (kind === 'album' ? 'Artist' : '');
  var resolvedArtistId = straplineArtistId || subArtistId || '';
  var thumb = gmusicPickThumb_(hObj.thumbnail) || microThumb || '';

  var secs = singleColSecs.length > 0 ? singleColSecs : twoColSec2.concat(twoColTabSecs);
  var tracks = [];
  var albums = [];
  var singles = [];
  for (var i = 0; i < secs.length; i++) {
    var sec = secs[i];
    if (!sec) continue;
    var shelfTitle = gmusicText_(
      (sec.musicCarouselShelfRenderer && sec.musicCarouselShelfRenderer.header && sec.musicCarouselShelfRenderer.header.musicCarouselShelfBasicHeaderRenderer && sec.musicCarouselShelfRenderer.header.musicCarouselShelfBasicHeaderRenderer.title) ||
      (sec.musicShelfRenderer && sec.musicShelfRenderer.title)
    ).toLowerCase();
    // Skip "Other versions" / "More from artist" carousels inside album pages when collecting album tracks
    var isCarousel = Boolean(sec.musicCarouselShelfRenderer);
    var list = (sec.musicShelfRenderer && sec.musicShelfRenderer.contents) ||
      (sec.musicPlaylistShelfRenderer && sec.musicPlaylistShelfRenderer.contents) ||
      (sec.musicCarouselShelfRenderer && sec.musicCarouselShelfRenderer.contents) || [];
    for (var j = 0; j < list.length; j++) {
      var item = list[j];
      if (!item) continue;
      if (item.musicResponsiveListItemRenderer) {
        if (kind === 'album' && isCarousel) continue;
        var p = musicParseResponsiveItem_(
          item.musicResponsiveListItemRenderer,
          kind === 'album' ? resolvedArtist : (kind === 'artist' ? title : ''),
          kind === 'album' ? resolvedArtistId : (kind === 'artist' ? id : '')
        );
        if (p && (p.kind === 'track' || p.kind === 'video')) {
          p.item.index = tracks.length + 1;
          if (kind === 'album') {
            p.item.album = title;
            p.item.albumId = id;
            if (!p.item.thumbnail || p.item.thumbnail.indexOf('i.ytimg.com') >= 0) {
              if (thumb) p.item.thumbnail = thumb;
            }
          } else if (!p.item.thumbnail && thumb) {
            p.item.thumbnail = thumb;
          }
          tracks.push(p.item);
        }
      } else if (item.musicTwoRowItemRenderer) {
        var p2 = musicParseTwoRowItem_(item.musicTwoRowItemRenderer);
        if (p2 && p2.kind === 'album') {
          if (/シングル|single/i.test(shelfTitle) || /シングル|single/i.test(String(p2.item.year || ''))) singles.push(p2.item);
          else albums.push(p2.item);
        }
      }
    }
  }

  var outObj;
  if (kind === 'artist') {
    outObj = {
      header: { id: id, name: title, subscribers: subtitle, thumbnail: thumb, description: gmusicText_(hObj.description) },
      topSongs: tracks.slice(0, 20),
      albums: albums.slice(0, 20),
      singles: singles.slice(0, 20)
    };
  } else if (kind === 'album') {
    outObj = {
      header: { id: id, title: title, artist: resolvedArtist, artistId: resolvedArtistId || undefined, year: year, thumbnail: thumb, trackCount: tracks.length },
      tracks: tracks
    };
  } else {
    outObj = {
      header: { id: id, title: title, author: resolvedArtist || subtitle || '', itemCount: String(tracks.length), thumbnail: thumb },
      tracks: tracks
    };
  }
  if (tracks.length > 0 || albums.length > 0 || singles.length > 0) {
    cachePutChunked_(cacheKey, JSON.stringify(outObj), 3600);
  }
  return jsonRes_(200, outObj);
}

function handleMusicApi_(pathname, method, query, reqHeaders, body) {
  var mUpper = String(method || 'GET').toUpperCase();
  if (pathname === '/api/music/top5') return handleGmusicTop5_();
  if (pathname === '/api/music/oricon') return handleMusicOricon_(query);
  if (pathname === '/api/music/explore') return handleMusicExplore_(query);
  if (pathname === '/api/music/suggestions') {
    var sgRes = handleGmusicSuggestions_(query);
    var sgParsed = JSON.parse(sgRes.body || '{}');
    return jsonRes_(200, { suggestions: Array.isArray(sgParsed.suggestions) ? sgParsed.suggestions : [], conversions: [] });
  }
  if (pathname === '/api/music/search') {
    var region = musicNormGl_(query.gl);
    var type = String(query.type || 'all');
    var q = String(query.q || '').trim();
    if (!q) return jsonRes_(200, { results: [], songs: [], videos: [], albums: [], artists: [], playlists: [], type: type, region: region });
    var found = musicSearchInternal_(q, type, region, 25);
    found.type = type;
    found.region = region;
    found.query = q;
    return jsonRes_(200, found);
  }
  if (pathname === '/api/music/spotify/search') {
    var sq = String(query.q || '').trim();
    var sRegion = musicNormGl_(query.gl);
    if (!sq) return jsonRes_(200, { tracks: [], query: sq, region: sRegion });
    var sFound = musicSearchInternal_(sq, 'song', sRegion, 20);
    return jsonRes_(200, { tracks: sFound.songs, query: sq, region: sRegion });
  }
  if (pathname === '/api/music/spotify/curated') return jsonRes_(200, { playlists: [] });
  if (pathname.indexOf('/api/music/spotify/curated/') === 0) return jsonRes_(404, { error: 'Not found' });
  if (pathname === '/api/music/featured/higedan') {
    var hCacheKey = 'gm_feat_higedan';
    var hCached = cacheGetChunked_(hCacheKey);
    if (hCached) return jsonRes_(200, JSON.parse(hCached));
    var hFound = musicSearchInternal_('Official髭男dism 人気曲', 'song', 'JP', 15);
    var hOut = { artist: 'Official髭男dism', tagline: '人気代表曲ピックアップ', songs: hFound.songs };
    if (hOut.songs.length > 0) cachePutChunked_(hCacheKey, JSON.stringify(hOut), 21600);
    return jsonRes_(200, hOut);
  }
  if (pathname === '/api/music/mood-recommend') {
    var mood = String(query.mood || 'chill').trim();
    var artist = String(query.artist || '').trim();
    var mq = (artist ? artist + ' ' : '') + mood + ' J-POP';
    var mFound = musicSearchInternal_(mq, 'song', 'JP', 15);
    return jsonRes_(200, {
      success: true,
      mood: { id: mood, name: mood, icon: '🎵', tagline: mood + ' におすすめのプレイリスト' },
      artist: artist || null,
      title: artist ? (artist + ' · ' + mood) : (mood + ' セレクション'),
      tagline: 'YouTube Music から自動選曲',
      cover: (mFound.songs[0] && mFound.songs[0].thumbnail) || '',
      tracks: mFound.songs
    });
  }
  if (pathname === '/api/music/lyrics/search') {
    var lq = String(query.q || '').trim();
    if (!lq) return jsonRes_(200, { results: [] });
    var lr = UrlFetchApp.fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(lq), {
      method: 'get', headers: { 'User-Agent': 'kaito-music/1.0' }, muteHttpExceptions: true
    });
    var list = lr.getResponseCode() === 200 ? JSON.parse(lr.getContentText('UTF-8')) : [];
    return jsonRes_(200, { results: Array.isArray(list) ? list.slice(0, 15) : [] });
  }
  var mLyrics = pathname.match(/^\/api\/music\/lyrics\/([^\/]+)$/);
  if (mLyrics) return handleMusicLyricsById_(decodeURIComponent(mLyrics[1]), query);
  var mRel = pathname.match(/^\/api\/music\/related\/([^\/]+)$/);
  if (mRel) return handleMusicRelatedById_(decodeURIComponent(mRel[1]));
  var mTrk = pathname.match(/^\/api\/music\/track\/([^\/]+)$/);
  if (mTrk) return handleMusicTrackDetails_(decodeURIComponent(mTrk[1]));
  var mArt = pathname.match(/^\/api\/music\/artist\/([^\/]+)$/);
  if (mArt) return handleMusicBrowseEntity_('artist', decodeURIComponent(mArt[1]));
  var mAlb = pathname.match(/^\/api\/music\/album\/([^\/]+)$/);
  if (mAlb) return handleMusicBrowseEntity_('album', decodeURIComponent(mAlb[1]));
  var mPl = pathname.match(/^\/api\/music\/playlist\/([^\/]+)$/);
  if (mPl) return handleMusicBrowseEntity_('playlist', decodeURIComponent(mPl[1]));
  if (pathname === '/api/music/audio-stream/capability') return jsonRes_(200, { available: false });
  if (pathname.indexOf('/api/music/audio-stream/info/') === 0) return jsonRes_(404, { available: false });
  if (pathname === '/api/music/mv-canvas') return jsonRes_(200, { available: false });
  if (pathname.indexOf('/api/music/comment-emotions/') === 0) return jsonRes_(200, { success: false, emotionTags: [], sampleComments: [], analyzedCount: 0 });
  if (pathname.indexOf('/api/music/timestamps/') === 0) return jsonRes_(200, { timestamps: [], heatMarkers: [], highlightStartSec: 0, totalCommentTimestamps: 0 });
  if (pathname === '/api/music/artist-setlists') return jsonRes_(200, { setlists: [] });
  if (pathname === '/api/music/classical') return jsonRes_(200, { tracks: [], composers: [] });
  if (pathname === '/api/music/mood-bpm') return jsonRes_(200, { tracks: [] });
  if (pathname === '/api/music/execute' && mUpper === 'POST') {
    var payload = {};
    try { payload = JSON.parse(String(body || '{}')); } catch (e) {}
    if (payload.action === 'search' && payload.query) {
      return jsonRes_(200, musicSearchInternal_(payload.query, payload.type || 'song', 'JP', 20));
    }
    return jsonRes_(200, { ok: true, results: [] });
  }
  return jsonRes_(501, { ok: false, error: 'この音楽APIはGAS版では非対応です' });
}

/* ---------- Real In-App Playback Counter & TOP 5 (ScriptProperties) ---------- */

var GM_PLAY_STATS_KEY = 'gm_play_stats_v1';
var GM_PLAY_STATS_MAX_ENTRIES = 60;
var GM_PLAY_STATS_MAX_BYTES = 7500;

function sanitizeHttpThumb_(rawUrl) {
  var s = String(rawUrl || '').trim();
  if (!s || s.length > 500) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

function readGmusicPlayStats_() {
  var empty = { totalTracksPlayed: 0, trackPlays: {} };
  try {
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(GM_PLAY_STATS_KEY);
    if (!raw) return empty;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    var plays = (parsed.trackPlays && typeof parsed.trackPlays === 'object') ? parsed.trackPlays : {};
    return {
      totalTracksPlayed: Number(parsed.totalTracksPlayed) || 0,
      trackPlays: plays
    };
  } catch (e) {
    return empty;
  }
}

function compactGmusicPlayStats_(state) {
  var plays = state.trackPlays || {};
  var keys = Object.keys(plays);
  var arr = [];
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    var entry = plays[k];
    if (!entry || !entry.videoId) continue;
    arr.push(entry);
  }
  arr.sort(function (a, b) {
    var diff = (Number(b.playCount) || 0) - (Number(a.playCount) || 0);
    if (diff !== 0) return diff;
    return String(b.lastPlayed || '').localeCompare(String(a.lastPlayed || ''));
  });
  var limit = Math.min(arr.length, GM_PLAY_STATS_MAX_ENTRIES);
  var out = { totalTracksPlayed: Number(state.totalTracksPlayed) || 0, trackPlays: {} };
  while (limit > 0) {
    out.trackPlays = {};
    for (var j = 0; j < limit; j++) {
      var item = arr[j];
      out.trackPlays[item.videoId] = item;
    }
    var serialized = JSON.stringify(out);
    var byteLen = serialized.length;
    try {
      byteLen = Utilities.newBlob(serialized).getBytes().length;
    } catch (e) {
      byteLen = serialized.length * 3;
    }
    if (byteLen <= GM_PLAY_STATS_MAX_BYTES) break;
    limit = Math.max(0, limit - (limit > 10 ? 5 : 1));
  }
  return out;
}

function handleGmusicPlaybackTelemetry_(body) {
  var payload = {};
  try {
    payload = body ? JSON.parse(String(body)) : {};
  } catch (e) {
    return jsonRes_(400, { success: false, error: 'Invalid JSON' });
  }
  var videoId = (payload && typeof payload.videoId === 'string') ? payload.videoId.trim().slice(0, 120) : '';
  if (!videoId || videoId === '__proto__' || videoId === 'constructor' || videoId === 'prototype') {
    return jsonRes_(200, { success: false });
  }
  var title = (payload && typeof payload.title === 'string') ? payload.title.trim().slice(0, 160) : '';
  var artist = (payload && typeof payload.artist === 'string') ? payload.artist.trim().slice(0, 120) : '';
  var thumbnail = sanitizeHttpThumb_(payload && payload.thumbnail);
  var nowIso = new Date().toISOString();

  var lock = LockService.getScriptLock();
  var gotLock = false;
  try {
    gotLock = lock.tryLock(5000);
    var state = readGmusicPlayStats_();
    state.totalTracksPlayed = (Number(state.totalTracksPlayed) || 0) + 1;
    var existing = Object.prototype.hasOwnProperty.call(state.trackPlays, videoId)
      ? state.trackPlays[videoId]
      : null;
    if (existing) {
      existing.playCount = (Number(existing.playCount) || 0) + 1;
      existing.lastPlayed = nowIso;
      if (title) existing.title = title;
      if (artist) existing.artist = artist;
      if (thumbnail) existing.thumbnail = thumbnail;
    } else {
      state.trackPlays[videoId] = {
        videoId: videoId,
        title: title || videoId,
        artist: artist || 'Unknown Artist',
        thumbnail: thumbnail,
        playCount: 1,
        lastPlayed: nowIso
      };
    }
    var compacted = compactGmusicPlayStats_(state);
    PropertiesService.getScriptProperties().setProperty(GM_PLAY_STATS_KEY, JSON.stringify(compacted));
    return jsonRes_(200, { success: true });
  } catch (e) {
    return jsonRes_(200, { success: false });
  } finally {
    if (gotLock) {
      try { lock.releaseLock(); } catch (err) {}
    }
  }
}

function handleGmusicTop5_() {
  var state = readGmusicPlayStats_();
  var plays = state.trackPlays || {};
  var keys = Object.keys(plays);
  var entries = [];
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    var t = plays[k];
    if (t && t.videoId && (Number(t.playCount) || 0) > 0) {
      entries.push(t);
    }
  }
  entries.sort(function (a, b) {
    var diff = (Number(b.playCount) || 0) - (Number(a.playCount) || 0);
    if (diff !== 0) return diff;
    return String(b.lastPlayed || '').localeCompare(String(a.lastPlayed || ''));
  });
  var top5 = [];
  for (var j = 0; j < entries.length && j < 5; j++) {
    var item = entries[j];
    var count = Number(item.playCount) || 0;
    top5.push({
      id: item.videoId,
      rank: j + 1,
      title: item.title || item.videoId,
      artist: item.artist || 'Unknown Artist',
      thumbnail: sanitizeHttpThumb_(item.thumbnail),
      playCount: count,
      lastPlayed: item.lastPlayed || '',
      metric: count + '回再生',
      rankType: 'streaming'
    });
  }
  return jsonRes_(200, {
    source: '海斗music 再生数',
    totalTracksPlayed: Number(state.totalTracksPlayed) || 0,
    updatedAt: new Date().toISOString(),
    items: top5
  });
}

/* ---------- Common GAS OS / Media Helpers ---------- */

function parseJsonBody_(body) {
  if (!body) return {};
  if (typeof body === 'object') return body;
  try {
    var parsed = JSON.parse(String(body));
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function osEscapeHtml_(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function osDecodeHtmlEntities_(input) {
  return String(input || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, function (_, n) {
      var code = parseInt(n, 10);
      return (code > 0 && code < 0x10ffff) ? String.fromCharCode(code) : '';
    });
}

function osIsSafeHttpUrl_(raw) {
  try {
    var parts = parseUrlParts_(String(raw || '').trim());
    return Boolean(parts && (parts.protocol === 'http:' || parts.protocol === 'https:'));
  } catch (e) {
    return false;
  }
}

function osRandomId_(prefix, byteLen) {
  var len = byteLen || 6;
  var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + ':' + new Date().getTime() + ':' + Math.random()
  );
  var out = '';
  for (var i = 0; i < len * 2 && i < bytes.length; i++) {
    out += chars.charAt(((bytes[i] + 256) % 256) % chars.length);
  }
  return (prefix || '') + out;
}

function osSha256Hex_(input) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input || ''));
  var hex = '';
  for (var i = 0; i < digest.length; i++) {
    var b = (digest[i] + 256) % 256;
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

function osHashPassword_(password, salt) {
  var useSalt = salt || osRandomId_('', 8);
  var hash = osSha256Hex_(useSalt + ':' + String(password || ''));
  for (var i = 0; i < 10; i++) {
    hash = osSha256Hex_(useSalt + ':' + hash);
  }
  return useSalt + '$' + hash;
}

function osVerifyPassword_(password, stored) {
  if (!stored || String(stored).indexOf('$') < 0) return false;
  var parts = String(stored).split('$');
  var salt = parts[0];
  var expected = osHashPassword_(password, salt);
  return timingSafeEq_(expected, String(stored));
}

function osPropGetChunked_(key) {
  var props = PropertiesService.getScriptProperties();
  var meta = props.getProperty(key + '_m');
  if (meta !== null) {
    var count = parseInt(meta, 10);
    if (!count || count < 1 || count > 40) return null;
    var all = props.getProperties();
    var out = '';
    for (var i = 0; i < count; i++) {
      var part = all[key + '_' + i];
      if (part === undefined || part === null) return null;
      out += part;
    }
    return out;
  }
  return props.getProperty(key);
}

function osPropPutChunked_(key, value) {
  var props = PropertiesService.getScriptProperties();
  var CHUNK = 7500;
  var str = String(value || '');
  var oldMeta = parseInt(props.getProperty(key + '_m') || '0', 10) || 0;
  if (str.length <= CHUNK) {
    props.setProperty(key, str);
    props.deleteProperty(key + '_m');
    for (var d = 0; d < oldMeta; d++) props.deleteProperty(key + '_' + d);
    return;
  }
  var count = Math.ceil(str.length / CHUNK);
  if (count > 40) {
    throw new Error('保存容量の上限を超えました。不要なアプリ・ログを削除してください。');
  }
  var payload = {};
  for (var i = 0; i < count; i++) {
    payload[key + '_' + i] = str.slice(i * CHUNK, (i + 1) * CHUNK);
  }
  payload[key + '_m'] = String(count);
  props.setProperties(payload, false);
  props.deleteProperty(key);
  for (var j = count; j < oldMeta; j++) props.deleteProperty(key + '_' + j);
}

/* ---------- GAS kaito-os Persistent DB (PropertiesService) ---------- */

var OS_DB_KEY = 'KAITO_OS_DB_V1';
var OS_OWNER_ID_LOWER = 'kaito';
var OS_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function osDefaultSettings_() {
  return {
    maintenanceMode: false,
    maintenanceMessage: '現在メンテナンス中です。しばらくしてから再度お試しください。',
    disabledApps: [],
    inviteOnly: false
  };
}

function osLoadDb_() {
  try {
    var raw = osPropGetChunked_(OS_DB_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        var st = (parsed.settings && typeof parsed.settings === 'object') ? parsed.settings : {};
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
          apps: Array.isArray(parsed.apps) ? parsed.apps : [],
          installed: (parsed.installed && typeof parsed.installed === 'object') ? parsed.installed : {},
          drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
          shorts: Array.isArray(parsed.shorts) ? parsed.shorts : [],
          links: Array.isArray(parsed.links) ? parsed.links : [],
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          invites: Array.isArray(parsed.invites) ? parsed.invites : [],
          settings: {
            maintenanceMode: Boolean(st.maintenanceMode),
            maintenanceMessage: (typeof st.maintenanceMessage === 'string' && st.maintenanceMessage.trim())
              ? st.maintenanceMessage.trim().slice(0, 200)
              : osDefaultSettings_().maintenanceMessage,
            disabledApps: Array.isArray(st.disabledApps) ? st.disabledApps : [],
            inviteOnly: Boolean(st.inviteOnly)
          }
        };
      }
    }
  } catch (e) {}
  return {
    users: [],
    sessions: [],
    apps: [],
    installed: {},
    drafts: [],
    shorts: [],
    links: [],
    reports: [],
    logs: [],
    invites: [],
    settings: osDefaultSettings_()
  };
}

function osSaveDb_(db) {
  var now = new Date().getTime();
  db.sessions = (db.sessions || []).filter(function (s) { return s && s.expiresAt > now; });
  if (db.logs && db.logs.length > 200) db.logs = db.logs.slice(-200);
  if (db.shorts && db.shorts.length > 300) db.shorts = db.shorts.slice(0, 300);
  osPropPutChunked_(OS_DB_KEY, JSON.stringify(db));
}

function osAddLog_(db, actorId, action, target, detail) {
  db.logs.push({
    id: osRandomId_('log-', 5),
    actorId: String(actorId || ''),
    action: String(action || ''),
    target: String(target || '').slice(0, 80),
    detail: String(detail || '').slice(0, 160),
    createdAt: new Date().toISOString()
  });
  if (db.logs.length > 200) db.logs = db.logs.slice(-200);
}

function osSanitizeUser_(u) {
  return {
    userId: u.userId,
    username: u.username,
    role: u.role,
    banned: Boolean(u.banned),
    banReason: u.banReason || '',
    suspendedUntil: u.suspendedUntil || '',
    warningCount: Number(u.warningCount || 0),
    preferredMode: u.preferredMode || null,
    workspaceJson: u.workspaceJson || {},
    createdAt: u.createdAt || '',
    lastLoginAt: u.lastLoginAt || ''
  };
}

function osIsSuspended_(u) {
  if (!u || !u.suspendedUntil) return false;
  var t = Date.parse(u.suspendedUntil);
  return !isNaN(t) && t > new Date().getTime();
}

function osGetBearerToken_(headers) {
  var auth = getHeaderCaseInsensitive_(headers || {}, 'authorization');
  if (!auth) return '';
  var m = String(auth).match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
}

function osAuthUser_(db, headers) {
  var token = osGetBearerToken_(headers);
  if (!token || token.length < 16) return null;
  var tokenHash = osSha256Hex_(token);
  var now = new Date().getTime();
  var sess = null;
  for (var i = 0; i < db.sessions.length; i++) {
    if (db.sessions[i].tokenHash === tokenHash && db.sessions[i].expiresAt > now) {
      sess = db.sessions[i];
      break;
    }
  }
  if (!sess) return null;
  for (var j = 0; j < db.users.length; j++) {
    var u = db.users[j];
    if (u.userIdLower === sess.userIdLower) {
      if (u.banned || osIsSuspended_(u)) return null;
      return u;
    }
  }
  return null;
}

function osCanDeleteApps_(role) {
  return role === 'owner' || role === 'admin';
}

function osCanViewMod_(role) {
  return role === 'owner' || role === 'admin' || role === 'moderator';
}

function osCanManageUsers_(role) {
  return role === 'owner';
}

function osSummaryText_(text, maxSentences) {
  var cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  var sentences = cleaned.split(/(?<=[。！？.!?])\s*/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 6; });
  var limit = maxSentences || 3;
  if (sentences.length <= limit) return sentences.join(' ');
  return sentences.slice(0, limit).join(' ');
}

function osHtmlToPlainText_(raw) {
  return osDecodeHtmlEntities_(
    String(raw || '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|tr|li|h[1-6]|pre)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

/* ---------- GAS doGet(e) HTML Pages (?s= / ?l=) ---------- */

function handleOsShortRedirectHtml_(code) {
  var db = osLoadDb_();
  var rec = null;
  for (var i = 0; i < db.shorts.length; i++) {
    if (db.shorts[i].code === code) {
      rec = db.shorts[i];
      break;
    }
  }
  if (!rec || !osIsSafeHttpUrl_(rec.targetUrl)) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;padding:24px;">短縮URLが見つかりません。</p>')
      .setTitle('kaito-short');
  }
  rec.clicks = (Number(rec.clicks) || 0) + 1;
  osSaveDb_(db);
  var safeUrl = osEscapeHtml_(rec.targetUrl);
  var html = '<!doctype html><html lang="ja"><head><meta charset="utf-8"/>' +
    '<meta http-equiv="refresh" content="0;url=' + safeUrl + '"/>' +
    '<title>リダイレクト中...</title></head><body style="background:#09090b;color:#f4f4f5;font-family:sans-serif;padding:32px;text-align:center;">' +
    '<p>移動中...</p><p><a style="color:#fca5a5;" href="' + safeUrl + '">' + safeUrl + '</a></p>' +
    '<script>location.replace(' + JSON.stringify(rec.targetUrl) + ');</script></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('kaito-short').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function handleOsLinkPageHtml_(slug) {
  var db = osLoadDb_();
  var lower = String(slug || '').toLowerCase();
  var page = null;
  for (var i = 0; i < db.links.length; i++) {
    if (db.links[i].slug === lower) {
      page = db.links[i];
      break;
    }
  }
  if (!page) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;padding:24px;">ページが見つかりません。</p>')
      .setTitle('kaito-link');
  }
  var buttons = '';
  var items = Array.isArray(page.items) ? page.items : [];
  for (var j = 0; j < items.length; j++) {
    var it = items[j];
    if (!it || !osIsSafeHttpUrl_(it.url)) continue;
    buttons += '<a href="' + osEscapeHtml_(it.url) + '" target="_blank" rel="noopener noreferrer" ' +
      'style="display:block;padding:14px 18px;margin-bottom:12px;border-radius:10px;background:#16161a;border:1px solid rgba(255,255,255,0.1);color:#f4f4f5;text-decoration:none;font-weight:600;text-align:center;">' +
      osEscapeHtml_(it.label) + '</a>';
  }
  var html = '<!doctype html><html lang="ja"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>' +
    '<title>' + osEscapeHtml_(page.title) + '</title></head>' +
    '<body style="margin:0;min-height:100vh;background:#09090b;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;display:flex;justify-content:center;padding:48px 16px;">' +
    '<main style="width:100%;max-width:440px;">' +
    '<div style="width:52px;height:4px;background:' + osEscapeHtml_(page.accent || '#dc2626') + ';margin:0 auto 20px;border-radius:2px;"></div>' +
    '<h1 style="margin:0 0 8px;text-align:center;font-size:24px;">' + osEscapeHtml_(page.title) + '</h1>' +
    '<p style="margin:0 0 28px;text-align:center;color:#a1a1aa;font-size:14px;line-height:1.6;">' + osEscapeHtml_(page.bio || '') + '</p>' +
    buttons +
    '<p style="margin-top:36px;text-align:center;color:#52525b;font-size:12px;">kaito-link</p>' +
    '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(String(page.title || 'kaito-link')).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- kaito-os Utility Endpoints (/api/os/*) ---------- */

function handleOsSearch_(query) {
  var q = String(query.q || '').trim();
  if (!q || q.length > 200) {
    return jsonRes_(400, { error: '検索キーワードを入力してください。' });
  }
  var url = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q);
  var resp = UrlFetchApp.fetch(url, {
    method: 'get',
    muteHttpExceptions: true,
    followRedirects: true,
    headers: {
      'User-Agent': NICO_UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7'
    }
  });
  var html = resp.getContentText();
  var blocks = html.split(/<div[^>]*class="[^"]*result__body[^"]*"[^>]*>/).slice(1);
  var results = [];
  for (var i = 0; i < blocks.length && results.length < 15; i++) {
    var blk = blocks[i];
    var anchor = blk.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!anchor) continue;
    var link = osDecodeHtmlEntities_(anchor[1]);
    var uddg = link.match(/[?&]uddg=([^&]+)/);
    if (uddg) {
      try { link = decodeURIComponent(uddg[1]); } catch (e) {}
    }
    if (!osIsSafeHttpUrl_(link)) continue;
    var title = osDecodeHtmlEntities_(anchor[2].replace(/<[^>]+>/g, '').trim());
    var snMatch = blk.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div)>/);
    var snippet = snMatch ? osDecodeHtmlEntities_(snMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) : '';
    results.push({ title: title, url: link, snippet: snippet });
  }
  return jsonRes_(200, { query: q, results: results });
}

function handleOsWiki_(query) {
  var q = String(query.q || '').trim();
  var title = String(query.title || '').trim();
  var lang = query.lang === 'en' ? 'en' : 'ja';
  if (title) {
    var aUrl = 'https://' + lang + '.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=4000&redirects=1&titles=' + encodeURIComponent(title) + '&format=json&origin=*';
    var ar = UrlFetchApp.fetch(aUrl, { muteHttpExceptions: true, headers: { 'User-Agent': 'kaito-os/1.0' } });
    var aData = JSON.parse(ar.getContentText() || '{}');
    var pagesObj = (aData.query && aData.query.pages) ? aData.query.pages : {};
    var pageKeys = Object.keys(pagesObj);
    var page = pageKeys.length ? pagesObj[pageKeys[0]] : null;
    if (!page || page.missing !== undefined) {
      return jsonRes_(404, { error: '記事が見つかりませんでした。' });
    }
    return jsonRes_(200, {
      title: page.title || title,
      extract: page.extract || '',
      url: 'https://' + lang + '.wikipedia.org/wiki/' + encodeURIComponent(page.title || title)
    });
  }
  if (!q) return jsonRes_(400, { error: '検索語を入力してください。' });
  var sUrl = 'https://' + lang + '.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(q) + '&srlimit=12&format=json&origin=*';
  var sr = UrlFetchApp.fetch(sUrl, { muteHttpExceptions: true, headers: { 'User-Agent': 'kaito-os/1.0' } });
  var sData = JSON.parse(sr.getContentText() || '{}');
  var rawItems = (sData.query && Array.isArray(sData.query.search)) ? sData.query.search : [];
  var items = [];
  for (var i = 0; i < rawItems.length; i++) {
    items.push({
      title: rawItems[i].title || '',
      snippet: osDecodeHtmlEntities_(String(rawItems[i].snippet || '').replace(/<[^>]+>/g, ''))
    });
  }
  return jsonRes_(200, { items: items });
}

function handleOsDict_(query) {
  var q = String(query.q || '').trim();
  if (!q || q.length > 80) {
    return jsonRes_(400, { error: '単語を入力してください。' });
  }
  var isEnglishOnly = /^[A-Za-z0-9\s'\-]+$/.test(q);
  var jisho = [];
  var english = [];
  try {
    var jr = UrlFetchApp.fetch('https://jisho.org/api/v1/search/words?keyword=' + encodeURIComponent(q), {
      muteHttpExceptions: true,
      headers: { 'User-Agent': 'kaito-os/1.0' }
    });
    if (jr.getResponseCode() === 200) {
      var jData = JSON.parse(jr.getContentText() || '{}');
      var list = Array.isArray(jData.data) ? jData.data : [];
      for (var i = 0; i < list.length && i < 8; i++) {
        var d = list[i];
        var jp0 = (Array.isArray(d.japanese) && d.japanese[0]) ? d.japanese[0] : {};
        var rawSenses = Array.isArray(d.senses) ? d.senses : [];
        var senses = [];
        for (var s = 0; s < rawSenses.length && s < 4; s++) {
          senses.push({
            pos: (rawSenses[s].parts_of_speech || []).join(', '),
            meanings: (rawSenses[s].english_definitions || []).join(', ')
          });
        }
        jisho.push({
          word: jp0.word || jp0.reading || d.slug || q,
          reading: jp0.reading || '',
          senses: senses
        });
      }
    }
  } catch (e) {}

  if (isEnglishOnly) {
    try {
      var er = UrlFetchApp.fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(q), {
        muteHttpExceptions: true
      });
      if (er.getResponseCode() === 200) {
        var eList = JSON.parse(er.getContentText() || '[]');
        if (Array.isArray(eList)) {
          for (var ei = 0; ei < eList.length && ei < 2; ei++) {
            var e = eList[ei];
            var meanings = [];
            var rawM = Array.isArray(e.meanings) ? e.meanings : [];
            for (var mi = 0; mi < rawM.length && mi < 4; mi++) {
              var defs = [];
              var rawD = Array.isArray(rawM[mi].definitions) ? rawM[mi].definitions : [];
              for (var di = 0; di < rawD.length && di < 3; di++) {
                defs.push({ definition: rawD[di].definition || '', example: rawD[di].example || '' });
              }
              meanings.push({ partOfSpeech: rawM[mi].partOfSpeech || '', definitions: defs });
            }
            english.push({ word: e.word || q, phonetic: e.phonetic || '', meanings: meanings });
          }
        }
      }
    } catch (e) {}
  }
  return jsonRes_(200, { query: q, jisho: jisho, english: english });
}

function handleOsTranslate_(body) {
  var b = parseJsonBody_(body);
  var mode = String(b.mode || 'translate');
  var sourceLang = String(b.sourceLang || 'en').slice(0, 8);
  var targetLang = String(b.targetLang || 'ja').slice(0, 8);
  var text = String(b.text || '').trim().slice(0, 4000);
  var rawUrl = String(b.url || '').trim();

  if (mode === 'webpage' && rawUrl) {
    try {
      validatePublicUrl_(rawUrl);
      var wr = fetchWithRedirects_(rawUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; kaito-os/1.0)' } }, 4);
      var html = wr && wr.resp ? wr.resp.getContentText() : '';
      text = osDecodeHtmlEntities_(
        html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
      ).trim().slice(0, 1200);
    } catch (err) {
      return jsonRes_(400, { error: (err && err.message) ? String(err.message) : 'Webページの取得に失敗しました。' });
    }
  }

  if (!text) {
    return jsonRes_(400, { error: 'テキストまたはURLを入力してください。' });
  }
  if (mode === 'summary') {
    return jsonRes_(200, { result: osSummaryText_(text, 3), sourceText: text });
  }
  var apiUrl = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 500)) + '&langpair=' + encodeURIComponent(sourceLang + '|' + targetLang);
  var mr = UrlFetchApp.fetch(apiUrl, { muteHttpExceptions: true });
  var data = JSON.parse(mr.getContentText() || '{}');
  var out = (data.responseData && data.responseData.translatedText) ? data.responseData.translatedText : text;
  return jsonRes_(200, { result: out, sourceText: text });
}

function osParseMailToken_(raw) {
  var t = String(raw || '').trim();
  if (t.indexOf('gm:') === 0) return { provider: 'gm', token: t.slice(3) };
  if (t.indexOf('mtm:') === 0) return { provider: 'mtm', token: t.slice(4) };
  return { provider: 'mtm', token: t };
}

function handleOsMailCreate_() {
  // 1) Try mail.tm
  try {
    var domRes = UrlFetchApp.fetch('https://api.mail.tm/domains', { muteHttpExceptions: true });
    if (domRes.getResponseCode() === 200) {
      var domData = JSON.parse(domRes.getContentText() || '{}');
      var list = Array.isArray(domData['hydra:member']) ? domData['hydra:member'] : [];
      var domain = '';
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].isActive !== false && list[i].domain) {
          domain = list[i].domain;
          break;
        }
      }
      if (domain) {
        var address = 'kaito' + osRandomId_('', 4).toLowerCase() + '@' + domain;
        var password = osRandomId_('', 10);
        var accRes = UrlFetchApp.fetch('https://api.mail.tm/accounts', {
          method: 'post',
          contentType: 'application/json',
          muteHttpExceptions: true,
          payload: JSON.stringify({ address: address, password: password })
        });
        if (accRes.getResponseCode() >= 200 && accRes.getResponseCode() < 300) {
          var tokRes = UrlFetchApp.fetch('https://api.mail.tm/token', {
            method: 'post',
            contentType: 'application/json',
            muteHttpExceptions: true,
            payload: JSON.stringify({ address: address, password: password })
          });
          if (tokRes.getResponseCode() === 200) {
            var tokData = JSON.parse(tokRes.getContentText() || '{}');
            if (tokData.token) {
              return jsonRes_(200, { address: address, mailToken: 'mtm:' + tokData.token, provider: 'mail.tm' });
            }
          }
        }
      }
    }
  } catch (e) {}

  // 2) Fallback Guerrilla Mail
  var gmRes = UrlFetchApp.fetch('https://api.guerrillamail.com/ajax.php?f=get_email_address', {
    muteHttpExceptions: true,
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  if (gmRes.getResponseCode() !== 200) {
    return jsonRes_(502, { error: '一時メールサーバーへ接続できませんでした。' });
  }
  var gmData = JSON.parse(gmRes.getContentText() || '{}');
  if (!gmData.email_addr || !gmData.sid_token) {
    return jsonRes_(502, { error: '一時メールアドレスを発行できませんでした。' });
  }
  return jsonRes_(200, { address: gmData.email_addr, mailToken: 'gm:' + gmData.sid_token, provider: 'guerrillamail' });
}

function handleOsMailLogin_(body) {
  var b = parseJsonBody_(body);
  var rawAddress = String(b.address || '').trim();
  var password = String(b.password || '');
  if (!rawAddress) {
    return jsonRes_(400, { error: 'メールアドレスまたは受信IDを入力してください。' });
  }
  var lower = rawAddress.toLowerCase();
  var gmDomains = ['@guerrillamail.com', '@guerrillamailblock.com', '@sharklasers.com', '@guerrillamail.info', '@guerrillamail.biz', '@guerrillamail.de', '@guerrillamail.net', '@guerrillamail.org', '@grr.la', '@spam4.me', '@pokemail.net'];
  var isGm = rawAddress.indexOf('@') < 0;
  for (var i = 0; i < gmDomains.length; i++) {
    if (lower.slice(-gmDomains[i].length) === gmDomains[i]) isGm = true;
  }
  if (isGm || !password) {
    var localPart = (rawAddress.split('@')[0] || '').replace(/[^a-zA-Z0-9._\-]/g, '').slice(0, 48);
    if (!localPart) return jsonRes_(400, { error: '有効な英数字のメールアドレスまたはIDを入力してください。' });
    var gmRes = UrlFetchApp.fetch('https://api.guerrillamail.com/ajax.php?f=set_email_user&email_user=' + encodeURIComponent(localPart), {
      muteHttpExceptions: true,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (gmRes.getResponseCode() !== 200) return jsonRes_(502, { error: 'メールサーバーへのログインに失敗しました。' });
    var gmData = JSON.parse(gmRes.getContentText() || '{}');
    if (!gmData.email_addr || !gmData.sid_token) return jsonRes_(502, { error: gmData.alias_error || 'ログインできませんでした。' });
    return jsonRes_(200, { address: gmData.email_addr, mailToken: 'gm:' + gmData.sid_token, provider: 'guerrillamail' });
  }
  var tokRes = UrlFetchApp.fetch('https://api.mail.tm/token', {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({ address: rawAddress, password: password })
  });
  if (tokRes.getResponseCode() < 200 || tokRes.getResponseCode() >= 300) {
    return jsonRes_(401, { error: 'メールアドレスまたはパスワードが正しくありません。' });
  }
  var tokData = JSON.parse(tokRes.getContentText() || '{}');
  if (!tokData.token) return jsonRes_(401, { error: 'ログインできませんでした。' });
  return jsonRes_(200, { address: rawAddress, mailToken: 'mtm:' + tokData.token, provider: 'mail.tm' });
}

function handleOsMailMessages_(headers) {
  var rawToken = getHeaderCaseInsensitive_(headers || {}, 'x-mail-token');
  if (!rawToken) return jsonRes_(400, { error: '先に一時メールアドレスを作成してください。' });
  var parsed = osParseMailToken_(rawToken);
  if (parsed.provider === 'gm') {
    var r = UrlFetchApp.fetch('https://api.guerrillamail.com/ajax.php?f=get_email_list&offset=0&sid_token=' + encodeURIComponent(parsed.token), {
      muteHttpExceptions: true,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (r.getResponseCode() !== 200) return jsonRes_(r.getResponseCode(), { error: '受信トレイを取得できませんでした。' });
    var data = JSON.parse(r.getContentText() || '{}');
    var list = Array.isArray(data.list) ? data.list : [];
    var messages = [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      messages.push({
        id: String(m.mail_id || ''),
        from: m.mail_from || '',
        subject: osDecodeHtmlEntities_(m.mail_subject || '(件名なし)'),
        intro: osHtmlToPlainText_(m.mail_excerpt || ''),
        createdAt: m.mail_timestamp ? new Date(Number(m.mail_timestamp) * 1000).toISOString() : (m.mail_date || ''),
        seen: Number(m.mail_read) === 1
      });
    }
    return jsonRes_(200, { messages: messages });
  }
  var mr = UrlFetchApp.fetch('https://api.mail.tm/messages', {
    muteHttpExceptions: true,
    headers: { 'Authorization': 'Bearer ' + parsed.token }
  });
  if (mr.getResponseCode() !== 200) return jsonRes_(mr.getResponseCode(), { error: '受信トレイを取得できませんでした。' });
  var mData = JSON.parse(mr.getContentText() || '{}');
  var members = Array.isArray(mData['hydra:member']) ? mData['hydra:member'] : [];
  var out = [];
  for (var j = 0; j < members.length; j++) {
    var mm = members[j];
    var frm = mm.from || {};
    out.push({
      id: mm.id,
      from: frm.name ? (frm.name + ' <' + (frm.address || '') + '>') : (frm.address || ''),
      subject: mm.subject || '(件名なし)',
      intro: mm.intro || '',
      createdAt: mm.createdAt || '',
      seen: Boolean(mm.seen)
    });
  }
  return jsonRes_(200, { messages: out });
}

function handleOsMailMessage_(id, headers) {
  var rawToken = getHeaderCaseInsensitive_(headers || {}, 'x-mail-token');
  if (!rawToken || !/^[A-Za-z0-9_\-]+$/.test(id)) return jsonRes_(400, { error: 'リクエストが不正です。' });
  var parsed = osParseMailToken_(rawToken);
  if (parsed.provider === 'gm') {
    var r = UrlFetchApp.fetch('https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=' + encodeURIComponent(id) + '&sid_token=' + encodeURIComponent(parsed.token), {
      muteHttpExceptions: true,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (r.getResponseCode() !== 200) return jsonRes_(404, { error: 'メールが見つかりません。' });
    var m = JSON.parse(r.getContentText() || '{}');
    return jsonRes_(200, {
      id: String(m.mail_id || id),
      from: m.mail_from || '',
      subject: osDecodeHtmlEntities_(m.mail_subject || '(件名なし)'),
      text: osHtmlToPlainText_(m.mail_body || ''),
      createdAt: m.mail_timestamp ? new Date(Number(m.mail_timestamp) * 1000).toISOString() : (m.mail_date || '')
    });
  }
  var mr = UrlFetchApp.fetch('https://api.mail.tm/messages/' + encodeURIComponent(id), {
    muteHttpExceptions: true,
    headers: { 'Authorization': 'Bearer ' + parsed.token }
  });
  if (mr.getResponseCode() !== 200) return jsonRes_(404, { error: 'メールが見つかりません。' });
  var md = JSON.parse(mr.getContentText() || '{}');
  var frm = md.from || {};
  var fallbackText = md.text || (Array.isArray(md.html) ? osHtmlToPlainText_(md.html.join('\n')) : '');
  return jsonRes_(200, {
    id: md.id || id,
    from: frm.name ? (frm.name + ' <' + (frm.address || '') + '>') : (frm.address || ''),
    subject: md.subject || '(件名なし)',
    text: fallbackText,
    createdAt: md.createdAt || ''
  });
}

function handleOsPasteCreate_(body) {
  var b = parseJsonBody_(body);
  var content = String(b.content || '').slice(0, 100000);
  if (!content.trim()) return jsonRes_(400, { error: 'テキストを入力してください。' });
  var title = String(b.title || '').trim().slice(0, 80) || '無題メモ';
  var language = String(b.language || 'text').trim().slice(0, 20);
  var burnAfterRead = Boolean(b.burnAfterRead);
  var ttlHours = Math.min(Math.max(Number(b.ttlHours) || 24, 1), 168);
  var ttlSec = Math.min(21600, ttlHours * 3600);
  var id = osRandomId_('', 4);
  var rec = {
    id: id,
    title: title,
    content: content,
    language: language,
    burnAfterRead: burnAfterRead,
    views: 0,
    createdAt: new Date().toISOString(),
    expiresAt: new Date().getTime() + ttlHours * 3600 * 1000
  };
  cachePutChunked_('os_paste_' + id, JSON.stringify(rec), ttlSec);
  return jsonRes_(201, { ok: true, id: id, expiresAt: rec.expiresAt });
}

function handleOsPasteGet_(id) {
  var raw = cacheGetChunked_('os_paste_' + id);
  if (!raw) return jsonRes_(404, { error: '指定されたペーストが見つからないか、有効期限が切れています。' });
  var rec = JSON.parse(raw);
  rec.views = (Number(rec.views) || 0) + 1;
  if (rec.burnAfterRead) {
    CacheService.getScriptCache().remove('os_paste_' + id);
    CacheService.getScriptCache().remove('os_paste_' + id + '_m');
  } else {
    cachePutChunked_('os_paste_' + id, JSON.stringify(rec), 21600);
  }
  return jsonRes_(200, rec);
}

function handleOsDropCreate_(body) {
  var b = parseJsonBody_(body);
  var dataBase64 = String(b.dataBase64 || '');
  if (!dataBase64) return jsonRes_(400, { error: 'ファイルデータがありません。' });
  var approxSize = Math.floor((dataBase64.length * 3) / 4);
  if (dataBase64.length > 400000) {
    return jsonRes_(413, { error: 'GAS版では約300KB以下のファイルのみ一時共有できます。' });
  }
  var filename = String(b.filename || 'file').replace(/[^A-Za-z0-9._\-\u3040-\u30ff\u4e00-\u9faf]/g, '_').slice(0, 80);
  var mimeType = String(b.mimeType || 'application/octet-stream').slice(0, 80);
  var ttlHours = Math.min(Math.max(Number(b.ttlHours) || 6, 1), 24);
  var ttlSec = Math.min(21600, ttlHours * 3600);
  var id = osRandomId_('', 4);
  var rec = {
    id: id,
    filename: filename,
    mimeType: mimeType,
    size: approxSize,
    dataBase64: dataBase64,
    createdAt: new Date().toISOString(),
    expiresAt: new Date().getTime() + ttlHours * 3600 * 1000
  };
  cachePutChunked_('os_drop_' + id, JSON.stringify(rec), ttlSec);
  return jsonRes_(201, { ok: true, id: id, filename: filename, size: approxSize, expiresAt: rec.expiresAt });
}

function handleOsDropGet_(id, isDownload) {
  var raw = cacheGetChunked_('os_drop_' + id);
  if (!raw) return jsonRes_(404, { error: 'ファイルが見つからないか、期限切れです。' });
  var rec = JSON.parse(raw);
  if (isDownload) {
    return {
      status: 200,
      contentType: rec.mimeType || 'application/octet-stream',
      bodyBase64: rec.dataBase64,
      headers: {
        'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(rec.filename || 'file'),
        'X-Content-Type-Options': 'nosniff'
      }
    };
  }
  return jsonRes_(200, {
    id: rec.id,
    filename: rec.filename,
    mimeType: rec.mimeType,
    size: rec.size,
    createdAt: rec.createdAt,
    expiresAt: rec.expiresAt,
    downloadUrl: 'data:' + (rec.mimeType || 'application/octet-stream') + ';base64,' + rec.dataBase64
  });
}

/* ---------- GAS kaito-os Full API Router (/api/os/*) ---------- */

function handleOsApi_(pathname, method, headers, body) {
  var m = String(method || 'GET').toUpperCase();
  if (pathname === '/api/os/search' && m === 'GET') return handleOsSearch_(headers.__query || {});
  if (pathname === '/api/os/wiki' && m === 'GET') return handleOsWiki_(headers.__query || {});
  if (pathname === '/api/os/dict' && m === 'GET') return handleOsDict_(headers.__query || {});
  if (pathname === '/api/os/translate' && m === 'POST') return handleOsTranslate_(body);
  if (pathname === '/api/os/mail/create' && m === 'POST') return handleOsMailCreate_();
  if (pathname === '/api/os/mail/login' && m === 'POST') return handleOsMailLogin_(body);
  if (pathname === '/api/os/mail/messages' && m === 'GET') return handleOsMailMessages_(headers);
  var mMailMsg = pathname.match(/^\/api\/os\/mail\/message\/([^\/]+)$/);
  if (mMailMsg && m === 'GET') return handleOsMailMessage_(decodeURIComponent(mMailMsg[1]), headers);

  if (pathname === '/api/os/paste' && m === 'POST') return handleOsPasteCreate_(body);
  var mPaste = pathname.match(/^\/api\/os\/paste\/([^\/]+)$/);
  if (mPaste && m === 'GET') return handleOsPasteGet_(decodeURIComponent(mPaste[1]));

  if (pathname === '/api/os/drop' && m === 'POST') return handleOsDropCreate_(body);
  var mDropDl = pathname.match(/^\/api\/os\/drop\/([^\/]+)\/download$/);
  if (mDropDl && m === 'GET') return handleOsDropGet_(decodeURIComponent(mDropDl[1]), true);
  var mDrop = pathname.match(/^\/api\/os\/drop\/([^\/]+)$/);
  if (mDrop && m === 'GET') return handleOsDropGet_(decodeURIComponent(mDrop[1]), false);

  var db = osLoadDb_();
  var q = headers.__query || {};

  if (pathname === '/api/os/stats' && m === 'GET') {
    var ownerClaimed = false;
    for (var oi = 0; oi < db.users.length; oi++) {
      if (db.users[oi].userIdLower === OS_OWNER_ID_LOWER) ownerClaimed = true;
    }
    var approvedCount = 0;
    for (var ai = 0; ai < db.apps.length; ai++) {
      if (db.apps[ai].reviewStatus === 'approved') approvedCount++;
    }
    return jsonRes_(200, {
      totalUsers: db.users.length,
      totalApps: approvedCount,
      ownerClaimed: ownerClaimed,
      supabaseConfigured: false,
      maintenanceMode: db.settings.maintenanceMode,
      maintenanceMessage: db.settings.maintenanceMessage,
      disabledApps: db.settings.disabledApps,
      inviteOnly: db.settings.inviteOnly
    });
  }

  if (pathname === '/api/os/auth/register' && m === 'POST') {
    var rb = parseJsonBody_(body);
    var userId = String(rb.userId || '').trim();
    var username = String(rb.username || '').trim();
    var password = String(rb.password || '');
    var inviteCode = String(rb.inviteCode || '').trim().toUpperCase();
    if (!/^[A-Za-z0-9_.\-]{3,32}$/.test(userId)) {
      return jsonRes_(400, { error: 'ユーザーIDは3〜32文字の半角英数字・_・-・.で入力してください。' });
    }
    if (username.length < 2 || username.length > 24) {
      return jsonRes_(400, { error: 'ユーザー名は2〜24文字で入力してください。' });
    }
    if (password.length < 6) {
      return jsonRes_(400, { error: 'パスワードは6文字以上で入力してください。' });
    }
    var userIdLower = userId.toLowerCase();
    var usernameLower = username.toLowerCase();
    var role = (userIdLower === OS_OWNER_ID_LOWER) ? 'owner' : 'user';
    if (role !== 'owner' && db.settings.maintenanceMode) {
      return jsonRes_(503, { error: db.settings.maintenanceMessage });
    }
    if (role !== 'owner' && db.settings.inviteOnly) {
      var foundInv = null;
      for (var ii = 0; ii < db.invites.length; ii++) {
        if (db.invites[ii].code.toUpperCase() === inviteCode && db.invites[ii].active) {
          if (db.invites[ii].maxUses === 0 || db.invites[ii].usedCount < db.invites[ii].maxUses) {
            foundInv = db.invites[ii];
            break;
          }
        }
      }
      if (!foundInv) return jsonRes_(403, { error: '有効な招待コードが必要です。' });
      foundInv.usedCount = (Number(foundInv.usedCount) || 0) + 1;
    }
    for (var ui = 0; ui < db.users.length; ui++) {
      if (db.users[ui].userIdLower === userIdLower) return jsonRes_(409, { error: 'このユーザーIDは既に使用されています。' });
      if (db.users[ui].usernameLower === usernameLower) return jsonRes_(409, { error: 'このユーザー名は既に使用されています。' });
    }
    var nowIso = new Date().toISOString();
    var newUser = {
      userId: userId,
      userIdLower: userIdLower,
      username: username,
      usernameLower: usernameLower,
      passwordHash: osHashPassword_(password),
      role: role,
      banned: false,
      banReason: '',
      suspendedUntil: '',
      warningCount: 0,
      preferredMode: null,
      workspaceJson: {},
      createdAt: nowIso,
      lastLoginAt: nowIso
    };
    db.users.push(newUser);
    var token = osRandomId_('', 20);
    db.sessions.push({ tokenHash: osSha256Hex_(token), userIdLower: userIdLower, expiresAt: new Date().getTime() + OS_SESSION_TTL_MS, createdAt: nowIso });
    osAddLog_(db, userId, 'register', userId, role);
    osSaveDb_(db);
    return jsonRes_(201, { token: token, user: osSanitizeUser_(newUser), totalUsers: db.users.length });
  }

  if (pathname === '/api/os/auth/login' && m === 'POST') {
    var lb = parseJsonBody_(body);
    var lid = String(lb.userId || '').trim().toLowerCase();
    var lpw = String(lb.password || '');
    var found = null;
    for (var li = 0; li < db.users.length; li++) {
      if (db.users[li].userIdLower === lid) { found = db.users[li]; break; }
    }
    if (!found || !osVerifyPassword_(lpw, found.passwordHash)) {
      return jsonRes_(401, { error: 'ユーザーIDまたはパスワードが正しくありません。' });
    }
    if (found.banned) return jsonRes_(403, { error: 'このアカウントは利用停止されています。' });
    if (osIsSuspended_(found)) return jsonRes_(403, { error: 'このアカウントは一時停止中です。' });
    if (db.settings.maintenanceMode && found.role !== 'owner' && found.role !== 'admin') {
      return jsonRes_(503, { error: db.settings.maintenanceMessage });
    }
    found.lastLoginAt = new Date().toISOString();
    var lToken = osRandomId_('', 20);
    db.sessions.push({ tokenHash: osSha256Hex_(lToken), userIdLower: found.userIdLower, expiresAt: new Date().getTime() + OS_SESSION_TTL_MS, createdAt: found.lastLoginAt });
    osAddLog_(db, found.userId, 'login', found.userId, '');
    osSaveDb_(db);
    return jsonRes_(200, { token: lToken, user: osSanitizeUser_(found), totalUsers: db.users.length });
  }

  if (pathname === '/api/os/auth/me' && m === 'GET') {
    var me = osAuthUser_(db, headers);
    if (!me) return jsonRes_(401, { error: 'ログインが必要です。' });
    return jsonRes_(200, {
      user: osSanitizeUser_(me),
      installed: db.installed[me.userIdLower] || {},
      totalUsers: db.users.length
    });
  }

  if (pathname === '/api/os/auth/logout' && m === 'POST') {
    var outTok = osGetBearerToken_(headers);
    if (outTok) {
      var outHash = osSha256Hex_(outTok);
      db.sessions = db.sessions.filter(function (s) { return s.tokenHash !== outHash; });
      osSaveDb_(db);
    }
    return jsonRes_(200, { ok: true });
  }

  if (pathname === '/api/os/workspace' && m === 'PATCH') {
    var wsUser = osAuthUser_(db, headers);
    if (!wsUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var wb = parseJsonBody_(body);
    if (wb.preferredMode === 'desktop' || wb.preferredMode === 'mobile') {
      wsUser.preferredMode = wb.preferredMode;
    }
    if (wb.workspaceJson && typeof wb.workspaceJson === 'object') {
      wsUser.workspaceJson = wb.workspaceJson;
    }
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, user: osSanitizeUser_(wsUser) });
  }

  if (pathname === '/api/os/short' && m === 'POST') {
    var sb = parseJsonBody_(body);
    var targetUrl = String(sb.targetUrl || '').trim();
    if (!osIsSafeHttpUrl_(targetUrl) || targetUrl.length > 2000) {
      return jsonRes_(400, { error: '有効な http:// または https:// URLを入力してください。' });
    }
    var sUser = osAuthUser_(db, headers);
    var code = osRandomId_('', 3);
    var sRec = { code: code, targetUrl: targetUrl, authorId: sUser ? sUser.userId : 'guest', clicks: 0, createdAt: new Date().toISOString() };
    db.shorts.unshift(sRec);
    osSaveDb_(db);
    return jsonRes_(201, { ok: true, short: sRec });
  }

  if (pathname === '/api/os/shorts' && m === 'GET') {
    var slUser = osAuthUser_(db, headers);
    if (!slUser) return jsonRes_(200, { shorts: [] });
    var mine = db.shorts.filter(function (s) { return s.authorId === slUser.userId; }).slice(0, 50);
    return jsonRes_(200, { shorts: mine });
  }

  if (pathname === '/api/os/link/me' && m === 'GET') {
    var lmUser = osAuthUser_(db, headers);
    if (!lmUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var page = null;
    for (var pi = 0; pi < db.links.length; pi++) {
      if (db.links[pi].authorIdLower === lmUser.userIdLower) { page = db.links[pi]; break; }
    }
    return jsonRes_(200, { page: page });
  }

  if (pathname === '/api/os/link/me' && m === 'PUT') {
    var luUser = osAuthUser_(db, headers);
    if (!luUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var lpb = parseJsonBody_(body);
    var slug = String(lpb.slug || luUser.userIdLower).toLowerCase().replace(/[^a-z0-9_\-]/g, '');
    if (slug.length < 2 || slug.length > 32) return jsonRes_(400, { error: 'スラッグは2〜32文字の半角英数字・_・-で指定してください。' });
    for (var ci = 0; ci < db.links.length; ci++) {
      if (db.links[ci].slug === slug && db.links[ci].authorIdLower !== luUser.userIdLower) {
        return jsonRes_(409, { error: 'このURLスラッグは既に使われています。' });
      }
    }
    var rawItems = Array.isArray(lpb.items) ? lpb.items.slice(0, 20) : [];
    var items = [];
    for (var rii = 0; rii < rawItems.length; rii++) {
      var it = rawItems[rii];
      if (it && String(it.label || '').trim() && osIsSafeHttpUrl_(it.url)) {
        items.push({ label: String(it.label).trim().slice(0, 60), url: String(it.url).trim().slice(0, 500) });
      }
    }
    var accent = /^#[0-9a-fA-F]{6}$/.test(String(lpb.accent || '')) ? String(lpb.accent) : '#dc2626';
    var pageObj = null;
    for (var exi = 0; exi < db.links.length; exi++) {
      if (db.links[exi].authorIdLower === luUser.userIdLower) { pageObj = db.links[exi]; break; }
    }
    if (pageObj) {
      pageObj.slug = slug;
      pageObj.title = String(lpb.title || luUser.username).trim().slice(0, 60);
      pageObj.bio = String(lpb.bio || '').trim().slice(0, 300);
      pageObj.accent = accent;
      pageObj.items = items;
      pageObj.updatedAt = new Date().toISOString();
    } else {
      pageObj = {
        slug: slug,
        authorIdLower: luUser.userIdLower,
        title: String(lpb.title || luUser.username).trim().slice(0, 60),
        bio: String(lpb.bio || '').trim().slice(0, 300),
        accent: accent,
        items: items,
        updatedAt: new Date().toISOString()
      };
      db.links.push(pageObj);
    }
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, page: pageObj });
  }

  if (pathname === '/api/os/apps' && m === 'GET') {
    var apUser = osAuthUser_(db, headers);
    var includeAll = (q.all === '1') && apUser && osCanViewMod_(apUser.role);
    var sort = String(q.sort || 'new');
    var kw = String(q.q || '').trim().toLowerCase();
    var apps = db.apps.filter(function (a) {
      if (!includeAll && a.reviewStatus !== 'approved') return false;
      if (kw && String(a.name || '').toLowerCase().indexOf(kw) < 0 && String(a.description || '').toLowerCase().indexOf(kw) < 0) return false;
      return true;
    }).map(function (a) {
      var inst = (apUser && db.installed[apUser.userIdLower] && db.installed[apUser.userIdLower][a.id]) || null;
      return {
        id: a.id, name: a.name, description: a.description, authorId: a.authorId, authorName: a.authorName,
        category: a.category, version: a.version, icon: a.icon, code: a.code, isAdult: Boolean(a.isAdult),
        reviewStatus: a.reviewStatus, reviewNote: a.reviewNote, downloads: Number(a.downloads || 0),
        createdAt: a.createdAt, updatedAt: a.updatedAt,
        installedVersion: inst ? inst.version : null
      };
    });
    apps.sort(function (a, b) {
      if (sort === 'popular') return (b.downloads || 0) - (a.downloads || 0);
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    return jsonRes_(200, { apps: apps });
  }

  if (pathname === '/api/os/apps/publish' && m === 'POST') {
    var pbUser = osAuthUser_(db, headers);
    if (!pbUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var pb = parseJsonBody_(body);
    var name = String(pb.name || '').trim().slice(0, 40);
    var code = String(pb.code || '').slice(0, 80000);
    if (name.length < 2) return jsonRes_(400, { error: 'アプリ名は2文字以上で入力してください。' });
    if (/(coinhive|cryptonight|webminer|new\s+WebSocket\s*\(|socket\.io|discord(?:app)?\.com\/api\/webhooks)/i.test(code)) {
      return jsonRes_(400, { error: '規約違反または危険なコードが含まれているため公開できません。' });
    }
    var appRec = null;
    if (pb.id) {
      for (var fi = 0; fi < db.apps.length; fi++) {
        if (db.apps[fi].id === pb.id && db.apps[fi].authorId.toLowerCase() === pbUser.userIdLower) {
          appRec = db.apps[fi];
          break;
        }
      }
    }
    var nowIsoP = new Date().toISOString();
    if (appRec) {
      appRec.name = name;
      appRec.description = String(pb.description || '').slice(0, 500);
      appRec.category = String(pb.category || 'ツール');
      appRec.version = String(pb.version || '1.0.0');
      appRec.icon = String(pb.icon || '');
      appRec.code = code;
      appRec.isAdult = Boolean(pb.isAdult);
      appRec.updatedAt = nowIsoP;
    } else {
      appRec = {
        id: osRandomId_('app-', 5),
        name: name,
        description: String(pb.description || '').slice(0, 500),
        authorId: pbUser.userId,
        authorName: pbUser.username,
        category: String(pb.category || 'ツール'),
        version: String(pb.version || '1.0.0'),
        icon: String(pb.icon || ''),
        code: code,
        isAdult: Boolean(pb.isAdult),
        reviewStatus: 'approved',
        reviewNote: '自動安全審査を通過しました',
        downloads: 0,
        createdAt: nowIsoP,
        updatedAt: nowIsoP
      };
      db.apps.push(appRec);
    }
    osAddLog_(db, pbUser.userId, 'app_publish', appRec.id, appRec.name);
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, id: appRec.id, app: appRec });
  }

  var mAppInst = pathname.match(/^\/api\/os\/apps\/([^\/]+)\/install$/);
  if (mAppInst) {
    var iUser = osAuthUser_(db, headers);
    if (!iUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var targetId = decodeURIComponent(mAppInst[1]);
    if (!db.installed[iUser.userIdLower]) db.installed[iUser.userIdLower] = {};
    if (m === 'DELETE') {
      delete db.installed[iUser.userIdLower][targetId];
      osSaveDb_(db);
      return jsonRes_(200, { ok: true });
    }
    if (m === 'POST') {
      var foundApp = null;
      for (var k = 0; k < db.apps.length; k++) {
        if (db.apps[k].id === targetId && db.apps[k].reviewStatus === 'approved') { foundApp = db.apps[k]; break; }
      }
      if (!foundApp) return jsonRes_(404, { error: 'アプリが見つかりません。' });
      var already = Boolean(db.installed[iUser.userIdLower][targetId]);
      db.installed[iUser.userIdLower][targetId] = { version: foundApp.version, installedAt: new Date().toISOString() };
      if (!already) foundApp.downloads = (Number(foundApp.downloads) || 0) + 1;
      osSaveDb_(db);
      return jsonRes_(200, { ok: true, version: foundApp.version });
    }
  }

  var mAppDel = pathname.match(/^\/api\/os\/apps\/([^\/]+)$/);
  if (mAppDel && m === 'DELETE') {
    var dUser = osAuthUser_(db, headers);
    if (!dUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var delId = decodeURIComponent(mAppDel[1]);
    var delIdx = -1;
    for (var di2 = 0; di2 < db.apps.length; di2++) {
      if (db.apps[di2].id === delId) { delIdx = di2; break; }
    }
    if (delIdx < 0) return jsonRes_(404, { error: 'アプリが見つかりません。' });
    var delApp = db.apps[delIdx];
    if (delApp.authorId.toLowerCase() !== dUser.userIdLower && !osCanDeleteApps_(dUser.role)) {
      return jsonRes_(403, { error: 'アプリ削除権限がありません。' });
    }
    db.apps.splice(delIdx, 1);
    osAddLog_(db, dUser.userId, 'app_delete', delId, delApp.name);
    osSaveDb_(db);
    return jsonRes_(200, { ok: true });
  }

  if (pathname === '/api/os/drafts') {
    var drUser = osAuthUser_(db, headers);
    if (!drUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    if (m === 'GET') {
      return jsonRes_(200, { drafts: db.drafts.filter(function (d) { return d.authorIdLower === drUser.userIdLower; }) });
    }
    if (m === 'POST') {
      var drb = parseJsonBody_(body);
      var drId = String(drb.id || osRandomId_('dr-', 5));
      var drRec = {
        id: drId,
        authorIdLower: drUser.userIdLower,
        name: String(drb.name || '無題アプリ').slice(0, 40),
        description: String(drb.description || '').slice(0, 500),
        category: String(drb.category || 'ツール'),
        version: String(drb.version || '1.0.0'),
        icon: String(drb.icon || ''),
        code: String(drb.code || '').slice(0, 60000),
        isAdult: Boolean(drb.isAdult),
        updatedAt: new Date().toISOString()
      };
      var replaced = false;
      for (var drI = 0; drI < db.drafts.length; drI++) {
        if (db.drafts[drI].id === drId && db.drafts[drI].authorIdLower === drUser.userIdLower) {
          db.drafts[drI] = drRec;
          replaced = true;
          break;
        }
      }
      if (!replaced) db.drafts.push(drRec);
      osSaveDb_(db);
      return jsonRes_(200, { ok: true, draft: drRec });
    }
  }

  var mDraftDel = pathname.match(/^\/api\/os\/drafts\/([^\/]+)$/);
  if (mDraftDel && m === 'DELETE') {
    var ddUser = osAuthUser_(db, headers);
    if (!ddUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var ddId = decodeURIComponent(mDraftDel[1]);
    db.drafts = db.drafts.filter(function (d) { return !(d.id === ddId && d.authorIdLower === ddUser.userIdLower); });
    osSaveDb_(db);
    return jsonRes_(200, { ok: true });
  }

  if (pathname === '/api/os/reports' && m === 'POST') {
    var rpUser = osAuthUser_(db, headers);
    if (!rpUser) return jsonRes_(401, { error: 'ログインが必要です。' });
    var rpb = parseJsonBody_(body);
    var rep = {
      id: osRandomId_('rep-', 5),
      reporterId: rpUser.userId,
      reporterName: rpUser.username,
      targetType: String(rpb.targetType || 'other'),
      targetId: String(rpb.targetId || '').slice(0, 80),
      reason: String(rpb.reason || '').trim().slice(0, 600),
      status: 'open',
      resolutionNote: '',
      resolvedBy: '',
      createdAt: new Date().toISOString(),
      resolvedAt: ''
    };
    db.reports.unshift(rep);
    osAddLog_(db, rpUser.userId, 'report_submit', rep.targetType + ':' + rep.targetId, rep.reason.slice(0, 80));
    osSaveDb_(db);
    return jsonRes_(201, { ok: true, report: rep });
  }

  if (pathname === '/api/os/mod/reports' && m === 'GET') {
    var mrUser = osAuthUser_(db, headers);
    if (!mrUser || !osCanViewMod_(mrUser.role)) return jsonRes_(403, { error: '権限がありません。' });
    return jsonRes_(200, { reports: db.reports });
  }

  var mModRep = pathname.match(/^\/api\/os\/mod\/reports\/([^\/]+)$/);
  if (mModRep && m === 'PATCH') {
    var mru = osAuthUser_(db, headers);
    if (!mru || !osCanViewMod_(mru.role)) return jsonRes_(403, { error: '権限がありません。' });
    var rid = decodeURIComponent(mModRep[1]);
    var mrBody = parseJsonBody_(body);
    var targetRep = null;
    for (var rr = 0; rr < db.reports.length; rr++) {
      if (db.reports[rr].id === rid) { targetRep = db.reports[rr]; break; }
    }
    if (!targetRep) return jsonRes_(404, { error: '報告が見つかりません。' });
    if (mrBody.status === 'open' || mrBody.status === 'resolved' || mrBody.status === 'dismissed') targetRep.status = mrBody.status;
    targetRep.resolutionNote = String(mrBody.resolutionNote || '').trim().slice(0, 400);
    targetRep.resolvedBy = mru.userId;
    targetRep.resolvedAt = new Date().toISOString();
    osAddLog_(db, mru.userId, 'report_update', targetRep.id, targetRep.status);
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, report: targetRep });
  }

  if (pathname === '/api/os/mod/logs' && m === 'GET') {
    var lgUser = osAuthUser_(db, headers);
    if (!lgUser || !osCanViewMod_(lgUser.role)) return jsonRes_(403, { error: '権限がありません。' });
    return jsonRes_(200, { logs: db.logs.slice().reverse().slice(0, 200) });
  }

  if (pathname === '/api/os/owner/users' && m === 'GET') {
    var ouUser = osAuthUser_(db, headers);
    if (!ouUser || !osCanManageUsers_(ouUser.role)) return jsonRes_(403, { error: 'ユーザー管理はオーナー専用です。' });
    return jsonRes_(200, { users: db.users.map(osSanitizeUser_) });
  }

  var mOwnerForce = pathname.match(/^\/api\/os\/owner\/users\/([^\/]+)\/force-logout$/);
  if (mOwnerForce && m === 'POST') {
    var ofUser = osAuthUser_(db, headers);
    if (!ofUser || !osCanManageUsers_(ofUser.role)) return jsonRes_(403, { error: 'ユーザー管理はオーナー専用です。' });
    var ftLower = decodeURIComponent(mOwnerForce[1]).toLowerCase();
    var before = db.sessions.length;
    db.sessions = db.sessions.filter(function (s) { return s.userIdLower !== ftLower; });
    var revoked = before - db.sessions.length;
    osAddLog_(db, ofUser.userId, 'force_logout', ftLower, revoked + 'セッション失効');
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, revoked: revoked });
  }

  var mOwnerUser = pathname.match(/^\/api\/os\/owner\/users\/([^\/]+)$/);
  if (mOwnerUser && m === 'PATCH') {
    var omu = osAuthUser_(db, headers);
    if (!omu || !osCanManageUsers_(omu.role)) return jsonRes_(403, { error: 'ユーザー管理はオーナー専用です。' });
    var tLower = decodeURIComponent(mOwnerUser[1]).toLowerCase();
    if (tLower === OS_OWNER_ID_LOWER) return jsonRes_(400, { error: 'オーナー自身の権限・停止状態は変更できません。' });
    var tUser = null;
    for (var ti = 0; ti < db.users.length; ti++) {
      if (db.users[ti].userIdLower === tLower) { tUser = db.users[ti]; break; }
    }
    if (!tUser) return jsonRes_(404, { error: 'ユーザーが見つかりません。' });
    var ob = parseJsonBody_(body);
    if (ob.role === 'admin' || ob.role === 'moderator' || ob.role === 'user') tUser.role = ob.role;
    if (typeof ob.banned === 'boolean') {
      tUser.banned = ob.banned;
      tUser.banReason = String(ob.banReason || '').trim().slice(0, 200);
      if (tUser.banned) db.sessions = db.sessions.filter(function (s) { return s.userIdLower !== tLower; });
    }
    if (typeof ob.suspendedHours === 'number') {
      if (ob.suspendedHours <= 0) {
        tUser.suspendedUntil = '';
      } else {
        tUser.suspendedUntil = new Date(new Date().getTime() + Math.min(ob.suspendedHours, 24 * 365) * 3600000).toISOString();
        db.sessions = db.sessions.filter(function (s) { return s.userIdLower !== tLower; });
      }
    }
    if (ob.addWarning === true) tUser.warningCount = (Number(tUser.warningCount) || 0) + 1;
    osAddLog_(db, omu.userId, 'owner_update_user', tUser.userId, '');
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, user: osSanitizeUser_(tUser) });
  }

  var mOwnerApp = pathname.match(/^\/api\/os\/owner\/apps\/([^\/]+)$/);
  if (mOwnerApp && m === 'PATCH') {
    var oaUser = osAuthUser_(db, headers);
    if (!oaUser || !osCanDeleteApps_(oaUser.role)) return jsonRes_(403, { error: '権限がありません。' });
    var oaId = decodeURIComponent(mOwnerApp[1]);
    var oab = parseJsonBody_(body);
    var targetApp = null;
    for (var oai = 0; oai < db.apps.length; oai++) {
      if (db.apps[oai].id === oaId) { targetApp = db.apps[oai]; break; }
    }
    if (!targetApp) return jsonRes_(404, { error: 'アプリが見つかりません。' });
    if (oab.reviewStatus !== 'approved' && oab.reviewStatus !== 'hidden' && oab.reviewStatus !== 'rejected') {
      return jsonRes_(400, { error: '無効なステータスです。' });
    }
    targetApp.reviewStatus = oab.reviewStatus;
    if (typeof oab.reviewNote === 'string') targetApp.reviewNote = oab.reviewNote.trim().slice(0, 300);
    targetApp.updatedAt = new Date().toISOString();
    osAddLog_(db, oaUser.userId, 'app_review', oaId, targetApp.reviewStatus);
    osSaveDb_(db);
    return jsonRes_(200, { ok: true, app: targetApp });
  }

  if (pathname === '/api/os/owner/settings') {
    var osUser = osAuthUser_(db, headers);
    if (m === 'GET') {
      if (!osUser || !osCanDeleteApps_(osUser.role)) return jsonRes_(403, { error: '権限がありません。' });
      return jsonRes_(200, { settings: db.settings });
    }
    if (m === 'PATCH') {
      if (!osUser || !osCanManageUsers_(osUser.role)) return jsonRes_(403, { error: 'システム設定の変更はオーナー専用です。' });
      var osb = parseJsonBody_(body);
      if (typeof osb.maintenanceMode === 'boolean') db.settings.maintenanceMode = osb.maintenanceMode;
      if (typeof osb.maintenanceMessage === 'string') db.settings.maintenanceMessage = osb.maintenanceMessage.trim().slice(0, 200) || osDefaultSettings_().maintenanceMessage;
      if (typeof osb.inviteOnly === 'boolean') db.settings.inviteOnly = osb.inviteOnly;
      if (Array.isArray(osb.disabledApps)) db.settings.disabledApps = osb.disabledApps.slice(0, 50);
      osAddLog_(db, osUser.userId, 'settings_update', 'system', '');
      osSaveDb_(db);
      return jsonRes_(200, { ok: true, settings: db.settings });
    }
  }

  if (pathname === '/api/os/owner/invites') {
    var ivUser = osAuthUser_(db, headers);
    if (!ivUser || !osCanManageUsers_(ivUser.role)) return jsonRes_(403, { error: '招待コード管理はオーナー専用です。' });
    if (m === 'GET') return jsonRes_(200, { invites: db.invites });
    if (m === 'POST') {
      var ivb = parseJsonBody_(body);
      var maxUses = Number(ivb.maxUses);
      if (!isFinite(maxUses) || maxUses < 0) maxUses = 1;
      maxUses = Math.min(Math.floor(maxUses), 1000);
      var inv = {
        code: 'KAITO-' + osRandomId_('', 4).toUpperCase(),
        createdBy: ivUser.userId,
        createdAt: new Date().toISOString(),
        maxUses: maxUses,
        usedCount: 0,
        active: true,
        note: String(ivb.note || '').trim().slice(0, 80)
      };
      db.invites.unshift(inv);
      osAddLog_(db, ivUser.userId, 'invite_create', inv.code, inv.note);
      osSaveDb_(db);
      return jsonRes_(201, { ok: true, invite: inv });
    }
  }

  var mInvDel = pathname.match(/^\/api\/os\/owner\/invites\/([^\/]+)$/);
  if (mInvDel && m === 'DELETE') {
    var idUser = osAuthUser_(db, headers);
    if (!idUser || !osCanManageUsers_(idUser.role)) return jsonRes_(403, { error: '招待コード無効化はオーナー専用です。' });
    var invCode = decodeURIComponent(mInvDel[1]).trim().toUpperCase();
    for (var ivi = 0; ivi < db.invites.length; ivi++) {
      if (db.invites[ivi].code.toUpperCase() === invCode) {
        db.invites[ivi].active = false;
        osSaveDb_(db);
        return jsonRes_(200, { ok: true, invite: db.invites[ivi] });
      }
    }
    return jsonRes_(404, { error: '招待コードが見つかりません。' });
  }

  return jsonRes_(501, { ok: false, error: 'この機能はGAS版では非対応です' });
}

/* ---------- Bilibili Read-Only Browse / Metadata / Images ---------- */

function biliFetchJson_(url, referer) {
  var resp = UrlFetchApp.fetch(url, {
    method: 'get',
    muteHttpExceptions: true,
    headers: {
      'User-Agent': NICO_UA,
      'Referer': referer || 'https://www.bilibili.com/',
      'Accept': 'application/json, text/plain, */*'
    }
  });
  return JSON.parse(resp.getContentText() || '{}');
}

function biliNormalizePic_(pic) {
  var raw = String(pic || '');
  if (!raw) return '';
  if (raw.indexOf('//') === 0) raw = 'https:' + raw;
  return '/api/bili/image?url=' + encodeURIComponent(raw);
}

function biliMapArchive_(item) {
  var durSec = Number(item.duration || 0) || 0;
  return {
    bvid: String(item.bvid || ''),
    aid: Number(item.aid || 0),
    cid: item.cid ? Number(item.cid) : undefined,
    title: stripHtmlTags_(item.title || ''),
    pic: biliNormalizePic_(item.pic || ''),
    desc: stripHtmlTags_(item.desc || ''),
    duration: durSec,
    durationText: formatSecToDuration_(durSec),
    pubdate: Number(item.pubdate || item.ctime || 0),
    tname: String(item.tname || item.tname_v2 || ''),
    owner: {
      mid: Number((item.owner && item.owner.mid) || 0),
      name: String((item.owner && item.owner.name) || ''),
      face: biliNormalizePic_((item.owner && item.owner.face) || '')
    },
    stat: {
      view: Number((item.stat && item.stat.view) || 0),
      danmaku: Number((item.stat && item.stat.danmaku) || 0),
      like: Number((item.stat && item.stat.like) || 0),
      favorite: Number((item.stat && item.stat.favorite) || 0)
    }
  };
}

function biliMapSearch_(item) {
  var durParts = String(item.duration || '0:0').split(':');
  var sec = 0;
  for (var i = 0; i < durParts.length; i++) sec = sec * 60 + (parseInt(durParts[i], 10) || 0);
  return {
    bvid: String(item.bvid || ''),
    aid: Number(item.aid || 0),
    title: stripHtmlTags_(item.title || ''),
    pic: biliNormalizePic_(item.pic || ''),
    desc: stripHtmlTags_(item.description || ''),
    duration: sec,
    durationText: formatSecToDuration_(sec),
    pubdate: Number(item.pubdate || item.senddate || 0),
    tname: String(item.typename || ''),
    owner: {
      mid: Number(item.mid || 0),
      name: String(item.author || ''),
      face: biliNormalizePic_(item.upic || '')
    },
    stat: {
      view: Number(item.play || 0),
      danmaku: Number(item.video_review || item.danmaku || 0),
      like: Number(item.like || 0),
      favorite: Number(item.favorites || 0)
    }
  };
}

function handleBiliApi_(pathname, method, query, reqHeaders, body) {
  if (pathname === '/api/bili/health') {
    return jsonRes_(200, { ok: true, ytdlpAvailable: false, ffmpegAvailable: false, defaultEngine: 'pure-hls' });
  }
  if (pathname === '/api/bili/hotwords') {
    try {
      var hw = biliFetchJson_('https://s.search.bilibili.com/main/hotword');
      var list = Array.isArray(hw.list) ? hw.list.slice(0, 10).map(function (x) {
        return { keyword: String(x.keyword || x.show_name || ''), showName: String(x.show_name || x.keyword || '') };
      }) : [];
      return jsonRes_(200, { list: list });
    } catch (e) { return jsonRes_(200, { list: [] }); }
  }
  if (pathname === '/api/bili/popular') {
    var pn = Math.min(20, Math.max(1, parseInt(query.pn || '1', 10) || 1));
    var ps = Math.min(40, Math.max(1, parseInt(query.ps || '20', 10) || 20));
    var pj = biliFetchJson_('https://api.bilibili.com/x/web-interface/popular?pn=' + pn + '&ps=' + ps);
    var pList = (pj.data && Array.isArray(pj.data.list)) ? pj.data.list.map(biliMapArchive_) : [];
    return jsonRes_(200, { list: pList, noMore: Boolean(pj.data && pj.data.no_more) });
  }
  if (pathname === '/api/bili/ranking') {
    var rid = parseInt(query.rid || '0', 10) || 0;
    var rj = biliFetchJson_('https://api.bilibili.com/x/web-interface/ranking/v2?rid=' + rid + '&type=all');
    var rList = (rj.data && Array.isArray(rj.data.list)) ? rj.data.list.slice(0, 40).map(biliMapArchive_) : [];
    return jsonRes_(200, { list: rList, rid: rid });
  }
  if (pathname === '/api/bili/search') {
    var kw = String(query.keyword || '').trim().slice(0, 100);
    if (!kw) return jsonRes_(400, { error: '検索キーワードを入力してください。' });
    var sp = Math.min(50, Math.max(1, parseInt(query.page || '1', 10) || 1));
    var order = String(query.order || 'totalrank');
    var dur = parseInt(query.duration || '0', 10) || 0;
    var sj = biliFetchJson_(
      'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + encodeURIComponent(kw) +
      '&page=' + sp + '&order=' + encodeURIComponent(order) + '&duration=' + dur,
      'https://search.bilibili.com/'
    );
    var rawR = (sj.data && Array.isArray(sj.data.result)) ? sj.data.result : [];
    var results = rawR.filter(function (x) { return x && x.bvid; }).map(biliMapSearch_);
    return jsonRes_(200, {
      keyword: kw,
      page: Number((sj.data && sj.data.page) || sp),
      pageSize: Number((sj.data && sj.data.pagesize) || 20),
      numResults: Number((sj.data && sj.data.numResults) || results.length),
      numPages: Math.min(50, Number((sj.data && sj.data.numPages) || 1)),
      results: results
    });
  }
  var mBiliVid = pathname.match(/^\/api\/bili\/video\/([^\/]+)$/);
  if (mBiliVid) {
    var vid = decodeURIComponent(mBiliVid[1]);
    var qParam = /^av\d+$/i.test(vid) ? ('aid=' + vid.slice(2)) : ('bvid=' + encodeURIComponent(vid));
    var vj = biliFetchJson_('https://api.bilibili.com/x/web-interface/view?' + qParam);
    if (!vj || vj.code !== 0 || !vj.data) return jsonRes_(404, { error: '動画情報が見つかりませんでした。' });
    var d = vj.data;
    var pages = Array.isArray(d.pages) ? d.pages.map(function (p) {
      return { cid: Number(p.cid), page: Number(p.page), part: String(p.part || ('P' + p.page)), duration: Number(p.duration || 0) };
    }) : [{ cid: Number(d.cid), page: 1, part: 'P1', duration: Number(d.duration || 0) }];
    var rel = [];
    try {
      var relJ = biliFetchJson_('https://api.bilibili.com/x/web-interface/archive/related?' + qParam);
      if (Array.isArray(relJ.data)) rel = relJ.data.slice(0, 20).map(biliMapArchive_);
    } catch (e) {}
    return jsonRes_(200, {
      bvid: String(d.bvid || vid), aid: Number(d.aid || 0), cid: Number(d.cid || (pages[0] && pages[0].cid) || 0),
      title: stripHtmlTags_(d.title || ''), pic: biliNormalizePic_(d.pic || ''), desc: String(d.desc || ''),
      duration: Number(d.duration || 0), durationText: formatSecToDuration_(Number(d.duration || 0)),
      pubdate: Number(d.pubdate || d.ctime || 0), tname: String(d.tname || ''), copyright: Number(d.copyright || 1),
      owner: { mid: Number((d.owner && d.owner.mid) || 0), name: String((d.owner && d.owner.name) || ''), face: biliNormalizePic_((d.owner && d.owner.face) || '') },
      stat: {
        view: Number((d.stat && d.stat.view) || 0), danmaku: Number((d.stat && d.stat.danmaku) || 0),
        reply: Number((d.stat && d.stat.reply) || 0), favorite: Number((d.stat && d.stat.favorite) || 0),
        coin: Number((d.stat && d.stat.coin) || 0), share: Number((d.stat && d.stat.share) || 0),
        like: Number((d.stat && d.stat.like) || 0)
      },
      pages: pages, tags: [], related: rel
    });
  }
  if (pathname === '/api/bili/replies') {
    var aid = String(query.aid || '');
    if (!/^\d+$/.test(aid)) return jsonRes_(400, { error: 'Invalid aid' });
    var sortR = query.sort === '0' ? '0' : '2';
    var pnR = Math.min(20, Math.max(1, parseInt(query.pn || '1', 10) || 1));
    var repJ = biliFetchJson_('https://api.bilibili.com/x/v2/reply?type=1&oid=' + aid + '&sort=' + sortR + '&ps=20&pn=' + pnR);
    var rRaw = (repJ.data && Array.isArray(repJ.data.replies)) ? repJ.data.replies : [];
    var rOut = rRaw.map(function (r) {
      return {
        rpid: Number(r.rpid || 0),
        member: {
          mid: Number((r.member && r.member.mid) || 0),
          uname: String((r.member && r.member.uname) || ''),
          avatar: biliNormalizePic_((r.member && r.member.avatar) || ''),
          level: Number((r.member && r.member.level_info && r.member.level_info.current_level) || 0)
        },
        message: String((r.content && r.content.message) || ''),
        like: Number(r.like || 0), ctime: Number(r.ctime || 0), rcount: Number(r.rcount || 0), replies: []
      };
    });
    return jsonRes_(200, { total: Number((repJ.data && repJ.data.page && repJ.data.page.count) || rOut.length), page: pnR, list: rOut });
  }
  if (pathname === '/api/bili/danmaku') {
    var cid = String(query.cid || '').trim();
    if (!/^\d+$/.test(cid)) return jsonRes_(400, { error: 'Invalid cid' });
    try {
      var dmResp = UrlFetchApp.fetch('https://api.bilibili.com/x/v1/dm/list.so?oid=' + cid, {
        muteHttpExceptions: true,
        headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.bilibili.com/' }
      });
      var dmXml = dmResp.getResponseCode() === 200 ? dmResp.getContentText('UTF-8') : '';
      var dmItems = [];
      if (dmXml && dmXml.indexOf('<d ') >= 0) {
        var re = /<d p="([^"]+)">([^<]*)<\/d>/g;
        var mDm;
        while ((mDm = re.exec(dmXml)) !== null && dmItems.length < 1500) {
          var attrs = mDm[1].split(',');
          var t = parseFloat(attrs[0]);
          var rawMode = parseInt(attrs[1], 10);
          var dmText = osDecodeHtmlEntities_(mDm[2]).trim();
          if (!dmText || isNaN(t)) continue;
          var colorInt = parseInt(attrs[3], 10);
          var hex = isNaN(colorInt) ? '#ffffff' : ('#' + ('000000' + (colorInt & 0xffffff).toString(16)).slice(-6));
          dmItems.push({
            id: attrs[7] || String(dmItems.length),
            time: t,
            mode: rawMode === 4 ? 4 : (rawMode === 5 ? 5 : 1),
            size: parseInt(attrs[2], 10) || 25,
            color: hex,
            timestamp: parseInt(attrs[4], 10) || 0,
            text: dmText
          });
        }
        dmItems.sort(function (a, b) { return a.time - b.time; });
      }
      return jsonRes_(200, { list: dmItems });
    } catch (e) {
      return jsonRes_(200, { list: [] });
    }
  }
  if (pathname === '/api/bili/image') {
    return handleThumb_(String(query.url || ''), false);
  }
  if (pathname === '/api/bili/images/base64' && String(method || '').toUpperCase() === 'POST') {
    var bb = parseJsonBody_(body);
    var rawItems = Array.isArray(bb.items) ? bb.items.slice(0, 12) : [];
    var map = {};
    for (var bi = 0; bi < rawItems.length; bi++) {
      var key = (typeof rawItems[bi] === 'string') ? rawItems[bi] : String((rawItems[bi] && rawItems[bi].url) || '');
      if (!key) continue;
      var rawU = key;
      var qm = key.match(/[?&]url=([^&]+)/);
      if (qm) { try { rawU = decodeURIComponent(qm[1]); } catch (e) {} }
      try {
        var tRes = handleThumb_(rawU, true);
        if (tRes && tRes.status === 200 && tRes.body) {
          var parsedT = JSON.parse(tRes.body);
          if (parsedT.dataUrl) map[key] = parsedT.dataUrl;
        }
      } catch (e) {}
    }
    return jsonRes_(200, { map: map });
  }

  /* ---- Bilibili pure-HTTP playback (fast-dash pure-hls fMP4 + mp4-fallback) ---- */
  if (pathname === '/api/bili/ytdlp/formats') {
    var fmtIdInfo = biliParseVideoId_(String(query.id || ''));
    if (!fmtIdInfo) return jsonRes_(400, { error: '無効な動画IDです（BV番号 / av番号 / bilibili動画URL）。' });
    var fmtPage = Math.min(500, Math.max(1, parseInt(String(query.p || '1'), 10) || 1));
    var fmtExt = biliFastDashExtract_(fmtIdInfo, fmtPage, 0);
    if (!fmtExt) return jsonRes_(404, { error: 'フォーマット情報を取得できませんでした。' });
    return jsonRes_(200, {
      id: fmtIdInfo.value,
      page: fmtPage,
      title: fmtExt.title,
      duration: fmtExt.duration,
      uploader: fmtExt.uploader,
      thumbnail: fmtExt.thumbnail,
      extractor: 'fast-dash',
      videoQualities: fmtExt.videoQualities,
      audioQualities: fmtExt.audioQualities,
      formats: fmtExt.cleanFormats,
      ytdlpCommand: fmtExt.ytdlpCommand
    });
  }

  if (pathname === '/api/bili/hls/start' && String(method || '').toUpperCase() === 'POST') {
    return biliHandleHlsStart_(body);
  }

  var mBiliStatus = pathname.match(/^\/api\/bili\/hls\/status\/([^\/]+)$/);
  if (mBiliStatus) {
    return biliHandleHlsStatus_(decodeURIComponent(mBiliStatus[1]));
  }

  var mBiliDlJob = pathname.match(/^\/api\/bili\/hls\/download\/([^\/]+)$/);
  if (mBiliDlJob) {
    return biliHandleHlsDownload_(decodeURIComponent(mBiliDlJob[1]), query);
  }

  var mBiliDlMedia = pathname.match(/^\/api\/bili\/hls\/download-media\/([^\/]+)$/);
  if (mBiliDlMedia) {
    return biliHandleHlsDownloadMedia_(decodeURIComponent(mBiliDlMedia[1]), query);
  }

  var mBiliProg = pathname.match(/^\/api\/bili\/download\/progressive\/([^\/]+)$/);
  if (mBiliProg) {
    return biliHandleProgressiveDownload_(decodeURIComponent(mBiliProg[1]), query);
  }

  var mBiliFile = pathname.match(/^\/api\/bili\/hls\/([^\/]+)\/([^\/]+)$/);
  if (mBiliFile) {
    return biliHandleHlsFile_(decodeURIComponent(mBiliFile[1]), decodeURIComponent(mBiliFile[2]), reqHeaders);
  }

  return jsonRes_(501, { ok: false, error: 'このbilibili機能はGAS版では非対応です（ffmpeg変換等）' });
}

/* ---------- Bilibili Pure-HTTP Helpers (no ffmpeg / yt-dlp) ---------- */

var BILI_MEDIA_HOST_SUFFIXES_ = [
  '.bilivideo.com', '.bilivideo.cn', '.bilivideo.net', '.akamaized.net',
  '.hdslb.com', '.biliapi.net', '.biliimg.com', '.mirroraliov.com',
  '.bilicdn1.com', '.bilicdn2.com', '.bilicdn3.com', '.bilicdn4.com'
];

var BILI_MAX_BYTES_ = 8 * 1024 * 1024;
var BILI_JOB_TTL_SEC_ = 1200;
var BILI_MEM_JOBS_ = {};

function biliValidateMediaUrl_(raw) {
  try {
    var parts = parseUrlParts_(String(raw || ''));
    if (!parts || parts.protocol !== 'https:') return null;
    validatePublicUrl_(raw);
    var host = parts.host.toLowerCase();
    for (var i = 0; i < BILI_MEDIA_HOST_SUFFIXES_.length; i++) {
      var sfx = BILI_MEDIA_HOST_SUFFIXES_[i];
      if (host === sfx.slice(1) || host.slice(-sfx.length) === sfx) {
        return raw;
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

function biliParseVideoId_(input) {
  var trimmed = String(input || '').trim();
  if (!trimmed) return null;
  var mbv = trimmed.match(/(BV[0-9A-Za-z]{10})/);
  if (mbv) return { type: 'bvid', value: mbv[1], url: 'https://www.bilibili.com/video/' + mbv[1] };
  var mav = trimmed.match(/\bav(\d+)\b/i);
  if (mav) return { type: 'aid', value: 'av' + mav[1], url: 'https://www.bilibili.com/video/av' + mav[1] };
  if (/^\d{4,}$/.test(trimmed)) return { type: 'aid', value: 'av' + trimmed, url: 'https://www.bilibili.com/video/av' + trimmed };
  return null;
}

function biliIsCodecHlsCompatible_(vcodec) {
  var c = String(vcodec || '').toLowerCase();
  return c.indexOf('avc1') === 0 || c.indexOf('h264') === 0;
}

function biliToCleanFormat_(f) {
  var vcodec = String(f.vcodec || 'none');
  var acodec = String(f.acodec || 'none');
  var hasVideo = vcodec !== 'none';
  var hasAudio = acodec !== 'none';
  var isM3u8 = String(f.protocol || '').indexOf('m3u8') !== -1;
  return {
    formatId: String(f.format_id || ''),
    ext: String(f.ext || ''),
    protocol: String(f.protocol || ''),
    width: typeof f.width === 'number' ? f.width : null,
    height: typeof f.height === 'number' ? f.height : null,
    fps: typeof f.fps === 'number' ? f.fps : null,
    vcodec: vcodec,
    acodec: acodec,
    tbr: typeof f.tbr === 'number' ? Math.round(f.tbr * 10) / 10 : null,
    vbr: typeof f.vbr === 'number' ? Math.round(f.vbr * 10) / 10 : null,
    abr: typeof f.abr === 'number' ? Math.round(f.abr * 10) / 10 : null,
    filesize: typeof f.filesize === 'number' ? f.filesize : null,
    formatNote: String(f.format_note || (f.height ? f.height + 'p' : '')),
    isVideoOnly: hasVideo && !hasAudio,
    isAudioOnly: !hasVideo && hasAudio,
    isMuxed: hasVideo && hasAudio,
    isHlsCompatible: hasVideo ? (biliIsCodecHlsCompatible_(vcodec) || isM3u8) : acodec.toLowerCase().indexOf('mp4a') === 0
  };
}

function biliReadU32BE_(bytes, off) {
  return (
    ((bytes[off] & 0xff) * 16777216) +
    ((bytes[off + 1] & 0xff) << 16) +
    ((bytes[off + 2] & 0xff) << 8) +
    (bytes[off + 3] & 0xff)
  );
}

function biliReadU16BE_(bytes, off) {
  return ((bytes[off] & 0xff) << 8) | (bytes[off + 1] & 0xff);
}

function biliReadAscii_(bytes, off, len) {
  var s = '';
  for (var i = 0; i < len; i++) s += String.fromCharCode(bytes[off + i] & 0xff);
  return s;
}

function biliParseSidxBox_(bytes, sidxOffset, sidxSize) {
  if (sidxOffset + sidxSize > bytes.length || sidxSize < 32) return null;
  var pos = sidxOffset + 8;
  var version = bytes[pos] & 0xff;
  pos += 4; // version + flags
  pos += 4; // reference_ID
  var timescale = biliReadU32BE_(bytes, pos);
  pos += 4;
  if (!timescale) return null;
  var firstOffset = 0;
  if (version === 0) {
    if (pos + 8 > bytes.length) return null;
    pos += 4; // earliest_presentation_time
    firstOffset = biliReadU32BE_(bytes, pos);
    pos += 4;
  } else {
    if (pos + 16 > bytes.length) return null;
    pos += 8; // earliest_presentation_time
    var hi = biliReadU32BE_(bytes, pos);
    var lo = biliReadU32BE_(bytes, pos + 4);
    firstOffset = hi * 4294967296 + lo;
    pos += 8;
  }
  if (pos + 4 > bytes.length) return null;
  pos += 2; // reserved
  var refCount = biliReadU16BE_(bytes, pos);
  pos += 2;
  if (refCount === 0 || pos + refCount * 12 > sidxOffset + sidxSize) return null;
  var dataOffset = sidxOffset + sidxSize + firstOffset;
  var segments = [];
  for (var i = 0; i < refCount; i++) {
    var ref = biliReadU32BE_(bytes, pos);
    pos += 4;
    var size = ref & 0x7fffffff;
    var subDur = biliReadU32BE_(bytes, pos);
    pos += 4;
    pos += 4; // SAP flags
    if (size <= 0) return null;
    segments.push({ offset: dataOffset, size: size, duration: subDur / timescale });
    dataOffset += size;
  }
  return segments;
}

function biliFetchFmp4Index_(url, segmentBase) {
  var probeRanges = [];
  if (segmentBase && segmentBase.index_range) {
    var mr = String(segmentBase.index_range).match(/^(\d+)-(\d+)$/);
    if (mr) {
      var endR = parseInt(mr[2], 10);
      if (endR > 0 && endR < 512 * 1024) probeRanges.push(endR);
    }
  }
  probeRanges.push(65535, 262143);
  for (var pi = 0; pi < probeRanges.length; pi++) {
    var probeEnd = probeRanges[pi];
    try {
      var resp = UrlFetchApp.fetch(url, {
        method: 'get',
        muteHttpExceptions: true,
        headers: {
          'User-Agent': NICO_UA,
          'Referer': 'https://www.bilibili.com/',
          'Range': 'bytes=0-' + probeEnd
        }
      });
      var code = resp.getResponseCode();
      if (code !== 200 && code !== 206) return null;
      var hdrs = resp.getHeaders() || {};
      var cr = String(getHeaderCaseInsensitive_(hdrs, 'content-range') || '');
      var tm = cr.match(/\/(\d+)$/);
      var totalSize = tm ? parseInt(tm[1], 10) : (parseInt(String(getHeaderCaseInsensitive_(hdrs, 'content-length') || '0'), 10) || 0);
      var bytes = resp.getContent();
      var off = 0;
      var initEnd = 0;
      var needMore = false;
      while (off + 8 <= bytes.length) {
        var boxSize = biliReadU32BE_(bytes, off);
        var boxType = biliReadAscii_(bytes, off + 4, 4);
        if (boxSize === 0 || boxSize === 1) break;
        if (boxType === 'moov') {
          if (off + boxSize > bytes.length) { needMore = true; break; }
          initEnd = off + boxSize;
        } else if (boxType === 'sidx') {
          if (off + boxSize > bytes.length) { needMore = true; break; }
          var segments = biliParseSidxBox_(bytes, off, boxSize);
          if (!segments || initEnd <= 0) return null;
          var maxDur = 1;
          for (var si = 0; si < segments.length; si++) {
            if (segments[si].duration > maxDur) maxDur = segments[si].duration;
          }
          var initBytes = bytes.slice(0, initEnd);
          return {
            totalSize: totalSize,
            initEnd: initEnd,
            targetDuration: Math.ceil(maxDur),
            segments: segments,
            initB64: initEnd <= 16384 ? Utilities.base64Encode(initBytes) : ''
          };
        } else if (boxType === 'moof' || boxType === 'mdat') {
          return null;
        }
        off += boxSize;
      }
      if (!needMore) return null;
    } catch (e) {
      return null;
    }
  }
  return null;
}

function biliBuildFmp4MediaPlaylist_(mediaUri, index) {
  var lines = [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    '#EXT-X-TARGETDURATION:' + index.targetDuration,
    '#EXT-X-MEDIA-SEQUENCE:0',
    '#EXT-X-PLAYLIST-TYPE:VOD',
    '#EXT-X-INDEPENDENT-SEGMENTS',
    '#EXT-X-MAP:URI="' + mediaUri + '",BYTERANGE="' + index.initEnd + '@0"'
  ];
  for (var i = 0; i < index.segments.length; i++) {
    var seg = index.segments[i];
    lines.push('#EXTINF:' + seg.duration.toFixed(6) + ',');
    lines.push('#EXT-X-BYTERANGE:' + seg.size + '@' + seg.offset);
    lines.push(mediaUri);
  }
  lines.push('#EXT-X-ENDLIST');
  return lines.join('\n') + '\n';
}

function biliBuildFmp4MasterPlaylist_(video, audio, videoPlaylistUri, audioPlaylistUri) {
  var codecs = [];
  if (video.vcodec && video.vcodec !== 'none') codecs.push(video.vcodec);
  if (audio && audio.acodec && audio.acodec !== 'none') codecs.push(audio.acodec);
  var bw = Math.round(((video.vbr || video.tbr || 1200) + ((audio && (audio.abr || audio.tbr)) || 128)) * 1000);
  var res = (video.width && video.height) ? (',RESOLUTION=' + video.width + 'x' + video.height) : '';
  var fps = video.fps ? (',FRAME-RATE=' + video.fps.toFixed(3)) : '';
  var lines = ['#EXTM3U', '#EXT-X-VERSION:7'];
  if (audio) {
    lines.push('#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="Audio",DEFAULT=YES,AUTOSELECT=YES,URI="' + audioPlaylistUri + '"');
  }
  lines.push(
    '#EXT-X-STREAM-INF:BANDWIDTH=' + bw + res + fps + ',CODECS="' + codecs.join(',') + '"' + (audio ? ',AUDIO="audio"' : '')
  );
  lines.push(videoPlaylistUri);
  return lines.join('\n') + '\n';
}

function biliSaveJob_(job) {
  BILI_MEM_JOBS_[job.jobId] = job;
  try {
    var compact = JSON.stringify(job);
    if (compact.length < 350000) {
      cachePutChunked_('bili_job_' + job.jobId, compact, BILI_JOB_TTL_SEC_);
    }
  } catch (e) {}
}

function biliLoadJob_(jobId) {
  if (!jobId || !/^[A-Za-z0-9_-]{4,120}$/.test(jobId)) return null;
  if (BILI_MEM_JOBS_[jobId]) return BILI_MEM_JOBS_[jobId];
  try {
    var raw = cacheGetChunked_('bili_job_' + jobId);
    if (raw) {
      var parsed = JSON.parse(raw);
      BILI_MEM_JOBS_[jobId] = parsed;
      return parsed;
    }
  } catch (e) {}
  return null;
}

function biliSerializeJob_(job) {
  return {
    jobId: job.jobId,
    bvid: job.bvid,
    page: job.page,
    engine: job.engine,
    extractor: job.extractor,
    ffmpegAvailable: false,
    status: job.status,
    playlistUrl: '/api/bili/hls/' + job.jobId + '/playlist.m3u8',
    videoPlaylistUrl: (job.engine === 'pure-hls' && job.videoM3u8) ? ('/api/bili/hls/' + job.jobId + '/video.m3u8') : undefined,
    audioPlaylistUrl: (job.engine === 'pure-hls' && job.audioM3u8) ? ('/api/bili/hls/' + job.jobId + '/audio.m3u8') : undefined,
    mediaUrl: job.engine === 'mp4-fallback' ? ('/api/bili/hls/' + job.jobId + '/progressive.mp4') : undefined,
    downloadUrl: '/api/bili/hls/download/' + job.jobId,
    segmentsReady: job.segmentsReady || 1,
    totalSegments: job.engine === 'pure-hls' ? (job.segmentsReady || 1) : undefined,
    duration: job.duration || 0,
    selectedVideo: job.selectedVideo || null,
    selectedAudio: job.selectedAudio || null,
    videoQualities: job.videoQualities || [],
    audioQualities: job.audioQualities || [],
    audioOnly: Boolean(job.audioOnly),
    allFormats: job.allFormats || [],
    ytdlpCommand: job.ytdlpCommand || '',
    error: job.error
  };
}

function biliFetchProgressiveMp4Url_(bvid, page, knownCid) {
  try {
    var qParam = /^BV[0-9A-Za-z]{10}$/.test(bvid) ? ('bvid=' + encodeURIComponent(bvid)) : ('aid=' + encodeURIComponent(String(bvid).replace(/^av/i, '')));
    var cid = (knownCid && knownCid > 0) ? Math.floor(knownCid) : 0;
    if (!cid) {
      var vj = biliFetchJson_('https://api.bilibili.com/x/web-interface/view?' + qParam);
      var pages = (vj && vj.data && Array.isArray(vj.data.pages)) ? vj.data.pages : [];
      var target = pages[0];
      for (var i = 0; i < pages.length; i++) {
        if (Number(pages[i].page) === page) { target = pages[i]; break; }
      }
      cid = Number((target && target.cid) || (vj && vj.data && vj.data.cid) || 0);
    }
    if (!cid) return null;
    var pj = biliFetchJson_('https://api.bilibili.com/x/player/playurl?' + qParam + '&cid=' + cid + '&qn=80&fnval=1&platform=html5&high_quality=1');
    var durl0 = pj && pj.data && pj.data.durl && pj.data.durl[0];
    if (durl0 && typeof durl0.url === 'string') {
      var safe = biliValidateMediaUrl_(durl0.url);
      if (safe) return { url: safe, size: Number(durl0.size) > 0 ? Number(durl0.size) : 0 };
    }
  } catch (e) {}
  return null;
}

function biliFastDashExtract_(idInfo, page, knownCid) {
  var qParam = idInfo.type === 'bvid' ? ('bvid=' + encodeURIComponent(idInfo.value)) : ('aid=' + encodeURIComponent(idInfo.value.slice(2)));
  var cid = (knownCid && knownCid > 0) ? Math.floor(knownCid) : 0;
  var title = idInfo.value;
  var duration = 0;
  var uploader = '';
  var thumbnail = '';

  if (!cid) {
    try {
      var vj = biliFetchJson_('https://api.bilibili.com/x/web-interface/view?' + qParam);
      if (!vj || vj.code !== 0 || !vj.data) return null;
      var d = vj.data;
      var pages = Array.isArray(d.pages) ? d.pages : [];
      var ep = pages[0];
      for (var pi = 0; pi < pages.length; pi++) {
        if (Number(pages[pi].page) === page) { ep = pages[pi]; break; }
      }
      cid = Number((ep && ep.cid) || d.cid || 0);
      duration = Number((ep && ep.duration) || d.duration || 0);
      title = stripHtmlTags_(d.title || idInfo.value);
      uploader = String((d.owner && d.owner.name) || '');
      thumbnail = biliNormalizePic_(d.pic || '');
    } catch (e) { return null; }
  }
  if (!cid) return null;

  var playJson = null;
  var playUrls = [
    'https://api.bilibili.com/x/player/playurl?' + qParam + '&cid=' + cid + '&qn=80&fnval=4048&fnver=0&fourk=0',
    'https://api.bilibili.com/x/player/wbi/playurl?' + qParam + '&cid=' + cid + '&qn=80&fnval=4048&fnver=0&fourk=0'
  ];
  for (var ui = 0; ui < playUrls.length; ui++) {
    try {
      var candidate = biliFetchJson_(playUrls[ui]);
      if (candidate && candidate.code === 0 && candidate.data && candidate.data.dash && Array.isArray(candidate.data.dash.video) && candidate.data.dash.video.length > 0) {
        playJson = candidate;
        break;
      }
    } catch (e) {}
  }
  if (!playJson) return null;
  var dash = playJson.data.dash;
  if (!duration && typeof dash.duration === 'number') duration = dash.duration;

  var rawFormats = [];
  var audioRawList = [];
  var dAud = Array.isArray(dash.audio) ? dash.audio : [];
  for (var ai = 0; ai < dAud.length; ai++) {
    var a = dAud[ai];
    var aUrl = a.baseUrl || a.base_url;
    if (!aUrl) continue;
    var abr = a.bandwidth ? Math.round((a.bandwidth / 1000) * 10) / 10 : null;
    var aObj = {
      format_id: String(a.id), ext: 'm4a', protocol: 'https', url: aUrl,
      width: null, height: null, fps: null, vcodec: 'none', acodec: String(a.codecs || 'mp4a.40.2'),
      tbr: abr, abr: abr, vbr: null,
      filesize: (duration && a.bandwidth) ? Math.round((duration * a.bandwidth) / 8) : null,
      format_note: 'audio only', segment_base: a.segment_base || a.SegmentBase
    };
    rawFormats.push(aObj);
    audioRawList.push(aObj);
  }
  var dVid = Array.isArray(dash.video) ? dash.video : [];
  for (var vi = 0; vi < dVid.length; vi++) {
    var v = dVid[vi];
    var vUrl = v.baseUrl || v.base_url;
    if (!vUrl) continue;
    var vbr = v.bandwidth ? Math.round((v.bandwidth / 1000) * 10) / 10 : null;
    var fps = parseFloat(String(v.frameRate || v.frame_rate || '')) || null;
    rawFormats.push({
      format_id: String(v.id), ext: 'mp4', protocol: 'https', url: vUrl,
      width: Number(v.width || 0) || null, height: Number(v.height || 0) || null, fps: fps,
      vcodec: String(v.codecs || 'avc1'), acodec: 'none',
      tbr: vbr, vbr: vbr, abr: null,
      filesize: (duration && v.bandwidth) ? Math.round((duration * v.bandwidth) / 8) : null,
      format_note: (v.height ? v.height + 'p' : '') + (biliIsCodecHlsCompatible_(v.codecs) ? ' (H.264)' : ''),
      segment_base: v.segment_base || v.SegmentBase
    });
  }

  var cleanFormats = rawFormats.map(biliToCleanFormat_);
  var seenQ = {};
  var videoQualities = [];
  var sortedV = cleanFormats.filter(function (f) { return f.isVideoOnly; }).sort(function (a, b) {
    if (a.isHlsCompatible !== b.isHlsCompatible) return a.isHlsCompatible ? -1 : 1;
    return (b.height || 0) - (a.height || 0) || (b.tbr || 0) - (a.tbr || 0);
  });
  for (var qi = 0; qi < sortedV.length; qi++) {
    var key = String(sortedV[qi].height || sortedV[qi].formatId);
    if (!seenQ[key]) { seenQ[key] = true; videoQualities.push(sortedV[qi]); }
  }
  var audioQualities = cleanFormats.filter(function (f) { return f.isAudioOnly; }).sort(function (a, b) {
    return (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0);
  });
  audioRawList.sort(function (a, b) { return (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0); });
  var targetUrl = page > 1 ? (idInfo.url + '?p=' + page) : idInfo.url;
  return {
    title: title, duration: duration, uploader: uploader, thumbnail: thumbnail,
    rawFormats: rawFormats, audioRawList: audioRawList, bestAudioRaw: audioRawList[0] || null,
    cleanFormats: cleanFormats, videoQualities: videoQualities, audioQualities: audioQualities,
    ytdlpCommand: 'yt-dlp -f "bestvideo+bestaudio/best" "' + targetUrl + '"'
  };
}

function biliSelectVideoFormat_(extraction, requestedFormatId, requestedHeight) {
  var cands = extraction.rawFormats.filter(function (f) { return f.url && f.vcodec && f.vcodec !== 'none'; });
  if (cands.length === 0) return null;
  if (requestedFormatId) {
    for (var i = 0; i < cands.length; i++) {
      if (String(cands[i].format_id) === String(requestedFormatId)) return cands[i];
    }
  }
  if (requestedHeight) {
    var mh = cands.filter(function (f) { return f.height === requestedHeight; });
    for (var j = 0; j < mh.length; j++) if (biliIsCodecHlsCompatible_(mh[j].vcodec)) return mh[j];
    if (mh[0]) return mh[0];
  }
  var avc = cands.filter(function (f) { return biliIsCodecHlsCompatible_(f.vcodec); }).sort(function (a, b) {
    return (b.height || 0) - (a.height || 0) || (b.tbr || 0) - (a.tbr || 0);
  });
  for (var k = 0; k < avc.length; k++) if ((avc[k].height || 0) <= 1080) return avc[k];
  if (avc[0]) return avc[0];
  return cands.sort(function (a, b) { return (b.height || 0) - (a.height || 0); })[0];
}

function biliHandleHlsStart_(body) {
  var req = parseJsonBody_(body);
  var idInfo = biliParseVideoId_(String(req.id || ''));
  if (!idInfo) return jsonRes_(400, { error: '無効な動画IDです（BV番号 / av番号 / bilibili動画URL）。' });
  var page = Math.min(500, Math.max(1, parseInt(String(req.p || '1'), 10) || 1));
  var requestedCid = (typeof req.cid === 'number' && req.cid > 0) ? Math.floor(req.cid) : 0;
  var requestedFormatId = typeof req.formatId === 'string' ? req.formatId : '';
  var requestedHeight = typeof req.quality === 'number' ? req.quality : 0;
  var requestedAudioFormatId = typeof req.audioFormatId === 'string' ? req.audioFormatId : '';
  var audioOnly = Boolean(req.audioOnly);

  var extraction = biliFastDashExtract_(idInfo, page, requestedCid);

  if (extraction) {
    var selectedAudioRaw = extraction.bestAudioRaw;
    if (requestedAudioFormatId && extraction.audioRawList.length > 0) {
      for (var ai = 0; ai < extraction.audioRawList.length; ai++) {
        if (String(extraction.audioRawList[ai].format_id) === requestedAudioFormatId) {
          selectedAudioRaw = extraction.audioRawList[ai];
          break;
        }
      }
    }

    if (audioOnly && selectedAudioRaw && selectedAudioRaw.url) {
      var onlyAudioUrl = biliValidateMediaUrl_(selectedAudioRaw.url);
      if (onlyAudioUrl) {
        var audioCleanOnly = biliToCleanFormat_(selectedAudioRaw);
        var audioIdxOnly = biliFetchFmp4Index_(onlyAudioUrl, selectedAudioRaw.segment_base);
        if (audioIdxOnly) {
          var aJobId = idInfo.value + '_p' + page + '_a' + audioCleanOnly.formatId + '_' + osRandomId_('', 4);
          var aM3u8Only = biliBuildFmp4MediaPlaylist_('audio.m4a', audioIdxOnly);
          var bwA = Math.round(((audioCleanOnly.abr || audioCleanOnly.tbr) || 128) * 1000);
          var cA = (audioCleanOnly.acodec && audioCleanOnly.acodec !== 'none') ? audioCleanOnly.acodec : 'mp4a.40.2';
          var mOnly = '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-STREAM-INF:BANDWIDTH=' + bwA + ',CODECS="' + cA + '"\naudio.m3u8\n';
          var aJob = {
            jobId: aJobId, bvid: idInfo.value, page: page, engine: 'pure-hls', extractor: 'fast-dash',
            status: 'ready', selectedVideo: null, selectedAudio: audioCleanOnly,
            videoQualities: extraction.videoQualities, audioQualities: extraction.audioQualities,
            audioOnly: true, allFormats: extraction.cleanFormats, duration: extraction.duration,
            ytdlpCommand: extraction.ytdlpCommand, segmentsReady: audioIdxOnly.segments.length,
            audioUrl: onlyAudioUrl, audioInitB64: audioIdxOnly.initB64, audioInitEnd: audioIdxOnly.initEnd,
            audioTotalSize: audioIdxOnly.totalSize, masterM3u8: mOnly, audioM3u8: aM3u8Only
          };
          biliSaveJob_(aJob);
          return jsonRes_(200, biliSerializeJob_(aJob));
        }
      }
    }

    var selectedVideoRaw = biliSelectVideoFormat_(extraction, requestedFormatId, requestedHeight);
    if (selectedVideoRaw && selectedVideoRaw.url) {
      var videoUrl = biliValidateMediaUrl_(selectedVideoRaw.url);
      if (videoUrl) {
        var isMuxed = selectedVideoRaw.vcodec !== 'none' && selectedVideoRaw.acodec && selectedVideoRaw.acodec !== 'none';
        var audioUrl = null;
        var selectedAudioClean = null;
        if (!isMuxed && selectedAudioRaw && selectedAudioRaw.url) {
          audioUrl = biliValidateMediaUrl_(selectedAudioRaw.url);
          if (audioUrl) selectedAudioClean = biliToCleanFormat_(selectedAudioRaw);
        }
        var selectedVideoClean = biliToCleanFormat_(selectedVideoRaw);
        var videoIdx = biliFetchFmp4Index_(videoUrl, selectedVideoRaw.segment_base);
        var audioIdx = audioUrl ? biliFetchFmp4Index_(audioUrl, selectedAudioRaw.segment_base) : null;
        if (videoIdx && (!audioUrl || audioIdx)) {
          var vJobId = idInfo.value + '_p' + page + '_' + selectedVideoClean.formatId + '_' + osRandomId_('', 4);
          var videoM3u8 = biliBuildFmp4MediaPlaylist_('video.mp4', videoIdx);
          var audioM3u8 = (audioUrl && audioIdx) ? biliBuildFmp4MediaPlaylist_('audio.m4a', audioIdx) : '';
          var masterM3u8 = biliBuildFmp4MasterPlaylist_(selectedVideoClean, audioM3u8 ? selectedAudioClean : null, 'video.m3u8', 'audio.m3u8');
          var vJob = {
            jobId: vJobId, bvid: idInfo.value, page: page, engine: 'pure-hls', extractor: 'fast-dash',
            status: 'ready', selectedVideo: selectedVideoClean, selectedAudio: audioM3u8 ? selectedAudioClean : null,
            videoQualities: extraction.videoQualities, audioQualities: extraction.audioQualities,
            audioOnly: false, allFormats: extraction.cleanFormats, duration: extraction.duration,
            ytdlpCommand: extraction.ytdlpCommand, segmentsReady: videoIdx.segments.length,
            videoUrl: videoUrl, videoInitB64: videoIdx.initB64, videoInitEnd: videoIdx.initEnd, videoTotalSize: videoIdx.totalSize,
            audioUrl: audioUrl || '', audioInitB64: audioIdx ? audioIdx.initB64 : '',
            audioInitEnd: audioIdx ? audioIdx.initEnd : 0, audioTotalSize: audioIdx ? audioIdx.totalSize : 0,
            masterM3u8: masterM3u8, videoM3u8: videoM3u8, audioM3u8: audioM3u8
          };
          biliSaveJob_(vJob);
          return jsonRes_(200, biliSerializeJob_(vJob));
        }
      }
    }
  }

  // Fallback: direct progressive MP4 via playurl (fnval=1)
  var progInfo = biliFetchProgressiveMp4Url_(idInfo.value, page, requestedCid);
  if (!progInfo) {
    return jsonRes_(502, { error: 'この動画はGAS環境で直接ストリーミングできるMP4/fMP4形式を取得できませんでした。' });
  }
  var pJobId = idInfo.value + '_p' + page + '_mp4_' + osRandomId_('', 4);
  var pJob = {
    jobId: pJobId, bvid: idInfo.value, page: page, engine: 'mp4-fallback', extractor: 'playurl-mp4',
    status: 'ready', selectedVideo: null, selectedAudio: null,
    videoQualities: extraction ? extraction.videoQualities : [], audioQualities: [],
    audioOnly: false, allFormats: extraction ? extraction.cleanFormats : [],
    duration: extraction ? extraction.duration : 0,
    ytdlpCommand: extraction ? extraction.ytdlpCommand : '',
    segmentsReady: 1, progressiveUrl: progInfo.url
  };
  biliSaveJob_(pJob);
  return jsonRes_(200, biliSerializeJob_(pJob));
}

function biliHandleHlsStatus_(jobId) {
  var job = biliLoadJob_(jobId);
  if (!job) return jsonRes_(404, { error: 'HLSジョブが見つかりません（期限切れ）。' });
  return jsonRes_(200, biliSerializeJob_(job));
}

function biliHandleHlsDownload_(jobId, query) {
  var job = biliLoadJob_(jobId);
  if (!job) return textRes_(404, 'Not found');
  if (job.engine === 'pure-hls') {
    var track = String(query.track || 'master');
    if (track === 'video' && job.videoM3u8) {
      return textRes_(200, job.videoM3u8, 'application/vnd.apple.mpegurl');
    }
    if (track === 'audio' && job.audioM3u8) {
      return textRes_(200, job.audioM3u8, 'application/vnd.apple.mpegurl');
    }
    return textRes_(200, job.masterM3u8 || '', 'application/vnd.apple.mpegurl');
  }
  return jsonRes_(302, { redirectUrl: '/api/bili/hls/' + jobId + '/progressive.mp4' });
}

function biliStreamUpstreamMedia_(targetUrl, contentType, reqHeaders, initInfo) {
  var safe = biliValidateMediaUrl_(targetUrl);
  if (!safe) return textRes_(403, 'Disallowed upstream media URL');
  var rangeHdr = getHeaderCaseInsensitive_(reqHeaders, 'range');

  if (rangeHdr && initInfo && initInfo.initB64 && initInfo.initEnd > 0) {
    var rm = String(rangeHdr).match(/^bytes=(\d+)-(\d+)$/);
    if (rm) {
      var start = parseInt(rm[1], 10);
      var end = parseInt(rm[2], 10);
      if (start >= 0 && end >= start && end < initInfo.initEnd) {
        var initBytes = Utilities.base64Decode(initInfo.initB64);
        var slice = initBytes.slice(start, end + 1);
        var total = initInfo.totalSize || initInfo.initEnd;
        return bytesRes_(206, slice, contentType, {
          'Accept-Ranges': 'bytes',
          'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
          'Content-Length': String(slice.length),
          'Cache-Control': 'private, max-age=300'
        });
      }
    }
  }

  var hdrs = { 'User-Agent': NICO_UA, 'Referer': 'https://www.bilibili.com/' };
  if (rangeHdr) hdrs['Range'] = rangeHdr;
  try {
    var resp = UrlFetchApp.fetch(safe, { method: 'get', muteHttpExceptions: true, headers: hdrs });
    var status = resp.getResponseCode();
    var bytes = resp.getContent();
    if (bytes.length > BILI_MAX_BYTES_) {
      return jsonRes_(413, { error: 'セグメントサイズがGASの上限を超えました。' });
    }
    var rHdrs = resp.getHeaders() || {};
    var outHdrs = {
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=300',
      'Content-Length': String(bytes.length)
    };
    var cr = getHeaderCaseInsensitive_(rHdrs, 'content-range');
    if (cr) outHdrs['Content-Range'] = String(cr);
    var ct = getHeaderCaseInsensitive_(rHdrs, 'content-type');
    return bytesRes_(status, bytes, ct ? String(ct) : contentType, outHdrs);
  } catch (e) {
    return jsonRes_(502, { error: '上流メディアの取得に失敗しました。' });
  }
}

function biliHandleHlsFile_(jobId, file, reqHeaders) {
  var job = biliLoadJob_(jobId);
  if (!job) return textRes_(404, 'Stream expired');
  if (job.engine === 'pure-hls') {
    if (file === 'playlist.m3u8' || file === 'master.m3u8') {
      return textRes_(200, job.masterM3u8 || '', 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache, no-store' });
    }
    if (file === 'video.m3u8' && job.videoM3u8) {
      return textRes_(200, job.videoM3u8, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache, no-store' });
    }
    if (file === 'audio.m3u8' && job.audioM3u8) {
      return textRes_(200, job.audioM3u8, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache, no-store' });
    }
    if (file === 'video.mp4' && job.videoUrl) {
      return biliStreamUpstreamMedia_(job.videoUrl, 'video/mp4', reqHeaders, {
        initB64: job.videoInitB64, initEnd: job.videoInitEnd, totalSize: job.videoTotalSize
      });
    }
    if (file === 'audio.m4a' && job.audioUrl) {
      return biliStreamUpstreamMedia_(job.audioUrl, 'audio/mp4', reqHeaders, {
        initB64: job.audioInitB64, initEnd: job.audioInitEnd, totalSize: job.audioTotalSize
      });
    }
    return textRes_(404, 'Not found');
  }
  if (job.engine === 'mp4-fallback' && file === 'progressive.mp4' && job.progressiveUrl) {
    return biliStreamUpstreamMedia_(job.progressiveUrl, 'video/mp4', reqHeaders, null);
  }
  return textRes_(404, 'Not found');
}

function biliHandleHlsDownloadMedia_(jobId, query) {
  var job = biliLoadJob_(jobId);
  if (!job) return textRes_(404, 'Stream expired');
  var track = String(query.track || 'audio');
  var targetUrl = track === 'audio' ? job.audioUrl : (track === 'progressive' ? job.progressiveUrl : job.videoUrl);
  if (!targetUrl) return textRes_(404, 'Track not available');
  var ct = track === 'audio' ? 'audio/mp4' : 'video/mp4';
  return biliStreamUpstreamMedia_(targetUrl, ct, {}, null);
}

function biliHandleProgressiveDownload_(rawId, query) {
  var idInfo = biliParseVideoId_(rawId);
  if (!idInfo) return jsonRes_(400, { error: '無効な動画IDです。' });
  var page = Math.min(500, Math.max(1, parseInt(String(query.p || '1'), 10) || 1));
  var cid = parseInt(String(query.cid || '0'), 10) || 0;
  var info = biliFetchProgressiveMp4Url_(idInfo.value, page, cid);
  if (!info) return jsonRes_(404, { error: '互換MP4ストリームを取得できませんでした。' });
  if (info.size > BILI_MAX_BYTES_) {
    return jsonRes_(413, { error: 'ファイルサイズが大きすぎるためGAS経由で直接保存できません（約8MB上限）。' });
  }
  var res = biliStreamUpstreamMedia_(info.url, 'video/mp4', {}, null);
  if (res && res.headers) {
    res.headers['Content-Disposition'] = 'attachment; filename="' + idInfo.value + (page > 1 ? '_p' + page : '') + '.mp4"';
  }
  return res;
}

/* ---------- ABEMA Public Live Catalog, Extractor & HLS Proxy ---------- */

var ABEMA_API_BASE_ = 'https://api.p-c3-e.abema-tv.com/v1';
var ABEMA_EXACT_HOSTS_ = {
  'abema.tv': true, 'www.abema.tv': true, 'api.p-c3-e.abema-tv.com': true,
  'image.p-c2-x.abema-tv.com': true, 'license.p-c3-e.abema-tv.com': true,
  'linear-abematv.akamaized.net': true, 'ds-linear-abematv.akamaized.net': true,
  'vod-abematv.akamaized.net': true, 'ds-vod-abematv.akamaized.net': true
};
var ABEMA_ALLOWED_SUFFIXES_ = ['.abema-tv.com', '.abema.tv', '.abema.io', '.akamaized.net'];
var ABEMA_CATEGORY_LABELS_ = {
  all: 'すべて', anime: 'アニメ', news: 'ニュース', drama: 'ドラマ・韓流',
  variety: 'バラエティ', sports: 'スポーツ・格闘', movie: '映画・音楽', other: 'その他'
};

function abemaIsValidId_(v) {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(v);
}

function abemaGetAuthHeaders_() {
  try {
    var tok = PropertiesService.getScriptProperties().getProperty('ABEMA_TOKEN');
    if (tok && String(tok).trim()) {
      return { 'Authorization': 'bearer ' + String(tok).trim() };
    }
  } catch (e) {}
  return null;
}

function abemaValidateAllowedUrl_(rawUrl) {
  try {
    var parts = parseUrlParts_(String(rawUrl || '').trim());
    if (!parts || parts.protocol !== 'https:') return null;
    validatePublicUrl_(rawUrl);
    var host = parts.host.toLowerCase();
    if (ABEMA_EXACT_HOSTS_[host]) return String(rawUrl).trim();
    for (var i = 0; i < ABEMA_ALLOWED_SUFFIXES_.length; i++) {
      var sfx = ABEMA_ALLOWED_SUFFIXES_[i];
      if (host.slice(-sfx.length) === sfx) return String(rawUrl).trim();
    }
    return null;
  } catch (e) {
    return null;
  }
}

function abemaIsAllowedPreviewKeyUrl_(rawUrl) {
  var ok = abemaValidateAllowedUrl_(rawUrl);
  if (!ok) return false;
  var p = parseUrlParts_(ok);
  return Boolean(p && p.host.toLowerCase() === 'license.p-c3-e.abema-tv.com' && (p.path || '').indexOf('/abematv-hls-preview') === 0);
}

function abemaValidateStreamProxyUrl_(rawUrl) {
  var ok = abemaValidateAllowedUrl_(rawUrl);
  if (!ok) return null;
  var p = parseUrlParts_(ok);
  if (!p) return null;
  var host = p.host.toLowerCase();
  if (host === 'license.p-c3-e.abema-tv.com') {
    return (p.path || '').indexOf('/abematv-hls-preview') === 0 ? ok : null;
  }
  if (host.slice(-13) === '.abema-tv.com' && host !== 'image.p-c2-x.abema-tv.com') return null;
  if (host === 'abema.tv' || host === 'www.abema.tv') return null;
  return ok;
}

function abemaEncodeRelayToken_(rawUrl) {
  try {
    return base64UrlEncode_(Utilities.newBlob(String(rawUrl || ''), 'text/plain').getBytes());
  } catch (e) { return ''; }
}

function abemaDecodeRelayToken_(token) {
  if (!token || !/^[A-Za-z0-9_-]{4,2048}$/.test(token)) return null;
  try { return base64UrlDecodeStr_(token); } catch (e) { return null; }
}

function abemaClassifyChannel_(id, name) {
  var key = (String(id || '') + ' ' + String(name || '')).toLowerCase();
  if (/anime|isekai|pokemon|doraemon|crayon|conan|gundam|onepiece|naruto|jojo|family-anime|アニメ|声優/.test(key)) return 'anime';
  if (/news|ニュース|会見|報道/.test(key)) return 'news';
  if (/drama|asia|k-world|kpop|ドラマ|韓流|華流|k world/.test(key)) return 'drama';
  if (/sport|fight|sumo|baseball|soccer|shogi|mahjong|keirin|boat|fishing|スポーツ|格闘|大相撲|野球|サッカー|麻雀|将棋|競輪|ボート/.test(key)) return 'sports';
  if (/movie|cinema|music|hiphop|映画|音楽|hip hop/.test(key)) return 'movie';
  if (/special|variety|reality|love|バラエティ|恋愛/.test(key)) return 'variety';
  return 'other';
}

function abemaBuildThumbUrl_(thumb) {
  if (!thumb || !thumb.id || !thumb.name) return undefined;
  if (!/^[A-Za-z0-9_-]+$/.test(thumb.id) || !/^[A-Za-z0-9_-]+$/.test(thumb.name)) return undefined;
  return 'https://image.p-c2-x.abema-tv.com/image/programs/' + thumb.id + '/' + thumb.name + '.png' + (thumb.version ? ('?version=' + encodeURIComponent(String(thumb.version))) : '');
}

function abemaSanitizePlayback_(raw) {
  var out = {};
  if (!raw || typeof raw !== 'object') return out;
  var pick = function (v) { return (typeof v === 'string' && v.indexOf('https://') === 0) ? v : undefined; };
  if (pick(raw.hls)) out.hls = raw.hls;
  if (pick(raw.hlsPreview)) out.hlsPreview = raw.hlsPreview;
  if (pick(raw.dash)) out.dash = raw.dash;
  if (pick(raw.dashIPTV)) out.dashIPTV = raw.dashIPTV;
  if (raw.yospace && typeof raw.yospace === 'object') {
    if (pick(raw.yospace.hlsFPS)) out.yospaceHlsFPS = raw.yospace.hlsFPS;
    if (pick(raw.yospace.hlsPlayReady)) out.yospaceHlsPlayReady = raw.yospace.hlsPlayReady;
    if (pick(raw.yospace.dash)) out.yospaceDash = raw.yospace.dash;
  }
  return out;
}

function abemaBuildCliCommands_(params) {
  var safeBase = String(params.outputName || 'abema_stream').replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 60);
  var esc = function (v) { return "'" + String(v).replace(/'/g, "'\\''") + "'"; };
  var ytTarget = params.abemaUrl || params.hlsUrl || '';
  var stTarget = params.hlsUrl || params.abemaUrl || '';
  return {
    ytdlp: ytTarget ? ('yt-dlp -f "bestvideo+bestaudio/best" --no-part ' + esc(ytTarget)) : '# 対象URLが見つかりません',
    ffmpeg: params.hlsUrl ? ('ffmpeg -headers "Origin: https://abema.tv\\r\\nReferer: https://abema.tv/\\r\\n" -i ' + esc(params.hlsUrl) + ' -c copy -bsf:a aac_adtstoasc ' + esc(safeBase + '.mp4')) : '# 直接HLS URLを取得できた場合に利用できます',
    streamlink: stTarget ? ('streamlink --http-header "Origin=https://abema.tv" --http-header "Referer=https://abema.tv/" ' + esc(stTarget) + ' best -o ' + esc(safeBase + '.ts')) : '# 対象URLが見つかりません'
  };
}

function abemaParseInput_(rawInput) {
  var raw = String(rawInput || '').trim();
  if (!raw) return { kind: 'unknown', raw: raw };
  if (/^https:\/\/[^\s]+\.m3u8(\?[^\s]*)?$/i.test(raw)) return { kind: 'm3u8', raw: raw, url: raw };
  if (/^https?:\/\//i.test(raw)) {
    var p = parseUrlParts_(raw);
    if (p && (p.host === 'abema.tv' || p.host === 'www.abema.tv')) {
      var segs = String(p.path || '').split('/').filter(Boolean);
      if (segs[0] === 'now-on-air' && segs[1]) return { kind: 'channel', raw: raw, channelId: segs[1], url: raw };
      if (segs[0] === 'channels' && segs[1] && segs[2] === 'slots' && segs[3]) return { kind: 'slot', raw: raw, channelId: segs[1], slotId: segs[3], url: raw };
      if (segs[0] === 'video' && segs[1] === 'episode' && segs[2]) return { kind: 'episode', raw: raw, programId: segs[2], seriesId: segs[2].split('_')[0], url: raw };
      if (segs[0] === 'video' && segs[1] === 'title' && segs[2]) return { kind: 'series', raw: raw, seriesId: segs[2], url: raw };
    }
  }
  if (/^\d+-\d+_s\d+_p\d+$/i.test(raw)) return { kind: 'episode', raw: raw, programId: raw, seriesId: raw.split('_')[0], url: 'https://abema.tv/video/episode/' + raw };
  if (/^\d+-\d+$/.test(raw)) return { kind: 'series', raw: raw, seriesId: raw, url: 'https://abema.tv/video/title/' + raw };
  if (/^[A-Za-z0-9]{12,18}$/.test(raw)) return { kind: 'slot', raw: raw, slotId: raw };
  if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(raw)) return { kind: 'channel', raw: raw, channelId: raw, url: 'https://abema.tv/now-on-air/' + raw };
  return { kind: 'unknown', raw: raw };
}

function abemaParseM3u8Attrs_(str) {
  var attrs = {};
  var re = /([A-Z0-9-]+)=("([^"]*)"|[^,]*)/g;
  var m;
  while ((m = re.exec(str)) !== null) {
    attrs[m[1]] = m[3] !== undefined ? m[3] : m[2];
  }
  return attrs;
}

function abemaParseM3u8Playlist_(content, baseUrl) {
  var lines = String(content || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 0; });
  if (!lines.length || lines[0].indexOf('#EXTM3U') !== 0) {
    return { type: 'invalid', baseUrl: baseUrl, isEndList: false, totalDurationSec: 0, segmentCount: 0, variants: [], audioTracks: [], keys: [], sampleSegments: [], rawLines: lines.length, hasDrmOrEncryption: false };
  }
  var version, targetDuration, playlistType, isEndList = false, totalDurationSec = 0, segmentCount = 0;
  var variants = [], audioTracks = [], keys = [], sampleSegments = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (line.indexOf('#EXT-X-VERSION:') === 0) {
      var vn = Number(line.slice(15)); if (isFinite(vn)) version = vn;
    } else if (line.indexOf('#EXT-X-TARGETDURATION:') === 0) {
      var tn = Number(line.slice(22)); if (isFinite(tn)) targetDuration = tn;
    } else if (line.indexOf('#EXT-X-PLAYLIST-TYPE:') === 0) {
      playlistType = line.slice(21).trim();
    } else if (line === '#EXT-X-ENDLIST') {
      isEndList = true;
    } else if (line.indexOf('#EXT-X-KEY:') === 0) {
      var ka = abemaParseM3u8Attrs_(line.slice(11));
      keys.push({ method: ka.METHOD || 'UNKNOWN', uri: ka.URI ? resolveUrl_(baseUrl, ka.URI) : undefined, keyFormat: ka.KEYFORMAT, iv: ka.IV });
    } else if (line.indexOf('#EXT-X-MEDIA:') === 0) {
      var ma = abemaParseM3u8Attrs_(line.slice(13));
      if (ma.TYPE === 'AUDIO') {
        audioTracks.push({ groupId: ma['GROUP-ID'] || '', name: ma.NAME || 'Audio', language: ma.LANGUAGE, isDefault: ma.DEFAULT === 'YES', autoSelect: ma.AUTOSELECT === 'YES', uri: ma.URI ? resolveUrl_(baseUrl, ma.URI) : undefined });
      }
    } else if (line.indexOf('#EXT-X-STREAM-INF:') === 0) {
      var sa = abemaParseM3u8Attrs_(line.slice(18));
      var nxt = lines[i + 1];
      if (nxt && nxt.charAt(0) !== '#') {
        var width, height;
        if (sa.RESOLUTION && /^\d+x\d+$/i.test(sa.RESOLUTION)) {
          var wh = sa.RESOLUTION.split('x');
          width = Number(wh[0]); height = Number(wh[1]);
        }
        variants.push({
          url: resolveUrl_(baseUrl, nxt), bandwidth: Number(sa.BANDWIDTH) || 0,
          averageBandwidth: sa['AVERAGE-BANDWIDTH'] ? Number(sa['AVERAGE-BANDWIDTH']) : undefined,
          resolution: sa.RESOLUTION, width: width, height: height,
          frameRate: sa['FRAME-RATE'] ? Number(sa['FRAME-RATE']) : undefined,
          codecs: sa.CODECS, audioGroup: sa.AUDIO, subtitlesGroup: sa.SUBTITLES, name: sa.NAME
        });
        i++;
      }
    } else if (line.indexOf('#EXTINF:') === 0) {
      var ri = line.slice(8);
      var ci = ri.indexOf(',');
      var dur = Number(ci >= 0 ? ri.slice(0, ci) : ri) || 0;
      var segTitle = ci >= 0 ? ri.slice(ci + 1).trim() : '';
      var ns = lines[i + 1];
      if (ns && ns.charAt(0) !== '#') {
        segmentCount++;
        totalDurationSec += dur;
        if (sampleSegments.length < 15) sampleSegments.push({ uri: resolveUrl_(baseUrl, ns), duration: dur, title: segTitle || undefined });
        i++;
      }
    }
  }
  variants.sort(function (a, b) { return (b.height || 0) - (a.height || 0) || b.bandwidth - a.bandwidth; });
  var hasDrm = keys.some(function (k) { return String(k.method || '').toUpperCase() !== 'NONE'; });
  return {
    type: variants.length > 0 ? 'master' : 'media', baseUrl: baseUrl, version: version,
    targetDuration: targetDuration, playlistType: playlistType, isEndList: isEndList,
    totalDurationSec: totalDurationSec, segmentCount: segmentCount, variants: variants,
    audioTracks: audioTracks, keys: keys, sampleSegments: sampleSegments,
    rawLines: lines.length, hasDrmOrEncryption: hasDrm
  };
}

function abemaRewriteM3u8ForProxy_(body, baseUrl, useOpaqueTokens) {
  var toProxy = function (abs) {
    return useOpaqueTokens ? ('/api/abema/s/' + abemaEncodeRelayToken_(abs)) : ('/api/abema/stream/proxy?url=' + encodeURIComponent(abs));
  };
  return String(body || '').split(/\r?\n/).map(function (line) {
    var trimmed = line.trim();
    if (!trimmed) return line;
    if (trimmed.charAt(0) === '#') {
      if (trimmed.indexOf('#EXT-X-KEY:') === 0) {
        return line.replace(/URI="([^"]+)"/g, function (full, uri) {
          if (uri.indexOf('abematv-license://') === 0) return full;
          var abs = resolveUrl_(baseUrl, uri);
          if (!abemaIsAllowedPreviewKeyUrl_(abs)) return full;
          return 'URI="' + toProxy(abs) + '"';
        });
      }
      return line.replace(/URI="([^"]+)"/g, function (full, uri) {
        if (uri.indexOf('abematv-license://') === 0) return full;
        var abs = resolveUrl_(baseUrl, uri);
        if (!abemaValidateStreamProxyUrl_(abs)) return full;
        return 'URI="' + toProxy(abs) + '"';
      });
    }
    if (trimmed.indexOf('abematv-license://') === 0) return line;
    var absSeg = resolveUrl_(baseUrl, trimmed);
    if (!abemaValidateStreamProxyUrl_(absSeg)) return line;
    return toProxy(absSeg);
  }).join('\n');
}

function abemaMapSlot_(rs, chMap) {
  if (!rs || !rs.id || !rs.channelId) return null;
  var cInfo = chMap[rs.channelId];
  var thumbs = (rs.thumbnails && rs.thumbnails.default) || {};
  var credit = rs.credit || {};
  var stats = rs.stats || {};
  var flags = rs.flags || {};
  var rp = rs.broadcastRegionPolicies || {};
  var dp = rs.displayProgram || {};
  var series = dp.series || {};
  var season = dp.season || {};
  var twitter = (rs.shares && rs.shares.twitter) || {};
  var others = (rs.shares && rs.shares.others) || {};
  var cleanList = function (arr) {
    return Array.isArray(arr) ? arr.filter(function (v) { return typeof v === 'string' && v.trim() && v.trim() !== '-'; }).map(osDecodeHtmlEntities_) : [];
  };
  return {
    id: rs.id,
    title: osDecodeHtmlEntities_(rs.title || (cInfo && cInfo.name) || rs.id),
    channelId: rs.channelId,
    channelName: (cInfo && cInfo.name) || rs.channelId,
    category: (cInfo && cInfo.category) || abemaClassifyChannel_(rs.channelId, rs.title || ''),
    startAt: Number(rs.startAt || 0), endAt: Number(rs.endAt || 0),
    timeshiftEndAt: rs.timeshiftEndAt ? Number(rs.timeshiftEndAt) : undefined,
    timeshiftFreeEndAt: rs.timeshiftFreeEndAt ? Number(rs.timeshiftFreeEndAt) : undefined,
    highlight: rs.highlight ? osDecodeHtmlEntities_(rs.highlight) : undefined,
    content: rs.content ? osDecodeHtmlEntities_(rs.content) : undefined,
    thumbnailUrl: abemaBuildThumbUrl_(thumbs),
    casts: cleanList(credit.casts), crews: cleanList(credit.crews), copyrights: cleanList(credit.copyrights),
    viewCount: Number(stats.view || 0), commentCount: Number(stats.comment || 0),
    hashtag: typeof twitter.hashtag === 'string' ? twitter.hashtag : undefined,
    shareUrl: (typeof others.copy === 'string' && others.copy.indexOf('https://') === 0) ? others.copy : undefined,
    programId: typeof dp.id === 'string' ? dp.id : undefined,
    seriesId: typeof series.id === 'string' ? series.id : undefined,
    seasonId: typeof season.id === 'string' ? season.id : undefined,
    chasePlay: Boolean(flags.chasePlay),
    regionPolicyLinear: typeof rp.linear === 'number' ? rp.linear : ((cInfo && cInfo.broadcastRegionPolicy) || 1),
    regionPolicyTimeshift: typeof rp.timeshift === 'number' ? rp.timeshift : ((cInfo && cInfo.broadcastRegionPolicy) || 1),
    abemaUrl: 'https://abema.tv/channels/' + encodeURIComponent(rs.channelId) + '/slots/' + encodeURIComponent(rs.id),
    playback: (cInfo && cInfo.playback) || {}
  };
}

function abemaFetchCatalog_(force) {
  var cacheKey = 'abema_catalog_v2';
  if (!force) {
    try {
      var cached = cacheGetChunked_(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (e) {}
  }
  var hdrs = { 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)', 'Origin': 'https://abema.tv', 'Referer': 'https://abema.tv/' };
  var chRes = UrlFetchApp.fetch(ABEMA_API_BASE_ + '/channels', { muteHttpExceptions: true, headers: hdrs });
  var slRes = UrlFetchApp.fetch(ABEMA_API_BASE_ + '/broadcast/slots?limit=100', { muteHttpExceptions: true, headers: hdrs });
  if (chRes.getResponseCode() !== 200 || slRes.getResponseCode() !== 200) {
    throw new Error('ABEMAデータの取得に失敗しました。');
  }
  var chJ = JSON.parse(chRes.getContentText() || '{}');
  var slJ = JSON.parse(slRes.getContentText() || '{}');
  var chMap = {};
  var channels = [];
  var rawCh = Array.isArray(chJ.channels) ? chJ.channels : [];
  for (var ci = 0; ci < rawCh.length; ci++) {
    var rc = rawCh[ci];
    if (!rc || !rc.id || !rc.name || !abemaIsValidId_(rc.id)) continue;
    var chObj = {
      id: rc.id, name: osDecodeHtmlEntities_(rc.name),
      category: abemaClassifyChannel_(rc.id, rc.name),
      broadcastRegionPolicy: typeof rc.broadcastRegionPolicy === 'number' ? rc.broadcastRegionPolicy : 1,
      playback: abemaSanitizePlayback_(rc.playback),
      isLive: Boolean(rc.status && rc.status.isLive),
      abemaUrl: 'https://abema.tv/now-on-air/' + encodeURIComponent(rc.id)
    };
    channels.push(chObj);
    chMap[rc.id] = chObj;
  }
  var slots = [];
  var rawSl = Array.isArray(slJ.slots) ? slJ.slots : [];
  for (var si = 0; si < rawSl.length; si++) {
    var sObj = abemaMapSlot_(rawSl[si], chMap);
    if (sObj) slots.push(sObj);
  }
  var data = {
    updatedAt: new Date().toISOString(),
    interval: typeof slJ.interval === 'number' ? slJ.interval : 60,
    channels: channels, slots: slots,
    hasVodToken: Boolean(abemaGetAuthHeaders_())
  };
  try {
    var s = JSON.stringify(data);
    if (s.length < 250000) cachePutChunked_(cacheKey, s, 45);
  } catch (e) {}
  return data;
}

function abemaBuildVodPreviewUrl_(programId) {
  return 'https://vod-abematv.akamaized.net/preview/program/' + encodeURIComponent(programId) + '/playlist.m3u8';
}

function abemaCheckVodPreview_(programId) {
  if (!abemaIsValidId_(programId)) return false;
  var cache = CacheService.getScriptCache();
  var ck = 'abema_vp_' + programId;
  var hit = cache.get(ck);
  if (hit === '1') return true;
  if (hit === '0') return false;
  var ok = false;
  try {
    var r = UrlFetchApp.fetch(abemaBuildVodPreviewUrl_(programId), {
      method: 'get', muteHttpExceptions: true,
      headers: { 'Origin': 'https://abema.tv', 'Referer': 'https://abema.tv/', 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)' }
    });
    ok = r.getResponseCode() >= 200 && r.getResponseCode() < 300;
  } catch (e) { ok = false; }
  cache.put(ck, ok ? '1' : '0', 300);
  return ok;
}

function abemaProbeVodDuration_(programId) {
  try {
    var subUrl = 'https://vod-abematv.akamaized.net/preview/program/' + encodeURIComponent(programId) + '/240/playlist.m3u8?aver=2';
    var r = UrlFetchApp.fetch(subUrl, {
      method: 'get', muteHttpExceptions: true,
      headers: { 'Origin': 'https://abema.tv', 'Referer': 'https://abema.tv/', 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)' }
    });
    if (r.getResponseCode() !== 200) return undefined;
    var text = r.getContentText('UTF-8') || '';
    var re = /#EXTINF:([0-9.]+)/g;
    var m, total = 0;
    while ((m = re.exec(text)) !== null) {
      var n = Number(m[1]);
      if (isFinite(n) && n > 0) total += n;
    }
    return total > 0 ? Math.round(total) : undefined;
  } catch (e) { return undefined; }
}

function abemaHandleStreamProxy_(rawUrl, method, reqHeaders, useOpaqueTokens) {
  var validated = abemaValidateStreamProxyUrl_(rawUrl);
  if (!validated) {
    return jsonRes_(400, { ok: false, message: '許可されていない、または無効なストリームURLです。' });
  }
  var hdrs = {
    'Origin': 'https://abema.tv',
    'Referer': 'https://abema.tv/',
    'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)'
  };
  var rangeHdr = getHeaderCaseInsensitive_(reqHeaders, 'range');
  if (rangeHdr) hdrs['Range'] = rangeHdr;

  var currentUrl = validated;
  var resp = null;
  for (var hop = 0; hop <= 3; hop++) {
    resp = UrlFetchApp.fetch(currentUrl, {
      method: String(method || '').toUpperCase() === 'HEAD' ? 'head' : 'get',
      followRedirects: false, muteHttpExceptions: true, headers: hdrs
    });
    var code = resp.getResponseCode();
    if (code >= 300 && code < 400) {
      var rh = resp.getHeaders() || {};
      var loc = getHeaderCaseInsensitive_(rh, 'location');
      if (!loc) break;
      var nextUrl = resolveUrl_(currentUrl, String(loc));
      if (!abemaValidateStreamProxyUrl_(nextUrl)) {
        return jsonRes_(403, { ok: false, message: 'リダイレクト先が許可されていません。' });
      }
      currentUrl = nextUrl;
      continue;
    }
    break;
  }
  if (!resp) return jsonRes_(502, { ok: false, message: '上流サーバーから応答がありませんでした。' });
  var status = resp.getResponseCode();
  var respHdrs = resp.getHeaders() || {};
  var ct = String(getHeaderCaseInsensitive_(respHdrs, 'content-type') || '');
  var isM3u8 = currentUrl.toLowerCase().indexOf('.m3u8') !== -1 || ct.toLowerCase().indexOf('mpegurl') !== -1;
  var isKey = abemaIsAllowedPreviewKeyUrl_(currentUrl);

  if (isM3u8 && status >= 200 && status < 300 && String(method || '').toUpperCase() !== 'HEAD') {
    var bodyText = resp.getContentText('UTF-8') || '';
    var rewritten = abemaRewriteM3u8ForProxy_(bodyText, currentUrl, useOpaqueTokens);
    return textRes_(status, rewritten, 'application/vnd.apple.mpegurl; charset=utf-8', { 'Cache-Control': 'no-store' });
  }
  var bytes = String(method || '').toUpperCase() === 'HEAD' ? [] : resp.getContent();
  if (bytes.length > BILI_MAX_BYTES_) {
    return jsonRes_(413, { ok: false, message: 'ストリームチャンクがGASの上限を超えました。' });
  }
  var outHdrs = { 'Cache-Control': isKey ? 'private, max-age=30' : 'public, max-age=30' };
  var cr = getHeaderCaseInsensitive_(respHdrs, 'content-range');
  if (cr) outHdrs['Content-Range'] = String(cr);
  var ar = getHeaderCaseInsensitive_(respHdrs, 'accept-ranges');
  if (ar) outHdrs['Accept-Ranges'] = String(ar);
  outHdrs['Content-Length'] = String(bytes.length);
  return bytesRes_(status, bytes, isKey ? 'application/octet-stream' : (ct || 'application/octet-stream'), outHdrs);
}

function handleAbemaApi_(pathname, method, query, reqHeaders, body) {
  if (pathname === '/api/abema/proxy/health') {
    return jsonRes_(200, { ok: true, mode: 'gas', service: 'abema-gas-proxy', externalServerUsed: false });
  }
  if (pathname === '/api/abema/thumb') {
    return handleThumb_(String(query.url || ''), false);
  }
  var mAbemaT = pathname.match(/^\/api\/abema\/t\/([^\/]+)$/);
  if (mAbemaT) {
    var decT = abemaDecodeRelayToken_(mAbemaT[1]);
    if (!decT || !abemaValidateAllowedUrl_(decT)) return jsonRes_(400, { ok: false, message: '無効なトークンです。' });
    return handleThumb_(decT, false);
  }
  if (pathname === '/api/abema/stream/proxy') {
    return abemaHandleStreamProxy_(String(query.url || ''), method, reqHeaders, false);
  }
  var mAbemaS = pathname.match(/^\/api\/abema\/s\/([^\/]+)$/);
  if (mAbemaS) {
    var decS = abemaDecodeRelayToken_(mAbemaS[1]);
    if (!decS) return jsonRes_(400, { ok: false, message: '無効なトークンです。' });
    return abemaHandleStreamProxy_(decS, method, reqHeaders, true);
  }
  var mAbemaVod = pathname.match(/^\/api\/abema\/vod\/check\/([^\/]+)$/);
  if (mAbemaVod) {
    var pid = decodeURIComponent(mAbemaVod[1]);
    if (!abemaIsValidId_(pid)) return jsonRes_(400, { ok: false, playable: false, message: '無効な番組IDです。' });
    var playable = abemaCheckVodPreview_(pid);
    if (!playable) {
      return jsonRes_(200, {
        ok: true, playable: false, programId: pid,
        abemaUrl: 'https://abema.tv/video/episode/' + encodeURIComponent(pid),
        message: 'このエピソードは公開VOD（Preview）として再生できません（プレミアム限定または非対応）。'
      });
    }
    return jsonRes_(200, {
      ok: true, playable: true, programId: pid,
      vodPreviewUrl: abemaBuildVodPreviewUrl_(pid),
      abemaUrl: 'https://abema.tv/video/episode/' + encodeURIComponent(pid),
      durationSec: abemaProbeVodDuration_(pid)
    });
  }
  if (pathname === '/api/abema/catalog') {
    try {
      return jsonRes_(200, abemaFetchCatalog_(query.refresh === '1'));
    } catch (e) {
      return jsonRes_(502, { ok: false, message: (e && e.message) || 'ABEMAデータの取得に失敗しました。' });
    }
  }
  var mAbemaSlot = pathname.match(/^\/api\/abema\/slot\/([^\/]+)$/);
  if (mAbemaSlot) {
    var sid = decodeURIComponent(mAbemaSlot[1]);
    if (!abemaIsValidId_(sid)) return jsonRes_(400, { ok: false, message: '無効な放送枠IDです。' });
    try {
      var catS = abemaFetchCatalog_(false);
      var cmS = {};
      for (var ciS = 0; ciS < catS.channels.length; ciS++) cmS[catS.channels[ciS].id] = catS.channels[ciS];
      var sRes = UrlFetchApp.fetch(ABEMA_API_BASE_ + '/broadcast/slots/' + encodeURIComponent(sid), {
        muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)', 'Origin': 'https://abema.tv', 'Referer': 'https://abema.tv/' }
      });
      if (sRes.getResponseCode() !== 200) return jsonRes_(sRes.getResponseCode() === 404 ? 404 : 502, { ok: false, message: '放送枠情報の取得に失敗しました。' });
      var sp = JSON.parse(sRes.getContentText() || '{}');
      var mapped = sp.slot ? abemaMapSlot_(sp.slot, cmS) : null;
      if (!mapped) return jsonRes_(404, { ok: false, message: '該当する放送枠が見つかりません。' });
      return jsonRes_(200, { ok: true, slot: mapped });
    } catch (e) {
      return jsonRes_(502, { ok: false, message: '放送枠の取得に失敗しました。' });
    }
  }
  if (pathname === '/api/abema/extract' && String(method || '').toUpperCase() === 'POST') {
    var eBody = parseJsonBody_(body);
    var rawInput = String(eBody.input || '').trim();
    if (!rawInput || rawInput.length > 1024) return jsonRes_(400, { ok: false, message: 'ABEMAのURL、番組ID、またはチャンネルIDを入力してください。' });
    var parsed = abemaParseInput_(rawInput);
    if (parsed.kind === 'unknown') return jsonRes_(400, { ok: false, message: '入力形式を認識できませんでした。' });
    var nowIso = new Date().toISOString();
    if (parsed.kind === 'm3u8' && parsed.url) {
      if (!abemaValidateAllowedUrl_(parsed.url)) return jsonRes_(400, { ok: false, message: 'ABEMA関連ドメインのHTTPS URLのみ対応しています。' });
      return jsonRes_(200, {
        ok: true, item: {
          id: 'm3u8_' + Date.now(), kind: 'm3u8', title: '直接指定M3U8ストリーム',
          subtitle: (parseUrlParts_(parsed.url) || {}).path || '', abemaUrl: parsed.url,
          playback: { hls: parsed.url },
          commands: abemaBuildCliCommands_({ abemaUrl: parsed.url, hlsUrl: parsed.url, outputName: 'abema_hls_stream' }),
          extractedAt: nowIso
        }
      });
    }
    try {
      var cat = abemaFetchCatalog_(false);
      var chMap = {};
      for (var cmi = 0; cmi < cat.channels.length; cmi++) chMap[cat.channels[cmi].id] = cat.channels[cmi];
      if (parsed.kind === 'channel' && parsed.channelId && abemaIsValidId_(parsed.channelId)) {
        var ch = chMap[parsed.channelId];
        if (!ch) return jsonRes_(404, { ok: false, message: 'チャンネル「' + parsed.channelId + '」が見つかりません。' });
        var curSlot = null;
        for (var csi = 0; csi < cat.slots.length; csi++) if (cat.slots[csi].channelId === ch.id) { curSlot = cat.slots[csi]; break; }
        var chUrl = (curSlot && curSlot.abemaUrl) || ch.abemaUrl;
        return jsonRes_(200, {
          ok: true, item: {
            id: curSlot ? ('slot_' + curSlot.id) : ('ch_' + ch.id), kind: 'channel',
            title: (curSlot && curSlot.title) || ch.name, subtitle: curSlot ? (ch.name + '（放送中）') : ch.id,
            channelId: ch.id, channelName: ch.name, slotId: curSlot && curSlot.id,
            programId: curSlot && curSlot.programId, seriesId: curSlot && curSlot.seriesId,
            abemaUrl: chUrl, thumbnailUrl: curSlot && curSlot.thumbnailUrl,
            startAt: curSlot && curSlot.startAt, endAt: curSlot && curSlot.endAt,
            regionPolicy: ch.broadcastRegionPolicy, highlight: curSlot && curSlot.highlight,
            content: curSlot && curSlot.content, casts: curSlot && curSlot.casts,
            crews: curSlot && curSlot.crews, copyrights: curSlot && curSlot.copyrights,
            viewCount: curSlot && curSlot.viewCount, commentCount: curSlot && curSlot.commentCount,
            playback: ch.playback,
            commands: abemaBuildCliCommands_({ abemaUrl: chUrl, hlsUrl: ch.playback.hls, outputName: ch.id + '_' + ((curSlot && curSlot.id) || 'live') }),
            extractedAt: nowIso
          }
        });
      }
      if (parsed.kind === 'slot' && parsed.slotId && abemaIsValidId_(parsed.slotId)) {
        var foundSlot = null;
        for (var fsi = 0; fsi < cat.slots.length; fsi++) if (cat.slots[fsi].id === parsed.slotId) { foundSlot = cat.slots[fsi]; break; }
        if (!foundSlot) {
          var sr = UrlFetchApp.fetch(ABEMA_API_BASE_ + '/broadcast/slots/' + encodeURIComponent(parsed.slotId), {
            muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)', 'Origin': 'https://abema.tv', 'Referer': 'https://abema.tv/' }
          });
          if (sr.getResponseCode() === 200) {
            var sj = JSON.parse(sr.getContentText() || '{}');
            if (sj.slot) foundSlot = abemaMapSlot_(sj.slot, chMap);
          }
        }
        if (!foundSlot) return jsonRes_(404, { ok: false, message: '放送枠「' + parsed.slotId + '」の情報を取得できませんでした。' });
        return jsonRes_(200, {
          ok: true, item: {
            id: 'slot_' + foundSlot.id, kind: 'slot', title: foundSlot.title, subtitle: foundSlot.channelName,
            channelId: foundSlot.channelId, channelName: foundSlot.channelName, slotId: foundSlot.id,
            programId: foundSlot.programId, seriesId: foundSlot.seriesId, abemaUrl: foundSlot.abemaUrl,
            thumbnailUrl: foundSlot.thumbnailUrl, startAt: foundSlot.startAt, endAt: foundSlot.endAt,
            regionPolicy: foundSlot.regionPolicyLinear, highlight: foundSlot.highlight, content: foundSlot.content,
            casts: foundSlot.casts, crews: foundSlot.crews, copyrights: foundSlot.copyrights,
            viewCount: foundSlot.viewCount, commentCount: foundSlot.commentCount,
            playback: foundSlot.playback,
            commands: abemaBuildCliCommands_({ abemaUrl: foundSlot.abemaUrl, hlsUrl: foundSlot.playback.hls, outputName: foundSlot.channelId + '_' + foundSlot.id }),
            extractedAt: nowIso
          }
        });
      }
      if (parsed.kind === 'episode' && parsed.programId && abemaIsValidId_(parsed.programId)) {
        var authH = abemaGetAuthHeaders_();
        var liveM = null;
        for (var lmi = 0; lmi < cat.slots.length; lmi++) {
          if (cat.slots[lmi].programId === parsed.programId || (parsed.seriesId && cat.slots[lmi].seriesId === parsed.seriesId)) { liveM = cat.slots[lmi]; break; }
        }
        var vpOk = abemaCheckVodPreview_(parsed.programId);
        var vpUrl = vpOk ? abemaBuildVodPreviewUrl_(parsed.programId) : undefined;
        var epUrl = 'https://abema.tv/video/episode/' + encodeURIComponent(parsed.programId);
        var pbMerged = {};
        if (liveM && liveM.playback) { for (var pk in liveM.playback) pbMerged[pk] = liveM.playback[pk]; }
        if (vpUrl) { pbMerged.vodPreview = vpUrl; if (!pbMerged.hls) pbMerged.hls = vpUrl; }
        return jsonRes_(200, {
          ok: true, item: {
            id: 'ep_' + parsed.programId, kind: 'episode',
            title: (liveM && liveM.title) || ('エピソード ' + parsed.programId),
            subtitle: vpOk ? 'VOD（全編）再生可' : (liveM ? (liveM.channelName + ' で現在放送中') : 'VODエピソードURL'),
            channelId: liveM && liveM.channelId, channelName: liveM && liveM.channelName,
            slotId: liveM && liveM.id, programId: parsed.programId, seriesId: parsed.seriesId,
            abemaUrl: epUrl, thumbnailUrl: liveM && liveM.thumbnailUrl,
            playback: pbMerged,
            commands: abemaBuildCliCommands_({ abemaUrl: epUrl, hlsUrl: pbMerged.hls, outputName: parsed.programId }),
            requiresTokenForVod: !authH && !vpOk,
            note: vpOk ? '公開VOD（Preview HLS）が再生可能です。' : 'このエピソードは公開VOD（Preview）として再生できませんでした。',
            extractedAt: nowIso
          }
        });
      }
      if (parsed.kind === 'series' && parsed.seriesId && abemaIsValidId_(parsed.seriesId)) {
        var serM = null;
        for (var smi = 0; smi < cat.slots.length; smi++) if (cat.slots[smi].seriesId === parsed.seriesId) { serM = cat.slots[smi]; break; }
        var serUrl = 'https://abema.tv/video/title/' + encodeURIComponent(parsed.seriesId);
        return jsonRes_(200, {
          ok: true, item: {
            id: 'series_' + parsed.seriesId, kind: 'series',
            title: (serM && serM.title) || ('シリーズ ' + parsed.seriesId),
            subtitle: serM ? (serM.channelName + ' で現在放送中') : ('シリーズID: ' + parsed.seriesId),
            seriesId: parsed.seriesId, abemaUrl: serUrl, thumbnailUrl: serM && serM.thumbnailUrl,
            playback: (serM && serM.playback) || {},
            commands: abemaBuildCliCommands_({ abemaUrl: serUrl, hlsUrl: serM && serM.playback && serM.playback.hls, outputName: parsed.seriesId }),
            requiresTokenForVod: !abemaGetAuthHeaders_(),
            extractedAt: nowIso
          }
        });
      }
      return jsonRes_(400, { ok: false, message: '入力IDの形式が無効です。' });
    } catch (e) {
      return jsonRes_(502, { ok: false, message: (e && e.message) || 'ストリーム抽出中にエラーが発生しました。' });
    }
  }
  if (pathname === '/api/abema/hls-inspect' && String(method || '').toUpperCase() === 'POST') {
    var iBody = parseJsonBody_(body);
    var rawU = String(iBody.url || '').trim();
    var validU = abemaValidateAllowedUrl_(rawU);
    if (!validU) {
      return jsonRes_(400, { ok: false, url: rawU, httpStatus: 400, geoBlocked: false, message: '許可されていないURLです。ABEMA配信ドメインのHTTPS URLを指定してください。' });
    }
    try {
      var ir = UrlFetchApp.fetch(validU, {
        muteHttpExceptions: true,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)', 'Origin': 'https://abema.tv', 'Referer': 'https://abema.tv/' }
      });
      var ic = ir.getResponseCode();
      var it = ir.getContentText('UTF-8') || '';
      var ict = String(getHeaderCaseInsensitive_(ir.getHeaders() || {}, 'content-type') || '');
      if (ic === 403) {
        return jsonRes_(200, { ok: false, url: validU, httpStatus: 403, contentType: ict, geoBlocked: true, message: 'サーバーからのアクセスが拒否されました（HTTP 403）。日本国内ネットワークからの直接再生またはM3U8テキスト貼り付けをお試しください。', rawSnippet: it.slice(0, 320) });
      }
      if (ic < 200 || ic >= 300) {
        return jsonRes_(200, { ok: false, url: validU, httpStatus: ic, contentType: ict, geoBlocked: false, message: 'M3U8の取得に失敗しました（HTTP ' + ic + '）。' });
      }
      var analysis = abemaParseM3u8Playlist_(it, validU);
      if (analysis.type === 'invalid') {
        return jsonRes_(200, { ok: false, url: validU, httpStatus: ic, contentType: ict, geoBlocked: false, message: '有効なM3U8プレイリスト（#EXTM3U）ではありませんでした。', rawSnippet: it.slice(0, 320) });
      }
      return jsonRes_(200, {
        ok: true, url: validU, httpStatus: ic, contentType: ict, geoBlocked: false,
        message: analysis.type === 'master' ? ('マスタープレイリストを解析しました（' + analysis.variants.length + '画質バリエーション）。') : ('メディアプレイリストを解析しました（' + analysis.segmentCount + 'セグメント）。'),
        analysis: analysis, rawSnippet: it.slice(0, 600)
      });
    } catch (e) {
      return jsonRes_(502, { ok: false, url: validU, httpStatus: 0, geoBlocked: false, message: (e && e.message) || '通信エラーが発生しました。' });
    }
  }
  if (pathname === '/api/abema/vod-search') {
    var vAuth = abemaGetAuthHeaders_();
    if (!vAuth) {
      return jsonRes_(200, {
        ok: false, configured: false,
        message: 'ABEMA VOD検索APIを利用するには、GASのスクリプトプロパティに ABEMA_TOKEN を設定してください。現在はライブ放送カタログの閲覧・再生が利用できます。',
        items: []
      });
    }
    var vq = String(query.q || '').trim();
    if (!vq || vq.length > 120) return jsonRes_(400, { ok: false, configured: true, message: '検索キーワードを入力してください。', items: [] });
    try {
      var vr = UrlFetchApp.fetch(ABEMA_API_BASE_ + '/search?query=' + encodeURIComponent(vq) + '&limit=24', {
        muteHttpExceptions: true, headers: { 'Authorization': vAuth.Authorization, 'User-Agent': 'Mozilla/5.0 (compatible; AbemaStream/1.0)' }
      });
      if (vr.getResponseCode() !== 200) return jsonRes_(vr.getResponseCode() === 401 ? 401 : 502, { ok: false, configured: true, message: 'VOD検索APIがエラーを返しました。', items: [] });
      var vj = JSON.parse(vr.getContentText() || '{}');
      var rProgs = Array.isArray(vj.programs) ? vj.programs : [];
      var vItems = [];
      for (var vpi = 0; vpi < rProgs.length; vpi++) {
        var rp = rProgs[vpi];
        if (!rp || !rp.id || !abemaIsValidId_(rp.id)) continue;
        var ep2 = rp.episode || {}, ser2 = rp.series || {}, lbl2 = rp.label || {};
        var pb2 = abemaSanitizePlayback_(rp.playback);
        vItems.push({
          id: rp.id, seriesId: ser2.id, title: osDecodeHtmlEntities_(ep2.title || rp.title || rp.id),
          seriesTitle: ser2.title ? osDecodeHtmlEntities_(ser2.title) : undefined,
          description: ep2.content ? osDecodeHtmlEntities_(ep2.content) : undefined,
          isFree: lbl2.free === true, abemaUrl: 'https://abema.tv/video/episode/' + encodeURIComponent(rp.id), hlsUrl: pb2.hls
        });
      }
      return jsonRes_(200, { ok: true, configured: true, items: vItems });
    } catch (e) {
      return jsonRes_(502, { ok: false, configured: true, message: 'VOD検索中にエラーが発生しました。', items: [] });
    }
  }
  if (pathname === '/api/abema/export/m3u') {
    try {
      var mCat = abemaFetchCatalog_(false);
      var fCat = String(query.category || 'all');
      var fReg = String(query.region || 'all');
      var fQ = String(query.q || '').trim().toLowerCase();
      var slotByCh = {};
      for (var msi = 0; msi < mCat.slots.length; msi++) if (!slotByCh[mCat.slots[msi].channelId]) slotByCh[mCat.slots[msi].channelId] = mCat.slots[msi];
      var lines = ['#EXTM3U'];
      for (var mci = 0; mci < mCat.channels.length; mci++) {
        var ch2 = mCat.channels[mci];
        if (fCat !== 'all' && ch2.category !== fCat) continue;
        if (fReg === 'global' && ch2.broadcastRegionPolicy !== 0) continue;
        if (fReg === 'japan' && ch2.broadcastRegionPolicy !== 1) continue;
        var sl2 = slotByCh[ch2.id];
        if (fQ) {
          var hay = (ch2.id + ' ' + ch2.name + ' ' + ((sl2 && sl2.title) || '') + ' ' + ((sl2 && sl2.casts && sl2.casts.join(' ')) || '')).toLowerCase();
          if (hay.indexOf(fQ) === -1) continue;
        }
        if (!ch2.playback || !ch2.playback.hls) continue;
        var sName = ((sl2 ? (ch2.name + ' - ' + sl2.title) : ch2.name)).replace(/[\r\n,]+/g, ' ').trim();
        var sGrp = (ABEMA_CATEGORY_LABELS_[ch2.category] || 'ABEMA').replace(/["\r\n]+/g, '');
        var logoA = (sl2 && sl2.thumbnailUrl) ? (' tvg-logo="' + sl2.thumbnailUrl.replace(/"/g, '') + '"') : '';
        lines.push('#EXTINF:-1 tvg-id="' + ch2.id + '"' + logoA + ' group-title="' + sGrp + '",' + sName);
        lines.push('#EXTVLCOPT:http-referrer=https://abema.tv/');
        lines.push(ch2.playback.hls);
      }
      var safeTag = fCat.replace(/[^a-z0-9_-]/gi, '') || 'all';
      return textRes_(200, lines.join('\n') + '\n', 'audio/x-mpegurl; charset=utf-8', {
        'Content-Disposition': 'attachment; filename="abema_' + safeTag + '.m3u"'
      });
    } catch (e) {
      return jsonRes_(502, { ok: false, message: 'M3U生成に失敗しました。' });
    }
  }
  return jsonRes_(501, { ok: false, message: 'このABEMAエンドポイントはGAS版では非対応です' });
}

/* ---------- Kaito Downloader (Invidious + YouTube oEmbed, pure HTTP) ---------- */

var DL_INVIDIOUS_INSTANCES_ = [
  'https://yt.omada.cafe',
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://invidious.privacydev.net',
  'https://invidious.drgns.space',
  'https://vid.puffyan.us',
  'https://inv.tux.pizza',
  'https://invidious.flokinet.to',
  'https://yewtu.be'
];

function dlExtractVideoId_(input) {
  if (!input) return null;
  var trimmed = String(input).trim().replace(/^["'＜<]|["'＞>]$/g, '');
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  var pats = [
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([\w-]{11})/,
    /[?&]v=([\w-]{11})/,
    /([\w-]{11})/
  ];
  for (var i = 0; i < pats.length; i++) {
    var m = trimmed.match(pats[i]);
    if (m && m[1] && m[1].length === 11) return m[1];
  }
  return null;
}

function dlFormatBytes_(bytes) {
  if (!bytes) return 'サイズ不明';
  var num = typeof bytes === 'string' ? parseInt(bytes, 10) : Number(bytes);
  if (!num || isNaN(num) || num <= 0) return 'サイズ不明';
  var units = ['B', 'KB', 'MB', 'GB'];
  var i = 0, size = num;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return size.toFixed(1) + ' ' + units[i];
}

function dlFetchInvidious_(endpoint) {
  for (var i = 0; i < DL_INVIDIOUS_INSTANCES_.length; i++) {
    var inst = DL_INVIDIOUS_INSTANCES_[i];
    try {
      var resp = UrlFetchApp.fetch(inst + endpoint, {
        method: 'get', muteHttpExceptions: true,
        headers: { 'User-Agent': NICO_UA, 'Accept': 'application/json' }
      });
      if (resp.getResponseCode() === 200) {
        return { data: JSON.parse(resp.getContentText() || '{}'), instance: inst };
      }
    } catch (e) {}
  }
  throw new Error('Invidious APIへ接続できませんでした。');
}

function dlFetchImageBase64_(imageUrl, videoId) {
  if (imageUrl && imageUrl.indexOf('data:') === 0) return imageUrl;
  var tries = [];
  if (imageUrl) {
    var u = String(imageUrl);
    if (u.indexOf('//') === 0) u = 'https:' + u;
    if (u.charAt(0) === '/') u = 'https://i.ytimg.com' + u;
    tries.push(u);
  }
  if (videoId) {
    tries.push('https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg');
    tries.push('https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg');
  }
  for (var i = 0; i < tries.length; i++) {
    try {
      validatePublicUrl_(tries[i]);
      var r = UrlFetchApp.fetch(tries[i], {
        muteHttpExceptions: true,
        headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.youtube.com/' }
      });
      if (r.getResponseCode() === 200) {
        var bytes = r.getContent();
        if (bytes.length > 500 && bytes.length < 1500000) {
          var ct = String(getHeaderCaseInsensitive_(r.getHeaders() || {}, 'content-type') || 'image/jpeg').split(';')[0].trim();
          return 'data:' + ct + ';base64,' + Utilities.base64Encode(bytes);
        }
      }
    } catch (e) {}
  }
  if (videoId) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">' +
      '<rect width="640" height="360" fill="#050505"/><circle cx="320" cy="180" r="44" fill="#dc2626"/>' +
      '<polygon points="310,162 338,180 310,198" fill="#ffffff"/>' +
      '<text x="320" y="255" font-family="sans-serif" font-size="16" font-weight="bold" fill="#ef4444" text-anchor="middle">YouTube Video (' + videoId + ')</text></svg>';
    return 'data:image/svg+xml;base64,' + Utilities.base64Encode(Utilities.newBlob(svg, 'image/svg+xml').getBytes());
  }
  return imageUrl || '';
}

function dlIsAllowedUrl_(rawUrl) {
  try {
    var p = parseUrlParts_(rawUrl);
    if (!p || (p.protocol !== 'https:' && p.protocol !== 'http:')) return false;
    validatePublicUrl_(rawUrl);
    var host = p.host.toLowerCase();
    if (host === 'googlevideo.com' || host.slice(-16) === '.googlevideo.com') return true;
    for (var i = 0; i < DL_INVIDIOUS_INSTANCES_.length; i++) {
      var ip = parseUrlParts_(DL_INVIDIOUS_INSTANCES_[i]);
      if (ip && ip.host.toLowerCase() === host) return true;
    }
    return false;
  } catch (e) { return false; }
}

function dlBuildCandidateUrls_(rawUrl, videoIdParam, itagParam, formatType) {
  var vid = dlExtractVideoId_(videoIdParam) || (rawUrl.match(/[?&]id=([\w-]{11})/) || [])[1] || '';
  var itag = itagParam || (formatType === 'audio' ? '140' : formatType === '720p' ? '22' : formatType === '1080p' ? '137' : '18');
  var urls = [];
  if (rawUrl && dlIsAllowedUrl_(rawUrl)) urls.push(rawUrl);
  if (vid) {
    for (var i = 0; i < 4 && i < DL_INVIDIOUS_INSTANCES_.length; i++) {
      urls.push(DL_INVIDIOUS_INSTANCES_[i] + '/latest_version?id=' + encodeURIComponent(vid) + '&itag=' + encodeURIComponent(itag));
    }
  }
  return { urls: urls, videoId: vid, itag: itag };
}

function dlFetchMedia_(urls, reqHeaders) {
  var hdrs = { 'User-Agent': NICO_UA, 'Referer': 'https://www.youtube.com/' };
  var rangeHdr = getHeaderCaseInsensitive_(reqHeaders, 'range');
  if (rangeHdr) hdrs['Range'] = rangeHdr;
  for (var i = 0; i < urls.length; i++) {
    if (!dlIsAllowedUrl_(urls[i])) continue;
    try {
      var r = UrlFetchApp.fetch(urls[i], { method: 'get', muteHttpExceptions: true, headers: hdrs });
      var code = r.getResponseCode();
      var ct = String(getHeaderCaseInsensitive_(r.getHeaders() || {}, 'content-type') || '').toLowerCase();
      if ((code === 200 || code === 206) && ct.indexOf('text/html') !== 0 && ct.indexOf('application/json') !== 0) {
        return r;
      }
    } catch (e) {}
  }
  return null;
}

function handleDownloaderApi_(pathname, query, reqHeaders) {
  if (pathname === '/api/dl-yt/video-info') {
    var q = String(query.v || query.url || query.q || '').trim();
    if (!q) return jsonRes_(400, { error: '動画URLまたはIDを入力してください。' });
    var videoId = dlExtractVideoId_(q);
    if (!videoId) return jsonRes_(400, { error: '有効なYouTube動画ID/URLが見つかりませんでした。' });
    var data = null;
    var instanceUsed = 'Invidious (Auto)';
    try {
      var inv = dlFetchInvidious_('/api/v1/videos/' + videoId);
      data = inv.data;
      instanceUsed = inv.instance;
    } catch (e) {
      try {
        var oe = UrlFetchApp.fetch('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + videoId + '&format=json', { muteHttpExceptions: true });
        if (oe.getResponseCode() === 200) {
          var oed = JSON.parse(oe.getContentText() || '{}');
          data = {
            title: oed.title || ('YouTube Video (' + videoId + ')'),
            author: oed.author_name || 'YouTube Creator',
            authorUrl: oed.author_url || '',
            description: '動画情報を取得しました。',
            lengthSeconds: 0, viewCount: 0, publishedText: 'YouTube',
            formatStreams: [{ qualityLabel: '360p', container: 'mp4', type: 'video/mp4', url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=18', clen: 0 }],
            adaptiveFormats: [{ type: 'audio/mp4', container: 'm4a', audioQuality: 'AUDIO_QUALITY_MEDIUM', url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=140', clen: 0 }]
          };
          instanceUsed = 'YouTube oEmbed Fallback';
        }
      } catch (e2) {}
    }
    if (!data) {
      data = {
        title: 'YouTube 動画 (' + videoId + ')',
        author: 'YouTube クリエイター',
        authorUrl: 'https://www.youtube.com/watch?v=' + videoId,
        description: '動画情報を解析しました。',
        lengthSeconds: 0, viewCount: 0, publishedText: 'YouTube',
        formatStreams: [{ qualityLabel: '360p', container: 'mp4', type: 'video/mp4', url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=18', clen: 0 }],
        adaptiveFormats: [{ type: 'audio/mp4', container: 'm4a', audioQuality: 'AUDIO_QUALITY_MEDIUM', url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=140', clen: 0 }]
      };
      instanceUsed = 'Direct Stream Generator';
    }
    var rawThumb = 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg';
    if (Array.isArray(data.videoThumbnails) && data.videoThumbnails.length > 0) {
      var bt = data.videoThumbnails[0];
      for (var ti = 0; ti < data.videoThumbnails.length; ti++) {
        var qv = data.videoThumbnails[ti].quality;
        if (qv === 'maxres' || qv === 'high' || qv === 'medium') { bt = data.videoThumbnails[ti]; break; }
      }
      if (bt && bt.url) rawThumb = bt.url;
    }
    var b64Thumb = dlFetchImageBase64_(rawThumb, videoId);
    var allFormats = [];
    if (Array.isArray(data.formatStreams)) {
      for (var fi = 0; fi < data.formatStreams.length; fi++) {
        var fs = data.formatStreams[fi];
        var ql = String(fs.qualityLabel || (fs.height || 720) + 'p');
        allFormats.push({
          id: 'fs_' + (fs.qualityLabel || fs.resolution || 'std') + '_' + (fs.container || 'mp4'),
          qualityLabel: ql,
          formatType: ql.indexOf('360p') !== -1 ? '360p' : (ql.indexOf('720p') !== -1 ? '720p' : 'other'),
          container: fs.container || 'mp4', mimeType: fs.type || ('video/' + (fs.container || 'mp4')),
          hasVideo: true, hasAudio: true, url: fs.url,
          isGoogleVideo: Boolean(fs.url && fs.url.indexOf('googlevideo.com') !== -1),
          sizeFormatted: dlFormatBytes_(fs.size || fs.clen), bitrate: fs.bitrate
        });
      }
    }
    if (Array.isArray(data.adaptiveFormats)) {
      for (var ai = 0; ai < data.adaptiveFormats.length; ai++) {
        var af = data.adaptiveFormats[ai];
        var isAudio = Boolean((af.type && af.type.indexOf('audio') !== -1) || (!af.qualityLabel && af.audioQuality));
        var ft = isAudio ? 'audio' : (String(af.qualityLabel || '').indexOf('1080p') !== -1 ? '1080p' : (String(af.qualityLabel || '').indexOf('720p') !== -1 ? '720p' : (String(af.qualityLabel || '').indexOf('360p') !== -1 ? '360p' : 'other')));
        allFormats.push({
          id: 'af_' + (af.qualityLabel || 'audio') + '_' + (af.container || 'm4a') + '_' + (af.encoding || 'stream'),
          qualityLabel: isAudio ? '音声 (MP3)' : (af.qualityLabel || ((af.height || 'HD') + 'p (映像のみ)')),
          formatType: ft, container: af.container || (isAudio ? 'mp3' : 'mp4'),
          mimeType: af.type || (isAudio ? 'audio/mp3' : 'video/mp4'),
          hasVideo: !isAudio, hasAudio: isAudio, url: af.url,
          isGoogleVideo: Boolean(af.url && af.url.indexOf('googlevideo.com') !== -1),
          sizeFormatted: dlFormatBytes_(af.clen || af.size), bitrate: af.bitrate
        });
      }
    }
    var p360 = allFormats.filter(function (f) { return f.hasVideo && f.hasAudio && (f.qualityLabel.indexOf('360p') !== -1 || f.formatType === '360p'); })[0];
    if (!p360) {
      p360 = { id: 'fb_360p', qualityLabel: '360p (標準)', formatType: '360p', container: 'mp4', mimeType: 'video/mp4', hasVideo: true, hasAudio: true, url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=18', isGoogleVideo: false, sizeFormatted: '標準 (MP4)' };
      allFormats.push(p360);
    }
    var p1080 = allFormats.filter(function (f) { return f.hasVideo && f.qualityLabel.indexOf('1080p') !== -1; })[0];
    if (!p1080) {
      p1080 = { id: 'fb_1080p', qualityLabel: '1080p (映像のみ)', formatType: '1080p', container: 'mp4', mimeType: 'video/mp4', hasVideo: true, hasAudio: false, url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=137', isGoogleVideo: false, sizeFormatted: '1080p HD (映像のみ)' };
      allFormats.push(p1080);
    }
    var audioOnly = allFormats.filter(function (f) { return !f.hasVideo && f.hasAudio; });
    if (audioOnly.length === 0) {
      var fbA = { id: 'fb_audio', qualityLabel: '音声 (MP3)', formatType: 'audio', container: 'mp3', mimeType: 'audio/mp3', hasVideo: false, hasAudio: true, url: 'https://yt.omada.cafe/latest_version?id=' + videoId + '&itag=140', isGoogleVideo: false, sizeFormatted: '軽量 (MP3)' };
      audioOnly = [fbA]; allFormats.push(fbA);
    }
    return jsonRes_(200, {
      videoId: videoId, title: data.title || 'Untitled Video', description: data.description || '',
      author: data.author || 'Unknown Channel', authorUrl: data.authorUrl || '',
      lengthSeconds: data.lengthSeconds || 0, viewCount: data.viewCount || 0, publishedText: data.publishedText || '',
      thumbnailUrl: b64Thumb, rawThumbnailUrl: rawThumb,
      formats: { p360: p360, audioOnly: audioOnly, p1080pVideoOnly: p1080, allFormats: allFormats },
      invidiousInstanceUsed: instanceUsed
    });
  }
  if (pathname === '/api/dl-yt/search') {
    var sq = String(query.q || '').trim();
    if (!sq) return jsonRes_(400, { error: '検索キーワードを入力してください。' });
    try {
      var sInv = dlFetchInvidious_('/api/v1/search?q=' + encodeURIComponent(sq) + '&type=video');
      var arr = Array.isArray(sInv.data) ? sInv.data.slice(0, 12) : [];
      var results = arr.map(function (item) {
        var rThumb = (item.videoThumbnails && item.videoThumbnails[0] && item.videoThumbnails[0].url) || ('https://i.ytimg.com/vi/' + item.videoId + '/hqdefault.jpg');
        return {
          videoId: item.videoId, title: item.title, author: item.author,
          lengthSeconds: item.lengthSeconds || 0, viewCount: item.viewCount || 0, publishedText: item.publishedText || '',
          thumbnailUrl: rThumb, rawThumbnailUrl: rThumb
        };
      });
      return jsonRes_(200, { results: results });
    } catch (e) {
      return jsonRes_(500, { error: '動画の検索に失敗しました。' });
    }
  }
  if (pathname === '/api/dl-yt/trending') {
    try {
      var tInv = dlFetchInvidious_('/api/v1/trending');
      var tArr = Array.isArray(tInv.data) ? tInv.data.slice(0, 12) : [];
      var tResults = tArr.map(function (item) {
        var rThumb = (item.videoThumbnails && item.videoThumbnails[0] && item.videoThumbnails[0].url) || ('https://i.ytimg.com/vi/' + item.videoId + '/hqdefault.jpg');
        return {
          videoId: item.videoId, title: item.title, author: item.author,
          lengthSeconds: item.lengthSeconds || 0, viewCount: item.viewCount || 0, publishedText: item.publishedText || '',
          thumbnailUrl: rThumb, rawThumbnailUrl: rThumb
        };
      });
      return jsonRes_(200, { results: tResults });
    } catch (e) {
      return jsonRes_(200, { results: [] });
    }
  }
  if (pathname === '/api/dl-yt/thumbnail-base64') {
    return jsonRes_(200, { thumbnailUrl: dlFetchImageBase64_(String(query.url || ''), String(query.videoId || '')) });
  }
  if (pathname === '/api/dl-yt/download-proxy' || pathname === '/api/dl-yt/stream-player') {
    var rawU = String(query.url || '').trim();
    var vidP = String(query.videoId || '').trim();
    var fType = String(query.formatType || '360p');
    var itagP = String(query.itag || '').trim();
    if (!rawU && !vidP) return jsonRes_(400, { error: 'No stream URL provided' });
    var cands = dlBuildCandidateUrls_(rawU, vidP, itagP, fType);
    var resp = dlFetchMedia_(cands.urls, reqHeaders);
    if (!resp) return jsonRes_(502, { error: '動画ストリームの取得に失敗しました。' });
    var bytes = resp.getContent();
    if (bytes.length > BILI_MAX_BYTES_) {
      return jsonRes_(413, { error: '動画サイズが大きすぎるためGAS経由では直接取得できません（約8MB上限）。直接URLをご利用ください。' });
    }
    var rHdrs = resp.getHeaders() || {};
    var ct = String(getHeaderCaseInsensitive_(rHdrs, 'content-type') || (fType === 'audio' ? 'audio/mp4' : 'video/mp4'));
    var outHdrs = { 'Accept-Ranges': 'bytes', 'Content-Length': String(bytes.length) };
    var cr = getHeaderCaseInsensitive_(rHdrs, 'content-range');
    if (cr) outHdrs['Content-Range'] = String(cr);
    if (pathname === '/api/dl-yt/download-proxy') {
      var fname = String(query.filename || 'video.mp4').replace(/[\r\n"]/g, '_');
      outHdrs['Content-Disposition'] = 'attachment; filename="' + fname + '"';
    }
    return bytesRes_(resp.getResponseCode(), bytes, ct, outHdrs);
  }
  return jsonRes_(404, { error: 'Not found' });
}

/* ---------- NicoNico Pure-HTTP HLS Proxy (master.m3u8 / proxy / segment) ---------- */

function nicoExtractSetCookies_(resp) {
  var hdrs = (resp.getAllHeaders ? resp.getAllHeaders() : resp.getHeaders()) || {};
  var raw = null;
  for (var k in hdrs) {
    if (hdrs.hasOwnProperty(k) && k.toLowerCase() === 'set-cookie') {
      raw = hdrs[k];
      break;
    }
  }
  if (!raw) return [];
  var arr = Array.isArray(raw) ? raw : [raw];
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    if (typeof arr[i] === 'string' && arr[i].trim()) {
      out.push(arr[i].split(';')[0].trim());
    }
  }
  return out;
}

function nicoGetLiveStream_(id, quality, forceRefresh) {
  var cleanId = String(id || '').replace(/[^a-zA-Z0-9]/g, '');
  if (!cleanId) return null;
  var qKey = String(quality || '720');
  var cache = CacheService.getScriptCache();
  var ck = 'nico_hls_s_' + cleanId + '_' + qKey;
  if (!forceRefresh) {
    try {
      var hit = cache.get(ck);
      if (hit) return JSON.parse(hit);
    } catch (e) {}
  }
  try {
    var htmlRes = UrlFetchApp.fetch('https://www.nicovideo.jp/watch/' + cleanId, {
      method: 'get', muteHttpExceptions: true,
      headers: {
        'User-Agent': NICO_UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
      }
    });
    var htmlCookies = nicoExtractSetCookies_(htmlRes);
    var cookieHeader = htmlCookies.join('; ');
    var html = htmlRes.getContentText('UTF-8') || '';
    var m = html.match(/name="server-response"[^>]*content="([^"]+)"/) || html.match(/content="([^"]+)"[^>]*name="server-response"/);
    if (!m) return null;
    var parsed = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    var w = parsed && parsed.data && parsed.data.response && parsed.data.response['$watchV4'];
    var media = w && w.data && w.data.media;
    var accessRightKey = media && media.accessRightKey;
    var trackId = w && w.data && w.data.client && w.data.client.watchTrackId;
    if (!accessRightKey || !trackId || !media.contents || !Array.isArray(media.contents.videos) || !media.contents.videos.length) return null;

    var extractH = function (vidId) { var hm = String(vidId || '').match(/(\d+)p/); return hm ? parseInt(hm[1], 10) : 360; };
    var targetH = parseInt(qKey, 10) || 720;
    var avail = media.contents.videos.filter(function (v) { return v.isAvailable; });
    var sorted = (avail.length ? avail : media.contents.videos).slice().sort(function (a, b) { return extractH(b.id) - extractH(a.id); });
    var under = sorted.filter(function (v) { return extractH(v.id) <= targetH; });
    var reg = under.filter(function (v) { return String(v.id || '').indexOf('lowest') === -1; });
    var pool = reg.length ? reg : (under.length ? under : [sorted[sorted.length - 1]]);
    var seen = {}, abr = [];
    for (var i = 0; i < pool.length; i++) {
      var h = extractH(pool[i].id);
      if (!seen[h]) { seen[h] = true; abr.push(pool[i]); }
    }
    var vChoice = abr[0] || pool[0];
    var aChoice = (media.contents.audios || []).filter(function (a) { return a.isAvailable; })[0] || media.contents.audios[0];
    var outputs = (abr.length ? abr : [vChoice]).slice(0, 4).map(function (v) { return [v.id, aChoice.id]; });

    var postHeaders = {
      'Accept': 'application/json;charset=utf-8',
      'Content-Type': 'application/json',
      'X-Access-Right-Key': accessRightKey,
      'X-Request-With': 'https://www.nicovideo.jp',
      'X-Frontend-Id': '6',
      'X-Frontend-Version': '0',
      'Cookie': cookieHeader,
      'User-Agent': NICO_UA,
      'Origin': 'https://www.nicovideo.jp',
      'Referer': 'https://www.nicovideo.jp/watch/' + cleanId
    };
    var postRes = UrlFetchApp.fetch('https://nvapi.nicovideo.jp/v1/watch/' + cleanId + '/access-rights/hls?actionTrackId=' + encodeURIComponent(trackId), {
      method: 'post', muteHttpExceptions: true, headers: postHeaders, payload: JSON.stringify({ outputs: outputs })
    });
    if (postRes.getResponseCode() < 200 || postRes.getResponseCode() >= 300) {
      postRes = UrlFetchApp.fetch('https://nvapi.nicovideo.jp/v1/watch/' + cleanId + '/access-rights/hls?actionTrackId=' + encodeURIComponent(trackId), {
        method: 'post', muteHttpExceptions: true, headers: postHeaders, payload: JSON.stringify({ outputs: [[vChoice.id, aChoice.id]] })
      });
    }
    if (postRes.getResponseCode() < 200 || postRes.getResponseCode() >= 300) return null;
    var postCookies = nicoExtractSetCookies_(postRes);
    var allCookies = htmlCookies.concat(postCookies).join('; ');
    var pJson = JSON.parse(postRes.getContentText() || '{}');
    var m3u8Url = pJson && pJson.data && pJson.data.contentUrl;
    if (!m3u8Url) return null;
    var session = { m3u8Url: m3u8Url, cookieHeader: allCookies };
    try { cache.put(ck, JSON.stringify(session), 600); } catch (e) {}
    return session;
  } catch (e) {
    return null;
  }
}

function handleNicoHlsMaster_(rawId, query) {
  var id = decodeURIComponent(rawId);
  var quality = String(query.quality || query.q || '720');
  var audioOnly = query.audioOnly === '1' || query.audioOnly === 'true';
  var session = nicoGetLiveStream_(id, quality, false);
  if (!session) return jsonRes_(502, { error: '動画ストリームを取得できませんでした' });
  try {
    validatePublicUrl_(session.m3u8Url);
    var resp = UrlFetchApp.fetch(session.m3u8Url, {
      method: 'get', muteHttpExceptions: true,
      headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.nicovideo.jp/', 'Cookie': session.cookieHeader }
    });
    if (resp.getResponseCode() === 403 || resp.getResponseCode() === 410) {
      session = nicoGetLiveStream_(id, quality, true);
      if (!session) return textRes_(502, 'Stream refresh failed');
      resp = UrlFetchApp.fetch(session.m3u8Url, {
        method: 'get', muteHttpExceptions: true,
        headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.nicovideo.jp/', 'Cookie': session.cookieHeader }
      });
    }
    if (resp.getResponseCode() < 200 || resp.getResponseCode() >= 300) return textRes_(resp.getResponseCode(), 'Upstream playlist error');
    var text = resp.getContentText('UTF-8') || '';
    var tk = sealToken_({ c: session.cookieHeader });
    var tkQuery = tk ? ('&tk=' + encodeURIComponent(tk)) : '';

    if (audioOnly) {
      var am = text.match(/#EXT-X-MEDIA:[^\r\n]*TYPE=AUDIO[^\r\n]*URI="([^"]+)"/i);
      if (am && am[1]) {
        var audioSubUrl = resolveUrl_(session.m3u8Url, am[1]);
        validatePublicUrl_(audioSubUrl);
        var aResp = UrlFetchApp.fetch(audioSubUrl, {
          method: 'get', muteHttpExceptions: true,
          headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.nicovideo.jp/', 'Cookie': session.cookieHeader }
        });
        if (aResp.getResponseCode() >= 200 && aResp.getResponseCode() < 300) {
          var aText = aResp.getContentText('UTF-8') || '';
          aText = aText.replace(/(URI=")([^"]+)(")/g, function (_m, p1, uri, p3) {
            return p1 + '/api/nico/hls/segment?id=' + encodeURIComponent(id) + '&q=' + encodeURIComponent(quality) + tkQuery + '&url=' + encodeURIComponent(resolveUrl_(audioSubUrl, uri)) + p3;
          });
          aText = aText.split(/\r?\n/).map(function (line) {
            var tr = line.trim();
            if (tr && tr.charAt(0) !== '#') {
              return '/api/nico/hls/segment?id=' + encodeURIComponent(id) + '&q=' + encodeURIComponent(quality) + tkQuery + '&url=' + encodeURIComponent(resolveUrl_(audioSubUrl, tr));
            }
            return line;
          }).join('\n');
          return textRes_(200, aText, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache' });
        }
      }
    }

    text = text.replace(/(URI=")([^"]+)(")/g, function (_m, p1, uri, p3) {
      return p1 + '/api/nico/hls/proxy?id=' + encodeURIComponent(id) + '&q=' + encodeURIComponent(quality) + tkQuery + '&url=' + encodeURIComponent(resolveUrl_(session.m3u8Url, uri)) + p3;
    });
    text = text.split(/\r?\n/).map(function (line) {
      var tr = line.trim();
      if (tr && tr.charAt(0) !== '#') {
        return '/api/nico/hls/proxy?id=' + encodeURIComponent(id) + '&q=' + encodeURIComponent(quality) + tkQuery + '&url=' + encodeURIComponent(resolveUrl_(session.m3u8Url, tr));
      }
      return line;
    }).join('\n');
    return textRes_(200, text, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache' });
  } catch (e) {
    return textRes_(500, (e && e.message) || 'HLS master error');
  }
}

function handleNicoHlsProxy_(query) {
  var id = String(query.id || '');
  var url = String(query.url || '');
  var quality = String(query.q || '720');
  var rawTk = String(query.tk || '');
  if (!url || !id) return textRes_(400, 'Missing params');
  try { validatePublicUrl_(url); } catch (e) { return textRes_(400, 'Invalid URL'); }

  var unsealed = rawTk ? unsealToken_(rawTk) : null;
  var cookieHeader = (unsealed && typeof unsealed.c === 'string') ? unsealed.c : '';
  var activeTk = rawTk;
  if (!cookieHeader) {
    var session = nicoGetLiveStream_(id, quality, false);
    cookieHeader = session ? session.cookieHeader : '';
    if (cookieHeader) activeTk = sealToken_({ c: cookieHeader });
  }
  try {
    var resp = UrlFetchApp.fetch(url, {
      method: 'get', muteHttpExceptions: true,
      headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.nicovideo.jp/', 'Cookie': cookieHeader }
    });
    if ((resp.getResponseCode() === 403 || resp.getResponseCode() === 410) && !rawTk) {
      var ref = nicoGetLiveStream_(id, quality, true);
      if (ref) {
        cookieHeader = ref.cookieHeader;
        activeTk = sealToken_({ c: cookieHeader });
        resp = UrlFetchApp.fetch(url, {
          method: 'get', muteHttpExceptions: true,
          headers: { 'User-Agent': NICO_UA, 'Referer': 'https://www.nicovideo.jp/', 'Cookie': cookieHeader }
        });
      }
    }
    if (resp.getResponseCode() < 200 || resp.getResponseCode() >= 300) return textRes_(resp.getResponseCode(), 'Upstream media playlist error');
    var text = resp.getContentText('UTF-8') || '';
    var tkQuery = activeTk ? ('&tk=' + encodeURIComponent(activeTk)) : '';
    text = text.replace(/(URI=")([^"]+)(")/g, function (_m, p1, uri, p3) {
      return p1 + '/api/nico/hls/segment?id=' + encodeURIComponent(id) + '&q=' + encodeURIComponent(quality) + tkQuery + '&url=' + encodeURIComponent(resolveUrl_(url, uri)) + p3;
    });
    text = text.split(/\r?\n/).map(function (line) {
      var tr = line.trim();
      if (tr && tr.charAt(0) !== '#') {
        return '/api/nico/hls/segment?id=' + encodeURIComponent(id) + '&q=' + encodeURIComponent(quality) + tkQuery + '&url=' + encodeURIComponent(resolveUrl_(url, tr));
      }
      return line;
    }).join('\n');
    return textRes_(200, text, 'application/vnd.apple.mpegurl', { 'Cache-Control': 'no-cache' });
  } catch (e) {
    return textRes_(500, (e && e.message) || 'HLS proxy error');
  }
}

function handleNicoHlsSegment_(query, reqHeaders) {
  var id = String(query.id || '');
  var url = String(query.url || '');
  var quality = String(query.q || '720');
  var rawTk = String(query.tk || '');
  if (!url || !id) return textRes_(400, 'Missing params');
  try { validatePublicUrl_(url); } catch (e) { return textRes_(400, 'Invalid URL'); }

  var unsealed = rawTk ? unsealToken_(rawTk) : null;
  var cookieHeader = (unsealed && typeof unsealed.c === 'string') ? unsealed.c : '';
  if (!cookieHeader) {
    var session = nicoGetLiveStream_(id, quality, false);
    cookieHeader = session ? session.cookieHeader : '';
  }
  var hdrs = { 'User-Agent': NICO_UA, 'Referer': 'https://www.nicovideo.jp/', 'Origin': 'https://www.nicovideo.jp' };
  if (cookieHeader) hdrs['Cookie'] = cookieHeader;
  var rangeHdr = getHeaderCaseInsensitive_(reqHeaders, 'range');
  if (rangeHdr) hdrs['Range'] = rangeHdr;

  try {
    var resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, headers: hdrs });
    if ((resp.getResponseCode() === 403 || resp.getResponseCode() === 410) && !rawTk) {
      var ref = nicoGetLiveStream_(id, quality, true);
      if (ref && ref.cookieHeader) {
        hdrs['Cookie'] = ref.cookieHeader;
        resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, headers: hdrs });
      }
    }
    var bytes = resp.getContent();
    if (bytes.length > BILI_MAX_BYTES_) return jsonRes_(413, { error: 'Segment too large for GAS' });
    var rHdrs = resp.getHeaders() || {};
    var ct = String(getHeaderCaseInsensitive_(rHdrs, 'content-type') || 'video/mp4');
    var outHdrs = { 'Accept-Ranges': 'bytes', 'Content-Length': String(bytes.length), 'Cache-Control': 'private, max-age=300' };
    var cr = getHeaderCaseInsensitive_(rHdrs, 'content-range');
    if (cr) outHdrs['Content-Range'] = String(cr);
    return bytesRes_(resp.getResponseCode(), bytes, ct, outHdrs);
  } catch (e) {
    return jsonRes_(500, { error: 'Segment proxy error' });
  }
}

/* ---------- Main Router (called by google.script.run) ---------- */

function apiRequest(reqUrl, method, headers, body) {
  try {
    var raw = String(reqUrl || '');
    var qIdx = raw.indexOf('?');
    var pathname = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
    var query = qIdx >= 0 ? parseQuery_(raw.slice(qIdx + 1)) : {};
    var safeHeaders = (headers && typeof headers === 'object') ? headers : {};
    safeHeaders.__query = query;

    if (pathname === '/api/health') {
      return jsonRes_(200, { ok: true, status: 'ok', runtime: 'gas' });
    }
    if (pathname.indexOf('/api/os/') === 0) {
      return handleOsApi_(pathname, method, safeHeaders, body);
    }
    if (pathname.indexOf('/api/bili/') === 0) {
      return handleBiliApi_(pathname, method, query, safeHeaders, body);
    }
    if (pathname.indexOf('/api/abema/') === 0) {
      return handleAbemaApi_(pathname, method, query, safeHeaders, body);
    }
    if (pathname.indexOf('/api/dl-yt/') === 0) {
      return handleDownloaderApi_(pathname, query, safeHeaders);
    }
    if (pathname.indexOf('/api/music/') === 0) {
      return handleMusicApi_(pathname, method, query, safeHeaders, body);
    }
    if (pathname === '/api/telemetry/playback' && String(method || '').toUpperCase() === 'POST') {
      return handleGmusicPlaybackTelemetry_(body);
    }
    if (pathname === '/api/thumb-base64' || pathname === '/api/nico-base64') {
      return handleThumb_(query.url || '', true);
    }
    if (pathname === '/api/thumb') {
      return handleThumb_(query.url || '', false);
    }
    if (pathname === '/api/iptv/countries') {
      return handleIptvCountries_();
    }
    if (pathname === '/api/iptv/sign' && String(method || '').toUpperCase() === 'POST') {
      return handleIptvSign_(body);
    }
    if (pathname === '/api/iptv/channels') {
      return handleIptvChannels_(query);
    }
    if (pathname === '/api/iptv/hls') {
      return handleIptvHls_(query, safeHeaders);
    }
    if (pathname === '/api/gmusic/search') {
      return handleGmusicSearch_(query);
    }
    if (pathname === '/api/gmusic/suggestions') {
      return handleGmusicSuggestions_(query);
    }
    if (pathname === '/api/gmusic/related') {
      return handleGmusicRelated_(query);
    }
    if (pathname === '/api/gmusic/charts') {
      return handleGmusicCharts_(query);
    }
    if (pathname === '/api/gmusic/lyrics') {
      return handleGmusicLyrics_(query);
    }
    if (pathname === '/api/nico/search' || pathname === '/api/search' || pathname === '/api/recommend') {
      return handleNicoSearch_(query);
    }
    if (pathname === '/api/nico/ranking') {
      return handleNicoRanking_(query);
    }
    var mVideo = pathname.match(/^\/api\/nico\/video\/([^\/]+)$/);
    if (mVideo) return handleNicoVideo_(mVideo[1]);

    var mComments = pathname.match(/^\/api\/nico\/comments\/([^\/]+)$/);
    if (mComments) return handleNicoComments_(mComments[1]);

    var mRelated = pathname.match(/^\/api\/nico\/related\/([^\/]+)$/);
    if (mRelated) return handleNicoRelated_(mRelated[1]);

    if (pathname === '/api/nico/live' || pathname === '/api/nico/live/search') {
      return handleNicoLiveSearch_(query);
    }
    var mDic = pathname.match(/^\/api\/nico\/dic\/(.+)$/);
    if (mDic) return handleNicoDic_(mDic[1]);

    var mNicoMaster = pathname.match(/^\/api\/nico\/hls\/([^\/]+)\/master\.m3u8$/);
    if (mNicoMaster) return handleNicoHlsMaster_(mNicoMaster[1], query);

    if (pathname === '/api/nico/hls/proxy') {
      return handleNicoHlsProxy_(query);
    }
    if (pathname === '/api/nico/hls/segment') {
      return handleNicoHlsSegment_(query, safeHeaders);
    }

    return jsonRes_(501, { ok: false, success: false, error: 'この機能はGAS版では非対応です' });
  } catch (err) {
    return jsonRes_(502, {
      ok: false,
      success: false,
      error: (err && err.message) ? String(err.message) : 'GASバックエンドエラー'
    });
  }
}
