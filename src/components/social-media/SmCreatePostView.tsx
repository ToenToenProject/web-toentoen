"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { smmService, SmmChannelItem } from '@/services/smmService';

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
  const [title, setTitle] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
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

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const toggleChannel = (channelName: string) => {
    setSelectedChannels((prev) =>
      prev.includes(channelName)
        ? prev.filter((id) => id !== channelName)
        : [...prev, channelName]
    );
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files);
    setMediaFiles(picked);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(picked[0]));
  };

  const handleSubmit = async (status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED') => {
    setFeedback(null);
    if (selectedChannels.length === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal 1 channel (Instagram, Facebook, atau Tiktok).' });
      return;
    }
    if (!caption.trim()) {
      setFeedback({ type: 'error', text: 'Caption wajib diisi.' });
      return;
    }
    if (status === 'PUBLISHED' && selectedChannels.some((c) => c.toLowerCase() === 'instagram') && mediaFiles.length === 0) {
      setFeedback({ type: 'error', text: 'Instagram mewajibkan minimal 1 file gambar atau video.' });
      return;
    }
    if (status === 'PUBLISHED' && selectedChannels.some((c) => c.toLowerCase() === 'tiktok') && !mediaFiles.some((f) => f.type.startsWith('video/'))) {
      setFeedback({ type: 'error', text: 'TikTok mewajibkan file video untuk dipublish.' });
      return;
    }
    if (status === 'SCHEDULED') {
      if (!date || date < todayDate) {
        setFeedback({ type: 'error', text: 'Tanggal jadwal tidak boleh di masa lalu.' });
        return;
      }
      const scheduledCandidate = new Date(`${date}T${time || '00:00'}:00`);
      if (Number.isNaN(scheduledCandidate.getTime()) || scheduledCandidate <= new Date()) {
        setFeedback({ type: 'error', text: 'Waktu jadwal harus lebih besar dari waktu sekarang.' });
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
        mediaFiles,
      });

      const msgMap = {
        DRAFT: 'Draft berhasil disimpan.',
        SCHEDULED: 'Postingan berhasil dijadwalkan.',
        PUBLISHED: 'Postingan berhasil dipublish!',
      };
      setFeedback({ type: 'success', text: msgMap[status] });
      if (status !== 'DRAFT') {
        setCaption('');
        setTitle('');
        setMediaFiles([]);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal memproses postingan.' });
    } finally {
      setSubmitting(false);
    }
  };

  const isVideoPreview = mediaFiles[0]?.type.startsWith('video/');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900 tracking-tight">Buat &amp; Jadwalkan Post</h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Buat, jadwalkan, atau publikasikan konten ke Instagram, Facebook, dan TikTok.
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
            <h2 className="text-sm font-bold text-gray-900">Pilih Channel Tujuan</h2>
            <p className="text-xs text-gray-500 mb-3">Pilih channel aktif (Instagram, Facebook, TikTok).</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {channels.map((chan) => {
                const isSelected = selectedChannels.includes(chan.channel);
                return (
                  <button
                    key={chan.id}
                    type="button"
                    onClick={() => toggleChannel(chan.channel)}
                    className={`relative p-3.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-[#E8FAF5] border-[#00c2a8] shadow-2xs'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="text-xs font-bold text-gray-900">{chan.channel}</div>
                    <div className="text-[11px] text-gray-400">{chan.handle}</div>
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
              Judul (opsional)
            </label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul konten untuk kalender..."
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
                placeholder="Tulis caption postingan..."
                className="w-full resize-none text-xs text-gray-800 placeholder-gray-400 focus:outline-none"
              />

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <span className="text-[11px] text-gray-400">{caption.length} karakter</span>
                <button
                  type="button"
                  onClick={() => setCaption((prev) => (prev ? `${prev} #Toentoen #UMKM` : '#Toentoen #UMKM'))}
                  className="text-xs text-gray-500 hover:text-gray-800 transition-colors"
                >
                  Sarankan hashtag
                </button>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-gray-900">Media</h2>
            <p className="text-xs text-gray-500 mb-2">
              {mediaFiles.length > 0 ? `${mediaFiles[0].name} dipilih` : 'Upload gambar (IG/FB) atau video (IG/FB/TikTok)'}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            {previewUrl && mediaFiles.length > 0 ? (
              <div className="bg-gray-50/70 border border-gray-200 rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                    {isVideoPreview ? (
                      <video
                        src={previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={previewUrl}
                        alt={mediaFiles[0].name}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-800 truncate">
                      {mediaFiles[0].name}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5 tabular-nums">
                      {isVideoPreview ? 'Video' : 'Gambar'} · {(mediaFiles[0].size / (1024 * 1024) >= 1
                        ? `${(mediaFiles[0].size / (1024 * 1024)).toFixed(1)} MB`
                        : `${Math.max(1, Math.round(mediaFiles[0].size / 1024))} KB`)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                  >
                    Ganti
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaFiles([]);
                      if (previewUrl) URL.revokeObjectURL(previewUrl);
                      setPreviewUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="px-2.5 py-1.5 rounded-md text-xs font-medium text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(e.dataTransfer.files);
                }}
                className="bg-gray-100/70 border border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <svg className="w-8 h-8 text-gray-400 mb-2" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <span className="text-xs text-gray-500">
                  Pilih file atau seret &amp; lepas di sini
                </span>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-2">Jadwal Publikasi</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">Tanggal</label>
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
                <label className="block text-[11px] text-gray-500 mb-1">Waktu</label>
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
              Simpan Draf
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('SCHEDULED')}
              className="px-5 py-2 bg-white border border-[#00A896] text-[#00A896] text-xs font-semibold rounded-lg hover:bg-[#E8FAF5] disabled:opacity-50 shadow-2xs transition-colors"
            >
              Jadwalkan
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
                  <span>Memproses...</span>
                </span>
              ) : (
                'Publikasikan Sekarang'
              )}
            </button>
          </div>
        </div>

        {/* Right Preview (4 cols) */}
        <div className="lg:col-span-4 lg:sticky lg:top-6 bg-white border border-gray-200/90 rounded-xl p-5 shadow-2xs space-y-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Pratinjau Post</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Target: {selectedChannels.join(', ') || '-'}
            </p>
          </div>

          <div className="bg-gray-50/50 rounded-xl min-h-[380px] border border-gray-200/80 p-4 flex flex-col justify-between">
            {previewUrl ? (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden bg-gray-100 aspect-square flex items-center justify-center">
                  {isVideoPreview ? (
                    <video src={previewUrl} controls className="w-full h-full object-cover" />
                  ) : (
                    <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  )}
                </div>
                <p className="text-xs text-gray-700 whitespace-pre-wrap break-words">
                  {caption || 'Caption preview akan tampil di sini...'}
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
                <span className="text-xs font-medium text-gray-500">Lihat pratinjau</span>
                <p className="text-[11px] text-gray-400 max-w-xs mt-1">
                  {caption ? caption : 'Pilih channel dan isi caption atau media untuk melihat pratinjau'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
