'use client';

import React from 'react';
import { ActiveTab } from '@/types';
import { ModelSelector } from '@/components/ModelSelector';
import { Upload, Menu, FilePlus2 } from 'lucide-react';

interface HeaderProps {
  activeTab: ActiveTab;
  onOpenUpload: () => void;
  onOpenNewNote: () => void;
  onOpenMobileMenu: () => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  user: { id: string; name: string; email: string } | null;
  onOpenAuthModal: (mode?: 'login' | 'register') => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenUpload,
  onOpenNewNote,
  onOpenMobileMenu,
  selectedModel,
  setSelectedModel,
  user,
  onOpenAuthModal,
}) => {
  return (
    <header className="h-14 bg-[#FAF9F6]/95 backdrop-blur-sm px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20 border-b border-[#E6E3DA] shrink-0">
      {/* Left: Mobile Drawer Toggle + Model Selector */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-[#5C615C] hover:text-[#181A18] hover:bg-[#F3F1EB] transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <ModelSelector
          selectedModel={selectedModel}
          setSelectedModel={setSelectedModel}
          user={user}
          onOpenAuthModal={onOpenAuthModal}
        />
      </div>

      {/* Right: Clean Primary Workspace Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenNewNote}
          aria-label="New Note"
          title="New Note"
          className="inline-flex items-center gap-1.5 bg-[#FFFFFF] hover:bg-[#F3F1EB] text-[#181A18] border border-[#D4CFC3] font-medium text-xs px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5 text-[#1F6F54] shrink-0" />
          <span className="hidden sm:inline">New Note</span>
        </button>

        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-1.5 bg-[#1F6F54] hover:bg-[#165640] text-white font-semibold text-xs px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span>Upload</span>
        </button>
      </div>
    </header>
  );
};
