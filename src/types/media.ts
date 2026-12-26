export type Platform = 'youtube' | 'instagram';
export type SearchTab = 'all' | Platform;

export interface MediaItem {
  id: string;
  platform: Platform;
  videoId?: string;
  playlistId?: string;
  isPlaylist?: boolean;
  url: string;
  title: string;
  channelName: string;
  channelId?: string;
  channelAvatar?: string;
  views?: string;
  published?: string;
  duration?: string;
  durationSec?: number;
  isLive?: boolean;
  thumbnail: string;
  source: 'ka-innertube' | 'yt-dlp';
}

export interface StreamFormat {
  id: string;
  url: string;
  proxyUrl?: string;
  audioUrl?: string;
  audioProxyUrl?: string;
  label: string;
  height: number;
  bitrate?: number;
  fps?: number;
  protocol: 'hls' | 'mp4' | 'audio' | 'adaptive';
  ext?: string;
  hasAudio: boolean;
  hasVideo: boolean;
  isAudioOnly?: boolean;
  mimeType?: string;
  clientKey?: string;
  verified?: boolean;
  source: 'ka-innertube' | 'yt-dlp';
}

export interface ExtractedStream {
  platform: Platform;
  sourceUrl: string;
  videoId?: string;
  title: string;
  description?: string;
  channelName: string;
  channelId?: string;
  channelAvatar?: string;
  views?: string;
  likes?: string;
  published?: string;
  duration?: string;
  durationSec?: number;
  thumbnail: string;
  isLive?: boolean;
  hlsManifestUrl?: string;
  hlsProxyUrl?: string;
  formats: StreamFormat[];
  audioFormats: StreamFormat[];
  engine: 'ka-innertube' | 'yt-dlp' | 'hybrid';
  extractorNote?: string;
}

export interface HistoryEntry {
  key: string;
  item: MediaItem;
  watchedAt: number;
}

export interface PlatformSearchMeta {
  platform: Platform;
  count: number;
  ok: boolean;
  note?: string;
}
