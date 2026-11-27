'use client';

import React, { useEffect, useState } from 'react';
import {
  Clock,
  Gauge,
  ThumbsUp,
  ThumbsDown,
  Database,
  RefreshCw,
  BarChart2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { DocumentItem } from '@/types';

interface TraceItem {
  id: string;
  timestamp: string;
  query: string;
  model: string;
  embeddingLatencyMs?: number;
  retrievalLatencyMs?: number;
  generationLatencyMs?: number;
  totalLatencyMs: number;
  topSimilarityScore: number;
  faithfulnessScore?: number;
  relevanceScore?: number;
  retrievedCount: number;
  citationTitles?: string[];
  feedback?: 'thumbs_up' | 'thumbs_down';
}

interface AnalyticsData {
  totalQueries: number;
  avgTotalLatencyMs: number;
  avgRetrievalLatencyMs: number;
  avgSimilarityScore: number;
  avgFaithfulnessScore: number;
  avgRelevanceScore: number;
  satisfactionRatePct: number;
  totalDocuments: number;
  totalChunks: number;
  recentTraces: TraceItem[];
}

interface RagAnalyticsProps {
  documents?: DocumentItem[];
  user?: { id: string; name: string; email: string } | null;
}

export default function RagAnalytics({ documents = [], user }: RagAnalyticsProps) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTrace, setSelectedTrace] = useState<TraceItem | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.warn('Failed to load insights:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [user]);

  const sendFeedback = async (
    traceId: string,
    feedback: 'thumbs_up' | 'thumbs_down',
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    if (data) {
      setData({
        ...data,
        recentTraces: data.recentTraces.map((t) =>
          t.id === traceId ? { ...t, feedback } : t
        ),
      });
    }
    if (selectedTrace?.id === traceId) {
      setSelectedTrace({ ...selectedTrace, feedback });
    }
    try {
      await fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ traceId, feedback }),
      });
    } catch {
      // Ignore transient feedback error
    }
  };

  const hasQueries = Boolean(data && data.totalQueries > 0);
  const docCount = data ? Math.max(data.totalDocuments, documents.length) : documents.length;
  const sectionCount = data ? data.totalChunks : documents.reduce((acc, d) => acc + (d.chunksCount || 0), 0);

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181A18] tracking-tight">
            Research Insights
          </h1>
          <p className="text-xs sm:text-sm text-[#5C615C] mt-0.5">
            Real query response times, source match quality, and recent search activity.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAnalytics}
          disabled={loading}
          className="px-3.5 py-2 bg-[#FFFFFF] hover:bg-[#F3F1EB] border border-[#E6E3DA] text-[#181A18] rounded-xl transition text-xs inline-flex items-center gap-1.5 font-medium cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Honest KPI Grid (Zero Fabricated Defaults) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#E6E3DA] space-y-1.5">
          <div className="flex justify-between items-center text-xs font-medium text-[#5C615C]">
            <span>Avg Response Time</span>
            <Clock className="w-4 h-4 text-[#1F6F54]" />
          </div>
          <p className="text-2xl font-bold text-[#181A18] font-mono tabular-nums">
            {hasQueries ? `${data!.avgTotalLatencyMs} ms` : '—'}
          </p>
          <p className="text-[11px] text-[#8A8F8A]">
            {hasQueries ? `Search: ${data!.avgRetrievalLatencyMs} ms` : 'No queries recorded yet'}
          </p>
        </div>

        <div className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#E6E3DA] space-y-1.5">
          <div className="flex justify-between items-center text-xs font-medium text-[#5C615C]">
            <span>Avg Source Match</span>
            <Gauge className="w-4 h-4 text-[#1F6F54]" />
          </div>
          <p className="text-2xl font-bold text-[#1F6F54] font-mono tabular-nums">
            {hasQueries ? `${Math.round(data!.avgSimilarityScore * 100)}%` : '—'}
          </p>
          <p className="text-[11px] text-[#8A8F8A]">
            {hasQueries ? `Relevance: ${Math.round((data!.avgRelevanceScore || 0) * 100)}%` : 'Run a search to measure'}
          </p>
        </div>

        <div className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#E6E3DA] space-y-1.5">
          <div className="flex justify-between items-center text-xs font-medium text-[#5C615C]">
            <span>Grounded Quality</span>
            <CheckCircle2 className="w-4 h-4 text-[#1F6F54]" />
          </div>
          <p className="text-2xl font-bold text-[#181A18] font-mono tabular-nums">
            {hasQueries ? `${Math.round((data!.avgFaithfulnessScore || 0) * 100)}%` : '—'}
          </p>
          <p className="text-[11px] text-[#8A8F8A]">
            {hasQueries ? `${data!.totalQueries} total queries` : 'Awaiting first query'}
          </p>
        </div>

        <div className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#E6E3DA] space-y-1.5">
          <div className="flex justify-between items-center text-xs font-medium text-[#5C615C]">
            <span>Indexed Library</span>
            <Database className="w-4 h-4 text-[#1F6F54]" />
          </div>
          <p className="text-2xl font-bold text-[#181A18] font-mono tabular-nums">
            {docCount} {docCount === 1 ? 'Doc' : 'Docs'}
          </p>
          <p className="text-[11px] text-[#8A8F8A]">
            {sectionCount} {sectionCount === 1 ? 'section' : 'sections'} indexed
          </p>
        </div>
      </div>

      {/* Recent Queries List (Responsive — Zero Table Overflow on Mobile) */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E6E3DA] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#181A18] flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#1F6F54]" />
              Recent Queries
            </h2>
            <p className="text-xs text-[#8A8F8A] mt-0.5">
              Select any query to inspect latency breakdown and cited sources.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#5C615C] flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#1F6F54]" />
            <span>Loading activity...</span>
          </div>
        ) : !data?.recentTraces || data.recentTraces.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#8A8F8A] space-y-1">
            <p className="text-sm font-semibold text-[#181A18]">No query activity yet</p>
            <p>Ask a question in Research Chat to record real latency and citation metrics.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E6E3DA]">
            {data.recentTraces.slice(0, 15).map((trace) => {
              const matchPct = Math.round((trace.topSimilarityScore || 0) * 100);
              return (
                <div
                  key={trace.id}
                  onClick={() => setSelectedTrace(trace)}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#FAF9F6] px-2 -mx-2 rounded-xl cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#181A18] truncate">{trace.query}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#8A8F8A] mt-0.5">
                      <span>{trace.totalLatencyMs} ms</span>
                      <span>·</span>
                      <span>
                        {trace.retrievedCount} {trace.retrievedCount === 1 ? 'source' : 'sources'}
                      </span>
                      <span>·</span>
                      <span className={matchPct > 0 ? 'text-[#165640]' : 'text-[#8A8F8A]'}>
                        {trace.retrievedCount > 0 ? `${matchPct}% match` : 'General AI'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label="Rate helpful"
                      onClick={(e) => sendFeedback(trace.id, 'thumbs_up', e)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        trace.feedback === 'thumbs_up'
                          ? 'bg-[#E8F3EE] text-[#1F6F54]'
                          : 'text-[#8A8F8A] hover:bg-[#F3F1EB] hover:text-[#181A18]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Rate unhelpful"
                      onClick={(e) => sendFeedback(trace.id, 'thumbs_down', e)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        trace.feedback === 'thumbs_down'
                          ? 'bg-[#FEF2F2] text-[#DC2626]'
                          : 'text-[#8A8F8A] hover:bg-[#F3F1EB] hover:text-[#181A18]'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trace Detail Modal */}
      {selectedTrace && (
        <div
          className="fixed inset-0 z-[60] bg-[#181A18]/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedTrace(null)}
        >
          <div
            className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6E3DA] pb-3">
              <h3 className="font-semibold text-[#181A18] text-sm">Query Details</h3>
              <button
                type="button"
                aria-label="Close query details"
                onClick={() => setSelectedTrace(null)}
                className="p-1.5 rounded-lg text-[#8A8F8A] hover:text-[#181A18] hover:bg-[#F3F1EB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase text-[#8A8F8A]">Prompt</span>
              <p className="text-sm text-[#181A18] bg-[#FAF9F6] border border-[#E6E3DA] rounded-xl p-3">
                {selectedTrace.query}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DA]">
                <p className="text-[10px] text-[#8A8F8A]">Total Time</p>
                <p className="text-sm font-bold font-mono text-[#181A18] mt-0.5">
                  {selectedTrace.totalLatencyMs} ms
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DA]">
                <p className="text-[10px] text-[#8A8F8A]">Retrieval</p>
                <p className="text-sm font-bold font-mono text-[#181A18] mt-0.5">
                  {selectedTrace.retrievalLatencyMs || 0} ms
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DA]">
                <p className="text-[10px] text-[#8A8F8A]">Source Match</p>
                <p className="text-sm font-bold font-mono text-[#1F6F54] mt-0.5">
                  {selectedTrace.retrievedCount > 0
                    ? `${Math.round((selectedTrace.topSimilarityScore || 0) * 100)}%`
                    : '—'}
                </p>
              </div>
            </div>

            {selectedTrace.citationTitles && selectedTrace.citationTitles.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold uppercase text-[#8A8F8A]">
                  Sources Referenced
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTrace.citationTitles.map((title, i) => (
                    <span
                      key={i}
                      className="text-[11px] font-mono bg-[#E8F3EE] text-[#165640] px-2.5 py-1 rounded-lg"
                    >
                      {title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
