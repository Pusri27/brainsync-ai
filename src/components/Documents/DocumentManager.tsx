'use client';

import React, { useState, useRef, useEffect } from 'react';
import { DocumentItem } from '@/types';
import {
  Upload,
  FileText,
  Trash2,
  Eye,
  Loader2,
  X,
  Copy,
  Check,
  Search,
  Globe,
  FilePlus2,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

interface DocumentChunkItem {
  id: string;
  content: string;
  pageNumber: number;
  createdAt: string;
}

interface ContentMatch {
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  excerpt: string;
}

interface DocumentManagerProps {
  documents: DocumentItem[];
  onUploadDocument: (file: File) => Promise<DocumentItem | null> | void;
  onDocumentAdded?: (doc: DocumentItem) => void;
  onDeleteDocument: (id: string) => void;
  onOpenNewNote: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const DocumentManager: React.FC<DocumentManagerProps> = ({
  documents,
  onUploadDocument,
  onDocumentAdded,
  onDeleteDocument,
  onOpenNewNote,
  onShowToast,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [contentMatches, setContentMatches] = useState<Record<string, ContentMatch>>({});
  const [isSearchingContent, setIsSearchingContent] = useState(false);

  const [selectedDocForPreview, setSelectedDocForPreview] = useState<DocumentItem | null>(null);
  const [docChunks, setDocChunks] = useState<DocumentChunkItem[]>([]);
  const [isLoadingChunks, setIsLoadingChunks] = useState(false);
  const [copiedChunkId, setCopiedChunkId] = useState<string | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<string[]>([]);
  const [inputUrl, setInputUrl] = useState('');
  const [ingestingUrl, setIngestingUrl] = useState(false);
  const [activeInputMode, setActiveInputMode] = useState<'upload' | 'url'>('upload');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef<number>(0);

  // Full-content search inside document chunks (debounced)
  useEffect(() => {
    const q = localSearch.trim();
    if (!q) {
      setContentMatches({});
      setIsSearchingContent(false);
      return;
    }

    let cancelled = false;
    setIsSearchingContent(true);
    const timer = setTimeout(async () => {
      try {
        const guestIds = documents.map((d) => d.id).filter((id) => !id.startsWith('temp-')).join(',');
        const res = await fetch(
          `/api/documents/search?q=${encodeURIComponent(q)}&guestIds=${encodeURIComponent(guestIds)}`
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          const map: Record<string, ContentMatch> = {};
          (data.matches || []).forEach((m: ContentMatch) => {
            map[m.documentId] = m;
          });
          setContentMatches(map);
        }
      } catch {
        // Silent fallback to title filter
      } finally {
        if (!cancelled) setIsSearchingContent(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [localSearch, documents]);

  // Fetch sections when inspector modal opens
  useEffect(() => {
    if (!selectedDocForPreview) {
      setDocChunks([]);
      return;
    }
    const docId = selectedDocForPreview.id;
    let cancelled = false;

    async function fetchChunks() {
      setIsLoadingChunks(true);
      try {
        const res = await fetch(`/api/documents/${docId}/chunks`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setDocChunks(data.chunks || []);
        }
      } catch {
        if (!cancelled) setDocChunks([]);
      } finally {
        if (!cancelled) setIsLoadingChunks(false);
      }
    }
    fetchChunks();

    return () => {
      cancelled = true;
    };
  }, [selectedDocForPreview]);

  const handleFiles = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      setUploadingFiles((prev) => [...prev, file.name]);
      try {
        await onUploadDocument(file);
      } finally {
        setUploadingFiles((prev) => prev.filter((n) => n !== file.name));
      }
    }
  };

  const handleUrlIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim() || !inputUrl.startsWith('http')) {
      onShowToast('error', 'Enter a valid http:// or https:// URL.');
      return;
    }

    setIngestingUrl(true);
    try {
      const res = await fetch('/api/documents/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: inputUrl.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.document && onDocumentAdded) {
          onDocumentAdded(data.document);
        }
        onShowToast('success', `Saved "${data.title}" to your library.`);
        setInputUrl('');
      } else {
        const err = await res.json().catch(() => ({}));
        onShowToast('error', err.error || 'Could not capture that URL.');
      }
    } catch {
      onShowToast('error', 'Network error while capturing web page.');
    } finally {
      setIngestingUrl(false);
    }
  };

  const activeQuery = localSearch.trim().toLowerCase();

  const filteredDocs = documents.filter((doc) => {
    const titleOrTypeMatch =
      !activeQuery ||
      doc.title.toLowerCase().includes(activeQuery) ||
      doc.fileType.toLowerCase().includes(activeQuery) ||
      Boolean(contentMatches[doc.id]);

    const normalizedType = doc.fileType.toUpperCase();
    const matchesFilter =
      filterType === 'ALL' ||
      (filterType === 'PDF' && normalizedType.includes('PDF')) ||
      (filterType === 'NOTE' && (normalizedType.includes('MARKDOWN') || normalizedType.includes('TXT') || normalizedType.includes('NOTE'))) ||
      (filterType === 'WEB' && (normalizedType.includes('WEB') || normalizedType.includes('URL')));

    return titleOrTypeMatch && matchesFilter;
  });

  const handleCopyChunk = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedChunkId(id);
    onShowToast('success', 'Passage copied.');
    setTimeout(() => setCopiedChunkId(null), 2000);
  };

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        dragCounter.current += 1;
        if (Array.from(e.dataTransfer.types || []).includes('Files')) setIsDragOver(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        dragCounter.current -= 1;
        if (dragCounter.current <= 0) {
          dragCounter.current = 0;
          setIsDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragCounter.current = 0;
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
      }}
      className="relative max-w-4xl mx-auto space-y-6 pb-10"
    >
      {isDragOver && (
        <div className="fixed inset-4 z-50 bg-[#FAF9F6]/95 backdrop-blur-sm border-2 border-dashed border-[#1F6F54] rounded-2xl flex flex-col items-center justify-center pointer-events-none">
          <Upload className="w-8 h-8 text-[#1F6F54] mb-2" />
          <p className="font-editorial text-xl font-semibold text-[#181A18]">Drop files to add to Library</p>
          <p className="text-xs text-[#5C615C] mt-1">PDF, Markdown, and TXT files are indexed automatically.</p>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181A18] tracking-tight">
            Knowledge Library
          </h1>
          <p className="text-xs sm:text-sm text-[#5C615C] mt-0.5">
            Search across titles and full document contents, capture web pages, or draft notes.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewNote}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F6F54] hover:bg-[#165640] text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>New Note</span>
        </button>
      </div>

      {/* Add Content Card (Upload or Web Capture) */}
      <div className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-1.5 border-b border-[#E6E3DA] pb-3">
          <button
            type="button"
            onClick={() => setActiveInputMode('upload')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeInputMode === 'upload'
                ? 'bg-[#E8F3EE] text-[#165640]'
                : 'text-[#5C615C] hover:bg-[#F3F1EB]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveInputMode('url')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeInputMode === 'url'
                ? 'bg-[#E8F3EE] text-[#165640]'
                : 'text-[#5C615C] hover:bg-[#F3F1EB]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Capture Web Page</span>
          </button>
        </div>

        {activeInputMode === 'upload' ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border border-dashed border-[#D4CFC3] hover:border-[#1F6F54] bg-[#FAF9F6] hover:bg-[#F3F1EB]/70 rounded-xl p-6 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.txt,.md,.csv,.json"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <Upload className="w-6 h-6 text-[#1F6F54] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#181A18]">
              Click to browse or drag files here
            </p>
            <p className="text-xs text-[#8A8F8A] mt-1">
              Supports PDF, Markdown (.md), TXT, CSV, and JSON
            </p>
            {uploadingFiles.length > 0 && (
              <div className="mt-3 inline-flex items-center gap-2 text-xs text-[#165640] bg-[#E8F3EE] px-3 py-1 rounded-full">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Indexing {uploadingFiles[0]}...</span>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleUrlIngest} className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="https://example.com/article"
              required
              className="flex-1 bg-[#FAF9F6] border border-[#D4CFC3] rounded-xl px-3.5 py-2.5 text-sm text-[#181A18] placeholder-[#8A8F8A] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#1F6F54]"
            />
            <button
              type="submit"
              disabled={ingestingUrl}
              className="px-4 py-2.5 rounded-xl bg-[#1F6F54] hover:bg-[#165640] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {ingestingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
              <span>{ingestingUrl ? 'Capturing...' : 'Save Web Page'}</span>
            </button>
          </form>
        )}
      </div>

      {/* Full-Content Search + Filter Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A8F8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search titles or phrases inside documents..."
            className="w-full pl-9 pr-9 py-2 bg-[#FFFFFF] border border-[#D4CFC3] rounded-xl text-sm text-[#181A18] placeholder-[#8A8F8A] focus:outline-none focus:border-[#1F6F54] focus:ring-2 focus:ring-[#1F6F54]/12"
          />
          {isSearchingContent ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1F6F54] absolute right-3 top-1/2 -translate-y-1/2" />
          ) : localSearch ? (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#8A8F8A] hover:text-[#181A18]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1 bg-[#F3F1EB] p-1 rounded-xl border border-[#E6E3DA] overflow-x-auto">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'PDF', label: 'PDF' },
            { id: 'NOTE', label: 'Notes' },
            { id: 'WEB', label: 'Web' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterType === tab.id
                  ? 'bg-[#FFFFFF] text-[#181A18] font-semibold shadow-xs'
                  : 'text-[#5C615C] hover:text-[#181A18]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Document List (Responsive Cards — Zero Horizontal Overflow) */}
      <div className="space-y-2.5">
        {filteredDocs.length === 0 ? (
          <div className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl p-10 text-center space-y-2">
            <FileText className="w-7 h-7 text-[#BDB8AA] mx-auto" />
            <p className="text-sm font-semibold text-[#181A18]">
              {documents.length === 0
                ? 'Your library is empty'
                : activeQuery
                ? `No matches found for "${localSearch}"`
                : `No ${filterType.toLowerCase()} documents found`}
            </p>
            <p className="text-xs text-[#8A8F8A]">
              {documents.length === 0
                ? 'Upload a PDF or write a quick Markdown note to start researching.'
                : 'Try another search phrase or clear your active filter.'}
            </p>
          </div>
        ) : (
          filteredDocs.map((doc) => {
            const match = contentMatches[doc.id];
            const sectionLabel = `${doc.chunksCount} ${doc.chunksCount === 1 ? 'section' : 'sections'}`;
            const isReady = doc.status === 'READY';

            return (
              <div
                key={doc.id}
                className="bg-[#FFFFFF] border border-[#E6E3DA] hover:border-[#D4CFC3] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#F3F1EB] border border-[#E6E3DA] text-[#1F6F54] flex items-center justify-center shrink-0 mt-0.5">
                    {doc.fileType.toLowerCase().includes('web') ? (
                      <Globe className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#181A18] truncate">{doc.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8A8F8A] mt-0.5 font-mono">
                      <span>{doc.fileType}</span>
                      <span>·</span>
                      <span>{sectionLabel}</span>
                      {doc.createdAt && (
                        <>
                          <span>·</span>
                          <span>{formatDate(doc.createdAt)}</span>
                        </>
                      )}
                    </div>
                    {match && match.excerpt && (
                      <p className="text-xs text-[#165640] bg-[#E8F3EE]/65 border border-[#B9DEC9]/70 rounded-lg px-2.5 py-1.5 mt-2 leading-relaxed">
                        <span className="font-mono font-semibold mr-1.5">Match (Sec. {match.pageNumber}):</span>
                        {match.excerpt}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-12 sm:pl-0">
                  <span
                    className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                      isReady
                        ? 'bg-[#E8F3EE] text-[#165640]'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {isReady ? 'Indexed' : 'Indexing...'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedDocForPreview(doc)}
                    aria-label={`Inspect ${doc.title}`}
                    title="Inspect sections"
                    className="p-2 rounded-lg text-[#5C615C] hover:text-[#181A18] hover:bg-[#F3F1EB] transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDocument(doc.id)}
                    aria-label={`Delete ${doc.title}`}
                    title="Delete document"
                    className="p-2 rounded-lg text-[#8A8F8A] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Document Section Inspector Modal */}
      {selectedDocForPreview && (
        <div
          className="fixed inset-0 z-[60] bg-[#181A18]/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedDocForPreview(null)}
        >
          <div
            className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl w-full max-w-2xl max-h-[82vh] flex flex-col shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E6E3DA] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-[#181A18] text-sm truncate">
                  {selectedDocForPreview.title}
                </h3>
                <p className="text-xs text-[#8A8F8A] font-mono">
                  {docChunks.length} indexed {docChunks.length === 1 ? 'section' : 'sections'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close document inspector"
                onClick={() => setSelectedDocForPreview(null)}
                className="p-1.5 rounded-lg text-[#8A8F8A] hover:text-[#181A18] hover:bg-[#F3F1EB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1 bg-[#FAF9F6]">
              {isLoadingChunks ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#5C615C]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1F6F54]" />
                  <span>Loading indexed sections...</span>
                </div>
              ) : docChunks.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#8A8F8A]">No indexed sections available yet.</p>
              ) : (
                docChunks.map((chunk, idx) => {
                  const cleanText = (chunk.content || '').replace(/^\[Document:[^\]]+\]\n?/, '').trim();
                  return (
                    <div
                      key={chunk.id}
                      className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-xl p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#8A8F8A]">
                        <span>Section #{idx + 1} · Page {chunk.pageNumber || 1}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyChunk(chunk.id, cleanText)}
                          className="inline-flex items-center gap-1 text-[#5C615C] hover:text-[#1F6F54] cursor-pointer"
                        >
                          {copiedChunkId === chunk.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#1F6F54]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#2C302C] leading-relaxed whitespace-pre-wrap">
                        {cleanText}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
