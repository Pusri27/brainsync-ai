'use client';

import React, { useState } from 'react';
import { X, FilePlus2, Loader2 } from 'lucide-react';

interface NoteEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveNote: (title: string, content: string) => Promise<void>;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  isOpen,
  onClose,
  onSaveNote,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setSaving(true);
    try {
      await onSaveNote(title.trim(), content.trim());
      setTitle('');
      setContent('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#181A18]/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E6E3DA] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E8F3EE] text-[#1F6F54] flex items-center justify-center">
              <FilePlus2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="note-modal-title" className="font-editorial text-xl font-semibold text-[#181A18]">
                New Note
              </h2>
              <p className="text-xs text-[#5C615C]">
                Write or paste Markdown notes — automatically indexed for search and citations.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close note editor"
            className="p-1.5 rounded-lg text-[#8A8F8A] hover:text-[#181A18] hover:bg-[#F4F2EC] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="note-title" className="text-xs font-semibold text-[#5C615C]">
              Note title
            </label>
            <input
              id="note-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q4 API Rate Limiting Runbook"
              required
              autoFocus
              className="w-full bg-[#FAF9F6] border border-[#D4CFC3] rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#181A18] placeholder-[#8A8F8A] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#1F6F54] focus:ring-2 focus:ring-[#1F6F54]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="note-content" className="text-xs font-semibold text-[#5C615C]">
              Content (Markdown supported)
            </label>
            <textarea
              id="note-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={9}
              required
              placeholder="Write technical runbooks, meeting notes, product specs, or research excerpts..."
              className="w-full bg-[#FAF9F6] border border-[#D4CFC3] rounded-xl px-3.5 py-3 text-sm text-[#181A18] placeholder-[#8A8F8A] leading-relaxed focus:bg-[#FFFFFF] focus:outline-none focus:border-[#1F6F54] focus:ring-2 focus:ring-[#1F6F54]/15 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6E3DA]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5C615C] hover:bg-[#F3F1EB] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim() || !content.trim()}
              className="px-4 py-2 rounded-xl bg-[#1F6F54] hover:bg-[#165640] text-white text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? 'Saving & indexing...' : 'Save to Library'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
