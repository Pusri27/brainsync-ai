'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, DocumentChunk, DocumentItem } from '@/types';
import {
  RefreshCw,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Paperclip,
  ArrowUp,
  FileText,
  Mic,
  MicOff,
  Globe,
  X,
  Loader2,
  Search,
  Bot,
  FolderOpen,
  AlertCircle,
  FilePlus2,
  Upload,
} from 'lucide-react';
import { SourceViewerModal } from './SourceViewerModal';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SearchableSourceSelect, SourceOption } from './SearchableSourceSelect';

export interface AttachedFileItem {
  id: string;
  name: string;
  size: string;
  file: File;
  status: 'uploading' | 'ready' | 'error';
  docId?: string;
}

interface ChatInterfaceProps {
  messages: ChatMessage[];
  onSendMessage: (text: string, selectedDocumentId?: string | string[], urls?: string[], webSearch?: boolean) => void;
  onRegenerate: (assistantMessageId: string, selectedDocumentId?: string | string[]) => void;
  isStreaming: boolean;
  onShowToast: (type: 'success' | 'error' | 'info', msg: string) => void;
  documents: DocumentItem[];
  suggestedFollowUps?: string[];
  onUploadDocument?: (file: File) => Promise<DocumentItem | null>;
  onOpenNewNote?: () => void;
  selectedModel?: string;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  messages,
  onSendMessage,
  onRegenerate,
  isStreaming,
  onShowToast,
  documents,
  suggestedFollowUps = [],
  onUploadDocument,
  onOpenNewNote,
}) => {
  const [inputText, setInputText] = useState('');
  const [selectedCitation, setSelectedCitation] = useState<DocumentChunk | null>(null);
  const [selectedDocSources, setSelectedDocSources] = useState<string[]>(['ALL']);
  const [isWebSearch, setIsWebSearch] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, 'up' | 'down'>>({});
  const [isListening, setIsListening] = useState(false);
  const [detectedUrls, setDetectedUrls] = useState<string[]>([]);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFileItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [retryingMsgId, setRetryingMsgId] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef<number>(0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (!isStreaming) setRetryingMsgId(null);
  }, [isStreaming]);

  const extractUrls = (text: string): string[] => {
    const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`\[\]]+/g) || [];
    return Array.from(new Set(matches));
  };

  const getDomain = (url: string): string => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url.slice(0, 28);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputText(val);
    setDetectedUrls(extractUrls(val));
  };

  const processFiles = async (files: FileList | File[]) => {
    if (!onUploadDocument) return;
    const fileList = Array.from(files);
    for (const file of fileList) {
      const tempId = `attached-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const fileSizeStr = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      setAttachedFiles((prev) => [
        ...prev,
        { id: tempId, name: file.name, size: fileSizeStr, file, status: 'uploading' },
      ]);

      try {
        const uploadedDoc = await onUploadDocument(file);
        if (uploadedDoc?.id) {
          setAttachedFiles((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, status: 'ready', docId: uploadedDoc.id } : item
            )
          );
          setSelectedDocSources((prev) => {
            if (prev.includes('NONE')) return [uploadedDoc.id];
            if (prev.includes('ALL')) return ['ALL'];
            return prev.includes(uploadedDoc.id) ? prev : [...prev, uploadedDoc.id];
          });
        } else {
          setAttachedFiles((prev) =>
            prev.map((item) => (item.id === tempId ? { ...item, status: 'error' } : item))
          );
        }
      } catch {
        setAttachedFiles((prev) =>
          prev.map((item) => (item.id === tempId ? { ...item, status: 'error' } : item))
        );
      }
    }
  };

  const toggleListening = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onShowToast('error', 'Voice dictation is not supported in this browser.');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const readyAttached = attachedFiles.filter((f) => f.status === 'ready');
    const isUploading = attachedFiles.some((f) => f.status === 'uploading');
    if (isStreaming || isUploading) return;
    if (!inputText.trim() && readyAttached.length === 0) return;

    const queryText =
      inputText.trim() ||
      `Summarize the key takeaways from ${readyAttached.map((f) => f.name).join(', ')}`;

    const effectiveSources =
      readyAttached.length > 0 && selectedDocSources.includes('NONE')
        ? readyAttached.map((f) => f.docId!).filter(Boolean)
        : selectedDocSources;

    onSendMessage(queryText, effectiveSources, detectedUrls, isWebSearch);
    setInputText('');
    setDetectedUrls([]);
    setAttachedFiles([]);
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(id);
    onShowToast('success', 'Copied to clipboard.');
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const readyDocuments = documents.filter((d) => d.status === 'READY');

  const sourceOptions: SourceOption[] = [
    { value: 'NONE', label: 'General AI', icon: Bot, description: 'Answer without library context' },
    {
      value: 'ALL',
      label: `All Library (${readyDocuments.length})`,
      icon: FolderOpen,
      description: 'Search across every document & note',
    },
    ...readyDocuments.map((doc) => ({
      value: doc.id,
      label: doc.title,
      icon: FileText,
      description: doc.fileType,
    })),
  ];

  const starterPrompts =
    readyDocuments.length > 0
      ? [
          'Summarize the key points across my library',
          'Extract action items and decisions from my notes',
          'Highlight risks or open questions in these documents',
        ]
      : [
          'Compare token bucket vs leaky bucket rate limiting',
          'Draft a concise incident response checklist',
          'Explain how hybrid keyword and semantic search works',
        ];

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
        if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
      }}
      className="flex flex-col h-full w-full relative overflow-hidden bg-[#FAF9F6]"
    >
      {isDragOver && (
        <div className="absolute inset-3 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-2 border-dashed border-[#1F6F54] rounded-2xl flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <Upload className="w-8 h-8 text-[#1F6F54] mb-2" />
          <h3 className="font-editorial text-xl font-semibold text-[#181A18]">Drop files to add to your library</h3>
          <p className="text-xs text-[#5C615C] mt-1">PDF, Markdown, TXT, and documents are indexed automatically.</p>
        </div>
      )}

      {/* Clean Context Bar (Never Clipped Behind Header) */}
      <div className="w-full border-b border-[#E6E3DA] bg-[#FAF9F6] shrink-0">
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <SearchableSourceSelect
              value={selectedDocSources}
              onChange={setSelectedDocSources}
              options={sourceOptions}
            />

            <button
              type="button"
              onClick={() => {
                setIsWebSearch((v) => !v);
                if (!isWebSearch) onShowToast('info', 'Live web search enabled for this thread.');
              }}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                isWebSearch
                  ? 'bg-[#E8F3EE] border-[#B9DEC9] text-[#165640] font-semibold'
                  : 'bg-[#FFFFFF] border-[#E6E3DA] text-[#5C615C] hover:text-[#181A18] hover:border-[#D4CFC3]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isWebSearch ? 'Web Search On' : 'Web Search'}</span>
            </button>
          </div>

          <span className="text-[11px] font-mono text-[#8A8F8A] hidden sm:inline">
            {readyDocuments.length} {readyDocuments.length === 1 ? 'source' : 'sources'} ready
          </span>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 w-full overflow-y-auto min-h-0">
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 sm:py-16 space-y-6">
              <div className="space-y-2 max-w-lg">
                <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181A18] tracking-tight leading-tight">
                  Ask across your knowledge library.
                </h1>
                <p className="text-sm text-[#5C615C] leading-relaxed">
                  Upload PDFs, write Markdown notes, or paste web links. Get grounded answers with clickable section citations.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {onOpenNewNote && (
                  <button
                    type="button"
                    onClick={onOpenNewNote}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#F3F1EB] border border-[#D4CFC3] text-xs font-semibold text-[#181A18] transition-colors cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-[#1F6F54]" />
                    <span>Write a Note</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#F3F1EB] border border-[#D4CFC3] text-xs font-semibold text-[#181A18] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#1F6F54]" />
                  <span>Upload PDF or Markdown</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-2xl pt-2 text-left">
                {starterPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendMessage(prompt, selectedDocSources, undefined, isWebSearch)}
                    className="p-3.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F3F1EB]/70 border border-[#E6E3DA] hover:border-[#D4CFC3] text-xs text-[#2C302C] leading-snug transition-colors cursor-pointer text-left"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={msg.id} className="space-y-2">
                  {isUser ? (
                    <div className="flex justify-end">
                      <div className="bg-[#EFECE4] text-[#181A18] rounded-2xl rounded-tr-sm px-4 py-2.5 text-[14.5px] leading-relaxed border border-[#E6E3DA] max-w-[88%]">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-[#5C615C]">
                        <div className="w-5 h-5 rounded-md bg-[#1F6F54] text-white flex items-center justify-center font-bold text-[10px]">
                          B
                        </div>
                        <span className="font-semibold text-[#181A18]">BrainSync</span>
                        <span className="text-[11px] font-mono text-[#8A8F8A]">{msg.timestamp}</span>
                      </div>

                      {msg.citations && msg.citations.length > 0 && (() => {
                        const uniqueCitations: typeof msg.citations = [];
                        const seen = new Set<string>();
                        msg.citations.forEach((cite) => {
                          const key = cite.url || `${cite.documentTitle}-${cite.pageNumber}`;
                          if (!seen.has(key)) {
                            seen.add(key);
                            uniqueCitations.push(cite);
                          }
                        });

                        return (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-medium text-[#5C615C] mr-0.5">Sources:</span>
                            {uniqueCitations.map((cite, idx) => {
                              const isWeb = cite.sourceType === 'web' || cite.sourceType === 'url' || Boolean(cite.url);
                              if (isWeb && cite.url) {
                                return (
                                  <a
                                    key={cite.id || idx}
                                    href={cite.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFFFF] hover:bg-[#E8F3EE] border border-[#E6E3DA] hover:border-[#B9DEC9] text-[#165640] text-[11px] font-mono transition-colors"
                                  >
                                    <Globe className="w-3 h-3 shrink-0" />
                                    <span className="truncate max-w-[160px]">{cite.documentTitle}</span>
                                  </a>
                                );
                              }
                              return (
                                <button
                                  key={cite.id || idx}
                                  type="button"
                                  onClick={() => setSelectedCitation(cite)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E8F3EE] hover:bg-[#D5ECE1] border border-[#B9DEC9] text-[#165640] text-[11px] font-mono transition-colors cursor-pointer"
                                  title={cite.documentTitle}
                                >
                                  <FileText className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[150px]">{cite.documentTitle}</span>
                                  {cite.similarityScore > 0 && (
                                    <span className="opacity-75">
                                      ({Math.round(cite.similarityScore * 100)}%)
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}

                      <div className="bg-[#FFFFFF] px-4 sm:px-5 py-4 rounded-2xl border border-[#E6E3DA] shadow-xs">
                        <MarkdownRenderer
                          content={msg.content}
                          citations={msg.citations}
                          onSelectCitation={setSelectedCitation}
                        />
                      </div>

                      <div className="flex items-center gap-1 text-xs text-[#8A8F8A]">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[#F3F1EB] hover:text-[#181A18] transition-colors cursor-pointer"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#1F6F54]" />
                              <span className="text-[#1F6F54]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setRetryingMsgId(msg.id);
                            onRegenerate(msg.id, selectedDocSources);
                          }}
                          disabled={isStreaming}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[#F3F1EB] hover:text-[#181A18] transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              isStreaming && retryingMsgId === msg.id ? 'animate-spin text-[#1F6F54]' : ''
                            }`}
                          />
                          <span>Retry</span>
                        </button>

                        <div className="w-px h-3 bg-[#E6E3DA] mx-1" />

                        <button
                          type="button"
                          aria-label="Mark helpful"
                          onClick={() => {
                            setFeedback((prev) => ({ ...prev, [msg.id]: 'up' }));
                            onShowToast('success', 'Feedback recorded.');
                          }}
                          className={`p-1.5 rounded-lg hover:bg-[#F3F1EB] transition-colors cursor-pointer ${
                            feedback[msg.id] === 'up' ? 'text-[#1F6F54]' : 'hover:text-[#181A18]'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Mark unhelpful"
                          onClick={() => {
                            setFeedback((prev) => ({ ...prev, [msg.id]: 'down' }));
                            onShowToast('info', 'Feedback recorded.');
                          }}
                          className={`p-1.5 rounded-lg hover:bg-[#F3F1EB] transition-colors cursor-pointer ${
                            feedback[msg.id] === 'down' ? 'text-[#DC2626]' : 'hover:text-[#181A18]'
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isStreaming && (
            <div className="flex items-center gap-2.5 text-xs text-[#5C615C] py-1">
              <Loader2 className="w-4 h-4 animate-spin text-[#1F6F54]" />
              <span>Searching library and drafting answer...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Follow-up Suggestion Chips */}
      {!isStreaming && messages.length > 0 && suggestedFollowUps.length > 0 && (
        <div className="w-full max-w-3xl mx-auto px-3 sm:px-5 pb-1.5 flex flex-wrap gap-1.5 shrink-0">
          {suggestedFollowUps.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSendMessage(prompt, selectedDocSources, undefined, isWebSearch)}
              className="text-xs px-3 py-1.5 rounded-lg bg-[#FFFFFF] hover:bg-[#F3F1EB] text-[#2C302C] border border-[#E6E3DA] hover:border-[#D4CFC3] transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <div className="w-full border-t border-[#E6E3DA] bg-[#FAF9F6] shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto px-3 sm:px-5 py-3 space-y-2">
          {detectedUrls.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {detectedUrls.map((url) => (
                <span
                  key={url}
                  className="inline-flex items-center gap-1.5 bg-[#E8F3EE] border border-[#B9DEC9] text-[#165640] text-[11px] px-2.5 py-0.5 rounded-full font-mono"
                >
                  <Globe className="w-3 h-3" />
                  <span className="truncate max-w-[180px]">{getDomain(url)}</span>
                  <button
                    type="button"
                    onClick={() => setDetectedUrls((prev) => prev.filter((u) => u !== url))}
                    aria-label="Remove URL"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {attachedFiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {attachedFiles.map((fileItem) => (
                <span
                  key={fileItem.id}
                  className={`inline-flex items-center gap-1.5 border text-[11px] px-2.5 py-0.5 rounded-full font-mono ${
                    fileItem.status === 'ready'
                      ? 'bg-[#E8F3EE] border-[#B9DEC9] text-[#165640]'
                      : fileItem.status === 'error'
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                      : 'bg-[#F3F1EB] border-[#D4CFC3] text-[#5C615C]'
                  }`}
                >
                  <FileText className="w-3 h-3" />
                  <span className="truncate max-w-[140px]">{fileItem.name}</span>
                  {fileItem.status === 'uploading' && <Loader2 className="w-3 h-3 animate-spin" />}
                  {fileItem.status === 'ready' && <Check className="w-3 h-3" />}
                  {fileItem.status === 'error' && <AlertCircle className="w-3 h-3" />}
                  <button
                    type="button"
                    onClick={() => setAttachedFiles((prev) => prev.filter((f) => f.id !== fileItem.id))}
                    aria-label="Remove attachment"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="bg-[#FFFFFF] border border-[#D4CFC3] focus-within:border-[#1F6F54] focus-within:ring-2 focus-within:ring-[#1F6F54]/12 rounded-2xl px-2.5 py-2 flex items-center gap-1.5 shadow-xs transition-all">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => {
                if (e.target.files?.length) {
                  processFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              accept=".pdf,.txt,.md,.csv,.json"
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach file"
              title="Attach PDF, Markdown, or TXT"
              className="p-2 rounded-xl text-[#5C615C] hover:text-[#181A18] hover:bg-[#F3F1EB] transition-colors cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleListening}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={isListening ? 'Stop voice dictation' : 'Voice dictation'}
              className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-[#FEE2E2] text-[#DC2626]'
                  : 'text-[#5C615C] hover:text-[#181A18] hover:bg-[#F3F1EB]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={handleInputChange}
              placeholder={isListening ? 'Listening...' : 'Ask anything across your documents, or paste a URL...'}
              disabled={isStreaming}
              className="flex-1 min-w-0 bg-transparent px-1.5 text-sm text-[#181A18] placeholder-[#8A8F8A] focus:outline-none disabled:opacity-50"
            />

            <button
              type="submit"
              aria-label="Send message"
              disabled={
                (!inputText.trim() && attachedFiles.filter((f) => f.status === 'ready').length === 0) ||
                isStreaming ||
                attachedFiles.some((f) => f.status === 'uploading')
              }
              className="w-8 h-8 rounded-xl bg-[#1F6F54] hover:bg-[#165640] text-white flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      <SourceViewerModal citation={selectedCitation} onClose={() => setSelectedCitation(null)} />
    </div>
  );
};
