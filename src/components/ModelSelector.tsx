'use client';

import React, { useState, useRef, useEffect } from 'react';
import { OPENROUTER_MODELS, AIModelOption } from '@/lib/models';
import { ChevronDown, Check, Lock } from 'lucide-react';

interface ModelSelectorProps {
  selectedModel: string;
  setSelectedModel: (modelId: string) => void;
  user: { id: string; name: string; email: string } | null;
  onOpenAuthModal: (mode?: 'login' | 'register') => void;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selectedModel,
  setSelectedModel,
  user,
  onOpenAuthModal,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentModel =
    OPENROUTER_MODELS.find((m) => m.id === selectedModel) || OPENROUTER_MODELS[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectModel = (model: AIModelOption) => {
    if (!user && model.isPremium) {
      setIsOpen(false);
      onOpenAuthModal('login');
      return;
    }
    setSelectedModel(model.id);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
          isOpen
            ? 'bg-[#FFFFFF] border-[#1F6F54] ring-2 ring-[#1F6F54]/10'
            : 'bg-[#FFFFFF] border-[#E6E3DA] hover:border-[#D4CFC3]'
        }`}
      >
        <span className="w-2 h-2 rounded-full bg-[#1F6F54] shrink-0" />
        <span className="text-xs font-semibold text-[#181A18] truncate max-w-[130px] sm:max-w-[190px]">
          {currentModel.name}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8A8F8A] transition-transform shrink-0 ${
            isOpen ? 'rotate-180 text-[#1F6F54]' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-[#FFFFFF] border border-[#E6E3DA] shadow-xl rounded-xl p-2 z-50">
          <div className="px-2.5 py-1.5 border-b border-[#E6E3DA] mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8F8A]">
              Research Model
            </span>
            <span className="text-[11px] font-mono text-[#5C615C]">
              {OPENROUTER_MODELS.length} available
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1">
            {OPENROUTER_MODELS.map((model) => {
              const isSelected = model.id === selectedModel;
              const isLocked = !user && Boolean(model.isPremium);

              return (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => handleSelectModel(model)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#E8F3EE] text-[#165640]'
                      : 'hover:bg-[#FAF9F6] text-[#181A18]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold truncate">{model.name}</span>
                      <span className="text-[10px] font-mono text-[#5C615C] bg-[#F3F1EB] px-1.5 py-0.5 rounded">
                        {model.provider}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C615C] mt-0.5 leading-snug">
                      {model.description}
                    </p>
                  </div>

                  <div className="shrink-0 mt-0.5">
                    {isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-[#8A8F8A]" />
                    ) : isSelected ? (
                      <Check className="w-4 h-4 text-[#1F6F54]" />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
