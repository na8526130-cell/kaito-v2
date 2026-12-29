import React, { useMemo, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';
import { Download, FileText, Image as ImageIcon, QrCode, Type, X } from 'lucide-react';

type ToolTab = 'image' | 'pdf' | 'qr' | 'count';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function KaitoToolsApp() {
  const [tab, setTab] = useState<ToolTab>('image');

  // Image compressor state
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgQuality, setImgQuality] = useState(0.75);
  const [imgMaxWidth, setImgMaxWidth] = useState(1280);
  const [imgOutUrl, setImgOutUrl] = useState('');
  const [imgOutSize, setImgOutSize] = useState(0);
  const [imgError, setImgError] = useState('');

  // PDF merge state
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');

  // QR generator state
  const [qrInput, setQrInput] = useState('https://example.com');
  const [qrSize, setQrSize] = useState(320);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState('');

  // Text counter state
  const [textInput, setTextInput] = useState('');

  const handleCompressImage = async (file: File, quality: number, maxW: number) => {
    setImgError('');
    try {
      const reader = new FileReader();
      const dataUrl: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('画像を読み込めませんでした。'));
        reader.readAsDataURL(file);
      });
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('画像形式に対応していません。'));
        img.src = dataUrl;
      });
      const ratio = img.width > maxW ? maxW / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvasが利用できません。');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
      );
      if (!blob) throw new Error('圧縮に失敗しました。');
      if (imgOutUrl) URL.revokeObjectURL(imgOutUrl);
      setImgOutUrl(URL.createObjectURL(blob));
      setImgOutSize(blob.size);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : '画像圧縮に失敗しました。');
    }
  };

  const handleMergePdfs = async () => {
    if (pdfFiles.length < 2) {
      setPdfError('結合するPDFファイルを2つ以上選択してください。');
      return;
    }
    setPdfBusy(true);
    setPdfError('');
    try {
      const merged = await PDFDocument.create();
      for (const f of pdfFiles) {
        const bytes = await f.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        for (const p of pages) merged.addPage(p);
      }
      const out = await merged.save();
      const blob = new Blob([new Uint8Array(out)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kaito-merged-${Date.now()}.pdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'PDF結合に失敗しました（暗号化PDFは非対応です）。');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleGenerateQr = async () => {
    setQrError('');
    if (!qrInput.trim()) {
      setQrError('URLまたはテキストを入力してください。');
      return;
    }
    try {
      const url = await QRCode.toDataURL(qrInput.trim(), {
        width: qrSize,
        margin: 2,
        color: { dark: '#09090b', light: '#ffffff' },
      });
      setQrDataUrl(url);
    } catch {
      setQrError('QRコードの生成に失敗しました。');
    }
  };

  const counts = useMemo(() => {
    const chars = textInput.length;
    const noSpaces = textInput.replace(/\s/g, '').length;
    const lines = textInput ? textInput.split(/\r?\n/).length : 0;
    const words = textInput.trim() ? textInput.trim().split(/\s+/).length : 0;
    const bytes = new TextEncoder().encode(textInput).length;
    return { chars, noSpaces, lines, words, bytes };
  }, [textInput]);

  const tabs: Array<{ id: ToolTab; label: string; icon: React.ReactNode }> = [
    { id: 'image', label: '画像圧縮', icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: 'pdf', label: 'PDF結合', icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'qr', label: 'QR作成', icon: <QrCode className="h-3.5 w-3.5" /> },
    { id: 'count', label: '文字数', icon: <Type className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.08] bg-[#101015] px-3 py-2 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {tab === 'image' && (
          <div className="mx-auto max-w-xl space-y-4">
            <h2 className="text-sm font-semibold text-white">画像圧縮（端末内処理・送信なし）</h2>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setImgFile(f);
                void handleCompressImage(f, imgQuality, imgMaxWidth);
              }}
              className="block w-full rounded-lg border border-white/10 bg-[#121217] p-2.5 text-xs text-[#D4D4D8] file:mr-3 file:rounded-md file:border-0 file:bg-[#DC2626] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="rounded-lg border border-white/[0.08] bg-[#121217] p-3 text-xs text-[#A1A1AA]">
                画質 ({Math.round(imgQuality * 100)}%)
                <input
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.05}
                  value={imgQuality}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setImgQuality(v);
                    if (imgFile) void handleCompressImage(imgFile, v, imgMaxWidth);
                  }}
                  className="mt-2 w-full accent-[#DC2626]"
                />
              </label>
              <label className="rounded-lg border border-white/[0.08] bg-[#121217] p-3 text-xs text-[#A1A1AA]">
                最大横幅 ({imgMaxWidth}px)
                <input
                  type="range"
                  min={480}
                  max={2400}
                  step={80}
                  value={imgMaxWidth}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setImgMaxWidth(v);
                    if (imgFile) void handleCompressImage(imgFile, imgQuality, v);
                  }}
                  className="mt-2 w-full accent-[#DC2626]"
                />
              </label>
            </div>
            {imgError && <p className="text-xs text-[#FCA5A5]">{imgError}</p>}
            {imgFile && imgOutUrl && (
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#121217] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="text-[#A1A1AA]">
                    {formatBytes(imgFile.size)} → <strong className="text-white">{formatBytes(imgOutSize)}</strong>
                  </span>
                  <a
                    href={imgOutUrl}
                    download={`compressed-${imgFile.name.replace(/\.[^.]+$/, '')}.jpg`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    保存
                  </a>
                </div>
                <img src={imgOutUrl} alt="圧縮プレビュー" className="max-h-64 w-full rounded-lg bg-black object-contain" />
              </div>
            )}
          </div>
        )}

        {tab === 'pdf' && (
          <div className="mx-auto max-w-xl space-y-4">
            <h2 className="text-sm font-semibold text-white">PDF結合（複数ファイルを1つに結合）</h2>
            <input
              type="file"
              accept="application/pdf"
              multiple
              onChange={(e) => {
                const list = Array.from(e.target.files || []);
                if (list.length) setPdfFiles((prev) => [...prev, ...list]);
              }}
              className="block w-full rounded-lg border border-white/10 bg-[#121217] p-2.5 text-xs text-[#D4D4D8] file:mr-3 file:rounded-md file:border-0 file:bg-[#DC2626] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
            {pdfFiles.length > 0 && (
              <div className="space-y-1.5">
                {pdfFiles.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#121217] px-3 py-2 text-xs"
                  >
                    <span className="truncate text-[#E4E4E7]">
                      {idx + 1}. {f.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPdfFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#71717A] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {pdfError && <p className="text-xs text-[#FCA5A5]">{pdfError}</p>}
            <button
              type="button"
              disabled={pdfBusy || pdfFiles.length < 2}
              onClick={handleMergePdfs}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {pdfBusy ? '結合中...' : '結合してダウンロード'}
            </button>
          </div>
        )}

        {tab === 'qr' && (
          <div className="mx-auto max-w-md space-y-4">
            <h2 className="text-sm font-semibold text-white">QRコード作成</h2>
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="URLやテキストを入力"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#121217] px-3 text-sm text-white outline-none focus:border-[#DC2626]"
            />
            <div className="flex items-center gap-3">
              <label className="flex-1 text-xs text-[#A1A1AA]">
                サイズ ({qrSize}px)
                <input
                  type="range"
                  min={180}
                  max={600}
                  step={20}
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="mt-1 w-full accent-[#DC2626]"
                />
              </label>
              <button
                type="button"
                onClick={handleGenerateQr}
                className="h-9 shrink-0 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                生成
              </button>
            </div>
            {qrError && <p className="text-xs text-[#FCA5A5]">{qrError}</p>}
            {qrDataUrl && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                <img src={qrDataUrl} alt="QRコード" className="rounded-lg bg-white p-2" style={{ maxWidth: 260 }} />
                <a
                  href={qrDataUrl}
                  download="kaito-qr.png"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-white hover:bg-white/10"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG保存
                </a>
              </div>
            )}
          </div>
        )}

        {tab === 'count' && (
          <div className="mx-auto max-w-2xl space-y-4">
            <h2 className="text-sm font-semibold text-white">文字数カウント</h2>
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              rows={9}
              placeholder="ここに文章を貼り付けてください..."
              className="w-full rounded-xl border border-white/10 bg-[#121217] p-3.5 text-sm leading-relaxed text-white outline-none focus:border-[#DC2626]"
            />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {[
                { label: '文字数', val: counts.chars },
                { label: '空白除く', val: counts.noSpaces },
                { label: '単語数', val: counts.words },
                { label: '行数', val: counts.lines },
                { label: 'UTF-8 B', val: counts.bytes },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-white/[0.08] bg-[#121217] p-3 text-center">
                  <div className="text-lg font-bold text-white tabular-nums">{s.val.toLocaleString()}</div>
                  <div className="text-[11px] text-[#71717A]">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
