'use client';

import React from 'react';
import { DocumentChunk } from '@/types';
import { FileText, X, Bookmark, Gauge } from 'lucide-react';

interface SourceViewerModalProps {
  citation: DocumentChunk | null;
  onClose: () => void;
}

export const SourceViewerModal: React.FC<SourceViewerModalProps> = ({
  citation,
  onClose,
}) => {
  if (!citation) return null;

  const scorePercentage = Math.round((citation.similarityScore || 0) * 100);
  const cleanExcerpt = (citation.content || '').replace(/^\[Document:[^\]]+\]\n?/, '').trim();

  return (
    <div
      className="fixed inset-0 bg-[#181A18]/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-viewer-title"
      onClick={onClose}
    >
      <div
        className="bg-[#FFFFFF] text-[#181A18] w-full max-w-xl rounded-2xl p-5 space-y-4 shadow-xl border border-[#E6E3DA]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6E3DA] pb-3 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[#E8F3EE] text-[#1F6F54] shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 id="source-viewer-title" className="font-semibold text-[#181A18] text-sm">
                Source Excerpt
              </h4>
              <p className="text-xs text-[#5C615C] font-mono truncate">{citation.documentTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source excerpt"
            className="p-1.5 rounded-lg text-[#8A8F8A] hover:text-[#181A18] hover:bg-[#F3F1EB] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DA] space-y-1">
            <span className="text-[11px] text-[#5C615C] font-medium flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-[#1F6F54]" /> Relevance Match
            </span>
            <p className="text-lg font-bold text-[#1F6F54] font-mono">{scorePercentage}%</p>
          </div>

          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DA] space-y-1">
            <span className="text-[11px] text-[#5C615C] font-medium flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5 text-[#5C615C]" /> Location
            </span>
            <p className="text-lg font-bold text-[#181A18] font-mono">
              Section {citation.pageNumber || 1}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#5C615C]">Matched Passage</label>
          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E3DA] text-[#2C302C] text-xs leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
            {cleanExcerpt}
          </div>
        </div>

        <div className="pt-2 border-t border-[#E6E3DA] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#1F6F54] hover:bg-[#165640] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
