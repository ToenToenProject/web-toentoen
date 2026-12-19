"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CheckCheck, X } from 'lucide-react';
import { smmService, SmmConversationItem, SmmChatMessageItem } from '@/services/smmService';
import { getOpsSocket } from '@/lib/socket';

const QUICK_EMOJIS = ['😊', '🙏', '👍', '❤️', '🔥', '🎉', '✅', '📦', '🛒', '💬', '👋', '😍', '🙌', '✨'];

const DM_TEMPLATES = [
  {
    title: 'Greeting',
    text: 'Halo Kak! Terima kasih sudah menghubungi Toentoen. Ada yang bisa kami bantu hari ini? 😊',
  },
  {
    title: 'Customer App Info',
    text: 'Kakak bisa download aplikasi Toentoen Customer di Google Play Store: https://play.google.com/store/apps/details?id=com.toentoen.customer',
  },
  {
    title: 'Merchant App Info',
    text: 'Untuk pendaftaran mitra UMKM / Merchant Toentoen, silakan unduh Toentoen Merchant di Play Store: https://play.google.com/store/apps/details?id=com.toentoen.merchant',
  },
  {
    title: 'Issue Follow-up',
    text: 'Mohon maaf atas ketidaknyamanannya ya Kak. Boleh dibantu info nomor pesanan / email akunnya agar kami bantu cek? 🙏',
  },
  {
    title: 'Closing',
    text: 'Terima kasih sudah menghubungi Toentoen! Jika ada kendala lain, jangan ragu chat kami kembali ya Kak. ✨',
  },
];

function formatMessageTime(createdAt?: string, fallbackTime?: string): string {
  if (createdAt) {
    const d = new Date(createdAt);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    }
  }
  if (fallbackTime && /^\d{1,2}[:.]\d{2}$/.test(fallbackTime.trim())) {
    const [hh, mm] = fallbackTime.trim().split(/[:.]/).map(Number);
    const now = new Date();
    const utcDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hh, mm));
    return utcDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return fallbackTime || '';
}

export const SmChatView: React.FC = () => {
  const [selectedChannel, setSelectedChannel] = useState<string>('All');
  const [contacts, setContacts] = useState<SmmConversationItem[]>([]);
  const [selectedContact, setSelectedContact] = useState<SmmConversationItem | null>(null);
  const [messages, setMessages] = useState<SmmChatMessageItem[]>([]);
  const [replyText, setReplyText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [syncing, setSyncing] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, selectedContact?.id]);

  const channels = ['All', 'Instagram', 'Facebook'];

  const loadConversations = useCallback(async () => {
    try {
      const list = await smmService.getConversations(selectedChannel, searchQuery);
      setContacts(list);
      setSelectedContact((prev) => {
        if (prev && list.some((c) => c.id === prev.id)) return prev;
        return list[0] || null;
      });
    } catch (err) {
      console.error('Failed to load social conversations:', err);
    }
  }, [selectedChannel, searchQuery]);

  const handleSyncMetaDm = useCallback(async () => {
    try {
      setSyncing(true);
      await smmService.syncConversations();
    } catch (err) {
      console.warn('Meta DM sync skipped:', err instanceof Error ? err.message : err);
    } finally {
      await loadConversations();
      setSyncing(false);
    }
  }, [loadConversations]);

  useEffect(() => {
    handleSyncMetaDm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedContact?.id) {
      setMessages([]);
      return;
    }
    smmService
      .getConversationMessages(selectedContact.id)
      .then((msgs) => setMessages(msgs))
      .catch(() => setMessages([]));
  }, [selectedContact?.id]);

  useEffect(() => {
    const socket = getOpsSocket();
    if (!socket.connected) socket.connect();
    const onDmUpdated = () => {
      loadConversations();
      if (selectedContact?.id) {
        smmService
          .getConversationMessages(selectedContact.id)
          .then((msgs) => setMessages(msgs))
          .catch(() => {});
      }
    };
    socket.on('smm:new_message', onDmUpdated);
    socket.on('inbox:dm_updated', onDmUpdated);
    return () => {
      socket.off('smm:new_message', onDmUpdated);
      socket.off('inbox:dm_updated', onDmUpdated);
    };
  }, [loadConversations, selectedContact?.id]);

  const handleSendMessage = async () => {
    if ((!replyText.trim() && selectedFiles.length === 0) || !selectedContact?.id) return;
    const textToSend = replyText.trim();
    const filesToSend = [...selectedFiles];
    setSendError(null);
    setReplyText('');
    setSelectedFiles([]);
    setShowEmojiPicker(false);
    setShowTemplatePicker(false);
    try {
      const sent = await smmService.sendConversationMessage(
        selectedContact.id,
        textToSend,
        filesToSend
      );
      setMessages((prev) => [...prev, sent]);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Failed to send message';
      const friendlyMsg = /#10|jendela yang diizinkan|allowed window/i.test(rawMsg)
        ? 'Cannot reply: the 24-hour window since the customer\'s last message on Instagram/Facebook has expired (Meta API rule #10).'
        : rawMsg;
      setSendError(friendlyMsg);
      setReplyText(textToSend);
      setSelectedFiles(filesToSend);
      console.warn('Failed to send Meta DM:', rawMsg);
    }
  };

  const handleSelectContact = (contact: SmmConversationItem) => {
    setSelectedContact(contact);
    setSendError(null);
    setMobileView('chat');
  };

  const filteredContacts = contacts.filter((c) => {
    const channelMatch =
      selectedChannel === 'All' ||
      (c.channel || '').toLowerCase() === selectedChannel.toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    const searchMatch =
      !q ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.lastMessage || '').toLowerCase().includes(q);
    return channelMatch && searchMatch;
  });

  return (
    <div className="bg-white rounded-xl border border-gray-200/90 overflow-hidden shadow-2xs flex flex-1 min-h-0 h-full">
      {/* Left Contact List (Full width on mobile if mobileView === 'list', w-80 on desktop) */}
      <div
        className={`w-full md:w-80 border-r border-gray-200 flex flex-col shrink-0 bg-[#FBFBFC] ${
          mobileView === 'chat' ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Header */}
        <div className="p-3 sm:p-4 border-b border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-gray-900">Chat</h2>
            {/* Sync DM Button */}
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncMetaDm}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 shadow-2xs"
            >
              <span>{syncing ? 'Syncing...' : 'Sync IG/FB'}</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="relative">
            <svg
              className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tickets or customers..."
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#00A896]"
            />
          </div>

          {/* Channel Filter Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {channels.map((chan) => (
              <button
                key={chan}
                type="button"
                onClick={() => setSelectedChannel(chan)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  selectedChannel === chan
                    ? 'bg-[#00A896] text-white shadow-2xs'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {chan}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Contacts */}
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
          {filteredContacts.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-400">
              No incoming DM conversations yet.
            </div>
          ) : (
            filteredContacts.map((contact) => {
              const isSelected = selectedContact?.id === contact.id;
              return (
                <div
                  key={contact.id}
                  onClick={() => handleSelectContact(contact)}
                  className={`p-3 flex items-center gap-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-white shadow-xs border-l-4 border-l-[#00A896]'
                      : 'hover:bg-gray-100/60'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={contact.avatar && !contact.avatar.includes('unsplash.com') ? contact.avatar : '/assets/avatars/starter-photo-profile.jpg'}
                      alt={contact.name}
                      onError={(e) => {
                        e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
                      }}
                      className="w-9 h-9 rounded-full object-cover border border-gray-200"
                    />
                    <img
                      src={
                        (contact.channel || '').toLowerCase() === 'instagram'
                          ? '/assets/icons/instagram.svg'
                          : '/assets/icons/facebook.svg'
                      }
                      alt={contact.channel || 'Social'}
                      className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full ring-2 ring-white shadow-xs object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-gray-900 block truncate">
                      {contact.name}
                    </span>
                    <span className="text-[10px] text-gray-500 block truncate">
                      {contact.channel}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Panel (Full width on mobile when mobileView === 'chat', flex-1 on desktop) */}
      <div
        className={`flex-1 flex flex-col bg-white min-w-0 ${
          mobileView === 'list' ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Chat Header */}
        <div className="p-3.5 border-b border-gray-200 flex items-center gap-3">
          {/* Back button for mobile */}
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className="md:hidden p-1.5 -ml-1 text-gray-500 hover:text-gray-800 rounded-lg hover:bg-gray-100"
            title="Back to contact list"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>

          <div className="relative shrink-0">
            <img
              src={selectedContact?.avatar && !selectedContact.avatar.includes('unsplash.com') ? selectedContact.avatar : '/assets/avatars/starter-photo-profile.jpg'}
              alt={selectedContact?.name || 'User'}
              onError={(e) => {
                e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
              }}
              className="w-9 h-9 rounded-full object-cover border border-gray-200"
            />
            <img
              src={
                (selectedContact?.channel || '').toLowerCase() === 'instagram'
                  ? '/assets/icons/instagram.svg'
                  : '/assets/icons/facebook.svg'
              }
              alt={selectedContact?.channel || 'Social'}
              className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full ring-2 ring-white shadow-xs object-cover"
            />
          </div>

          <div className="min-w-0">
            <h3 className="text-xs font-bold text-gray-900 leading-tight truncate">
              {selectedContact?.name || 'Select a conversation'}
            </h3>
            <span className="text-[11px] text-gray-500 leading-tight">
              {selectedContact?.channel || '-'}
            </span>
          </div>
        </div>

        {/* Message Area */}
        <div
          ref={messagesContainerRef}
          className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-gray-50/30"
        >
          {messages.map((msg) => {
            const isMe = msg.sender === 'you';

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                {!isMe && (
                  <img
                    src={selectedContact?.avatar && !selectedContact.avatar.includes('unsplash.com') ? selectedContact.avatar : '/assets/avatars/starter-photo-profile.jpg'}
                    alt="Sender"
                    onError={(e) => {
                      e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
                    }}
                    className="w-7 h-7 rounded-full object-cover border border-gray-200 mt-1 shrink-0"
                  />
                )}

                <div
                  className={`max-w-[85%] sm:max-w-md rounded-2xl p-3.5 sm:p-4 text-xs leading-relaxed shadow-2xs ${
                    isMe
                      ? 'bg-[#D1F2EB] text-gray-900 rounded-tr-none'
                      : 'bg-white border border-gray-200 text-gray-800 rounded-tl-none'
                  }`}
                >
                  <div className="font-bold mb-1 text-[11px]">
                    {isMe ? 'You' : (selectedContact?.name || 'Customer')}
                  </div>
                  <p className="break-words">{msg.text}</p>
                  <div className="flex items-center justify-end gap-1 text-[10px] text-gray-500 mt-2">
                    <span>{formatMessageTime(msg.createdAt, msg.time)}</span>
                    {isMe && (
                      <CheckCheck className="w-3.5 h-3.5 text-[#00A896]" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Reply Area */}
        <div className="p-2.5 sm:p-3.5 border-t border-gray-200 bg-white space-y-2">
          {sendError && (
            <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <span>{sendError}</span>
              <button
                type="button"
                onClick={() => setSendError(null)}
                className="text-amber-600 hover:text-amber-900 font-bold shrink-0 cursor-pointer"
                aria-label="Dismiss warning"
              >
                ×
              </button>
            </div>
          )}
          <div className="relative border border-gray-200 rounded-xl p-2.5 bg-gray-50/60 focus-within:bg-white focus-within:border-[#00A896] transition-colors">
            {/* Emoji Picker Popover */}
            {showEmojiPicker && (
              <div className="absolute bottom-full left-0 mb-2 bg-white border border-gray-200 rounded-xl shadow-lg p-2.5 z-30 w-64">
                <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-gray-100">
                  <span className="text-[11px] font-bold text-gray-600">Select Emoji</span>
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker(false)}
                    className="text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setReplyText((prev) => prev + em);
                        setShowEmojiPicker(false);
                      }}
                      className="p-1.5 text-base rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Template / Quick Reply Popover */}
            {showTemplatePicker && (
              <div className="absolute bottom-full left-0 mb-2 bg-white border border-gray-200 rounded-xl shadow-lg p-2.5 z-30 w-80 max-w-[90vw]">
                <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-gray-100">
                  <span className="text-[11px] font-bold text-gray-600">Quick Reply Templates</span>
                  <button
                    type="button"
                    onClick={() => setShowTemplatePicker(false)}
                    className="text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1 max-h-52 overflow-y-auto">
                  {DM_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => {
                        setReplyText(tpl.text);
                        setShowTemplatePicker(false);
                      }}
                      className="w-full text-left p-2 rounded-lg hover:bg-teal-50/70 border border-transparent hover:border-teal-200 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-bold text-gray-800">{tpl.title}</div>
                      <div className="text-[10px] text-gray-500 line-clamp-2 mt-0.5">{tpl.text}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Attachment Chips */}
            {selectedFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1.5">
                {selectedFiles.map((file, idx) => (
                  <span
                    key={`${file.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-medium text-gray-700"
                  >
                    <span className="truncate max-w-[160px]">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <input
              ref={attachmentInputRef}
              type="file"
              multiple
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                const files = e.target.files ? Array.from(e.target.files) : [];
                if (files.length > 0) {
                  setSelectedFiles((prev) => [...prev, ...files].slice(0, 5));
                }
                if (attachmentInputRef.current) attachmentInputRef.current.value = '';
              }}
            />

            <textarea
              rows={2}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Write a reply..."
              className="w-full bg-transparent resize-none text-xs text-gray-800 placeholder-gray-400 focus:outline-none"
            />

            <div className="flex items-center justify-between pt-1 border-t border-gray-100/80">
              {/* Action Icons */}
              <div className="flex items-center gap-1.5 sm:gap-2 text-gray-400">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker(false);
                    setShowTemplatePicker(false);
                    attachmentInputRef.current?.click();
                  }}
                  className="hover:text-gray-700 p-1 rounded-md hover:bg-gray-200/60 transition-colors cursor-pointer"
                  title="Attach Image/Video"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowTemplatePicker(false);
                    setShowEmojiPicker((prev) => !prev);
                  }}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    showEmojiPicker ? 'text-[#00A896] bg-teal-50' : 'hover:text-gray-700 hover:bg-gray-200/60'
                  }`}
                  title="Insert Emoji"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker(false);
                    setShowTemplatePicker((prev) => !prev);
                  }}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    showTemplatePicker ? 'text-[#00A896] bg-teal-50' : 'hover:text-gray-700 hover:bg-gray-200/60'
                  }`}
                  title="Quick Reply Templates"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </button>
              </div>

              {/* Send Button */}
              <button
                type="button"
                onClick={handleSendMessage}
                className="flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 bg-gray-900 hover:bg-black text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors shrink-0"
              >
                <span>Send</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
