import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Code2,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FolderOpen,
  MoreVertical,
  PanelLeft,
  Pencil,
  Play,
  Plus,
  Rocket,
  Save,
  Settings2,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { OsAppIcon } from '../AppIcons';
import { deleteDraft, listDrafts, publishStoreApp, saveDraft } from '../api';
import type { OsDraft } from '../types';

interface KaitoStudioAppProps {
  token: string;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onPublished: () => void;
}

const TEMP_DRAFT_KEY = 'kaito_studio_temp_draft_v1';
const PRESET_ICONS = ['⚡', '🎮', '🛠️', '🎵', '📝', '🧮', '🌐', '🚀'];

export type StudioFileType = 'html' | 'script' | 'css';

interface StudioFile {
  id: string;
  name: string;
  type: StudioFileType;
  content: string;
}

interface LogEntry {
  id: string;
  time: string;
  level: 'info' | 'log' | 'warn' | 'error';
  text: string;
}

interface TempDraftPayload {
  name: string;
  description: string;
  category: string;
  version: string;
  icon: string;
  isAdult: boolean;
  files?: StudioFile[];
  htmlFileName?: string;
  jsFileName?: string;
  htmlCode?: string;
  jsCode?: string;
  savedAt: string;
}

function makeFileId(): string {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function inferFileType(name: string): StudioFileType {
  const lower = name.toLowerCase();
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.js') || lower.endsWith('.gs') || lower.endsWith('.ts')) return 'script';
  return 'html';
}

function sanitizeFileName(raw: string, type: StudioFileType, fallback?: string): string {
  const defaultName =
    fallback || (type === 'html' ? 'index.html' : type === 'css' ? 'style.css' : 'コード.gs');
  const cleaned = raw.replace(/[<>"'/\\`\r\n\t]/g, '').trim().slice(0, 64);
  if (!cleaned) return defaultName;
  if (!/\.(html|htm|js|gs|css)$/i.test(cleaned)) {
    const ext = type === 'html' ? '.html' : type === 'css' ? '.css' : '.gs';
    return `${cleaned}${ext}`;
  }
  return cleaned;
}

function escapeHtmlAttr(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeClosingTag(code: string, tag: 'script' | 'style' | 'template'): string {
  const re = new RegExp(`<\\/${tag}`, 'gi');
  return code.replace(re, `<\\/${tag}`);
}

function unescapeClosingTag(code: string, tag: 'script' | 'style' | 'template'): string {
  const re = new RegExp(`<\\\\\\/${tag}`, 'gi');
  return code.replace(re, `</${tag}`);
}

function createDefaultFiles(): StudioFile[] {
  return [
    { id: 'file-html-default', name: 'index.html', type: 'html', content: '' },
    { id: 'file-script-default', name: 'コード.gs', type: 'script', content: '' },
  ];
}

function nowTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function normalizeLoadedFiles(raw?: Partial<TempDraftPayload> | null): StudioFile[] {
  if (raw?.files && Array.isArray(raw.files) && raw.files.length > 0) {
    return raw.files
      .filter((f): f is StudioFile => Boolean(f && typeof f.name === 'string'))
      .map((f) => {
        const type: StudioFileType =
          f.type === 'html' || f.type === 'script' || f.type === 'css' ? f.type : inferFileType(f.name);
        return {
          id: typeof f.id === 'string' && f.id ? f.id : makeFileId(),
          name: sanitizeFileName(f.name, type),
          type,
          content: typeof f.content === 'string' ? f.content : '',
        };
      });
  }
  const htmlName = sanitizeFileName(raw?.htmlFileName || 'index.html', 'html', 'index.html');
  const jsName = sanitizeFileName(raw?.jsFileName || 'コード.gs', 'script', 'コード.gs');
  return [
    { id: makeFileId(), name: htmlName, type: 'html', content: typeof raw?.htmlCode === 'string' ? raw.htmlCode : '' },
    { id: makeFileId(), name: jsName, type: 'script', content: typeof raw?.jsCode === 'string' ? raw.jsCode : '' },
  ];
}

function loadTempDraft(): TempDraftPayload | null {
  try {
    const raw = window.localStorage.getItem(TEMP_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TempDraftPayload>;
    if (typeof parsed !== 'object' || !parsed) return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      description: typeof parsed.description === 'string' ? parsed.description : '',
      category: typeof parsed.category === 'string' ? parsed.category : 'ツール',
      version: typeof parsed.version === 'string' ? parsed.version : '1.0.0',
      icon: typeof parsed.icon === 'string' ? parsed.icon : '⚡',
      isAdult: Boolean(parsed.isAdult),
      files: normalizeLoadedFiles(parsed),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

function buildCombinedHtml(files: StudioFile[], entryHtmlId?: string): string {
  const htmlFiles = files.filter((f) => f.type === 'html');
  const cssFiles = files.filter((f) => f.type === 'css');
  const scriptFiles = files.filter((f) => f.type === 'script');

  const primaryHtml =
    htmlFiles.find((f) => f.id === entryHtmlId) || htmlFiles[0] || {
      id: 'default',
      name: 'index.html',
      type: 'html' as const,
      content: '',
    };
  const extraHtmlFiles = htmlFiles.filter((f) => f.id !== primaryHtml.id);

  const safePrimaryName = sanitizeFileName(primaryHtml.name, 'html', 'index.html');
  const htmlMetaComment = `<!-- kaito-html-file: ${safePrimaryName} -->\n`;

  const styleTags = cssFiles
    .filter((f) => f.content.trim().length > 0)
    .map(
      (f) =>
        `<style data-kaito-file="${escapeHtmlAttr(sanitizeFileName(f.name, 'css'))}">\n${escapeClosingTag(f.content.trim(), 'style')}\n</style>`,
    )
    .join('\n');

  const emptyStylePlaceholders = cssFiles
    .filter((f) => f.content.trim().length === 0)
    .map((f) => `<style data-kaito-file="${escapeHtmlAttr(sanitizeFileName(f.name, 'css'))}"></style>`)
    .join('\n');

  const extraTemplates = extraHtmlFiles
    .map(
      (f) =>
        `<template data-kaito-file="${escapeHtmlAttr(sanitizeFileName(f.name, 'html'))}">\n${escapeClosingTag(f.content, 'template')}\n</template>`,
    )
    .join('\n');

  const scriptTags = scriptFiles
    .map((f) => {
      const fn = escapeHtmlAttr(sanitizeFileName(f.name, 'script'));
      const body = escapeClosingTag(f.content.trim(), 'script');
      return body ? `<script data-kaito-file="${fn}">\n${body}\n</script>` : `<script data-kaito-file="${fn}"></script>`;
    })
    .join('\n');

  const headInject = [styleTags, emptyStylePlaceholders].filter(Boolean).join('\n');
  const bodyInject = [extraTemplates, scriptTags].filter(Boolean).join('\n');
  const baseHtml = primaryHtml.content.trim();

  if (!baseHtml) {
    return `${htmlMetaComment}<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8" />\n${headInject}\n</head>\n<body style="margin:0;background:#0b0b0f;color:#f4f4f5;font-family:system-ui,sans-serif;">\n${bodyInject}\n</body>\n</html>`;
  }

  let output = `${htmlMetaComment}${baseHtml}`;

  if (headInject) {
    if (/<\/head>/i.test(output)) {
      output = output.replace(/<\/head>/i, `${headInject}\n</head>`);
    } else if (/<head[^>]*>/i.test(output)) {
      output = output.replace(/<head[^>]*>/i, (m) => `${m}\n${headInject}`);
    } else {
      output = `${headInject}\n${output}`;
    }
  }

  if (bodyInject) {
    if (/<\/body>/i.test(output)) {
      output = output.replace(/<\/body>/i, `${bodyInject}\n</body>`);
    } else if (/<\/html>/i.test(output)) {
      output = output.replace(/<\/html>/i, `${bodyInject}\n</html>`);
    } else {
      output = `${output}\n${bodyInject}`;
    }
  }

  return output;
}

function buildPreviewHtml(files: StudioFile[], nonce: string, entryHtmlId?: string): string {
  const errorAndConsoleHook = `<script>
(function(){
  var __nonce = ${JSON.stringify(nonce)};
  function __fmt(arg) {
    try {
      if (arg instanceof Error) return arg.message || String(arg);
      if (typeof arg === 'object' && arg !== null) return JSON.stringify(arg);
      return String(arg);
    } catch (e) {
      return String(arg);
    }
  }
  function __send(level, text) {
    try { parent.postMessage({ source: 'kaito-studio-preview', nonce: __nonce, level: level, text: String(text) }, '*'); } catch (e) {}
  }
  ['log', 'warn', 'error', 'info'].forEach(function(lv) {
    var orig = console[lv];
    console[lv] = function() {
      var parts = [];
      for (var i = 0; i < arguments.length; i++) parts.push(__fmt(arguments[i]));
      __send(lv, parts.join(' '));
      if (typeof orig === 'function') orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(ev) {
    var loc = ev.lineno ? ' (' + ev.lineno + '行目)' : '';
    __send('error', (ev.message || 'エラー') + loc);
  });
  window.addEventListener('unhandledrejection', function(ev) {
    __send('error', ev.reason ? (ev.reason.message || ev.reason) : 'Unhandled Promise Rejection');
  });
})();
</script>`;

  const combined = buildCombinedHtml(files, entryHtmlId);
  if (/<head[^>]*>/i.test(combined)) {
    return combined.replace(/<head[^>]*>/i, (m) => `${m}\n${errorAndConsoleHook}`);
  }
  return `${errorAndConsoleHook}\n${combined}`;
}

function splitCombinedCodeToFiles(raw: string): StudioFile[] {
  const files: StudioFile[] = [];
  let primaryHtmlName = 'index.html';

  let cleaned = raw.replace(/^<!--\s*kaito-html-file:\s*([^\n]+?)\s*-->\s*/i, (_m, fn: string) => {
    primaryHtmlName = sanitizeFileName(fn, 'html', 'index.html');
    return '';
  });

  // Extract extra HTML templates
  cleaned = cleaned.replace(/<template\s+data-kaito-file="([^"]+)"\s*>([\s\S]*?)<\/template>/gi, (_m, fn: string, body: string) => {
    files.push({
      id: makeFileId(),
      name: sanitizeFileName(fn, 'html'),
      type: 'html',
      content: unescapeClosingTag(String(body), 'template').replace(/^\n|\n$/g, ''),
    });
    return '';
  });

  // Extract tagged CSS files
  cleaned = cleaned.replace(/<style\s+data-kaito-file="([^"]+)"\s*>([\s\S]*?)<\/style>/gi, (_m, fn: string, body: string) => {
    files.push({
      id: makeFileId(),
      name: sanitizeFileName(fn, 'css'),
      type: 'css',
      content: unescapeClosingTag(String(body), 'style').trim(),
    });
    return '';
  });

  // Extract inline script files
  const untaggedScripts: string[] = [];
  cleaned = cleaned.replace(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi, (match, attrs = '', body = '') => {
    const attrStr = String(attrs);
    if (/\bsrc\s*=/i.test(attrStr)) return match;
    const fnMatch = attrStr.match(/\bdata-kaito-file="([^"]+)"/i);
    const decodedBody = unescapeClosingTag(String(body), 'script').trim();
    if (fnMatch && fnMatch[1]) {
      files.push({
        id: makeFileId(),
        name: sanitizeFileName(fnMatch[1], 'script'),
        type: 'script',
        content: decodedBody,
      });
      return '';
    }
    if (decodedBody) untaggedScripts.push(decodedBody);
    return '';
  });

  const primaryHtmlFile: StudioFile = {
    id: makeFileId(),
    name: primaryHtmlName,
    type: 'html',
    content: cleaned.replace(/\n{3,}/g, '\n\n').trim(),
  };

  const result: StudioFile[] = [primaryHtmlFile, ...files];
  if (untaggedScripts.length > 0 && !result.some((f) => f.type === 'script')) {
    result.push({
      id: makeFileId(),
      name: 'コード.gs',
      type: 'script',
      content: untaggedScripts.join('\n\n'),
    });
  } else if (!result.some((f) => f.type === 'script')) {
    result.push({ id: makeFileId(), name: 'コード.gs', type: 'script', content: '' });
  }
  return result;
}

function handleTabIndent(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  setValue: (next: string) => void,
) {
  if (e.key !== 'Tab') return;
  e.preventDefault();
  const el = e.currentTarget;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const next = `${value.slice(0, start)}  ${value.slice(end)}`;
  setValue(next);
  requestAnimationFrame(() => {
    el.selectionStart = start + 2;
    el.selectionEnd = start + 2;
  });
}

function FileTypeIcon({ type, className = 'h-3.5 w-3.5 shrink-0' }: { type: StudioFileType; className?: string }) {
  if (type === 'html') return <FileCode2 className={`${className} text-[#F97316]`} />;
  if (type === 'css') return <FileText className={`${className} text-[#38BDF8]`} />;
  return <Code2 className={`${className} text-[#60A5FA]`} />;
}

export default function KaitoStudioApp({ token, isGuest = false, onRequireLogin, onPublished }: KaitoStudioAppProps) {
  const initialTemp = useMemo(() => loadTempDraft(), []);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ツール');
  const [version, setVersion] = useState('1.0.0');
  const [icon, setIcon] = useState('⚡');
  const [isAdult, setIsAdult] = useState(false);

  const [files, setFiles] = useState<StudioFile[]>(() => createDefaultFiles());
  const [activeFileId, setActiveFileId] = useState<string>('file-html-default');
  const [entryHtmlId, setEntryHtmlId] = useState<string>('file-html-default');

  const [showSidebar, setShowSidebar] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [showLogs, setShowLogs] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [fileMenu, setFileMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const [confirmDeleteFileId, setConfirmDeleteFileId] = useState<string | null>(null);
  const [confirmDeleteDraftId, setConfirmDeleteDraftId] = useState<string | null>(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [runSeq, setRunSeq] = useState(0);
  const [previewSnapshot, setPreviewSnapshot] = useState<StudioFile[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [dirty, setDirty] = useState(false);

  const [tempDraft, setTempDraft] = useState<TempDraftPayload | null>(initialTemp);
  const [draftId, setDraftId] = useState('');
  const [drafts, setDrafts] = useState<OsDraft[]>([]);
  const [showDrafts, setShowDrafts] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const previewNonceRef = useRef('');

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) || files[0],
    [files, activeFileId],
  );

  const htmlFiles = useMemo(() => files.filter((f) => f.type === 'html'), [files]);

  const effectiveEntryHtmlId = useMemo(() => {
    if (htmlFiles.some((f) => f.id === entryHtmlId)) return entryHtmlId;
    return htmlFiles[0]?.id || '';
  }, [htmlFiles, entryHtmlId]);

  const lineCount = useMemo(() => {
    const content = activeFile?.content || '';
    return Math.max(1, content.split('\n').length);
  }, [activeFile?.content]);

  const previewNonce = useMemo(() => {
    const n = `ks-${runSeq}-${Date.now()}`;
    previewNonceRef.current = n;
    return n;
  }, [runSeq]);

  const previewSrcDoc = useMemo(
    () => buildPreviewHtml(previewSnapshot, previewNonce, effectiveEntryHtmlId),
    [previewSnapshot, previewNonce, effectiveEntryHtmlId],
  );

  useEffect(() => {
    if (isGuest || !token) return;
    void listDrafts(token).then(setDrafts).catch(() => {});
  }, [isGuest, token]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      const d = e.data;
      if (d && typeof d === 'object' && d.source === 'kaito-studio-preview' && d.nonce === previewNonceRef.current) {
        const level: LogEntry['level'] =
          d.level === 'error' || d.level === 'warn' || d.level === 'info' ? d.level : 'log';
        setLogs((prev) => [
          ...prev.slice(-199),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            time: nowTimeString(),
            level,
            text: String(d.text || ''),
          },
        ]);
        if (level === 'error') setShowLogs(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const onDocClick = () => {
      setShowAddMenu(false);
      setFileMenu(null);
    };
    const onScrollOrResize = () => setFileMenu(null);
    window.addEventListener('click', onDocClick);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('click', onDocClick);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const updateActiveContent = (nextContent: string) => {
    if (!activeFile) return;
    setDirty(true);
    setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, content: nextContent } : f)));
  };

  const handleAddFile = (type: StudioFileType) => {
    setShowAddMenu(false);
    const existingNames = new Set(files.map((f) => f.name.toLowerCase()));
    const base = type === 'html' ? 'page' : type === 'css' ? 'style' : 'script';
    const ext = type === 'html' ? '.html' : type === 'css' ? '.css' : '.gs';
    let idx = 1;
    let candidate = `${base}${ext}`;
    while (existingNames.has(candidate.toLowerCase())) {
      idx += 1;
      candidate = `${base}${idx}${ext}`;
    }
    const created: StudioFile = { id: makeFileId(), name: candidate, type, content: '' };
    setFiles((prev) => [...prev, created]);
    setActiveFileId(created.id);
    if (type === 'html' && htmlFiles.length === 0) setEntryHtmlId(created.id);
    setDirty(true);
    setRenamingId(created.id);
    setRenameValue(candidate);
  };

  const startRename = (file: StudioFile) => {
    setFileMenu(null);
    setRenamingId(file.id);
    setRenameValue(file.name);
  };

  const commitRename = (file: StudioFile) => {
    const sanitized = sanitizeFileName(renameValue, file.type, file.name);
    const nextType = inferFileType(sanitized);
    setFiles((prev) =>
      prev.map((f) => (f.id === file.id ? { ...f, name: sanitized, type: nextType } : f)),
    );
    setRenamingId(null);
    setDirty(true);
  };

  const requestDeleteFile = (fileId: string) => {
    setFileMenu(null);
    if (files.length <= 1) {
      setErr('最低1つのファイルが必要です。');
      return;
    }
    setConfirmDeleteFileId(fileId);
  };

  const handleDeleteFile = (fileId: string) => {
    setFileMenu(null);
    setConfirmDeleteFileId(null);
    if (files.length <= 1) {
      setErr('最低1つのファイルが必要です。');
      return;
    }
    const target = files.find((f) => f.id === fileId);
    const nextFiles = files.filter((f) => f.id !== fileId);
    setFiles(nextFiles);
    if (activeFileId === fileId) {
      setActiveFileId(nextFiles[0].id);
    }
    if (entryHtmlId === fileId) {
      const nextHtml = nextFiles.find((f) => f.type === 'html');
      setEntryHtmlId(nextHtml?.id || '');
    }
    setDirty(true);
    setErr('');
    if (target) setMsg(`「${target.name}」を削除しました。`);
  };

  const handleDeleteDraft = async (targetDraftId: string) => {
    if (isGuest || !token || deletingDraft) return;
    setDeletingDraft(true);
    setErr('');
    try {
      const target = drafts.find((d) => d.id === targetDraftId);
      await deleteDraft(token, targetDraftId);
      setDrafts((prev) => prev.filter((d) => d.id !== targetDraftId));
      if (draftId === targetDraftId) setDraftId('');
      setConfirmDeleteDraftId(null);
      setMsg(`保存済みプロジェクト「${target?.name || ''}」を削除しました。`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '削除に失敗しました。');
    } finally {
      setDeletingDraft(false);
    }
  };

  const runPreview = (nextFiles = files) => {
    setErr('');
    setShowPreview(true);
    setLogs([
      {
        id: `start-${Date.now()}`,
        time: nowTimeString(),
        level: 'info',
        text: '実行を開始しました',
      },
    ]);
    setPreviewSnapshot(nextFiles.map((f) => ({ ...f })));
    setRunSeq((n) => n + 1);
  };

  const handleSaveTemp = () => {
    setErr('');
    const payload: TempDraftPayload = {
      name,
      description,
      category,
      version,
      icon,
      isAdult,
      files,
      savedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(TEMP_DRAFT_KEY, JSON.stringify(payload));
      setTempDraft(payload);
      setDirty(false);
      setMsg(`端末に一時保存しました（${formatTime(payload.savedAt)}）`);
    } catch {
      setErr('一時保存に失敗しました（保存容量が不足している可能性があります）。');
    }
  };

  const handleRestoreTemp = () => {
    if (!tempDraft) return;
    const restored = normalizeLoadedFiles(tempDraft);
    setName(tempDraft.name);
    setDescription(tempDraft.description);
    setCategory(tempDraft.category);
    setVersion(tempDraft.version);
    setIcon(tempDraft.icon || '⚡');
    setIsAdult(tempDraft.isAdult);
    setFiles(restored);
    setActiveFileId(restored[0].id);
    setEntryHtmlId(restored.find((f) => f.type === 'html')?.id || '');
    setShowDrafts(false);
    setDirty(false);
    setErr('');
    setMsg('一時保存データを復元しました。');
    runPreview(restored);
  };

  const handleClearTemp = () => {
    try {
      window.localStorage.removeItem(TEMP_DRAFT_KEY);
    } catch {
      // ignore
    }
    setTempDraft(null);
    setMsg('一時保存データを削除しました。');
  };

  const handleIconUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 96, 96);
        setIcon(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDraft = async () => {
    if (isGuest) {
      handleSaveTemp();
      return;
    }
    setErr('');
    setMsg('');
    try {
      const combined = buildCombinedHtml(files, effectiveEntryHtmlId);
      const res = await saveDraft(token, {
        id: draftId,
        name: name || '無題のプロジェクト',
        description,
        category,
        version,
        icon,
        code: combined,
        isAdult,
      });
      setDraftId(res.id);
      setDirty(false);
      setMsg('プロジェクトを保存しました。');
      setDrafts(await listDrafts(token));
    } catch (e) {
      setErr(e instanceof Error ? e.message : '保存に失敗しました。');
    }
  };

  const handlePublish = async () => {
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    if (!name.trim()) {
      setShowSettings(true);
      setErr('公開する前にプロジェクト名を入力してください。');
      return;
    }
    setErr('');
    setMsg('');
    try {
      const combined = buildCombinedHtml(files, effectiveEntryHtmlId);
      await publishStoreApp(token, { name, description, category, version, icon, code: combined, isAdult });
      setDirty(false);
      setMsg('安全審査を通過し、kaito-app に公開しました。');
      onPublished();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '公開審査で拒否されました。');
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void handleSaveDraft();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      runPreview();
      return;
    }
    if (activeFile) {
      handleTabIndent(e, activeFile.content, updateActiveContent);
    }
  };

  const syncScroll = () => {
    if (gutterRef.current && editorRef.current) {
      gutterRef.current.scrollTop = editorRef.current.scrollTop;
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0B0D12] text-[#E5E7EB]">
      {/* GAS-style Top App Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#11151E]/90 px-3 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <OsAppIcon appId="custom:studio" size={28} customIcon={icon} />
          <div className="flex min-w-0 items-center gap-1.5">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
              }}
              aria-label="プロジェクト名"
              placeholder="無題のプロジェクト"
              className="h-7 w-36 sm:w-52 rounded border border-transparent bg-transparent px-1.5 text-sm font-semibold text-white placeholder-[#9CA3AF] outline-none hover:border-white/15 focus:border-[#3B82F6] focus:bg-[#0B0D12]"
            />
            {dirty && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" title="未保存の変更あり" />
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`hidden sm:inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] transition-colors cursor-pointer ${
              showSettings
                ? 'border-[#3B82F6]/60 bg-[#3B82F6]/15 text-[#93C5FD]'
                : 'border-white/10 text-[#9CA3AF] hover:bg-white/10 hover:text-white'
            }`}
            title="プロジェクト設定"
          >
            <Settings2 className="h-3.5 w-3.5" />
            設定
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowDrafts((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-[11px] transition-colors cursor-pointer ${
              showDrafts
                ? 'border-[#3B82F6]/60 bg-[#3B82F6]/15 text-[#93C5FD]'
                : 'border-white/12 text-[#D1D5DB] hover:bg-white/10'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden md:inline">保存一覧</span>
          </button>
          <button
            type="button"
            onClick={handleSaveTemp}
            className="hidden sm:inline-flex h-8 items-center gap-1 rounded-md border border-white/12 px-2.5 text-[11px] text-[#E5E7EB] hover:bg-white/10 cursor-pointer"
            title="端末に一時保存"
          >
            <Clock className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden lg:inline">一時保存</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#2563EB] px-3 text-[11px] font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            <Rocket className="h-3.5 w-3.5" />
            デプロイ
          </button>
        </div>
      </header>

      {/* GAS-style Action Toolbar */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#151A24] px-2.5">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSidebar((v) => !v)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
              showSidebar ? 'bg-white/10 text-white' : 'text-[#9CA3AF] hover:bg-white/10 hover:text-white'
            }`}
            title="ファイル一覧を表示/非表示"
            aria-label="ファイル一覧を表示/非表示"
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-4 w-px bg-white/10" />

          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#E5E7EB] hover:bg-white/10 cursor-pointer"
            title="保存 (Ctrl/Cmd + S)"
          >
            <Save className="h-3.5 w-3.5 text-[#93C5FD]" />
            <span className="hidden sm:inline">保存</span>
          </button>

          <button
            type="button"
            onClick={() => runPreview()}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
            title="実行 (Ctrl/Cmd + Enter)"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            実行
          </button>

          {htmlFiles.length > 0 && (
            <div className="relative ml-1 flex items-center">
              <select
                aria-label="実行するHTMLファイル"
                value={effectiveEntryHtmlId}
                onChange={(e) => setEntryHtmlId(e.target.value)}
                className="h-7 max-w-[140px] appearance-none rounded-md border border-white/10 bg-[#0B0D12] pl-2 pr-6 font-mono text-[11px] text-[#E5E7EB] outline-none hover:border-white/25 focus:border-[#3B82F6] cursor-pointer"
              >
                {htmlFiles.map((f) => (
                  <option key={f.id} value={f.id} className="bg-[#0B0D12]">
                    {f.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#9CA3AF]" />
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] transition-colors cursor-pointer ${
              showLogs ? 'bg-white/12 text-white' : 'text-[#9CA3AF] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">実行ログ</span>
            {logs.some((l) => l.level === 'error') && (
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] transition-colors cursor-pointer ${
              showPreview ? 'bg-white/12 text-white' : 'text-[#9CA3AF] hover:bg-white/10 hover:text-white'
            }`}
          >
            {showPreview ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">プレビュー</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-md text-[#9CA3AF] hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="プロジェクト設定"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Status Toast Bar */}
      {(err || msg) && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-1.5 text-xs ${
            err ? 'bg-red-500/20 text-red-200' : 'bg-emerald-500/15 text-emerald-200'
          }`}
        >
          <span className="truncate">{err || msg}</span>
          <button
            type="button"
            onClick={() => {
              setErr('');
              setMsg('');
            }}
            className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
            aria-label="通知を閉じる"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Project Settings Drawer */}
      {showSettings && (
        <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-white/10 bg-[#11151E] p-3 sm:grid-cols-6">
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
            placeholder="公開アプリ名"
            className="col-span-2 h-8 rounded-md border border-white/12 bg-[#0B0D12] px-2.5 text-xs text-white outline-none focus:border-[#3B82F6]"
          />
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setDirty(true);
            }}
            className="h-8 rounded-md border border-white/12 bg-[#0B0D12] px-2 text-xs text-white outline-none"
          >
            <option value="ツール">ツール</option>
            <option value="ゲーム">ゲーム</option>
            <option value="エンタメ">エンタメ</option>
            <option value="学習">学習</option>
            <option value="その他">その他</option>
          </select>
          <input
            type="text"
            value={version}
            onChange={(e) => {
              setVersion(e.target.value);
              setDirty(true);
            }}
            placeholder="1.0.0"
            className="h-8 rounded-md border border-white/12 bg-[#0B0D12] px-2.5 text-xs text-white outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setDirty(true);
            }}
            placeholder="説明..."
            className="col-span-2 h-8 rounded-md border border-white/12 bg-[#0B0D12] px-2.5 text-xs text-white outline-none"
          />
          <div className="col-span-2 sm:col-span-6 flex flex-wrap items-center gap-1.5 pt-0.5">
            {PRESET_ICONS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setIcon(em)}
                className={`flex h-7 w-7 items-center justify-center rounded border text-sm cursor-pointer ${
                  icon === em ? 'border-[#3B82F6] bg-[#3B82F6]/20' : 'border-white/10 bg-[#0B0D12]'
                }`}
              >
                {em}
              </button>
            ))}
            <label className="inline-flex h-7 cursor-pointer items-center rounded border border-white/10 bg-[#0B0D12] px-2 text-[10px] text-[#9CA3AF] hover:text-white">
              画像
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleIconUpload(f);
                }}
              />
            </label>
            <label className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-[#9CA3AF] cursor-pointer">
              <input
                type="checkbox"
                checked={isAdult}
                onChange={(e) => setIsAdult(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              18+
            </label>
          </div>
        </div>
      )}

      {/* Collapsible Drafts Drawer */}
      {showDrafts && (
        <div className="shrink-0 space-y-2 border-b border-white/10 bg-[#11151E] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-amber-300">端末の一時保存:</span>
            {tempDraft ? (
              <>
                <button
                  type="button"
                  onClick={handleRestoreTemp}
                  className="rounded-md border border-amber-400/35 bg-[#0B0D12] px-2.5 py-1 text-xs text-white hover:border-amber-300 cursor-pointer"
                >
                  {tempDraft.name || '無題のプロジェクト'}（{formatTime(tempDraft.savedAt)}）
                </button>
                <button
                  type="button"
                  onClick={handleClearTemp}
                  aria-label="一時保存を削除"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/10 text-[#9CA3AF] hover:border-red-500/50 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            ) : (
              <span className="text-xs text-[#6B7280]">なし</span>
            )}
          </div>
          {!isGuest && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#9CA3AF]">保存済みプロジェクト:</span>
              {drafts.length === 0 ? (
                <span className="text-xs text-[#6B7280]">なし</span>
              ) : (
                drafts.map((d) => (
                  <div key={d.id} className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const restored = splitCombinedCodeToFiles(d.code);
                        setDraftId(d.id);
                        setName(d.name);
                        setDescription(d.description);
                        setCategory(d.category);
                        setVersion(d.version);
                        setIcon(d.icon || '⚡');
                        setFiles(restored);
                        setActiveFileId(restored[0].id);
                        setEntryHtmlId(restored.find((f) => f.type === 'html')?.id || '');
                        setIsAdult(d.isAdult);
                        setShowDrafts(false);
                        setDirty(false);
                        runPreview(restored);
                      }}
                      className="rounded-md border border-white/12 bg-[#0B0D12] px-2.5 py-1 text-xs text-white hover:border-[#3B82F6] cursor-pointer"
                    >
                      {d.name}
                    </button>
                    {confirmDeleteDraftId === d.id ? (
                      <div className="inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px]">
                        <button
                          type="button"
                          disabled={deletingDraft}
                          onClick={() => void handleDeleteDraft(d.id)}
                          className="font-semibold text-red-200 hover:text-white cursor-pointer"
                        >
                          削除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDraftId(null)}
                          className="text-[#9CA3AF] hover:text-white cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDraftId(d.id)}
                        aria-label={`${d.name} を削除`}
                        title={`${d.name} を削除`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/10 text-[#9CA3AF] hover:border-red-500/50 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Main 3-Pane GAS Workspace */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Left Sidebar: File Explorer */}
        {showSidebar && (
          <aside className="flex w-full lg:w-[220px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-[#11151E]">
            <div className="relative flex h-9 shrink-0 items-center justify-between px-3 border-b border-white/[0.06]">
              <span className="text-[11px] font-semibold tracking-wide text-[#9CA3AF]">ファイル</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAddMenu((v) => !v);
                }}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#9CA3AF] hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="ファイルを追加"
                title="ファイルを追加"
              >
                <Plus className="h-4 w-4" />
              </button>

              {showAddMenu && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-2 top-9 z-30 w-40 overflow-hidden rounded-lg border border-white/15 bg-[#19202E] py-1 shadow-2xl"
                >
                  <button
                    type="button"
                    onClick={() => handleAddFile('script')}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#2563EB]/25 cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                    スクリプト (.gs)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddFile('html')}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#2563EB]/25 cursor-pointer"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-[#F97316]" />
                    HTML (.html)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddFile('css')}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#2563EB]/25 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#38BDF8]" />
                    CSS (.css)
                  </button>
                </div>
              )}
            </div>

            <div
              className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto p-1.5 gap-0.5"
              onScroll={() => setFileMenu(null)}
            >
              {files.map((file) => {
                const isActive = activeFile?.id === file.id;
                const isRenaming = renamingId === file.id;
                return (
                  <div
                    key={file.id}
                    className={`group relative flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs transition-colors ${
                      isActive
                        ? 'bg-[#2563EB]/20 text-white font-medium'
                        : 'text-[#D1D5DB] hover:bg-white/[0.06]'
                    }`}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename(file);
                        }}
                        className="flex flex-1 items-center gap-1.5 min-w-0"
                      >
                        <FileTypeIcon type={file.type} />
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => commitRename(file)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="h-6 flex-1 min-w-[80px] rounded border border-[#3B82F6] bg-[#0B0D12] px-1.5 font-mono text-[11px] text-white outline-none"
                        />
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveFileId(file.id)}
                          onDoubleClick={() => startRename(file)}
                          className="flex flex-1 min-w-0 items-center gap-2 text-left cursor-pointer"
                        >
                          <FileTypeIcon type={file.type} />
                          <span className="truncate font-mono text-[11.5px]">{file.name}</span>
                        </button>
                        {files.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDeleteFile(file.id);
                            }}
                            aria-label={`${file.name} を削除`}
                            title="ファイルを削除"
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#9CA3AF] hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (fileMenu?.id === file.id) {
                              setFileMenu(null);
                              return;
                            }
                            const rect = e.currentTarget.getBoundingClientRect();
                            const menuWidth = 148;
                            const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
                            const top = Math.min(rect.bottom + 4, window.innerHeight - 96);
                            setFileMenu({ id: file.id, top, left });
                          }}
                          aria-label={`${file.name} のメニュー`}
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#9CA3AF] hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* Center Pane: Code Editor + Collapsible Execution Log */}
        <div className="flex flex-1 min-w-0 min-h-0 flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0B0D12]">
          {/* Active File Breadcrumb */}
          <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0F131B] px-3">
            <div className="flex min-w-0 items-center gap-2">
              {activeFile && <FileTypeIcon type={activeFile.type} />}
              <span className="truncate font-mono text-[11.5px] font-medium text-[#E5E7EB]">
                {activeFile?.name}
              </span>
              <span className="hidden sm:inline rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] uppercase text-[#9CA3AF]">
                {activeFile?.type === 'script' ? 'JavaScript / GAS' : activeFile?.type}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {activeFile && files.length > 1 && (
                <button
                  type="button"
                  onClick={() => requestDeleteFile(activeFile.id)}
                  title="このファイルを削除"
                  aria-label="このファイルを削除"
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#9CA3AF] hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  削除
                </button>
              )}
              <span className="shrink-0 text-[10px] text-[#6B7280] tabular-nums">
                {lineCount}行 · {(activeFile?.content || '').length}文字
              </span>
            </div>
          </div>

          {/* Code Editor with Synchronized Line Number Gutter */}
          <div className="relative flex flex-1 min-h-[180px] overflow-hidden bg-[#0B0D12]">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-11 shrink-0 overflow-hidden border-r border-white/[0.06] bg-[#0D1017] py-3 pr-2 text-right font-mono text-[12px] leading-[1.6] text-[#4B5563] select-none tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={editorRef}
              value={activeFile?.content || ''}
              onChange={(e) => updateActiveContent(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              onScroll={syncScroll}
              spellCheck={false}
              aria-label={`${activeFile?.name || 'コード'} エディタ`}
              placeholder={
                activeFile?.type === 'html'
                  ? 'ここにHTMLを入力...'
                  : activeFile?.type === 'css'
                    ? 'ここにCSSを入力...'
                    : 'ここにJavaScriptを入力...'
              }
              className="flex-1 min-w-0 resize-none bg-transparent py-3 pl-3 pr-4 font-mono text-[12.5px] leading-[1.6] text-[#E5E7EB] placeholder-[#374151] outline-none whitespace-pre overflow-auto"
            />
          </div>

          {/* GAS-style Collapsible Execution Log */}
          {showLogs && (
            <div className="flex h-36 shrink-0 flex-col border-t border-white/10 bg-[#0E1118]">
              <div className="flex h-7 shrink-0 items-center justify-between border-b border-white/[0.06] px-3 text-[11px]">
                <span className="font-semibold text-[#9CA3AF]">実行ログ</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLogs([])}
                    className="text-[10px] text-[#9CA3AF] hover:text-white cursor-pointer"
                  >
                    クリア
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogs(false)}
                    className="text-[#9CA3AF] hover:text-white cursor-pointer"
                    aria-label="実行ログを閉じる"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-1.5 font-mono text-[11px] leading-relaxed">
                {logs.length === 0 ? (
                  <div className="text-[#6B7280]">ログはありません。「実行」を押すと出力が表示されます。</div>
                ) : (
                  logs.map((entry) => (
                    <div
                      key={entry.id}
                      className={`flex gap-2 border-b border-white/[0.03] py-0.5 ${
                        entry.level === 'error'
                          ? 'text-red-300'
                          : entry.level === 'warn'
                            ? 'text-amber-300'
                            : entry.level === 'info'
                              ? 'text-[#93C5FD]'
                              : 'text-[#D1D5DB]'
                      }`}
                    >
                      <span className="shrink-0 text-[#6B7280] tabular-nums">{entry.time}</span>
                      <span className="break-all whitespace-pre-wrap">{entry.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Pane: Sandboxed Live Preview */}
        {showPreview && (
          <div className="flex w-full lg:w-[38%] shrink-0 flex-col min-h-[220px] bg-[#0B0D12]">
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-white/[0.06] bg-[#0F131B] px-3 text-[11px] text-[#9CA3AF]">
              <span className="truncate">プレビュー</span>
              <span className="shrink-0 text-[10px] text-[#6B7280]">サンドボックス</span>
            </div>
            {runSeq === 0 && previewSnapshot.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-5 text-center text-xs text-[#6B7280]">
                「実行」を押すとここにプレビューが表示されます。
              </div>
            ) : (
              <iframe
                key={runSeq}
                ref={iframeRef}
                title="studio-preview"
                sandbox="allow-scripts"
                srcDoc={previewSrcDoc}
                className="flex-1 w-full border-0 bg-[#0b0b0f]"
              />
            )}
          </div>
        )}
      </div>

      {/* Unclipped Fixed File Action Menu */}
      {fileMenu && (() => {
        const target = files.find((f) => f.id === fileMenu.id);
        if (!target) return null;
        return (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ top: fileMenu.top, left: fileMenu.left }}
            className="fixed z-50 w-[148px] overflow-hidden rounded-lg border border-white/15 bg-[#19202E] py-1 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => startRename(target)}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-white/10 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
              名前を変更
            </button>
            <button
              type="button"
              disabled={files.length <= 1}
              onClick={() => requestDeleteFile(target.id)}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              削除
            </button>
          </div>
        );
      })()}

      {/* Delete File Confirmation Modal */}
      {confirmDeleteFileId && (() => {
        const target = files.find((f) => f.id === confirmDeleteFileId);
        if (!target) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setConfirmDeleteFileId(null)}
          >
            <div
              className="w-full max-w-xs rounded-xl border border-white/15 bg-[#151A24] p-4 text-[#E5E7EB] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-bold text-white">ファイルを削除しますか？</h3>
              <p className="mt-1.5 break-all text-xs text-[#9CA3AF]">
                <span className="font-mono text-[#E5E7EB]">{target.name}</span> をプロジェクトから削除します。
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteFileId(null)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#D1D5DB] hover:bg-white/10 cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFile(target.id)}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                >
                  削除する
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
