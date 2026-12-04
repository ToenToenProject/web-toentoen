"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ThumbsUp, MessageSquare, Eye, Repeat2, Bookmark } from 'lucide-react';
import { smmService, SmmPostItem } from '@/services/smmService';

export const SmPostView: React.FC = () => {
  const [posts, setPosts] = useState<SmmPostItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [reposting, setReposting] = useState<boolean>(false);
  const [selectedChannel, setSelectedChannel] = useState<string>('All');
  const [isSortOpen, setIsSortOpen] = useState<boolean>(false);
  const [selectedSortOptions, setSelectedSortOptions] = useState<string[]>(['Like']);
  const [activeModalPost, setActiveModalPost] = useState<SmmPostItem | null>(null);
  const [brokenMedia, setBrokenMedia] = useState<Record<string, boolean>>({});
  const sortRef = useRef<HTMLDivElement>(null);

  const channels = ['All', 'Tiktok', 'Facebook', 'Instagram'];
  const sortOptions = ['Like', 'Comment', 'Repost', 'Save/Bookmark'];

  const loadPosts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await smmService.getAnalyticsPosts(selectedChannel, selectedSortOptions[0] || 'Like');
      setPosts(data);
    } catch (err) {
      console.error('Failed to load SMM posts:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedChannel, selectedSortOptions]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleSyncMetrics = async () => {
    try {
      setSyncing(true);
      await smmService.syncAnalytics();
      await loadPosts();
    } catch (err) {
      console.error('Sync analytics failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  const handleRepost = async (postId: string) => {
    try {
      setReposting(true);
      await smmService.repostPost(postId);
      setActiveModalPost(null);
      await loadPosts();
    } catch (err) {
      console.error('Repost failed:', err);
    } finally {
      setReposting(false);
    }
  };
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setIsSortOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleSortOption = (opt: string) => {
    setSelectedSortOptions((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const handleSelectAllSort = () => {
    if (selectedSortOptions.length === sortOptions.length) {
      setSelectedSortOptions([]);
    } else {
      setSelectedSortOptions([...sortOptions]);
    }
  };
  const filteredPosts = posts.filter((post) => {
    if (selectedChannel === 'All') return true;
    return post.channel.toLowerCase() === selectedChannel.toLowerCase();
  });
  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (selectedSortOptions.includes('Like') && b.likes !== a.likes) {
      return b.likes - a.likes;
    }
    if (selectedSortOptions.includes('Comment') && b.comments !== a.comments) {
      return b.comments - a.comments;
    }
    if (selectedSortOptions.includes('Repost') && b.reposts !== a.reposts) {
      return b.reposts - a.reposts;
    }
    if (selectedSortOptions.includes('Save/Bookmark') && b.bookmarks !== a.bookmarks) {
      return b.bookmarks - a.bookmarks;
    }
    return 0;
  });

  const getChannelIcon = (channel: string) => {
    switch (channel.toLowerCase()) {
      case 'tiktok':
        return (
          <svg className="w-4 h-4 text-black" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.245V2h-3.445v13.672a2.896 2.896 0 0 1-2.882 2.881 2.896 2.896 0 0 1-2.881-2.881 2.896 2.896 0 0 1 2.881-2.882c.42 0 .816.09 1.173.25V9.452a6.33 6.33 0 0 0-1.173-.109A6.334 6.334 0 0 0 3.14 15.672a6.334 6.334 0 0 0 6.333 6.333 6.334 6.334 0 0 0 6.333-6.333V9.014c1.332.951 2.946 1.517 4.697 1.549V7.127a4.78 4.78 0 0 1-.914-.441z" />
          </svg>
        );
      case 'instagram':
        return (
          <svg className="w-4 h-4 text-pink-600" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
          </svg>
        );
      case 'facebook':
        return (
          <svg className="w-4 h-4 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 8H6v4h3v12h5V12h3.642L18 8h-4V6.333C14 5.374 14.5 5 15.679 5H18V0h-3.808C10.597 0 9 1.583 9 4.615V8z" />
          </svg>
        );
      case 'linkedin':
        return (
          <svg className="w-4 h-4 text-blue-700" viewBox="0 0 24 24" fill="currentColor">
            <path d="M4.98 3.5c0 1.381-1.11 2.5-2.48 2.5s-2.48-1.119-2.48-2.5c0-1.38 1.11-2.5 2.48-2.5s2.48 1.12 2.48 2.5zm.02 4.5h-5v16h5v-16zm7.982 0h-4.968v16h4.969v-8.399c0-4.67 6.029-5.052 6.029 0v8.399h4.988v-10.131c0-7.88-8.922-7.593-11.018-3.714v-2.155z" />
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Title & Sync */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Post</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Pantau performa &amp; analitik postingan di seluruh channel.
          </p>
        </div>

        <button
          type="button"
          disabled={syncing}
          onClick={handleSyncMetrics}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 border border-gray-200 px-3.5 py-2 rounded-lg text-xs font-semibold text-gray-700 transition-colors cursor-pointer shadow-2xs disabled:opacity-60"
        >
          <svg className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Metrik'}</span>
        </button>
      </div>

      {/* Filter and Sort Bar */}
      <div className="bg-white border border-gray-200/90 rounded-xl p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        {/* Sort Popover Dropdown */}
        <div className="flex items-center gap-2 relative" ref={sortRef}>
          <span className="text-xs font-semibold text-gray-500">Urutkan</span>
          <button
            type="button"
            onClick={() => setIsSortOpen(!isSortOpen)}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-50/70 hover:bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 transition-colors cursor-pointer"
          >
            <span>Urutkan...</span>
            <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {/* Popover Menu */}
          {isSortOpen && (
            <div className="absolute top-full left-10 mt-1.5 w-48 bg-white border border-gray-200 rounded-xl shadow-lg p-3 z-30 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <span className="text-xs font-bold text-gray-900">Sort</span>
                <button
                  type="button"
                  onClick={handleSelectAllSort}
                  className="text-xs font-semibold text-[#00A896] hover:underline"
                >
                  Pilih Semua
                </button>
              </div>

              <div className="space-y-1.5">
                {sortOptions.map((opt) => (
                  <label
                    key={opt}
                    onClick={() => toggleSortOption(opt)}
                    className="flex items-center gap-2 text-xs text-gray-700 hover:bg-gray-50 p-1 rounded cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSortOptions.includes(opt)}
                      onChange={() => {}}
                      className="rounded border-gray-300 text-[#00A896] focus:ring-[#00A896]"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Channel Pills */}
        <div className="inline-flex items-center gap-1 bg-gray-100/90 p-1 rounded-xl border border-gray-200/80 flex-wrap">
          {channels.map((chan) => (
            <button
              key={chan}
              type="button"
              onClick={() => setSelectedChannel(chan)}
              className={`px-3.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedChannel === chan
                  ? 'bg-white text-teal-700 shadow-2xs border border-gray-200/60'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {chan}
            </button>
          ))}
        </div>
      </div>

      {/* 3x2 Grid Post Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 rounded-xl border border-gray-200/90 bg-white animate-pulse" />
          ))}
        </div>
      ) : sortedPosts.length === 0 ? (
        <div className="bg-white border border-gray-200/90 rounded-xl p-12 text-center text-xs text-gray-400 shadow-2xs">
          Belum ada postingan untuk channel ini.
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sortedPosts.map((post: SmmPostItem) => (
          <div
            key={post.id}
            onClick={() => setActiveModalPost(post)}
            className="bg-white rounded-xl border border-gray-200/90 overflow-hidden shadow-2xs hover:border-gray-300 hover:shadow-xs transition-all flex flex-col justify-between cursor-pointer group"
          >
            {/* Card Body */}
            <div className="p-3.5 flex gap-3">
              {/* Thumbnail Image / Video */}
              <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-lg overflow-hidden bg-gray-50 border border-gray-200/70 flex items-center justify-center">
                {!post.image || brokenMedia[post.id] ? (
                  <div className="flex flex-col items-center justify-center text-gray-400 p-2 text-center">
                    <svg className="w-6 h-6 mb-1 opacity-60" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                    <span className="text-[10px] font-medium">{post.channel}</span>
                  </div>
                ) : /\.(mp4|mov|webm|m4v)(\?|$)/i.test(post.image || "") ? (
                  <video
                    src={`${post.image}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    onError={() => setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                ) : (
                  <img
                    src={post.image}
                    alt={post.caption || 'Post thumbnail'}
                    onError={() => setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                )}
              </div>

              {/* Text & Header */}
              <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-600 shrink-0">
                      T
                    </span>
                    <span className="text-xs font-bold text-gray-900 truncate">
                      {post.accountName}
                    </span>
                  </div>
                  <div className="shrink-0">
                    {getChannelIcon(post.channel)}
                  </div>
                </div>

                <p className="text-[11px] text-gray-600 line-clamp-4 leading-relaxed">
                  {post.caption}
                </p>
              </div>
            </div>

            {/* Card Footer with Counters & CTA */}
            <div className="border-t border-gray-100 px-3.5 py-2.5 bg-gray-50/50 flex items-center justify-between gap-2">
              {/* Counters */}
              <div className="flex items-center gap-2.5 text-[11px] text-gray-600">
                {/* Like */}
                <div className="flex items-center gap-1" title="Likes">
                  <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                  </svg>
                  <span>{post.likes}</span>
                </div>

                {/* Comment */}
                <div className="flex items-center gap-1" title="Comments">
                  <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <span>{post.comments}</span>
                </div>

                {/* View */}
                <div className="flex items-center gap-1" title="Views">
                  <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  <span>{post.views}</span>
                </div>

                {/* Repost */}
                <div className="flex items-center gap-1" title="Reposts">
                  <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>{post.reposts}</span>
                </div>

                {/* Bookmark */}
                <div className="flex items-center gap-1" title="Bookmarks">
                  <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                  </svg>
                  <span>{post.bookmarks}</span>
                </div>
              </div>

              {/* CTA Detail */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveModalPost(post);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 shadow-2xs transition-colors cursor-pointer shrink-0"
              >
                <span>Detail</span>
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Modal Popup (Screenshot 5) */}
      {activeModalPost && (
        <div
          onClick={() => setActiveModalPost(null)}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-5 shadow-2xl relative border border-gray-100 flex flex-col justify-between animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
          >
            {/* Close button */}
            <button
              type="button"
              onClick={() => setActiveModalPost(null)}
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-gray-100"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Modal Body */}
            <div className="flex flex-col sm:flex-row gap-4 mb-5">
              {/* Image */}
              <div className="w-full sm:w-1/2 aspect-square rounded-xl overflow-hidden bg-gray-100 shrink-0">
                {/\.(mp4|mov|webm|m4v)(\?|$)/i.test(activeModalPost.image || "") ? (
                  <video
                    src={activeModalPost.image}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={activeModalPost.image}
                    alt="Post details"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 flex flex-col justify-between py-1">
                <div>
                  <div className="flex items-center justify-between mb-3 pr-6">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-700">
                        T
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        {activeModalPost.accountName}
                      </span>
                    </div>
                    <div>{getChannelIcon(activeModalPost.channel)}</div>
                  </div>

                  <p className="text-xs text-gray-700 leading-relaxed">
                    {activeModalPost.caption}
                  </p>
                </div>

                <div className="text-[11px] text-gray-400 mt-4">
                  Platform: <span className="font-semibold text-gray-600">{activeModalPost.channel}</span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="border-t border-gray-100 pt-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-gray-600">
                <span className="flex items-center gap-1">
                  <ThumbsUp className="w-3.5 h-3.5 text-gray-500" />
                  <span>{activeModalPost.likes}</span>
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-gray-500" />
                  <span>{activeModalPost.comments}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 text-gray-500" />
                  <span>{activeModalPost.views}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Repeat2 className="w-3.5 h-3.5 text-gray-500" />
                  <span>{activeModalPost.reposts}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Bookmark className="w-3.5 h-3.5 text-gray-500" />
                  <span>{activeModalPost.bookmarks}</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={reposting}
                  onClick={() => handleRepost(activeModalPost.id)}
                  className="px-4 py-1.5 bg-white border border-[#00A896] text-[#00A896] hover:bg-[#E8FAF5] disabled:opacity-50 text-xs font-semibold rounded-lg"
                >
                  {reposting ? 'Reposting...' : 'Repost'}
                </button>
                <button
                  type="button"
                  onClick={handleSyncMetrics}
                  disabled={syncing}
                  className="px-4 py-1.5 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-xs"
                >
                  {syncing ? 'Syncing...' : 'Sync Metrics'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
