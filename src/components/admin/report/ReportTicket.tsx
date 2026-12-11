"use client";

import React, { useState, useEffect } from 'react';
import { adminApi } from '@/constants/api/admin/report';
import { ReportTargetContextCard } from './ReportTargetContextCard';
import { CaseAssignmentBar } from '@/components/admin/common/CaseAssignmentBar';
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
  
  const [chatInput, setChatInput] = useState("");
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
  const handleActionClick = async (action: string) => {
    if (!selectedTicketId) return alert("Pilih tiket terlebih dahulu");
    try {
      await adminApi.postAdjudication(selectedTicketId, action.toUpperCase());
      alert(`Berhasil: ${action}`);
    } catch (error) {
      console.error("Adjudicate failed:", error);
      alert(`Gagal memproses adjudicate`);
    }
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
                  return <div className="text-center py-12 text-xs text-gray-400">Tidak ada laporan pada status ini.</div>;
                }
                return list.map((ticket) => (
                  <TicketCard key={ticket.id} ticket={ticket} isActive={selectedTicketId === ticket.id} onClick={() => setSelectedTicketId(ticket.id)} />
                ));
              })()
            )}
          </div>
        </div>

        {/* TICKET DETAIL / CHAT */}
        {activeTicket && (
          <aside className="fixed inset-0 z-50 xl:static xl:z-auto w-full xl:w-[340px] 2xl:w-[380px] bg-white xl:border border-gray-300 xl:rounded-xl flex flex-col shrink-0">
            <div className="p-4 border-b border-gray-200 flex justify-between items-start">
              <div className="flex items-center space-x-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedTicketId(null)}
                  className="xl:hidden -ml-1 p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 shrink-0"
                  aria-label="Tutup detail tiket"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <img 
                  src={activeTicket.avatar || '/assets/avatars/starter-photo-profile.jpg'} 
                  alt={activeTicket.name} 
                  onError={(e) => { e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg'; }}
                  className="w-12 h-12 rounded-full object-cover" 
                />
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-gray-900 text-base">{activeTicket.name}</span>
                    <span className="text-xs text-gray-500">({activeTicket.role})</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{activeTicket.category}</p>
                  <p className="text-xs text-gray-400">{activeTicket.ticketId}</p>
                </div>
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto flex flex-col">
               <div className="mb-3">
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
                   onUpdated={() => window.location.reload()}
                 />
               </div>
               {!String(activeTicket.ticketId || activeTicket.id).replace(/^#/, '').startsWith('TCK-') && (
                 <div className="mb-3">
                   <ReportTargetContextCard
                     reportId={String(activeTicket.ticketId || activeTicket.id).replace(/^#/, '')}
                     userDetailBaseHref="/admin/staff/users"
                   />
                 </div>
               )}
               <div className="bg-white border border-gray-300 p-3 rounded-xl shadow-sm mb-4">
                  <p className="text-sm text-gray-700">{activeTicket.message}</p>
               </div>
            </div>

            {(activeTicket as any).can_reply !== false && (
              <>
                <div className="px-4 py-3 flex space-x-2 items-center border-t border-gray-100">
                  <button onClick={() => handleActionClick('Agree')} className="flex-1 bg-green-600 text-white font-semibold py-2 rounded-lg text-sm">Agree</button>
                  <button onClick={() => handleActionClick('Pending')} className="flex-1 border border-gray-300 text-gray-600 font-semibold py-2 rounded-lg text-sm">Pending</button>
                  <button onClick={() => handleActionClick('Decline')} className="flex-1 bg-red-600 text-white font-semibold py-2 rounded-lg text-sm">Decline</button>
                </div>

                <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gray-50 border-t border-gray-200 xl:rounded-b-xl">
                  <div className="relative">
                    <textarea 
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Write a reply..."
                      spellCheck={false}
                      className="w-full bg-gray-100 rounded-xl p-3 pb-12 border border-gray-300 focus:outline-none focus:ring-1 focus:ring-teal-500 resize-none h-24 text-sm text-gray-900 overflow-y-auto break-words"
                    ></textarea>
                    <button onClick={handleSendMessage} className="absolute bottom-3 right-3 bg-black text-white px-4 py-1.5 rounded-md text-sm font-bold">Send</button>
                  </div>
                </div>
              </>
            )}
          </aside>
        )}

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
