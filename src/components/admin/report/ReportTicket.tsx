"use client";

import React, { useState, useEffect } from 'react';
import { adminApi } from '@/constants/api/admin/report';
import { ReportTargetContextCard, type ReferenceTarget } from './ReportTargetContextCard';
import { MerchantDetailModal } from '@/components/admin/merchants/MerchantDetailModal';
import { CaseAssignmentBar } from '@/components/admin/common/CaseAssignmentBar';
import { ConfirmSolveModal } from '@/components/admin/common/ConfirmSolveModal';
import { getOpsSocket } from '@/lib/socket';
import { Flag } from 'lucide-react';
import { KanbanCardSkeleton, Skeleton } from '@/components/ui/Skeleton';
type TicketStatus = 'Unsolved' | 'Pending' | 'Solved';
type Priority = 1 | 2 | 3 | null;

export interface Ticket {
  id: string;
  name: string;
  role: string;
  isVip: boolean;
  category: string;
  ticketId: string;
  time: string;
  status: TicketStatus;
  priority: Priority;
  isApproved?: boolean;
  message: string;
  avatar: string;
}

export default function ReportTicketComponent() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  
  const [activeMenu, setActiveMenu] = useState<string>('All Reports');
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [statusTab, setStatusTab] = useState<'unsolved' | 'pending' | 'solved'>('unsolved');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [merchantModalTarget, setMerchantModalTarget] = useState<ReferenceTarget | null>(null);
  
  const [chatInput, setChatInput] = useState("");
  const [pendingConfirmAction, setPendingConfirmAction] = useState<string | null>(null);
  const [showFlagDropdown, setShowFlagDropdown] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setIsLoading(true);
        const [catData, boardData] = await Promise.all([
          adminApi.getReportCategories(),
          adminApi.getKanbanBoard()
        ]);
        if (catData?.data) setCategories(catData.data);
        if (boardData?.data?.columns) {
          const { unsolved, pending, solved } = boardData.data.columns;
          
          const mapApiToTicket = (item: any): Ticket => {
            const rawStatus = item.column_key || '';
            const statusMapped: TicketStatus = rawStatus === 'solved' ? 'Solved' : rawStatus === 'pending' ? 'Pending' : 'Unsolved';
            const priorityMapped: Priority = item.priority === 'HIGH' ? 1 : item.priority === 'MEDIUM' ? 2 : 3;

            const rawTicketId = item.report_code || item.ticket_id || item.report_id;

            return {
              id: item.report_id || item.ticket_id,
              name: item.reporter?.name || 'Unknown',
              role: item.target_type === 'business' ? 'Merchant' : 'User',
              isVip: false, // Default fallback
              category: item.reason,
              ticketId: rawTicketId ? (String(rawTicketId).startsWith('#') ? String(rawTicketId) : `#${rawTicketId}`) : '-',
              time: item.elapsed_time || '0m',
              status: statusMapped,
              priority: priorityMapped,
              isApproved: item.status === 'RESOLVED',
              message: item.description,
              avatar: (item.reporter?.avatar_url && !item.reporter.avatar_url.includes('pravatar.cc') && !item.reporter.avatar_url.includes('unsplash.com'))
                ? item.reporter.avatar_url
                : '/assets/avatars/starter-photo-profile.jpg',
              caseType: item.type === 'SUPPORT_TICKET' ? 'SUPPORT_TICKET' : 'REPORT',
              assignment: item.assignment || null,
              pending_transfer: item.pending_transfer || null,
              is_taken_over_readonly: Boolean(item.is_taken_over_readonly),
              taken_over_badge: item.taken_over_badge || null,
              can_reply: item.can_reply !== false,
              can_claim: Boolean(item.can_claim),
              can_transfer: Boolean(item.can_transfer),
              can_take_over: Boolean(item.can_take_over),
            } as any;
          };

          const allTickets = [
            ...(unsolved || []).map(mapApiToTicket),
            ...(pending || []).map(mapApiToTicket),
            ...(solved || []).map(mapApiToTicket)
          ];

          setTickets(allTickets);
          if (allTickets.length > 0) setSelectedTicketId(allTickets[0].id);
        }
      } catch (error) {
        console.error("Gagal memuat data awal:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInitialData();

    const socket = getOpsSocket();
    if (!socket.connected) socket.connect();
    const handleRefresh = () => {
      fetchInitialData();
    };
    socket.on('reports:board_updated', handleRefresh);
    socket.on('reports:updated', handleRefresh);
    socket.on('case:assignment_changed', handleRefresh);
    return () => {
      socket.off('reports:board_updated', handleRefresh);
      socket.off('reports:updated', handleRefresh);
      socket.off('case:assignment_changed', handleRefresh);
    };
  }, []);
  useEffect(() => {
    if (!selectedTicketId) return;
    const fetchLogs = async () => {
      try {
        const logData = await adminApi.getLogDetail(selectedTicketId);
      } catch (error) {
        console.error("Gagal memuat log:", error);
      }
    };
    fetchLogs();
  }, [selectedTicketId]);

  const activeTicket = tickets.find(t => t.id === selectedTicketId);
  const unsolvedTickets = tickets.filter(t => t.status === 'Unsolved');
  const pendingTickets = tickets.filter(t => t.status === 'Pending');
  const solvedTickets = tickets.filter(t => t.status === 'Solved');
  const executeActionClick = async (action: string) => {
    if (!selectedTicketId) return;
    const trimmedNote = chatInput.trim();
    try {
      await adminApi.postAdjudication(selectedTicketId, action.toLowerCase(), trimmedNote);
      setPendingConfirmAction(null);
      setChatInput("");
      alert(`Success: ${action}`);
    } catch (error) {
      console.error("Adjudicate failed:", error);
      alert(`Failed to process report`);
    }
  };

  const handleActionClick = async (action: string) => {
    if (!selectedTicketId) return alert("Please select a ticket first");
    const trimmedNote = chatInput.trim();
    if (!trimmedNote) {
      return alert("A note for the user is required before proceeding.");
    }
    if (action === 'Agree' || action === 'Decline') {
      setPendingConfirmAction(action);
      return;
    }
    await executeActionClick(action);
  };

  const handleSendMessage = async () => {
    if (!selectedTicketId || !chatInput.trim()) return;
    const textToSend = chatInput;
    setChatInput("");
    try {
      await adminApi.postMessage(selectedTicketId, textToSend);
    } catch (error) {
      console.error("Send message failed:", error);
      setChatInput(textToSend);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#f8f9fa] font-sans text-gray-800">
      
      {/* HEADER */}
      <header className="flex justify-between items-center px-3 sm:px-6 py-3 sm:py-4 bg-white border-b border-gray-200">
        <h1 className="text-lg sm:text-2xl font-extrabold text-gray-900">Report &amp; Support Ticket</h1>
      </header>

      {/* MAIN CONTENT */}
      <div className="flex flex-1 min-h-0 overflow-hidden p-3 sm:p-6 gap-4 sm:gap-6">
        
        {/* SIDEBAR CATEGORY */}
        <aside className="hidden lg:flex w-56 xl:w-64 bg-white border border-gray-300 rounded-xl flex-col overflow-hidden shrink-0">
          <div className="p-4 border-b border-gray-200">
            <h2 className="font-bold text-lg mb-4">Report</h2>
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            {categories.map((cat) => (
              <div key={cat.key} className="mb-1">
                <button 
                  onClick={() => setActiveMenu(activeMenu === cat.label ? '' : cat.label)}
                  className="w-full flex justify-between items-center px-4 py-2 hover:bg-gray-50 text-sm font-bold text-gray-900"
                >
                  <div className="flex items-center gap-2">
                     <span>{cat.label}</span>
                     {cat.count > 0 && <span className="bg-gray-200 text-xs px-1.5 rounded">{cat.count}</span>}
                  </div>
                </button>
                
                {activeMenu === cat.label && cat.subcategories && (
                  <div className="flex flex-col py-1">
                    {cat.subcategories.map((sub: string) => (
                      <button
                        key={sub}
                        onClick={() => setActiveCategory(sub)}
                        className={`text-left px-4 py-2 text-sm pl-6 transition-colors ${activeCategory === sub ? 'bg-[#d0f0e8] font-semibold text-teal-800' : 'text-gray-600 hover:bg-gray-100'}`}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* STATUS-TABBED LIST VIEW (Kanban removed) */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold shrink-0">
            {[
              { key: 'unsolved' as const, title: 'Pending', count: unsolvedTickets.length, badge: 'bg-red-100 text-red-700' },
              { key: 'pending' as const, title: 'In Progress', count: pendingTickets.length, badge: 'bg-amber-100 text-amber-700' },
              { key: 'solved' as const, title: 'Solved', count: solvedTickets.length, badge: 'bg-emerald-100 text-emerald-700' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  statusTab === tab.key
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                <span>{tab.title}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${statusTab === tab.key ? 'bg-white/20 text-white' : tab.badge}`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto bg-white border border-gray-300 rounded-xl p-3 space-y-2.5">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <KanbanCardSkeleton key={idx} />
              ))
            ) : (
              (() => {
                const list =
                  statusTab === 'unsolved'
                    ? unsolvedTickets
                    : statusTab === 'pending'
                      ? pendingTickets
                      : solvedTickets;
                if (list.length === 0) {
                  return <div className="text-center py-12 text-xs text-gray-400">No reports in this status.</div>;
                }
                return list.map((ticket) => (
                  <TicketCard key={ticket.id} ticket={ticket} isActive={selectedTicketId === ticket.id} onClick={() => setSelectedTicketId(ticket.id)} />
                ));
              })()
            )}
          </div>
        </div>

        {/* 2-COLUMN TICKET DETAIL MODAL */}
        {activeTicket && !merchantModalTarget && (
          <div
            onClick={() => setSelectedTicketId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-3 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90vh] bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-gray-200/80 flex justify-between items-center gap-3 shrink-0 bg-white">
                <div className="flex items-center gap-3.5 min-w-0">
                  <img 
                    src={activeTicket.avatar || '/assets/avatars/starter-photo-profile.jpg'} 
                    alt={activeTicket.name} 
                    onError={(e) => { e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg'; }}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-gray-100 shrink-0" 
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900 text-[15px] truncate">{activeTicket.name}</span>
                      {activeTicket.role && (
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                          {String(activeTicket.role).replace(/^\(|\)$/g, '')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-gray-500">
                      <span className="font-mono text-[10.5px] text-gray-600 bg-gray-100/90 px-2 py-0.5 rounded">
                        {activeTicket.ticketId}
                      </span>
                      <span className="text-gray-300">&bull;</span>
                      <span className="truncate">{activeTicket.category}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicketId(null)}
                  className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors shrink-0 cursor-pointer"
                  aria-label="Close ticket details"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                <div className="lg:col-span-7 p-5 overflow-y-auto space-y-4 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-gray-200/80">
                  <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                    <div className="px-4 py-2.5 bg-gray-50/75 border-b border-gray-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Report Details
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-medium text-gray-700">
                        {activeTicket.category}
                      </span>
                    </div>
                    <div className="p-4">
                      <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                        Reporter Description
                      </span>
                      <p className="text-[13px] text-gray-800 whitespace-pre-wrap leading-relaxed bg-gray-50/75 border border-gray-100 rounded-lg px-3.5 py-2.5">
                        {activeTicket.message}
                      </p>
                    </div>
                  </div>
                  {!String(activeTicket.ticketId || activeTicket.id).replace(/^#/, '').startsWith('TCK-') && (
                    <ReportTargetContextCard
                      reportId={String(activeTicket.ticketId || activeTicket.id).replace(/^#/, '')}
                      userDetailBaseHref="/admin/staff/users"
                      onOpenMerchantModal={(target) => setMerchantModalTarget(target)}
                    />
                  )}
                </div>

                <div className="lg:col-span-5 flex flex-col min-h-0 bg-white">
                  <div className="flex-1 p-5 overflow-y-auto space-y-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
                        Case Assignment
                      </span>
                      <CaseAssignmentBar
                        caseType={(activeTicket as any).caseType || (String(activeTicket.ticketId).includes('TCK') ? 'SUPPORT_TICKET' : 'REPORT')}
                        caseId={String(activeTicket.ticketId || activeTicket.id).replace(/^#/, '')}
                        assignment={(activeTicket as any).assignment}
                        pendingTransfer={(activeTicket as any).pending_transfer}
                        isTakenOverReadOnly={(activeTicket as any).is_taken_over_readonly}
                        takenOverBadge={(activeTicket as any).taken_over_badge}
                        canClaim={(activeTicket as any).can_claim}
                        canTransfer={(activeTicket as any).can_transfer}
                        canTakeOver={(activeTicket as any).can_take_over}
                        isSolved={activeTicket.status === 'Solved'}
                        onUpdated={() => window.location.reload()}
                      />
                    </div>
                  </div>

                  {(activeTicket as any).can_reply !== false && (() => {
                    const isCaseClaimed = Boolean(
                      (activeTicket as any)?.assignment?.owner_user_id ||
                      (activeTicket as any)?.assignment?.owner_name
                    );
                    return (
                    <div className="p-5 bg-gray-50/70 border-t border-gray-200 space-y-3 shrink-0">
                      {!isCaseClaimed && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                          Click &ldquo;Claim Case&rdquo; first before processing or replying to this report.
                        </div>
                      )}
                      <div className="flex space-x-2 items-center">
                        <button type="button" disabled={!isCaseClaimed} onClick={() => handleActionClick('Agree')} className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2 rounded-lg text-xs cursor-pointer">Agree</button>
                        <button type="button" disabled={!isCaseClaimed} onClick={() => handleActionClick('Pending')} className="flex-1 bg-white hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-300 text-gray-700 font-semibold py-2 rounded-lg text-xs cursor-pointer">Pending</button>
                        <button type="button" disabled={!isCaseClaimed} onClick={() => handleActionClick('Decline')} className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2 rounded-lg text-xs cursor-pointer">Decline</button>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                          Message to Reporter <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <textarea 
                            required
                            disabled={!isCaseClaimed}
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder={isCaseClaimed ? "Write a response or investigation result for the reporter..." : "Click \"Claim Case\" first to write a message..."}
                            spellCheck={false}
                            className="w-full bg-white rounded-xl p-3 pb-12 border border-gray-200 focus:outline-none focus:ring-1 focus:ring-teal-500 resize-none h-24 text-xs text-gray-900 overflow-y-auto break-words disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                          ></textarea>
                          <button type="button" disabled={!isCaseClaimed} onClick={handleSendMessage} className="absolute bottom-3 right-3 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer">Send</button>
                        </div>
                      </div>
                    </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

      <ConfirmSolveModal
        open={Boolean(pendingConfirmAction)}
        itemLabel={activeTicket ? `${activeTicket.ticketId} • ${activeTicket.category}` : undefined}
        onCancel={() => setPendingConfirmAction(null)}
        onConfirm={() => {
          if (pendingConfirmAction) executeActionClick(pendingConfirmAction);
        }}
      />

      <MerchantDetailModal
        businessId={merchantModalTarget?.businessId || null}
        initialTab={merchantModalTarget?.tab}
        postId={merchantModalTarget?.postId}
        productId={merchantModalTarget?.productId}
        reviewId={merchantModalTarget?.reviewId}
        commentId={merchantModalTarget?.commentId}
        readOnly={true}
        onClose={() => setMerchantModalTarget(null)}
      />
      </div>
    </div>
  );
}
function TicketCard({ ticket, isActive, onClick }: { ticket: Ticket, isActive: boolean, onClick: () => void }) {
  const flagColor =
    ticket.priority === 1 ? 'bg-green-500 text-white' :
    ticket.priority === 2 ? 'bg-yellow-400 text-gray-800' :
    ticket.priority === 3 ? 'bg-red-500 text-white' : '';

  return (
    <div onClick={onClick} className={`bg-white p-4 rounded-xl border cursor-pointer transition-all relative ${isActive ? 'border-teal-500 shadow-md ring-1 ring-teal-500' : 'border-gray-200 shadow-sm'}`}>
      <div className="flex items-start space-x-3 pr-4">
        <img 
          src={ticket.avatar || '/assets/avatars/starter-photo-profile.jpg'} 
          alt={ticket.name} 
          onError={(e) => { e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg'; }}
          className="w-10 h-10 rounded-full object-cover" 
        />
        <div className="flex-1">
          <div className="flex items-center space-x-1 flex-wrap">
            <span className="font-bold text-gray-900 text-sm">{ticket.name}</span>
            <span className="text-xs text-gray-500">({ticket.role})</span>
          </div>
          <p className="text-xs text-gray-500 mt-1">{ticket.category}</p>
          <div className="flex justify-between items-end mt-2">
            <span className="text-xs text-gray-400">{ticket.ticketId}</span>
            <div className="flex flex-col items-end gap-1">
              <span className="text-xs text-gray-400">{ticket.time}</span>
              {ticket.priority !== null && (
                <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded ${flagColor}`}>
                  <Flag className="w-3 h-3 shrink-0" />
                  <span>{ticket.priority}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
