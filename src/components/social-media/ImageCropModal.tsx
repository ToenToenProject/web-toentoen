"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Crop, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

export type AspectPresetKey = "1:1" | "4:5" | "1.91:1" | "9:16";

export const IG_ASPECT_PRESETS: Record<
  AspectPresetKey,
  {
    label: string;
    desc: string;
    ratio: number;
    frameW: number;
    frameH: number;
    outW: number;
    outH: number;
  }
> = {
  "1:1": {
    label: "1:1 (Persegi)",
    desc: "1080 × 1080 px",
    ratio: 1,
    frameW: 340,
    frameH: 340,
    outW: 1080,
    outH: 1080,
  },
  "4:5": {
    label: "4:5 (Potret IG)",
    desc: "1080 × 1350 px",
    ratio: 0.8,
    frameW: 304,
    frameH: 380,
    outW: 1080,
    outH: 1350,
  },
  "1.91:1": {
    label: "1.91:1 (Lanskap)",
    desc: "1080 × 565 px",
    ratio: 1.91,
    frameW: 420,
    frameH: 220,
    outW: 1080,
    outH: 565,
  },
  "9:16": {
    label: "9:16 (TikTok)",
    desc: "1080 × 1920 px",
    ratio: 9 / 16,
    frameW: 225,
    frameH: 400,
    outW: 1080,
    outH: 1920,
  },
};

interface ImageCropModalProps {
  isOpen: boolean;
  file: File | null;
  allowedPresets?: AspectPresetKey[];
  lockedAspectRatio?: AspectPresetKey | null;
  initialAspectRatio?: AspectPresetKey;
  slideLabel?: string;
  onClose: () => void;
  onSave: (croppedFile: File, aspectPreset: AspectPresetKey) => void;
}

export default function ImageCropModal({
  isOpen,
  file,
  allowedPresets = ["1:1", "4:5", "1.91:1"],
  lockedAspectRatio,
  initialAspectRatio = "1:1",
  slideLabel,
  onClose,
  onSave,
}: ImageCropModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const resolvedInitial =
    lockedAspectRatio ||
    (allowedPresets.includes(initialAspectRatio) ? initialAspectRatio : allowedPresets[0] || "1:1");
  const [aspectKey, setAspectKey] = useState<AspectPresetKey>(resolvedInitial);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!isOpen || !file) return;
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setNaturalSize(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setAspectKey(resolvedInitial);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpen, file, resolvedInitial]);

  if (!isOpen || !file) return null;

  const preset = IG_ASPECT_PRESETS[aspectKey];

  const getClampedPan = (nextPan: { x: number; y: number }, targetZoom: number, targetPreset = preset) => {
    if (!naturalSize) return { x: 0, y: 0 };
    const coverScale = Math.max(targetPreset.frameW / naturalSize.w, targetPreset.frameH / naturalSize.h);
    const displayScale = coverScale * targetZoom;
    const displayW = naturalSize.w * displayScale;
    const displayH = naturalSize.h * displayScale;
    const maxPanX = Math.max(0, (displayW - targetPreset.frameW) / 2);
    const maxPanY = Math.max(0, (displayH - targetPreset.frameH) / 2);
    return {
      x: Math.max(-maxPanX, Math.min(maxPanX, nextPan.x)),
      y: Math.max(-maxPanY, Math.min(maxPanY, nextPan.y)),
    };
  };

  const handleAspectChange = (nextKey: AspectPresetKey) => {
    if (lockedAspectRatio) return;
    setAspectKey(nextKey);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.max(1, Math.min(3, nextZoom));
    setZoom(clampedZoom);
    setPan((prev) => getClampedPan(prev, clampedZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan(
      getClampedPan(
        {
          x: dragStartRef.current.panX + dx,
          y: dragStartRef.current.panY + dy,
        },
        zoom
      )
    );
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleSave = async () => {
    if (!imgRef.current || !naturalSize) return;
    setIsSaving(true);
    try {
      const coverScale = Math.max(preset.frameW / naturalSize.w, preset.frameH / naturalSize.h);
      const displayScale = coverScale * zoom;
      const displayW = naturalSize.w * displayScale;
      const displayH = naturalSize.h * displayScale;

      const clamped = getClampedPan(pan, zoom);
      const imgLeft = preset.frameW / 2 + clamped.x - displayW / 2;
      const imgTop = preset.frameH / 2 + clamped.y - displayH / 2;

      const sx = -imgLeft / displayScale;
      const sy = -imgTop / displayScale;
      const sWidth = preset.frameW / displayScale;
      const sHeight = preset.frameH / displayScale;

      const canvas = document.createElement("canvas");
      canvas.width = preset.outW;
      canvas.height = preset.outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, preset.outW, preset.outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(imgRef.current, sx, sy, sWidth, sHeight, 0, 0, preset.outW, preset.outH);

      const exportBlob = (quality: number) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

      let blob = await exportBlob(0.92);
      if (blob && blob.size > 7.8 * 1024 * 1024) {
        blob = await exportBlob(0.8);
      }
      if (!blob) throw new Error("Gagal mengekspor gambar JPEG");

      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const croppedFile = new File([blob], `${baseName}-ig.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });

      onSave(croppedFile, aspectKey);
    } finally {
      setIsSaving(false);
    }
  };

  const coverScale = naturalSize
    ? Math.max(preset.frameW / naturalSize.w, preset.frameH / naturalSize.h)
    : 1;
  const displayScale = coverScale * zoom;
  const displayW = naturalSize ? naturalSize.w * displayScale : preset.frameW;
  const displayH = naturalSize ? naturalSize.h * displayScale : preset.frameH;
  const clampedPan = getClampedPan(pan, zoom);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#10A37F] flex items-center justify-center">
              <Crop className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-slate-900">
                Crop Gambar Format Sosial Media {slideLabel ? `(${slideLabel})` : ""}
              </h3>
              <p className="text-[11px] text-slate-500">
                Otomatis diekspor ke JPEG (&le; 8 MB) sesuai standar Instagram &amp; TikTok.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 bg-slate-50/50">
          {/* Aspect Ratio Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                Pilih Rasio Aspek
              </span>
              {lockedAspectRatio && (
                <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                  Terkunci ke rasio Slide 1 ({lockedAspectRatio})
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {allowedPresets.map((key) => {
                const item = IG_ASPECT_PRESETS[key];
                const active = aspectKey === key;
                const disabled = Boolean(lockedAspectRatio && lockedAspectRatio !== key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleAspectChange(key)}
                    className={`px-3 py-2 rounded-xl border text-left transition-all ${
                      active
                        ? "border-[#10A37F] bg-emerald-50/70 text-emerald-900 ring-1 ring-[#10A37F]"
                        : disabled
                        ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-60"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-[12px] font-semibold">{item.label}</div>
                    <div className="text-[10px] text-slate-500">{item.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crop Viewport */}
          <div className="flex flex-col items-center justify-center bg-slate-900/95 rounded-xl p-4 min-h-[410px]">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ width: preset.frameW, height: preset.frameH }}
              className="relative overflow-hidden rounded-lg border-2 border-white/80 shadow-lg select-none touch-none cursor-grab active:cursor-grabbing bg-black"
            >
              {imageUrl && (
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="Crop target"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                  }}
                  style={{
                    width: displayW,
                    height: displayH,
                    transform: `translate(${preset.frameW / 2 + clampedPan.x - displayW / 2}px, ${
                      preset.frameH / 2 + clampedPan.y - displayH / 2
                    }px)`,
                  }}
                  className="absolute top-0 left-0 max-w-none pointer-events-none"
                />
              )}

              {/* Rule of thirds grid overlay */}
              <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/20" />
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-300 mt-2.5">
              Geser gambar untuk mengatur posisi &bull; Output: {preset.outW} &times; {preset.outH} px (JPEG)
            </p>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.15)}
              className="p-1 text-slate-500 hover:text-slate-900"
              title="Perkecil"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="flex-1 accent-[#10A37F] cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.15)}
              className="p-1 text-slate-500 hover:text-slate-900"
              title="Perbesar"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-semibold text-slate-600 w-10 text-right">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded-md hover:bg-slate-100"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSaving || !naturalSize}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10A37F] hover:bg-[#0D8F6F] text-white text-[12px] font-semibold transition-colors disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {isSaving ? "Memproses..." : "Terapkan Crop (JPEG)"}
          </button>
        </div>
      </div>
    </div>
  );
}
