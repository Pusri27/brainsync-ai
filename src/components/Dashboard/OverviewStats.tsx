'use client';

import React from 'react';
import { DocumentItem, ActiveTab } from '@/types';
import { FileText, MessageSquare, Network, ArrowRight, FilePlus2 } from 'lucide-react';

interface OverviewStatsProps {
  documents: DocumentItem[];
  setActiveTab: (tab: ActiveTab) => void;
  onOpenNewNote: () => void;
  user?: { id: string; name: string; email: string } | null;
}

export const OverviewStats: React.FC<OverviewStatsProps> = ({
  documents,
  setActiveTab,
  onOpenNewNote,
  user,
}) => {
  const totalSections = documents.reduce((acc, doc) => acc + (doc.chunksCount || 0), 0);

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      <div>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181A18] tracking-tight">
          Workspace Overview
        </h1>
        <p className="text-xs sm:text-sm text-[#5C615C] mt-0.5">
          Summary of your indexed sources, research notes, and workspace status.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-[#FFFFFF] border border-[#E6E3DA] p-4 rounded-2xl space-y-1">
          <p className="text-xs font-medium text-[#5C615C]">Library Sources</p>
          <p className="text-2xl font-bold text-[#181A18] font-mono tabular-nums">{documents.length}</p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E6E3DA] p-4 rounded-2xl space-y-1">
          <p className="text-xs font-medium text-[#5C615C]">Indexed Sections</p>
          <p className="text-2xl font-bold text-[#181A18] font-mono tabular-nums">{totalSections}</p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E6E3DA] p-4 rounded-2xl space-y-1">
          <p className="text-xs font-medium text-[#5C615C]">Workspace Sync</p>
          <p className="text-lg font-semibold text-[#1F6F54] pt-1">
            {user ? 'Cloud Synced' : 'Local Guest Session'}
          </p>
        </div>
      </div>

      {/* Quick Launchers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className="text-left bg-[#FFFFFF] hover:bg-[#F3F1EB]/70 border border-[#E6E3DA] hover:border-[#D4CFC3] p-4 rounded-2xl cursor-pointer transition-colors space-y-2 group"
        >
          <div className="flex items-center justify-between text-[#181A18]">
            <span className="font-semibold text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#1F6F54]" /> Research Chat
            </span>
            <ArrowRight className="w-4 h-4 text-[#8A8F8A] group-hover:translate-x-0.5 transition-transform" />
          </div>
          <p className="text-xs text-[#5C615C] leading-relaxed">
            Ask questions across your notes and documents with clickable citations.
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenNewNote}
          className="text-left bg-[#FFFFFF] hover:bg-[#F3F1EB]/70 border border-[#E6E3DA] hover:border-[#D4CFC3] p-4 rounded-2xl cursor-pointer transition-colors space-y-2 group"
        >
          <div className="flex items-center justify-between text-[#181A18]">
            <span className="font-semibold text-sm flex items-center gap-2">
              <FilePlus2 className="w-4 h-4 text-[#1F6F54]" /> Write a Note
            </span>
            <ArrowRight className="w-4 h-4 text-[#8A8F8A] group-hover:translate-x-0.5 transition-transform" />
          </div>
          <p className="text-xs text-[#5C615C] leading-relaxed">
            Draft structured Markdown notes directly in your knowledge library.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('graph')}
          className="text-left bg-[#FFFFFF] hover:bg-[#F3F1EB]/70 border border-[#E6E3DA] hover:border-[#D4CFC3] p-4 rounded-2xl cursor-pointer transition-colors space-y-2 group"
        >
          <div className="flex items-center justify-between text-[#181A18]">
            <span className="font-semibold text-sm flex items-center gap-2">
              <Network className="w-4 h-4 text-[#1F6F54]" /> Connections
            </span>
            <ArrowRight className="w-4 h-4 text-[#8A8F8A] group-hover:translate-x-0.5 transition-transform" />
          </div>
          <p className="text-xs text-[#5C615C] leading-relaxed">
            Explore conceptual links and overlaps between documents in your workspace.
          </p>
        </button>
      </div>

      {/* Recent Sources */}
      <div className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C615C]">
            Recent Library Sources
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab('documents')}
            className="text-xs font-semibold text-[#1F6F54] hover:underline cursor-pointer"
          >
            Manage Library
          </button>
        </div>

        {documents.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8A8F8A]">
            No sources indexed yet. Upload a PDF or create a note to populate your workspace.
          </div>
        ) : (
          <div className="divide-y divide-[#E6E3DA]">
            {documents.slice(0, 6).map((doc) => (
              <div key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[#8A8F8A] shrink-0" />
                  <span className="text-sm font-medium text-[#181A18] truncate">{doc.title}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 font-mono text-[11px] text-[#5C615C]">
                  <span className="hidden sm:inline">{doc.fileType}</span>
                  <span>
                    {doc.chunksCount} {doc.chunksCount === 1 ? 'sec' : 'secs'}
                  </span>
                  <span className="text-[#165640] bg-[#E8F3EE] px-2 py-0.5 rounded-full font-sans font-medium">
                    Ready
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
