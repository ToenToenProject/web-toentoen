"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Pin, Plus, Tag, Trash2 } from 'lucide-react';
import { adminOpsService, InternalNoteItem } from '@/services/adminOpsService';

const QUICK_TAGS = ['VIP', 'Repeat Issue', 'Fraud Watch', 'Escalated', 'Follow Up'];

interface InternalNotesPanelProps {
  entityType: 'TICKET' | 'REPORT' | 'APP_ACCOUNT' | 'MERCHANT';
  entityId: string;
  compact?: boolean;
}

export const InternalNotesPanel: React.FC<InternalNotesPanelProps> = ({
  entityType,
  entityId,
  compact = false,
}) => {
  const [notes, setNotes] = useState<InternalNoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadNotes = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    try {
      const data = await adminOpsService.listNotes(entityType, entityId);
      setNotes(Array.isArray(data) ? data : []);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await adminOpsService.createNote({
        entityType,
        entityId,
        content: content.trim(),
        tags: selectedTags,
      });
      setContent('');
      setSelectedTags([]);
      await loadNotes();
    } catch (err: any) {
      setError(err.message || 'Failed to save internal note');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (note: InternalNoteItem) => {
    try {
      await adminOpsService.togglePinNote(note.id, !note.isPinned);
      await loadNotes();
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminOpsService.deleteNote(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to delete note');
    }
  };

  return (
    <div className="bg-amber-50/40 border border-amber-200/80 rounded-xl overflow-hidden">
      <div className="px-4 py-2.5 bg-amber-50/80 border-b border-amber-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-amber-700" />
          <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wider">
            Internal Notes &amp; Tags
          </h3>
          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
            Staff Only
          </span>
        </div>
        <span className="text-[11px] font-medium text-amber-700">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </span>
      </div>

      <div className={`${compact ? 'p-3' : 'p-4'} space-y-3`}>
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <textarea
            rows={compact ? 2 : 3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Add an internal note (never visible to customers or merchants)..."
            className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-amber-400 focus:ring-2 focus:ring-amber-200/60 outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="w-3 h-3 text-amber-600" />
              {QUICK_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-100/70'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {submitting ? 'Saving...' : 'Add Note'}
            </button>
          </div>
          {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
        </form>

        {loading ? (
          <p className="text-xs text-amber-800/70 py-2">Loading internal notes...</p>
        ) : notes.length === 0 ? (
          <p className="text-xs text-amber-800/60 py-1">
            No internal notes recorded yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
            {notes.map((note) => (
              <div
                key={note.id}
                className={`rounded-lg border p-2.5 bg-white ${
                  note.isPinned ? 'border-amber-400 ring-1 ring-amber-200' : 'border-amber-200/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-gray-900">{note.authorName}</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                        {note.authorRole}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {new Date(note.createdAt).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-700 mt-1 whitespace-pre-wrap leading-relaxed">
                      {note.content}
                    </p>
                    {note.tags && note.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {note.tags.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(note)}
                      title={note.isPinned ? 'Unpin note' : 'Pin note'}
                      className={`p-1 rounded hover:bg-amber-50 cursor-pointer ${
                        note.isPinned ? 'text-amber-600' : 'text-gray-400'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      title="Delete note"
                      className="p-1 rounded hover:bg-rose-50 text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
