'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, X, CheckSquare, Square, Bot, FolderOpen, FileText, Files } from 'lucide-react';

export interface SourceOption {
  value: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  description?: string;
}

interface SearchableSourceSelectProps {
  value: string | string[];
  onChange: (value: string[]) => void;
  options: SourceOption[];
}

export const SearchableSourceSelect: React.FC<SearchableSourceSelectProps> = ({
  value,
  onChange,
  options,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const currentValues: string[] = Array.isArray(value)
    ? value
    : value
    ? [value]
    : ['ALL'];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const filtered = options.filter(
    (o) =>
      !query ||
      o.label.toLowerCase().includes(query.toLowerCase()) ||
      (o.description?.toLowerCase().includes(query.toLowerCase()) ?? false)
  );

  const handleToggleOption = (optVal: string) => {
    if (optVal === 'NONE') {
      onChange(['NONE']);
      return;
    }
    if (optVal === 'ALL') {
      onChange(['ALL']);
      return;
    }

    let next: string[] = currentValues.filter((v) => v !== 'ALL' && v !== 'NONE');
    if (next.includes(optVal)) {
      next = next.filter((v) => v !== optVal);
    } else {
      next.push(optVal);
    }
    if (next.length === 0) next = ['ALL'];
    onChange(next);
  };

  const renderTriggerLabel = () => {
    if (currentValues.includes('NONE')) {
      return (
        <span className="flex items-center gap-1.5 truncate text-[#181A18] font-medium">
          <Bot className="w-3.5 h-3.5 text-[#1F6F54] shrink-0" />
          <span>General AI</span>
        </span>
      );
    }
    if (currentValues.includes('ALL')) {
      return (
        <span className="flex items-center gap-1.5 truncate text-[#181A18] font-medium">
          <FolderOpen className="w-3.5 h-3.5 text-[#1F6F54] shrink-0" />
          <span>All Library ({Math.max(0, options.length - 2)})</span>
        </span>
      );
    }
    if (currentValues.length === 1) {
      const match = options.find((o) => o.value === currentValues[0]);
      const IconComponent = match?.icon || FileText;
      return (
        <span className="flex items-center gap-1.5 truncate text-[#181A18] font-medium">
          <IconComponent className="w-3.5 h-3.5 text-[#1F6F54] shrink-0" />
          <span className="truncate">{match ? match.label : '1 Source'}</span>
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 truncate text-[#181A18] font-medium">
        <Files className="w-3.5 h-3.5 text-[#1F6F54] shrink-0" />
        <span>{currentValues.length} Sources</span>
      </span>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 bg-[#FFFFFF] border rounded-lg px-2.5 py-1.5 text-xs transition-colors max-w-[210px] cursor-pointer ${
          open ? 'border-[#1F6F54] ring-2 ring-[#1F6F54]/10' : 'border-[#E6E3DA] hover:border-[#D4CFC3]'
        }`}
      >
        {renderTriggerLabel()}
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8A8F8A] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute top-full mt-1.5 left-0 z-50 w-72 bg-[#FFFFFF] border border-[#E6E3DA] rounded-xl shadow-xl overflow-hidden">
          <div className="p-2 border-b border-[#E6E3DA] space-y-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A8F8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter sources..."
                className="w-full pl-8 pr-7 py-1.5 bg-[#FAF9F6] border border-[#E6E3DA] rounded-lg text-xs text-[#181A18] placeholder-[#8A8F8A] focus:outline-none focus:border-[#1F6F54]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8A8F8A] hover:text-[#181A18]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#8A8F8A] px-1">
              <span>Scope selection</span>
              <button
                type="button"
                onClick={() => onChange(['ALL'])}
                className="text-[#1F6F54] hover:underline font-medium cursor-pointer"
              >
                All Library
              </button>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-[#8A8F8A] text-center py-4">
                No sources match &ldquo;{query}&rdquo;
              </p>
            ) : (
              filtered.map((opt) => {
                const isChecked =
                  currentValues.includes(opt.value) ||
                  (currentValues.includes('ALL') && opt.value !== 'NONE');
                const IconComponent = opt.icon || FileText;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleToggleOption(opt.value)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors text-left cursor-pointer ${
                      isChecked
                        ? 'bg-[#E8F3EE]/70 text-[#165640] font-medium'
                        : 'text-[#5C615C] hover:bg-[#FAF9F6] hover:text-[#181A18]'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-[#1F6F54] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[#C5C0B4] shrink-0" />
                    )}
                    <IconComponent className="w-3.5 h-3.5 text-[#1F6F54] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{opt.label}</p>
                      {opt.description && (
                        <p className="text-[10px] text-[#8A8F8A] truncate">{opt.description}</p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
