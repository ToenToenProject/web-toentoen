import React, { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { ChatSession } from '@/constants/api/admin/types';
import { StatusBadge } from './StatusBadge';
import { CaseAssignmentBar } from '@/components/admin/common/CaseAssignmentBar';
import { ConfirmSolveModal } from '@/components/admin/common/ConfirmSolveModal';
import { InternalNotesPanel } from '@/components/admin/common/InternalNotesPanel';
import { adminOpsService, CannedResponseItem } from '@/services/adminOpsService';

interface MainChatAreaProps {
  activeChat: ChatSession;
  isLoadingDetail: boolean;
  isUpdatingStatus: boolean;
  onUpdateStatus: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onBack?: () => void;
  assignmentMeta?: any;
  onAssignmentUpdated?: () => void;
}

export const MainChatArea: React.FC<MainChatAreaProps> = ({ 
  activeChat, 
  isLoadingDetail,
  isUpdatingStatus, 
  onUpdateStatus, 
  onSendMessage,
  onBack,
  assignmentMeta,
  onAssignmentUpdated
}) => {
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [previewAttachmentUrl, setPreviewAttachmentUrl] = useState<string | null>(null);
  const [confirmSolveOpen, setConfirmSolveOpen] = useState(false);
  const [cannedOpen, setCannedOpen] = useState(false);
  const [cannedList, setCannedList] = useState<CannedResponseItem[]>([]);

  useEffect(() => {
    adminOpsService
      .listCannedResponses({ activeOnly: true })
      .then((list) => setCannedList(Array.isArray(list) ? list : []))
      .catch(() => setCannedList([]));
  }, []);

  const handleInsertCanned = (item: CannedResponseItem) => {
    setMessage((prev) => (prev ? `${prev}\n${item.content}` : item.content));
    setCannedOpen(false);
    adminOpsService.trackCannedUsage(item.id).catch(() => {});
  };
  const handleSend = async () => {
    if (!message.trim()) return;
    
    setIsSending(true);
    try {
      await onSendMessage(message);
      setMessage(''); // Kosongkan input setelah pesan terkirim
    } catch (error) {
      console.error("Gagal mengirim pesan:", error);
    } finally {
      setIsSending(false);
    }
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* MAIN CHAT AREA (Tengah) */}
      <section className="flex-1 flex flex-col bg-gray-50/50 relative min-w-0 h-full">
        {/* Header Chat — selalu tampil langsung, tanpa loading */}
        <div className="bg-white border-b border-gray-200 flex justify-between items-center px-3 sm:px-6 py-3 sm:py-4 m-3 sm:m-4 rounded-xl shadow-sm z-10 gap-2 sm:gap-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="md:hidden -ml-1 p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 shrink-0"
              aria-label="Back to list"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg>
            </button>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-sm sm:text-base md:text-lg font-bold text-gray-900 leading-tight mb-1 truncate">
              {activeChat.ticketTitle}
            </h2>
            <p className="text-xs text-gray-500 font-medium">
              {activeChat.ticketId}
            </p>
          </div>
          <button 
            onClick={() => {
              if (activeChat.status === 'Process') {
                setConfirmSolveOpen(true);
              } else {
                onUpdateStatus();
              }
            }}
            disabled={isUpdatingStatus || activeChat.status === 'Done'}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium flex items-center space-x-2 text-white disabled:opacity-50 flex-shrink-0 transition-colors
              ${activeChat.status === 'Done' ? 'bg-green-600 hover:bg-green-700' : (activeChat.status === 'Process' ? 'bg-yellow-500 hover:bg-yellow-600' : 'bg-red-500 hover:bg-red-600')}
            `}>
            <span>
              {isUpdatingStatus ? 'Updating...' : (activeChat.status === 'Done' ? 'Solved' : (activeChat.status === 'Process' ? 'Mark as Solved' : 'Unsolved'))}
            </span>
            {!isUpdatingStatus && <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>}
          </button>
        </div>

        <div className="px-3 sm:px-4 mb-1">
          <CaseAssignmentBar
            caseType={String(activeChat.id).startsWith('LCS-') ? 'CHAT' : 'TICKET'}
            caseId={String(activeChat.id).replace(/^#/, '')}
            assignment={assignmentMeta?.assignment}
            pendingTransfer={assignmentMeta?.pending_transfer}
            isTakenOverReadOnly={assignmentMeta?.is_taken_over_readonly}
            takenOverBadge={assignmentMeta?.taken_over_badge}
            canClaim={assignmentMeta?.can_claim}
            canTransfer={assignmentMeta?.can_transfer}
            canTakeOver={assignmentMeta?.can_take_over}
            isSolved={activeChat.status === 'Done'}
            onUpdated={onAssignmentUpdated}
          />
        </div>

        {/* Chat Messages — skeleton saat loading, pesan saat sudah ada data */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-4 sm:space-y-6">
          {isLoadingDetail ? (
            /* Lightweight shimmer placeholder in messages container */
            <>
              {[...Array(3)].map((_, i) => (
                <div key={i} className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'} gap-2`}>
                  {i % 2 === 0 && (
                    <div className="w-8 h-8 rounded-full bg-gray-200 animate-pulse flex-shrink-0 mt-auto" />
                  )}
                  <div
                    className={`rounded-2xl bg-gray-200 animate-pulse ${i % 2 === 0 ? 'w-2/3 h-16' : 'w-1/2 h-12'}`}
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                </div>
              ))}
            </>
          ) : (
            activeChat.messages?.map((msg, idx) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={idx} className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
                  {isUser && (
                    <img 
                      src={activeChat.avatar || "/assets/avatars/starter-photo-profile.jpg"} 
                      alt="Avatar" 
                      onError={(e) => { e.currentTarget.src = "/assets/avatars/starter-photo-profile.jpg"; }}
                      className="w-8 h-8 rounded-full mr-2 mt-auto mb-1 object-cover" 
                    />
                  )}
                  <div className={`max-w-[85%] sm:max-w-[70%] rounded-2xl p-3 sm:p-4 shadow-sm relative group break-words
                    ${isUser ? 'bg-white border border-gray-200 rounded-bl-sm' : 'bg-[#e0f5f0] text-gray-800 rounded-br-sm'}
                  `}>
                    {isUser && <p className="font-bold text-sm mb-1 text-gray-900">{activeChat.name}</p>}
                    {!isUser && (
                      <p className="font-bold text-sm mb-1 text-gray-900">
                        {msg.senderName || 'You'}
                      </p>
                    )}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-2">
                        {msg.attachments.map((url, attIdx) => (
                          <button
                            key={attIdx}
                            type="button"
                            onClick={() => setPreviewAttachmentUrl(url)}
                            className="block rounded-lg overflow-hidden border border-gray-200 hover:opacity-90 cursor-pointer"
                            title="Click to enlarge image"
                          >
                            <img
                              src={url}
                              alt={`Attachment ${attIdx + 1}`}
                              className="max-h-48 max-w-[240px] object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                    {msg.text && <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{msg.text}</p>}
                    <div className="text-[10px] text-gray-400 mt-2 flex items-center justify-end">
                      {msg.time}
                      {!isUser && <svg className="w-3 h-3 ml-1 text-teal-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* POPUP JIKA TIDAK ADA INTERAKSI */}
        {activeChat.isInactive && (
          <div className="absolute inset-0 bg-white/40 backdrop-blur-[1px] flex items-center justify-center z-20">
            <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 text-center max-w-sm w-full mx-4">
              <div className="w-12 h-12 bg-teal-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-1">Is the chat finished?</h3>
              <p className="text-sm text-gray-500 mb-6">Mark this conversation as solved?</p>
              <div className="flex space-x-4">
                <button onClick={onUpdateStatus} className="flex-1 py-2 border-2 border-gray-900 rounded-full font-bold text-gray-900 hover:bg-gray-50 transition-colors">Yes</button>
                <button className="flex-1 py-2 border-2 border-gray-900 rounded-full font-bold text-gray-900 hover:bg-gray-50 transition-colors">No</button>
              </div>
            </div>
          </div>
        )}

        {/* Chat Input */}
        <div className="p-3 sm:p-4 bg-white border-t border-gray-200 mx-3 sm:mx-4 mb-3 sm:mb-4 rounded-xl shadow-sm z-10">
          <div className="relative">
            <textarea 
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending || assignmentMeta?.can_reply === false}
              placeholder={assignmentMeta?.can_reply === false ? "Read-only (handled by another admin)" : "Write a reply to the user..."} 
              className="w-full bg-gray-50 rounded-xl p-3 sm:p-4 pb-14 sm:pb-4 sm:pr-32 border border-gray-200 focus:outline-none focus:ring-1 focus:ring-teal-500 resize-none h-28 sm:h-24 text-sm disabled:opacity-50"
            ></textarea>
            
            <div className="absolute bottom-4 left-4 flex items-center space-x-2 text-gray-400">
              <button type="button" className="hover:text-gray-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg></button>
              <button type="button" className="hover:text-gray-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg></button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCannedOpen((v) => !v)}
                  disabled={assignmentMeta?.can_reply === false}
                  title="Insert Canned Response"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    cannedOpen
                      ? 'bg-teal-50 text-teal-700 border-teal-200'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-teal-200 hover:text-teal-700'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-[#00A896]" />
                  <span className="hidden sm:inline">Templates</span>
                </button>
                {cannedOpen && (
                  <div className="absolute bottom-9 left-0 w-72 bg-white border border-gray-200 rounded-xl shadow-xl z-40 overflow-hidden">
                    <div className="px-3 py-2 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gray-700 uppercase">Canned Responses</span>
                      <button
                        type="button"
                        onClick={() => setCannedOpen(false)}
                        className="text-[11px] text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-56 overflow-y-auto divide-y divide-gray-100">
                      {cannedList.length === 0 ? (
                        <p className="p-3 text-xs text-gray-400 text-center">No active templates yet.</p>
                      ) : (
                        cannedList.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleInsertCanned(item)}
                            className="w-full text-left px-3 py-2 hover:bg-teal-50/50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                                {item.shortcut}
                              </span>
                              <span className="text-xs font-semibold text-gray-900 truncate">{item.title}</span>
                            </div>
                            <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5">{item.content}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="absolute bottom-4 right-4">
              <button 
                onClick={handleSend}
                disabled={isSending || !message.trim() || assignmentMeta?.can_reply === false}
                className="bg-black hover:bg-gray-800 disabled:bg-gray-400 text-white px-4 sm:px-6 py-2 rounded-lg text-sm font-bold flex items-center space-x-2 transition-colors">
                <span>{isSending ? 'Sending...' : 'Send'}</span>
                {!isSending && <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* USER DETAILS PANEL (Paling Kanan) */}
      <aside className="w-[300px] bg-white border-l border-gray-200 hidden xl:flex flex-col p-6 overflow-y-auto overflow-x-hidden min-w-0">
        <div className="flex flex-col items-center text-center mb-8 pt-4">
          <div className="relative">
            <img 
              src={activeChat.avatar || "/assets/avatars/starter-photo-profile.jpg"} 
              alt={activeChat.name} 
              onError={(e) => { e.currentTarget.src = "/assets/avatars/starter-photo-profile.jpg"; }}
              className="w-24 h-24 rounded-full bg-gray-200 object-cover shadow-sm mb-4 border-4 border-white" 
            />
            {activeChat.isVip && (
              <span className="absolute bottom-2 right-0 bg-yellow-400 text-black text-[10px] font-bold px-2 py-0.5 rounded-full border-2 border-white">VIP</span>
            )}
          </div>
          <h2 className="text-xl font-bold text-gray-900 break-words w-full">{activeChat.name} <span className="text-gray-400 font-normal">{activeChat.role}</span></h2>
          <p className="text-xs text-gray-500 mt-1 break-all w-full">{activeChat.email}</p>
          <p className="text-xs text-gray-500">{activeChat.phone}</p>
        </div>

        <div className="bg-[#e0f5f0]/50 rounded-xl p-5 mb-4 border border-[#e0f5f0]">
          <h3 className="font-bold text-sm text-gray-900 mb-4">Account Overview</h3>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between"><span className="text-gray-500">Account Since</span><span className="font-medium text-gray-900">{activeChat.accountSince}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Subscription</span><span className="font-medium text-gray-900">{activeChat.subscription}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Current Status</span><span className="font-medium text-gray-900">Active</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Total Tickets</span><span className="font-medium text-gray-900">{activeChat.totalTickets}</span></div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5 mb-4 shadow-sm">
          <h3 className="font-bold text-sm text-gray-900 mb-2">Current Ticket</h3>
          <p className="text-xs text-gray-500 mb-1 break-all">{activeChat.ticketId}</p>
          <p className="text-sm font-medium text-gray-900 mb-3 break-all">{activeChat.ticketTitle}</p>
          <StatusBadge status={activeChat.status} />
        </div>

        {activeChat.ticketId && (
          <InternalNotesPanel entityType="TICKET" entityId={activeChat.ticketId} compact />
        )}
      </aside>
      {previewAttachmentUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4"
          onClick={() => setPreviewAttachmentUrl(null)}
        >
          <div
            className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
              <h3 className="text-sm font-bold text-gray-900">Attachment Preview</h3>
              <button
                type="button"
                onClick={() => setPreviewAttachmentUrl(null)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-gray-900/5 max-h-[75vh] overflow-auto">
              <img
                src={previewAttachmentUrl}
                alt="Attachment Preview"
                className="max-h-[68vh] w-auto rounded-lg object-contain shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
      <ConfirmSolveModal
        open={confirmSolveOpen}
        itemLabel={activeChat ? `${activeChat.ticketId} • ${activeChat.ticketTitle}` : undefined}
        loading={isUpdatingStatus}
        onCancel={() => setConfirmSolveOpen(false)}
        onConfirm={() => {
          setConfirmSolveOpen(false);
          onUpdateStatus();
        }}
      />
    </>
  );
};
