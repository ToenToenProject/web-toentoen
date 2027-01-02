"use client";

import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crop,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { smmService, SmmChannelItem } from '@/services/smmService';
import ImageCropModal, { AspectPresetKey } from './ImageCropModal';

interface MediaItem {
  id: string;
  file: File;
  previewUrl: string;
  type: 'image' | 'video';
  aspectPreset?: AspectPresetKey;
  isCropped?: boolean;
  width?: number;
  height?: number;
  needsIgFix?: boolean;
  needsTtFix?: boolean;
}

const MAX_CAROUSEL_ITEMS = 10;
const IG_MAX_CAPTION_CHARS = 2200;
const IG_MAX_HASHTAGS = 30;
const TT_VIDEO_MAX_CAPTION_CHARS = 2200;
const TT_PHOTO_MAX_TITLE_CHARS = 90;

const suggestAspectPreset = (w: number, h: number): AspectPresetKey => {
  const ratio = w / Math.max(1, h);
  if (ratio < 0.68) return '9:16';
  if (ratio < 0.9) return '4:5';
  if (ratio > 1.35) return '1.91:1';
  return '1:1';
};

const inspectImageFile = (
  file: File
): Promise<{
  width: number;
  height: number;
  needsIgFix: boolean;
  needsTtFix: boolean;
  suggested: AspectPresetKey;
}> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      URL.revokeObjectURL(url);
      const ratio = w / Math.max(1, h);
      const isJpeg = file.type === 'image/jpeg' || file.type === 'image/jpg';
      const isJpegOrWebp = isJpeg || file.type === 'image/webp';
      const isValidIgRatio = ratio >= 0.795 && ratio <= 1.915;
      const isUnder8Mb = file.size <= 8 * 1024 * 1024;
      const isUnder20Mb = file.size <= 20 * 1024 * 1024;
      resolve({
        width: w,
        height: h,
        needsIgFix: !(isJpeg && isValidIgRatio && isUnder8Mb),
        needsTtFix: !(isJpegOrWebp && isUnder20Mb),
        suggested: suggestAspectPreset(w, h),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0, needsIgFix: true, needsTtFix: true, suggested: '1:1' });
    };
    img.src = url;
  });

const getTodayLocalDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const SmCreatePostView: React.FC = () => {
  const todayDate = getTodayLocalDate();
  const [channels, setChannels] = useState<SmmChannelItem[]>([
    { id: 'Instagram', channel: 'Instagram', handle: '@toentoen.app', status: 'Connected' },
    { id: 'Facebook', channel: 'Facebook', handle: 'Toentoen', status: 'Connected' },
    { id: 'Tiktok', channel: 'Tiktok', handle: '@Toentoen', status: 'Connected' },
  ]);
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['Instagram']);
  const activeChannel = selectedChannels[0] || 'Instagram';
  const [title, setTitle] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [mediaByChannel, setMediaByChannel] = useState<Record<string, MediaItem[]>>({});
  const mediaItems = mediaByChannel[activeChannel] || [];
  const setMediaItems = (updater: MediaItem[] | ((prev: MediaItem[]) => MediaItem[])) => {
    setMediaByChannel((prev) => {
      const current = prev[activeChannel] || [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ...prev, [activeChannel]: next };
    });
  };
  const [activePreviewIndex, setActivePreviewIndex] = useState<number>(0);
  const [cropTargetIndex, setCropTargetIndex] = useState<number | null>(null);
  const [appendMode, setAppendMode] = useState<boolean>(false);
  const [date, setDate] = useState<string>(() => getTodayLocalDate());
  const [time, setTime] = useState<string>('09:30');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    smmService
      .getChannels()
      .then((list) => {
        if (list.length > 0) setChannels(list);
      })
      .catch(() => {});
  }, []);

  const mediaByChannelRef = useRef<Record<string, MediaItem[]>>({});
  useEffect(() => {
    mediaByChannelRef.current = mediaByChannel;
  }, [mediaByChannel]);

  useEffect(() => {
    return () => {
      Object.values(mediaByChannelRef.current)
        .flat()
        .forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const selectChannel = (channelName: string) => {
    setSelectedChannels([channelName]);
    setActivePreviewIndex(0);
    setCropTargetIndex(null);
    setFeedback(null);
  };

  const handleFilesSelected = async (files: FileList | null, append = false) => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files);

    const existingCount = append ? mediaItems.length : 0;
    const remainingSlots = Math.max(0, MAX_CAROUSEL_ITEMS - existingCount);
    const sliced = picked.slice(0, remainingSlots);

    if (picked.length > remainingSlots) {
      setFeedback({
        type: 'error',
        text: `Maximum ${MAX_CAROUSEL_ITEMS} slides for Carousel. Only ${remainingSlots} file(s) added.`,
      });
    } else {
      setFeedback(null);
    }

    if (sliced.length === 0) return;

    const newItems: MediaItem[] = await Promise.all(
      sliced.map(async (file, idx) => {
        const previewUrl = URL.createObjectURL(file);
        const isVideo = file.type.startsWith('video/');
        if (isVideo) {
          return {
            id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            previewUrl,
            type: 'video',
          };
        }
        const info = await inspectImageFile(file);
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl,
          type: 'image',
          aspectPreset: info.suggested,
          width: info.width,
          height: info.height,
          needsIgFix: info.needsIgFix,
          needsTtFix: info.needsTtFix,
        };
      })
    );

    if (!append) {
      mediaItems.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setMediaItems(newItems);
      setActivePreviewIndex(0);
      if (
        newItems.length === 1 &&
        newItems[0].type === 'image' &&
        ((hasInstagram && newItems[0].needsIgFix) || (hasTiktok && newItems[0].needsTtFix))
      ) {
        setCropTargetIndex(0);
      }
    } else {
      const nextList = [...mediaItems, ...newItems];
      setMediaItems(nextList);
      setActivePreviewIndex(mediaItems.length);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeSlide = (index: number) => {
    setMediaItems((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((_, i) => i !== index);
      setActivePreviewIndex((cur) => Math.max(0, Math.min(cur, next.length - 1)));
      return next;
    });
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= mediaItems.length) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
    setActivePreviewIndex(targetIdx);
  };

  const handleCropSaved = (croppedFile: File, aspectPreset: AspectPresetKey) => {
    if (cropTargetIndex === null) return;
    const targetIdx = cropTargetIndex;
    const nextUrl = URL.createObjectURL(croppedFile);
    setMediaItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== targetIdx) return item;
        URL.revokeObjectURL(item.previewUrl);
        return {
          ...item,
          file: croppedFile,
          previewUrl: nextUrl,
          aspectPreset,
          isCropped: true,
          needsIgFix: aspectPreset === '9:16',
          needsTtFix: false,
        };
      })
    );
    setActivePreviewIndex(targetIdx);
    setCropTargetIndex(null);
  };

  const hasInstagram = selectedChannels.some((c) => c.toLowerCase() === 'instagram');
  const hasTiktok = selectedChannels.some((c) => c.toLowerCase() === 'tiktok');
  const hashtagCount = (caption.match(/#[^\s#]+/g) || []).length;
  const firstImagePreset = mediaItems.find((m) => m.type === 'image' && m.isCropped)?.aspectPreset || null;
  const invalidIgSlideIndex = hasInstagram
    ? mediaItems.findIndex((m) => m.type === 'image' && m.needsIgFix)
    : -1;
  const invalidTtSlideIndex = hasTiktok
    ? mediaItems.findIndex((m) => m.type === 'image' && m.needsTtFix)
    : -1;
  const invalidSlideIndex = invalidIgSlideIndex !== -1 ? invalidIgSlideIndex : invalidTtSlideIndex;

  const handleSubmit = async (status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED') => {
    setFeedback(null);
    if (selectedChannels.length === 0) {
      setFeedback({ type: 'error', text: 'Select at least 1 channel (Instagram, Facebook, or TikTok).' });
      return;
    }
    if (!caption.trim()) {
      setFeedback({ type: 'error', text: 'Caption is required.' });
      return;
    }
    if (hasInstagram) {
      if (caption.length > IG_MAX_CAPTION_CHARS) {
        setFeedback({
          type: 'error',
          text: `Instagram caption cannot exceed ${IG_MAX_CAPTION_CHARS.toLocaleString('en-US')} characters (currently ${caption.length}).`,
        });
        return;
      }
      if (hashtagCount > IG_MAX_HASHTAGS) {
        setFeedback({
          type: 'error',
          text: `Instagram supports up to ${IG_MAX_HASHTAGS} hashtags (currently ${hashtagCount}).`,
        });
        return;
      }
      if (mediaItems.length > MAX_CAROUSEL_ITEMS) {
        setFeedback({ type: 'error', text: `Instagram Carousel supports up to ${MAX_CAROUSEL_ITEMS} slides.` });
        return;
      }
      if (status === 'PUBLISHED' && mediaItems.length === 0) {
        setFeedback({ type: 'error', text: 'Instagram requires at least 1 image or video file.' });
        return;
      }
      if (status === 'PUBLISHED' && invalidIgSlideIndex !== -1) {
        setCropTargetIndex(invalidIgSlideIndex);
        setFeedback({
          type: 'error',
          text: `Slide ${invalidIgSlideIndex + 1} does not match Instagram JPEG format / aspect ratio. Please crop it first.`,
        });
        return;
      }
    }
    if (hasTiktok) {
      const hasImage = mediaItems.some((m) => m.type === 'image');
      const hasVideo = mediaItems.some((m) => m.type === 'video');
      if (status === 'PUBLISHED' && mediaItems.length === 0) {
        setFeedback({ type: 'error', text: 'TikTok requires at least 1 video or JPEG/WebP image file.' });
        return;
      }
      if (hasImage && hasVideo) {
        setFeedback({
          type: 'error',
          text: 'TikTok does not support mixing photos and videos in a single post.',
        });
        return;
      }
      if (hasVideo && caption.length > TT_VIDEO_MAX_CAPTION_CHARS) {
        setFeedback({
          type: 'error',
          text: `TikTok video caption cannot exceed ${TT_VIDEO_MAX_CAPTION_CHARS.toLocaleString('en-US')} characters.`,
        });
        return;
      }
      if (hasImage && title.length > TT_PHOTO_MAX_TITLE_CHARS) {
        setFeedback({
          type: 'error',
          text: `TikTok Photo title cannot exceed ${TT_PHOTO_MAX_TITLE_CHARS} characters.`,
        });
        return;
      }
      if (status === 'PUBLISHED' && invalidTtSlideIndex !== -1) {
        setCropTargetIndex(invalidTtSlideIndex);
        setFeedback({
          type: 'error',
          text: `Slide ${invalidTtSlideIndex + 1} needs to be converted to JPEG/WebP for TikTok. Please crop it first.`,
        });
        return;
      }
    }
    if (status === 'SCHEDULED') {
      if (!date || date < todayDate) {
        setFeedback({ type: 'error', text: 'Scheduled date cannot be in the past.' });
        return;
      }
      const scheduledCandidate = new Date(`${date}T${time || '00:00'}:00`);
      if (Number.isNaN(scheduledCandidate.getTime()) || scheduledCandidate <= new Date()) {
        setFeedback({ type: 'error', text: 'Scheduled time must be in the future.' });
        return;
      }
    }

    try {
      setSubmitting(true);
      const scheduledAt = status === 'SCHEDULED' ? new Date(`${date}T${time}:00`).toISOString() : undefined;
      await smmService.createPost({
        channels: selectedChannels,
        title: title.trim() || undefined,
        caption: caption.trim(),
        scheduledAt,
        status,
        mediaFiles: mediaItems.map((m) => m.file),
      });

      const msgMap = {
        DRAFT: 'Draft saved successfully.',
        SCHEDULED: 'Post scheduled successfully.',
        PUBLISHED: 'Post published!',
      };
      setFeedback({ type: 'success', text: msgMap[status] });
      if (status !== 'DRAFT') {
        setCaption('');
        setTitle('');
        mediaItems.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        setMediaItems([]);
        setActivePreviewIndex(0);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to process post.' });
    } finally {
      setSubmitting(false);
    }
  };

  const activePreviewItem = mediaItems[activePreviewIndex] || mediaItems[0] || null;
  const previewAspectClass =
    activePreviewItem?.aspectPreset === '9:16'
      ? 'aspect-[9/16] max-h-[420px] mx-auto'
      : activePreviewItem?.aspectPreset === '4:5'
      ? 'aspect-[4/5]'
      : activePreviewItem?.aspectPreset === '1.91:1'
      ? 'aspect-[1.91/1]'
      : 'aspect-square';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900 tracking-tight">Create &amp; Schedule Post</h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Create, schedule, or publish content to Instagram, Facebook, and TikTok.
        </p>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-gray-200/90 rounded-xl p-5 sm:p-6 shadow-2xs space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Select Target Channel</h2>
            <p className="text-xs text-gray-500 mb-3">
              Choose 1 target platform — upload mode, crop ratio, and validation are separated per platform.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {channels.map((chan) => {
                const isSelected = activeChannel === chan.channel;
                const key = chan.channel.toLowerCase();
                return (
                  <button
                    key={chan.id}
                    type="button"
                    onClick={() => selectChannel(chan.channel)}
                    className={`relative p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'bg-[#E8FAF5] border-[#00c2a8] shadow-2xs'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {key === 'facebook' ? (
                      <div className="w-9 h-9 rounded-lg bg-[#1877F2] text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
                        </svg>
                      </div>
                    ) : key === 'instagram' ? (
                      <div
                        className="w-9 h-9 rounded-lg text-white flex items-center justify-center shrink-0 shadow-2xs"
                        style={{
                          background:
                            'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)',
                        }}
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="3" width="18" height="18" rx="5" />
                          <circle cx="12" cy="12" r="4" />
                          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                        </svg>
                      </div>
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#0F172A] text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                        </svg>
                      </div>
                    )}

                    <div className="min-w-0 pr-4">
                      <div className="text-xs font-bold text-gray-900 truncate">{chan.channel}</div>
                      <div className="text-[11px] text-gray-400 truncate">{chan.handle}</div>
                    </div>

                    {isSelected && (
                      <span className="absolute top-3 right-3 text-[#00A896] text-xs font-bold">
                        &#10003;
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="post-title" className="block text-sm font-bold text-gray-900 mb-1.5">
              Title (optional)
            </label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Content title for calendar..."
              className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#00A896]"
            />
          </div>

          <div>
            <label htmlFor="post-caption" className="block text-sm font-bold text-gray-900 mb-1.5">
              Caption
            </label>
            <div className="bg-white border border-gray-200 rounded-xl p-3 focus-within:border-[#00A896] transition-colors shadow-2xs">
              <textarea
                id="post-caption"
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write post caption..."
                className="w-full resize-none text-xs text-gray-800 placeholder-gray-400 focus:outline-none"
              />

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <div className="flex items-center gap-3 text-[11px]">
                  <span
                    className={
                      hasInstagram && caption.length > IG_MAX_CAPTION_CHARS
                        ? 'text-rose-600 font-semibold'
                        : 'text-gray-400'
                    }
                  >
                    {caption.length.toLocaleString('en-US')}
                    {hasInstagram ? ` / ${IG_MAX_CAPTION_CHARS.toLocaleString('en-US')}` : ''} characters
                  </span>
                  {hasInstagram && (
                    <span
                      className={
                        hashtagCount > IG_MAX_HASHTAGS ? 'text-rose-600 font-semibold' : 'text-gray-400'
                      }
                    >
                      {hashtagCount} / {IG_MAX_HASHTAGS} hashtags
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setCaption((prev) => (prev ? `${prev} #Toentoen #UMKM` : '#Toentoen #UMKM'))}
                  className="text-xs text-gray-500 hover:text-gray-800 transition-colors"
                >
                  Suggest hashtags
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-gray-900">
                  Media ({hasInstagram ? 'Instagram Mode' : hasTiktok ? 'TikTok Mode' : 'Facebook Mode'})
                </h2>
                {mediaItems.length >= 2 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-[#10A37F] border border-emerald-200">
                    <Layers className="w-3 h-3" />
                    Carousel ({mediaItems.length}/{MAX_CAROUSEL_ITEMS} Slides)
                  </span>
                )}
              </div>
              {mediaItems.length > 0 && mediaItems.length < MAX_CAROUSEL_ITEMS && (
                <button
                  type="button"
                  onClick={() => {
                    setAppendMode(true);
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#10A37F] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Slide
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mb-2">
              {mediaItems.length > 0
                ? `${mediaItems.length} file(s) selected for ${activeChannel}`
                : hasInstagram
                ? 'Instagram: 1–10 JPEG images (1:1, 4:5, 1.91:1) for Feed/Carousel, or 1 MP4/MOV video for Reels'
                : hasTiktok
                ? 'TikTok: 1 vertical 9:16 video (MP4/MOV) or 1–10 JPEG/WebP 9:16 images for Photo Carousel'
                : 'Facebook: Optional — text only, 1 photo, multi-photo album (max 10), or 1 MP4/MOV video'}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files, appendMode);
                setAppendMode(false);
              }}
            />

            {invalidSlideIndex !== -1 && (
              <div className="mb-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-800">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="truncate">
                    {invalidIgSlideIndex !== -1
                      ? `Slide ${invalidIgSlideIndex + 1} is not in JPEG format / IG ratio (4:5 – 1.91:1).`
                      : `Slide ${invalidTtSlideIndex + 1} is not in JPEG/WebP format for TikTok.`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCropTargetIndex(invalidSlideIndex)}
                  className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Crop Now
                </button>
              </div>
            )}

            {mediaItems.length > 0 ? (
              <div className="space-y-2">
                {mediaItems.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => setActivePreviewIndex(idx)}
                    className={`border rounded-xl p-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      activePreviewIndex === idx
                        ? 'bg-emerald-50/40 border-[#10A37F]/60'
                        : 'bg-gray-50/70 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                        {item.type === 'video' ? (
                          <video
                            src={item.previewUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-black/70 text-white text-[10px] font-bold">
                          {idx + 1}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-800 truncate">{item.file.name}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-gray-500 tabular-nums">
                          <span>{item.type === 'video' ? 'Video' : 'Image'}</span>
                          <span>&bull;</span>
                          <span>
                            {item.file.size / (1024 * 1024) >= 1
                              ? `${(item.file.size / (1024 * 1024)).toFixed(1)} MB`
                              : `${Math.max(1, Math.round(item.file.size / 1024))} KB`}
                          </span>
                          {item.type === 'image' && (
                            (hasInstagram ? item.needsIgFix : hasTiktok ? item.needsTtFix : item.needsIgFix) ? (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded text-[10px] font-medium">
                                Needs Crop
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded text-[10px] font-medium">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                JPEG {item.aspectPreset || 'OK'}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {mediaItems.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSlide(idx, -1)}
                            title="Move up"
                            className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-white border border-transparent hover:border-gray-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === mediaItems.length - 1}
                            onClick={() => moveSlide(idx, 1)}
                            title="Move down"
                            className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-white border border-transparent hover:border-gray-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {item.type === 'image' && (
                        <button
                          type="button"
                          onClick={() => setCropTargetIndex(idx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                        >
                          <Crop className="w-3.5 h-3.5 text-[#10A37F]" />
                          Crop
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeSlide(idx)}
                        title="Remove slide"
                        className="p-1.5 rounded-md text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAppendMode(false);
                      fileInputRef.current?.click();
                    }}
                    className="text-xs font-medium text-gray-600 hover:text-gray-900 underline underline-offset-2 cursor-pointer"
                  >
                    Replace all files
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      mediaItems.forEach((m) => URL.revokeObjectURL(m.previewUrl));
                      setMediaItems([]);
                      setActivePreviewIndex(0);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-xs font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    Remove all
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => {
                  setAppendMode(false);
                  fileInputRef.current?.click();
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(e.dataTransfer.files, false);
                }}
                className="bg-gray-100/70 border border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <svg className="w-8 h-8 text-gray-400 mb-2" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <span className="text-xs font-medium text-gray-600">
                  Select 1 or multiple files (Carousel up to {MAX_CAROUSEL_ITEMS} slides)
                </span>
                <span className="text-[11px] text-gray-400 mt-1">
                  Drag &amp; drop images or videos here
                </span>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-2">Publish Schedule</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">Date</label>
                <input
                  type="date"
                  min={todayDate}
                  value={date}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDate(val && val < todayDate ? todayDate : val);
                  }}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-[#00A896]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-[#00A896]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('DRAFT')}
              className="px-5 py-2 bg-white border border-gray-300 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-50 disabled:opacity-50 shadow-2xs transition-colors"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('SCHEDULED')}
              className="px-5 py-2 bg-white border border-[#00A896] text-[#00A896] text-xs font-semibold rounded-lg hover:bg-[#E8FAF5] disabled:opacity-50 shadow-2xs transition-colors"
            >
              Schedule
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('PUBLISHED')}
              className="px-5 py-2 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Processing...</span>
                </span>
              ) : (
                'Publish Now'
              )}
            </button>
          </div>
        </div>

        {/* Right Preview (4 cols) */}
        <div className="lg:col-span-4 lg:sticky lg:top-6 bg-white border border-gray-200/90 rounded-xl p-5 shadow-2xs space-y-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Post Preview</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Target: {selectedChannels.join(', ') || '-'}
            </p>
          </div>

          <div className="bg-gray-50/50 rounded-xl min-h-[380px] border border-gray-200/80 p-4 flex flex-col justify-between">
            {activePreviewItem ? (
              <div className="space-y-3">
                <div className={`relative rounded-xl overflow-hidden bg-gray-900 ${previewAspectClass} flex items-center justify-center`}>
                  {activePreviewItem.type === 'video' ? (
                    <video src={activePreviewItem.previewUrl} controls className="w-full h-full object-cover" />
                  ) : (
                    <img src={activePreviewItem.previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  )}

                  {mediaItems.length > 1 && (
                    <>
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-semibold tabular-nums">
                        {activePreviewIndex + 1} / {mediaItems.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setActivePreviewIndex((prev) => (prev - 1 + mediaItems.length) % mediaItems.length)
                        }
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActivePreviewIndex((prev) => (prev + 1) % mediaItems.length)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/45">
                        {mediaItems.map((m, i) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setActivePreviewIndex(i)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              i === activePreviewIndex ? 'w-3.5 bg-white' : 'w-1.5 bg-white/55'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <p className="text-xs text-gray-700 whitespace-pre-wrap break-words">
                  {caption || 'Caption preview will appear here...'}
                </p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-400 p-6">
                <div className="w-16 h-16 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center mb-3">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                </div>
                <span className="text-xs font-medium text-gray-500">Preview</span>
                <p className="text-[11px] text-gray-400 max-w-xs mt-1">
                  {caption ? caption : 'Select a channel and enter a caption or media to see a preview'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <ImageCropModal
        isOpen={cropTargetIndex !== null}
        file={cropTargetIndex !== null ? mediaItems[cropTargetIndex]?.file || null : null}
        allowedPresets={hasTiktok ? ['9:16', '1:1', '4:5'] : ['1:1', '4:5', '1.91:1']}
        lockedAspectRatio={
          cropTargetIndex !== null && cropTargetIndex > 0 && mediaItems.length > 1
            ? firstImagePreset
            : null
        }
        initialAspectRatio={
          cropTargetIndex !== null
            ? hasTiktok
              ? '9:16'
              : mediaItems[cropTargetIndex]?.aspectPreset || '1:1'
            : hasTiktok
            ? '9:16'
            : '1:1'
        }
        slideLabel={cropTargetIndex !== null ? `Slide ${cropTargetIndex + 1}` : undefined}
        onClose={() => setCropTargetIndex(null)}
        onSave={handleCropSaved}
      />
    </div>
  );
};
