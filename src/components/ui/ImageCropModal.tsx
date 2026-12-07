"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { X, ZoomIn, ZoomOut, Check, Move } from "lucide-react";

interface ImageCropModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  aspectRatio: number; // e.g., 4 / 5 or 1
  outputWidth: number; // e.g., 600
  outputHeight: number; // e.g., 750
  title?: string;
  onClose: () => void;
  onCropComplete: (blob: Blob) => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  imageSrc,
  aspectRatio,
  outputWidth,
  outputHeight,
  title = "Sesuaikan Gambar",
  onClose,
  onCropComplete,
}) => {
  const frameWidth = aspectRatio < 1 ? 280 : 280;
  const frameHeight = Math.round(frameWidth / aspectRatio);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setImgSize(null);
  }, [isOpen, imageSrc]);

  const baseScale = imgSize
    ? Math.max(frameWidth / imgSize.w, frameHeight / imgSize.h)
    : 1;
  const totalScale = baseScale * zoom;
  const renderedW = imgSize ? imgSize.w * totalScale : frameWidth;
  const renderedH = imgSize ? imgSize.h * totalScale : frameHeight;

  const clampOffset = useCallback(
    (x: number, y: number, w: number, h: number) => {
      const maxX = Math.max(0, (w - frameWidth) / 2);
      const maxY = Math.max(0, (h - frameHeight) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [frameWidth, frameHeight]
  );

  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, renderedW, renderedH));
  }, [zoom, renderedW, renderedH, clampOffset]);

  if (!isOpen || !imageSrc) return null;

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(
      clampOffset(
        dragStartRef.current.ox + dx,
        dragStartRef.current.oy + dy,
        renderedW,
        renderedH
      )
    );
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !imgSize) return;

    const canvas = document.createElement("canvas");
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Position of image top-left relative to frame center
    const imgLeftInFrame = frameWidth / 2 - renderedW / 2 + offset.x;
    const imgTopInFrame = frameHeight / 2 - renderedH / 2 + offset.y;

    const ratioOut = outputWidth / frameWidth;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, outputWidth, outputHeight);
    ctx.drawImage(
      img,
      imgLeftInFrame * ratioOut,
      imgTopInFrame * ratioOut,
      renderedW * ratioOut,
      renderedH * ratioOut
    );

    canvas.toBlob(
      (blob) => {
        if (blob) {
          onCropComplete(blob);
        }
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h3 className="text-sm font-bold text-gray-900">{title}</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Ukuran terkunci {outputWidth}×{outputHeight} px. Geser & zoom untuk menyesuaikan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4 bg-gray-50">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: `${frameWidth}px`, height: `${frameHeight}px` }}
            className="relative overflow-hidden rounded-2xl bg-gray-900 ring-4 ring-[#00c2a8]/40 cursor-grab active:cursor-grabbing select-none touch-none shadow-lg"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setImgSize({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: `${renderedW}px`,
                height: `${renderedH}px`,
                maxWidth: "none",
                maxHeight: "none",
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
            />
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/55 text-white text-[10px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
              <Move className="w-3 h-3" />
              <span>Geser posisi</span>
            </div>
          </div>

          <div className="w-full max-w-[280px] flex items-center gap-3">
            <ZoomOut className="w-4 h-4 text-gray-400 shrink-0" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-full accent-[#00c2a8] cursor-pointer"
            />
            <ZoomIn className="w-4 h-4 text-gray-500 shrink-0" />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00c2a8] hover:bg-[#00aa93] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Potong & Upload</span>
          </button>
        </div>
      </div>
    </div>
  );
};
