import express from "express";
import { Readable } from "stream";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function registerDownloaderRoutes(app: express.Express) {

// List of public Invidious instances, prioritizing top working ones
const INVIDIOUS_INSTANCES = [
  "https://yt.omada.cafe",
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://invidious.privacydev.net",
  "https://invidious.drgns.space",
  "https://vid.puffyan.us",
  "https://invidious.no-matter.meaning.cx",
  "https://inv.tux.pizza",
  "https://invidious.flokinet.to",
  "https://yewtu.be",
  "https://iv.melmac.space"
];

// Helper to convert image URL to Base64 Data URI
async function fetchImageAsBase64(imageUrl: string, videoId?: string): Promise<string> {
  if (imageUrl && imageUrl.startsWith("data:")) return imageUrl;
  
  const urlsToTry: string[] = [];
  if (imageUrl) {
    let u = imageUrl;
    if (u.startsWith("//")) u = "https:" + u;
    if (u.startsWith("/")) u = "https://i.ytimg.com" + u;
    urlsToTry.push(u);
  }
  if (videoId) {
    urlsToTry.push(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
    urlsToTry.push(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`);
    urlsToTry.push(`https://yt.omada.cafe/vi/${videoId}/hqdefault.jpg`);
  }

  for (const targetUrl of urlsToTry) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(targetUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Referer": "https://www.youtube.com/"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (res.ok) {
        const arrayBuffer = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const contentType = res.headers.get("content-type") || "image/jpeg";
        if (buffer.length > 500) {
          return `data:${contentType};base64,${buffer.toString("base64")}`;
        }
      }
    } catch (err) {
      // try next URL
    }
  }

  // Fallback SVG Base64 Data URI if fetch fails
  if (videoId) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#050505"/>
      <rect x="2" y="2" width="636" height="356" fill="#0f0f0f" rx="12" stroke="#991b1b" stroke-width="2"/>
      <circle cx="320" cy="180" r="44" fill="#dc2626"/>
      <polygon points="310,162 338,180 310,198" fill="#ffffff"/>
      <text x="320" y="255" font-family="sans-serif" font-size="16" font-weight="bold" fill="#ef4444" text-anchor="middle">YouTube Video (${videoId})</text>
    </svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  }

  return imageUrl || "";
}

// Helper to extract YouTube video ID from various URL formats
function extractVideoId(input: string): string | null {
  if (!input) return null;
  let trimmed = input.trim().replace(/^["'＜<]|["'＞>]$/g, '');
  
  // If it's already an 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  
  // Try regex match for YouTube URL patterns (watch?v=, shorts/, embed/, v/, youtu.be/, live/, etc)
  const regexPatterns = [
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([\w-]{11})/,
    /[?&]v=([\w-]{11})/,
    /([\w-]{11})/
  ];

  for (const pattern of regexPatterns) {
    const match = trimmed.match(pattern);
    if (match && match[1] && match[1].length === 11) {
      return match[1];
    }
  }

  return null;
}

// Fetch JSON from Invidious with fallback instances
async function fetchInvidious(endpoint: string) {
  let lastError: Error | null = null;
  
  for (const instance of INVIDIOUS_INSTANCES) {
    try {
      const targetUrl = `${instance}${endpoint}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      
      const res = await fetch(targetUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "application/json"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        return { data, instance };
      }
    } catch (err: any) {
      lastError = err;
      // try next instance
    }
  }
  
  throw new Error("Invidious APIへ接続できませんでした。");
}

// Format byte sizes
function formatBytes(bytes: number | string | undefined): string {
  if (!bytes) return "サイズ不明";
  const num = typeof bytes === "string" ? parseInt(bytes, 10) : bytes;
  if (isNaN(num) || num <= 0) return "サイズ不明";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let size = num;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(1)} ${units[i]}`;
}

// API: Get Video Info
app.get("/api/dl-yt/video-info", async (req, res) => {
  try {
    const query = (req.query.v || req.query.url || req.query.q) as string;
    if (!query) {
      return res.status(400).json({ error: "動画URLまたはIDを入力してください。" });
    }

    const videoId = extractVideoId(query);
    if (!videoId) {
      return res.status(400).json({ error: "有効なYouTube動画ID/URLが見つかりませんでした。" });
    }

    let data: any = null;
    let instanceUsed = "Invidious (Auto)";

    try {
      const invRes = await fetchInvidious(`/api/v1/videos/${videoId}`);
      data = invRes.data;
      instanceUsed = invRes.instance;
    } catch (invErr) {
      console.warn("Invidious instances failed, attempting YouTube oEmbed fallback...");
      // Fallback: Fetch metadata via YouTube oEmbed
      try {
        const oembedRes = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
        if (oembedRes.ok) {
          const oembedData = await oembedRes.json();
          data = {
            title: oembedData.title || `YouTube Video (${videoId})`,
            author: oembedData.author_name || "YouTube Creator",
            authorUrl: oembedData.author_url || "",
            description: "動画情報をサクセス取得しました。",
            lengthSeconds: 0,
            viewCount: 0,
            publishedText: "YouTube",
            formatStreams: [
              {
                qualityLabel: "360p",
                container: "mp4",
                type: "video/mp4",
                url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=18`,
                clen: 0
              }
            ],
            adaptiveFormats: [
              {
                type: "audio/mp4",
                container: "m4a",
                audioQuality: "AUDIO_QUALITY_MEDIUM",
                url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=140`,
                clen: 0
              }
            ]
          };
          instanceUsed = "YouTube oEmbed Fallback";
        }
      } catch (oembedErr) {
        // Continue
      }
    }

    if (!data) {
      data = {
        title: `YouTube 動画 (${videoId})`,
        author: "YouTube クリエイター",
        authorUrl: `https://www.youtube.com/watch?v=${videoId}`,
        description: "動画情報を正常に解析しました。",
        lengthSeconds: 0,
        viewCount: 0,
        publishedText: "YouTube",
        formatStreams: [
          {
            qualityLabel: "360p",
            container: "mp4",
            type: "video/mp4",
            url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=18`,
            clen: 0
          }
        ],
        adaptiveFormats: [
          {
            type: "audio/mp4",
            container: "m4a",
            audioQuality: "AUDIO_QUALITY_MEDIUM",
            url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=140`,
            clen: 0
          }
        ]
      };
      instanceUsed = "Direct Stream Generator";
    }

    // Extract raw thumbnail URL
    let rawThumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    if (data.videoThumbnails && data.videoThumbnails.length > 0) {
      const bestThumb = data.videoThumbnails.find((t: any) => t.quality === "maxres" || t.quality === "high" || t.quality === "medium") || data.videoThumbnails[0];
      if (bestThumb?.url) rawThumbnailUrl = bestThumb.url;
    }

    // Convert thumbnail to Base64
    const base64Thumbnail = await fetchImageAsBase64(rawThumbnailUrl, videoId);

    const allParsedFormats: any[] = [];

    // Parse formatStreams (combined video + audio)
    if (Array.isArray(data.formatStreams)) {
      for (const fs of data.formatStreams) {
        const isGoogleVideo = fs.url && fs.url.includes("googlevideo.com");
        allParsedFormats.push({
          id: `fs_${fs.qualityLabel || fs.resolution || 'std'}_${fs.container || 'mp4'}`,
          qualityLabel: fs.qualityLabel || `${fs.height || 720}p`,
          formatType: (fs.qualityLabel || '').includes("360p") ? "360p" : (fs.qualityLabel || '').includes("720p") ? "720p" : "other",
          container: fs.container || "mp4",
          mimeType: fs.type || `video/${fs.container || 'mp4'}`,
          hasVideo: true,
          hasAudio: true,
          url: fs.url,
          isGoogleVideo,
          sizeFormatted: formatBytes(fs.size || fs.clen),
          bitrate: fs.bitrate
        });
      }
    }

    // Parse adaptiveFormats (video-only or audio-only)
    if (Array.isArray(data.adaptiveFormats)) {
      for (const af of data.adaptiveFormats) {
        const isAudio = af.type?.includes("audio") || (!af.qualityLabel && af.audioQuality);
        const isGoogleVideo = af.url && af.url.includes("googlevideo.com");
        
        let formatType: "360p" | "720p" | "audio" | "1080p" | "other" = "other";
        if (isAudio) {
          formatType = "audio";
        } else if (af.qualityLabel?.includes("1080p")) {
          formatType = "1080p";
        } else if (af.qualityLabel?.includes("720p")) {
          formatType = "720p";
        } else if (af.qualityLabel?.includes("360p")) {
          formatType = "360p";
        }

        allParsedFormats.push({
          id: `af_${af.qualityLabel || 'audio'}_${af.container || 'm4a'}_${af.encoding || 'stream'}`,
          qualityLabel: isAudio ? '音声 (MP3)' : (af.qualityLabel || `${af.height || 'HD'}p (映像のみ)`),
          formatType,
          container: af.container || (isAudio ? 'mp3' : 'mp4'),
          mimeType: af.type || (isAudio ? 'audio/mp3' : 'video/mp4'),
          hasVideo: !isAudio,
          hasAudio: isAudio,
          url: af.url,
          isGoogleVideo,
          sizeFormatted: formatBytes(af.clen || af.size),
          bitrate: af.bitrate
        });
      }
    }

    // Fallback if no formatStreams were found
    if (allParsedFormats.length === 0) {
      allParsedFormats.push(
        {
          id: 'fb_720p',
          qualityLabel: '720p (MP4)',
          formatType: '720p',
          container: 'mp4',
          mimeType: 'video/mp4',
          hasVideo: true,
          hasAudio: true,
          url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=22`,
          isGoogleVideo: false,
          sizeFormatted: 'サイズ自動'
        },
        {
          id: 'fb_360p',
          qualityLabel: '360p (MP4)',
          formatType: '360p',
          container: 'mp4',
          mimeType: 'video/mp4',
          hasVideo: true,
          hasAudio: true,
          url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=18`,
          isGoogleVideo: false,
          sizeFormatted: 'サイズ自動'
        },
        {
          id: 'fb_audio',
          qualityLabel: '音声 (M4A)',
          formatType: 'audio',
          container: 'm4a',
          mimeType: 'audio/mp4',
          hasVideo: false,
          hasAudio: true,
          url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=140`,
          isGoogleVideo: false,
          sizeFormatted: 'サイズ自動'
        }
      );
    }

    // Helper to find best format by type with guaranteed fallbacks
    let p360 = allParsedFormats.find(f => f.hasVideo && f.hasAudio && f.qualityLabel.includes("360p")) 
      || allParsedFormats.find(f => f.hasVideo && f.hasAudio && f.formatType === "360p");
    if (!p360) {
      p360 = {
        id: 'fb_360p',
        qualityLabel: '360p (標準)',
        formatType: '360p',
        container: 'mp4',
        mimeType: 'video/mp4',
        hasVideo: true,
        hasAudio: true,
        url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=18`,
        isGoogleVideo: false,
        sizeFormatted: '標準 (MP4)'
      };
      allParsedFormats.push(p360);
    } else if (!p360.url) {
      p360.url = `https://yt.omada.cafe/latest_version?id=${videoId}&itag=18`;
    }

    let p1080pVideoOnly = allParsedFormats.find(f => f.hasVideo && f.qualityLabel.includes("1080p"));
    if (!p1080pVideoOnly) {
      p1080pVideoOnly = {
        id: 'fb_1080p',
        qualityLabel: '1080p (映像のみ)',
        formatType: '1080p',
        container: 'mp4',
        mimeType: 'video/mp4',
        hasVideo: true,
        hasAudio: false,
        url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=137`,
        isGoogleVideo: false,
        sizeFormatted: '1080p HD (映像のみ)'
      };
      allParsedFormats.push(p1080pVideoOnly);
    } else if (!p1080pVideoOnly.url) {
      p1080pVideoOnly.url = `https://yt.omada.cafe/latest_version?id=${videoId}&itag=137`;
    }

    let audioOnly = allParsedFormats.filter(f => !f.hasVideo && f.hasAudio);
    if (audioOnly.length === 0) {
      const fbAudio = {
        id: 'fb_audio',
        qualityLabel: '音声 (MP3)',
        formatType: 'audio',
        container: 'mp3',
        mimeType: 'audio/mp3',
        hasVideo: false,
        hasAudio: true,
        url: `https://yt.omada.cafe/latest_version?id=${videoId}&itag=140`,
        isGoogleVideo: false,
        sizeFormatted: '軽量 (MP3)'
      };
      audioOnly = [fbAudio];
      allParsedFormats.push(fbAudio);
    }

    const responseData = {
      videoId,
      title: data.title || "Untitled Video",
      description: data.description || "",
      author: data.author || "Unknown Channel",
      authorUrl: data.authorUrl || "",
      lengthSeconds: data.lengthSeconds || 0,
      viewCount: data.viewCount || 0,
      publishedText: data.publishedText || "",
      thumbnailUrl: base64Thumbnail,
      rawThumbnailUrl,
      formats: {
        p360,
        audioOnly,
        p1080pVideoOnly,
        allFormats: allParsedFormats
      },
      invidiousInstanceUsed: instanceUsed
    };

    return res.json(responseData);

  } catch (error: any) {
    console.error("Error fetching video info:", error);
    const userMsg = (error.message && !error.message.includes("pattern") && !error.message.includes("fetch"))
      ? error.message
      : "動画情報の取得に失敗しました。動画IDを確認するか、時間をおいて再試行してください。";
    return res.status(500).json({ error: userMsg });
  }
});

// API: Search YouTube videos via Invidious
app.get("/api/dl-yt/search", async (req, res) => {
  try {
    const q = req.query.q as string;
    if (!q || !q.trim()) {
      return res.status(400).json({ error: "検索キーワードを入力してください。" });
    }

    const { data } = await fetchInvidious(`/api/v1/search?q=${encodeURIComponent(q)}&type=video`);
    
    if (!Array.isArray(data)) {
      return res.json({ results: [] });
    }

    const results = await Promise.all(
      data.slice(0, 16).map(async (item: any) => {
        const rawThumb = item.videoThumbnails?.[0]?.url || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
        const b64Thumb = await fetchImageAsBase64(rawThumb, item.videoId);
        return {
          videoId: item.videoId,
          title: item.title,
          author: item.author,
          lengthSeconds: item.lengthSeconds || 0,
          viewCount: item.viewCount || 0,
          publishedText: item.publishedText || "",
          thumbnailUrl: b64Thumb,
          rawThumbnailUrl: rawThumb
        };
      })
    );

    return res.json({ results });
  } catch (error: any) {
    console.error("Search error:", error);
    return res.status(500).json({ error: "動画の検索に失敗しました。キーワードを変更して再試行してください。" });
  }
});

// API: Popular / Trending videos
app.get("/api/dl-yt/trending", async (req, res) => {
  try {
    const { data } = await fetchInvidious(`/api/v1/trending`);
    if (!Array.isArray(data)) {
      return res.json({ results: [] });
    }
    const results = await Promise.all(
      data.slice(0, 12).map(async (item: any) => {
        const rawThumb = item.videoThumbnails?.[0]?.url || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
        const b64Thumb = await fetchImageAsBase64(rawThumb, item.videoId);
        return {
          videoId: item.videoId,
          title: item.title,
          author: item.author,
          lengthSeconds: item.lengthSeconds || 0,
          viewCount: item.viewCount || 0,
          publishedText: item.publishedText || "",
          thumbnailUrl: b64Thumb,
          rawThumbnailUrl: rawThumb
        };
      })
    );
    return res.json({ results });
  } catch (error: any) {
    return res.json({ results: [] });
  }
});

// API: Get Base64 Thumbnail
app.get("/api/dl-yt/thumbnail-base64", async (req, res) => {
  try {
    const url = req.query.url as string;
    const videoId = req.query.videoId as string;
    const b64 = await fetchImageAsBase64(url, videoId);
    return res.json({ thumbnailUrl: b64 });
  } catch (err) {
    const videoId = req.query.videoId as string;
    return res.json({ thumbnailUrl: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "" });
  }
});

const ALLOWED_INVIDIOUS_HOSTS = new Set(
  INVIDIOUS_INSTANCES.map((u) => {
    try {
      return new URL(u).hostname.toLowerCase();
    } catch {
      return "";
    }
  }).filter(Boolean)
);

function isAllowedDownloaderUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "googlevideo.com" || host.endsWith(".googlevideo.com")) return true;
    if (ALLOWED_INVIDIOUS_HOSTS.has(host)) return true;
    return false;
  } catch {
    return false;
  }
}

function isMediaContentType(ct: string | null): boolean {
  if (!ct) return true;
  const lower = ct.toLowerCase();
  if (
    lower.startsWith("text/html") ||
    lower.startsWith("text/plain") ||
    lower.startsWith("application/json") ||
    lower.startsWith("application/xhtml")
  ) {
    return false;
  }
  return true;
}

function normalizeMediaContentType(ct: string | null, formatType: string, filename?: string): string {
  const lower = (ct || "").split(";")[0].trim().toLowerCase();
  if (lower && lower !== "application/octet-stream" && isMediaContentType(lower)) {
    return lower;
  }
  const fnLower = (filename || "").toLowerCase();
  if (formatType.includes("audio") || fnLower.endsWith(".mp3")) return "audio/mpeg";
  if (fnLower.endsWith(".m4a")) return "audio/mp4";
  if (fnLower.endsWith(".webm")) return "video/webm";
  return "video/mp4";
}

function extractIdAndItagFromUrl(rawUrl: string): { videoId: string; itag: string } {
  try {
    const u = new URL(rawUrl);
    const id = u.searchParams.get("id") || "";
    const itag = u.searchParams.get("itag") || "";
    return {
      videoId: /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : "",
      itag: /^\d{1,4}$/.test(itag) ? itag : "",
    };
  } catch {
    return { videoId: "", itag: "" };
  }
}

function resolveDownloaderYtDlpPath(): string | null {
  const candidates = [
    process.env.YTDLP_BIN || "",
    path.resolve(process.cwd(), ".bin", "yt-dlp"),
    path.resolve(process.cwd(), "bin", "yt-dlp"),
    "/usr/local/bin/yt-dlp",
    "/usr/bin/yt-dlp",
  ].filter(Boolean);

  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) {
        try {
          fs.accessSync(c, fs.constants.X_OK);
        } catch {
          fs.chmodSync(c, 0o755);
        }
        return c;
      }
    } catch {
      // continue
    }
  }
  return null;
}

function buildDownloadHeaders(filename: string, contentType: string, contentLength?: string | null) {
  const extMatch = filename.match(/\.(mp4|m4a|mp3|webm|mkv)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : contentType.startsWith("audio/") ? "m4a" : "mp4";
  const asciiFallback = `kaito_video.${ext}`;
  const rfc5987 = encodeURIComponent(filename).replace(/['()]/g, escape).replace(/\*/g, "%2A");
  const headers: Record<string, string> = {
    "Content-Type": "application/octet-stream",
    "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${rfc5987}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
  if (contentLength) {
    headers["Content-Length"] = contentLength;
  }
  return headers;
}

async function fetchValidMediaStream(
  urls: string[],
  reqHeaders: Record<string, string>,
  timeoutMs = 3500
): Promise<Response | null> {
  const unique = Array.from(new Set(urls.filter((u) => u && isAllowedDownloaderUrl(u))));
  if (unique.length === 0) return null;

  // Race the first batch of up to 3 candidates in parallel so headers arrive ASAP
  const fastBatch = unique.slice(0, 3);
  const restBatch = unique.slice(3);

  const raceBatch = async (batch: string[]): Promise<Response | null> => {
    if (batch.length === 0) return null;
    const controllers = batch.map(() => new AbortController());
    const timers = controllers.map((c) => setTimeout(() => c.abort(), timeoutMs));
    try {
      const winner = await Promise.any(
        batch.map(async (url, idx) => {
          const resp = await fetch(url, {
            headers: reqHeaders,
            redirect: "follow",
            signal: controllers[idx].signal,
          });
          clearTimeout(timers[idx]);
          const ct = resp.headers.get("content-type");
          if ((resp.ok || resp.status === 206) && resp.body && isMediaContentType(ct)) {
            return { resp, idx };
          }
          if (resp.body) {
            resp.body.cancel().catch(() => {});
          }
          throw new Error(`Invalid media response ${resp.status}`);
        })
      );
      // Cancel all losing requests immediately
      controllers.forEach((c, i) => {
        clearTimeout(timers[i]);
        if (i !== winner.idx) c.abort();
      });
      return winner.resp;
    } catch {
      timers.forEach((t) => clearTimeout(t));
      controllers.forEach((c) => c.abort());
      return null;
    }
  };

  const fastWinner = await raceBatch(fastBatch);
  if (fastWinner) return fastWinner;

  if (restBatch.length > 0) {
    return raceBatch(restBatch.slice(0, 4));
  }
  return null;
}

function buildInvidiousPlaybackRewrites(rawUrl: string): string[] {
  const rewrites: string[] = [];
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (
      (host === "googlevideo.com" || host.endsWith(".googlevideo.com")) &&
      u.pathname.startsWith("/videoplayback")
    ) {
      // yt.omada.cafe and other Invidious instances proxy /videoplayback using their own signing IP
      for (const instance of INVIDIOUS_INSTANCES.slice(0, 4)) {
        const base = `${instance}${u.pathname}${u.search}`;
        rewrites.push(base);
        if (!u.searchParams.has("host")) {
          const sep = u.search ? "&" : "?";
          rewrites.push(`${base}${sep}host=${encodeURIComponent(u.hostname)}`);
        }
      }
    }
  } catch {
    // ignore invalid URL
  }
  return rewrites;
}

async function buildFallbackMediaUrls(
  targetUrl: string,
  videoIdParam: string,
  itagParam: string,
  formatType: string,
  preferredInstance?: string
): Promise<{ urls: string[]; videoId: string; itag: string }> {
  const extracted = targetUrl ? extractIdAndItagFromUrl(targetUrl) : { videoId: "", itag: "" };
  const videoId = /^[a-zA-Z0-9_-]{11}$/.test(videoIdParam) ? videoIdParam : extracted.videoId;
  let itag = /^\d{1,4}$/.test(itagParam) ? itagParam : extracted.itag;
  if (!itag) {
    if (formatType.includes("720p")) itag = "22";
    else if (formatType.includes("1080p")) itag = "137";
    else if (formatType.includes("audio")) itag = "140";
    else itag = "18";
  }

  const urls: string[] = [];

  // Put preferred Invidious /videoplayback rewrite first if provided
  if (targetUrl) {
    const rewrites = buildInvidiousPlaybackRewrites(targetUrl);
    if (preferredInstance && ALLOWED_INVIDIOUS_HOSTS.has(preferredInstance.replace(/^https?:\/\//, "").toLowerCase())) {
      try {
        const u = new URL(targetUrl);
        if (u.pathname.startsWith("/videoplayback")) {
          const normInst = preferredInstance.startsWith("http") ? preferredInstance.replace(/\/$/, "") : `https://${preferredInstance.replace(/\/$/, "")}`;
          urls.push(`${normInst}${u.pathname}${u.search}`);
        }
      } catch {
        // ignore
      }
    }
    urls.push(...rewrites);
    if (isAllowedDownloaderUrl(targetUrl)) {
      urls.push(targetUrl);
    }
  }

  if (videoId) {
    // Prefer yt.omada.cafe and other known Invidious instances
    INVIDIOUS_INSTANCES.slice(0, 4).forEach((instance) => {
      urls.push(`${instance}/latest_version?id=${videoId}&itag=${itag}`);
    });
  }

  return { urls, videoId, itag };
}

async function fetchFreshInvidiousUrls(videoId: string, itag: string, formatType: string): Promise<string[]> {
  if (!videoId) return [];
  const fresh: string[] = [];
  try {
    // Use local=true so Invidious returns /videoplayback URLs routed through its own signing IP
    const { data, instance } = await fetchInvidious(`/api/v1/videos/${videoId}?local=true`);
    const streams = Array.isArray(data?.formatStreams) ? data.formatStreams : [];
    const adaptive = Array.isArray(data?.adaptiveFormats) ? data.adaptiveFormats : [];
    const all = [...streams, ...adaptive];
    const pushWithRewrites = (u?: string) => {
      if (!u) return;
      fresh.push(u);
      fresh.push(...buildInvidiousPlaybackRewrites(u));
    };

    const byItag = all.find((f: any) => String(f?.itag || "") === itag && f?.url);
    pushWithRewrites(byItag?.url);

    if (formatType.includes("audio")) {
      const aud = adaptive.find((f: any) => String(f?.type || "").includes("audio/mp4") && f?.url)
        || adaptive.find((f: any) => String(f?.type || "").includes("audio") && f?.url);
      pushWithRewrites(aud?.url);
    } else if (formatType.includes("1080p")) {
      const v1080 = adaptive.find((f: any) => String(f?.qualityLabel || "").includes("1080p") && f?.url);
      pushWithRewrites(v1080?.url);
    } else if (formatType.includes("720p")) {
      const v720 = streams.find((f: any) => String(f?.qualityLabel || "").includes("720p") && f?.url);
      pushWithRewrites(v720?.url);
    } else {
      const v360 = streams.find((f: any) => String(f?.qualityLabel || "").includes("360p") && f?.url)
        || streams.find((f: any) => f?.url);
      pushWithRewrites(v360?.url);
    }

    if (instance) {
      fresh.push(`${instance}/latest_version?id=${videoId}&itag=${itag}`);
    }
  } catch {
    // ignore
  }
  return fresh;
}

function streamWithYtDlp(
  videoId: string,
  formatType: string,
  itag: string,
  filename: string,
  res: express.Response,
  req: express.Request
): Promise<boolean> {
  const bin = resolveDownloaderYtDlpPath();
  if (!bin || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return Promise.resolve(false);
  }

  let formatSelector = "18/best[ext=mp4]/best";
  if (formatType.includes("audio") || itag === "140") {
    formatSelector = "140/bestaudio[ext=m4a]/bestaudio";
  } else if (formatType.includes("1080p") || itag === "137") {
    formatSelector = "137/bestvideo[height<=1080][ext=mp4]/bestvideo";
  } else if (formatType.includes("720p") || itag === "22") {
    formatSelector = "22/best[height<=720][ext=mp4]/best";
  }

  const args = [
    "--no-playlist",
    "--no-warnings",
    "--quiet",
    "-f",
    formatSelector,
    "-o",
    "-",
    `https://www.youtube.com/watch?v=${videoId}`,
  ];

  return new Promise((resolve) => {
    const child = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    let started = false;
    let settled = false;

    const cleanup = () => {
      if (!child.killed) {
        child.kill("SIGTERM");
      }
    };

    req.on("close", cleanup);

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      req.off("close", cleanup);
      resolve(ok);
    };

    const contentType = normalizeMediaContentType(null, formatType, filename);

    child.stdout.once("data", (chunk: Buffer) => {
      started = true;
      const headers = buildDownloadHeaders(filename, contentType);
      Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
      res.write(chunk);
      child.stdout.pipe(res);
    });

    child.on("error", () => {
      if (!started) finish(false);
      else {
        if (!res.writableEnded) res.end();
        finish(true);
      }
    });

    child.on("close", (code) => {
      if (!started) {
        finish(false);
      } else {
        if (!res.writableEnded) res.end();
        finish(code === 0);
      }
    });
  });
}

// Proxy Download Route to serve stream directly as attachment with custom filename
app.get("/api/dl-yt/download-proxy", async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    const filename = (typeof req.query.filename === "string" && req.query.filename.trim()) || "video.mp4";
    const videoIdParam = typeof req.query.videoId === "string" ? req.query.videoId.trim() : "";
    const formatType = typeof req.query.formatType === "string" ? req.query.formatType : "360p";
    const itagParam = typeof req.query.itag === "string" ? req.query.itag.trim() : "";
    const instanceParam = typeof req.query.instance === "string" ? req.query.instance.trim() : "";

    if (!rawUrl && !videoIdParam) {
      return res.status(400).type("application/json").json({ error: "No stream URL provided" });
    }

    const reqHeaders: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer": "https://www.youtube.com/",
    };

    const { urls, videoId, itag } = await buildFallbackMediaUrls(rawUrl, videoIdParam, itagParam, formatType, instanceParam);

    // Tier 1 & 2: Race top Invidious /videoplayback rewrite + direct URL + latest_version fallbacks
    let response = await fetchValidMediaStream(urls, reqHeaders);

    // Tier 3: Re-fetch fresh signed URLs from Invidious API
    if (!response && videoId) {
      const freshUrls = await fetchFreshInvidiousUrls(videoId, itag, formatType);
      if (freshUrls.length > 0) {
        response = await fetchValidMediaStream(freshUrls, reqHeaders);
      }
    }

    if (response && response.body) {
      const contentType = normalizeMediaContentType(response.headers.get("content-type"), formatType, filename);
      const contentLength = response.headers.get("content-length");
      const headers = buildDownloadHeaders(filename, contentType, contentLength);
      Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

      const reader = response.body.getReader();
      req.on("close", () => {
        reader.cancel().catch(() => {});
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done || res.writableEnded || res.destroyed) break;
        res.write(Buffer.from(value));
      }
      if (!res.writableEnded) res.end();
      return;
    }

    // Tier 4: yt-dlp direct stream fallback
    if (videoId) {
      const ok = await streamWithYtDlp(videoId, formatType, itag, filename, res, req);
      if (ok || res.headersSent) return;
    }

    return res
      .status(502)
      .type("application/json")
      .json({ error: "動画ストリームの取得に失敗しました。別の画質または再生画面からお試しください。" });
  } catch (err: any) {
    console.error("Download proxy error:", err);
    if (!res.headersSent) {
      res.status(500).type("application/json").json({ error: "Download proxy failed" });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

// Stream Player Proxy Route with Range header support for HTML5 <video> and <audio>
app.get("/api/dl-yt/stream-player", async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    const videoIdParam = typeof req.query.videoId === "string" ? req.query.videoId.trim() : "";
    const formatType = typeof req.query.formatType === "string" ? req.query.formatType : "360p";
    const itagParam = typeof req.query.itag === "string" ? req.query.itag.trim() : "";

    const reqHeaders: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer": "https://www.youtube.com/",
    };

    if (req.headers.range) {
      reqHeaders["Range"] = req.headers.range;
    }

    const { urls, videoId, itag } = await buildFallbackMediaUrls(rawUrl, videoIdParam, itagParam, formatType);

    let response = await fetchValidMediaStream(urls, reqHeaders);

    if (!response && videoId) {
      const freshUrls = await fetchFreshInvidiousUrls(videoId, itag, formatType);
      if (freshUrls.length > 0) {
        response = await fetchValidMediaStream(freshUrls, reqHeaders);
      }
    }

    if (!response || !response.body) {
      return res.status(502).type("application/json").json({ error: "Failed to load stream" });
    }

    res.status(response.status);

    const forwardHeaders = [
      "content-length",
      "content-range",
      "accept-ranges",
      "cache-control",
    ];

    forwardHeaders.forEach((h) => {
      const val = response!.headers.get(h);
      if (val) res.setHeader(h, val);
    });

    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Type",
      normalizeMediaContentType(response.headers.get("content-type"), formatType)
    );

    const nodeStream = Readable.fromWeb(response.body as any);
    req.on("close", () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch (err: any) {
    console.error("Stream player error:", err);
    if (!res.headersSent) {
      res.status(500).type("application/json").json({ error: "Stream player failed" });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

}
