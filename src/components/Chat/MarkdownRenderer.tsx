'use client';

import React from 'react';

interface MarkdownRendererProps {
  content: string;
  citations?: Array<{ id: string; documentTitle: string; similarityScore: number }>;
  onSelectCitation?: (citation: any) => void;
}

function formatInlineText(
  text: string,
  citations?: Array<any>,
  onSelectCitation?: (citation: any) => void
): React.ReactNode[] {
  const clean = text.replace(/^#+\s*/, '');
  const parts = clean.split(/(\*\*[\s\S]*?\*\*|\*[^*\n]+\*|`[^`]+`|\[\d+\])/g);

  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[#181A18]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-[#3E423E]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-[#F3F1EB] border border-[#E6E3DA] text-[#165640] font-mono text-[12.5px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const citationMatch = part.match(/^\[(\d+)\]$/);
    if (citationMatch) {
      const citeIndex = parseInt(citationMatch[1], 10) - 1;
      const targetCite = citations && citations[citeIndex];
      return (
        <sup
          key={i}
          onClick={() => targetCite && onSelectCitation?.(targetCite)}
          className="citation-link"
          title={targetCite ? targetCite.documentTitle : 'Source citation'}
        >
          [{citationMatch[1]}]
        </sup>
      );
    }
    return part;
  });
}

function parseTable(lines: string[]): { headers: string[]; aligns: string[]; rows: string[][] } | null {
  if (lines.length < 2) return null;
  const parseRow = (line: string) =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  const headers = parseRow(lines[0]);
  const separatorRow = parseRow(lines[1]);
  if (!separatorRow.every((cell) => /^:?-+:?$/.test(cell.trim()))) return null;

  const aligns = separatorRow.map((cell) => {
    if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
    if (cell.endsWith(':')) return 'right';
    return 'left';
  });

  const rows = lines.slice(2).map(parseRow);
  return { headers, aligns, rows };
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  citations,
  onSelectCitation,
}) => {
  const rawLines = (content || '').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      const fence = trimmed.startsWith('```') ? '```' : '~~~';
      const lang = trimmed.replace(fence, '').trim();
      const codeLines: string[] = [];
      i++;
      while (i < rawLines.length && !rawLines[i].trim().startsWith(fence)) {
        codeLines.push(rawLines[i]);
        i++;
      }
      i++;
      blocks.push(
        <div key={`code-${i}`} className="my-3.5 rounded-xl overflow-hidden border border-[#E6E3DA] bg-[#F7F5F0]">
          {lang && (
            <div className="px-3.5 py-1.5 bg-[#EFECE4] text-[11px] font-mono text-[#5C615C] border-b border-[#E6E3DA] uppercase tracking-wider font-semibold">
              {lang}
            </div>
          )}
          <pre className="px-3.5 py-3 overflow-x-auto text-[13px] font-mono text-[#181A18] leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="border-[#E6E3DA] my-4" />);
      i++;
      continue;
    }

    // Headings
    const headerMatch = trimmed.match(/^(#{1,6})\s+(.*)/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const text = headerMatch[2];
      const sizeClass =
        level === 1
          ? 'font-editorial text-xl font-semibold mt-5 mb-2 border-b border-[#E6E3DA] pb-1.5'
          : level === 2
          ? 'font-editorial text-lg font-semibold mt-4 mb-2'
          : 'text-[15px] font-semibold mt-3.5 mb-1.5';
      blocks.push(
        <div key={`h-${i}`} className={`${sizeClass} text-[#181A18] tracking-tight leading-snug`}>
          {formatInlineText(text, citations, onSelectCitation)}
        </div>
      );
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('>')) {
        quoteLines.push(rawLines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div key={`bq-${i}`} className="border-l-2 border-[#1F6F54] pl-3.5 py-2 my-3 bg-[#F3F1EB]/70 rounded-r-lg">
          {quoteLines.map((ql, qi) => (
            <p key={qi} className="italic text-[#464A46] text-sm leading-relaxed">
              {formatInlineText(ql, citations, onSelectCitation)}
            </p>
          ))}
        </div>
      );
      continue;
    }

    // Table
    if (trimmed.startsWith('|')) {
      const tableLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('|')) {
        tableLines.push(rawLines[i]);
        i++;
      }
      const parsed = parseTable(tableLines);
      if (parsed) {
        const { headers, aligns, rows } = parsed;
        const alignClass = (a: string) =>
          a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left';
        blocks.push(
          <div key={`tbl-${i}`} className="my-4 overflow-x-auto rounded-xl border border-[#E6E3DA]">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#F3F1EB] border-b border-[#E6E3DA] text-[#181A18]">
                  {headers.map((h, hi) => (
                    <th key={hi} className={`px-3.5 py-2.5 font-semibold text-xs ${alignClass(aligns[hi] ?? 'left')}`}>
                      {formatInlineText(h, citations, onSelectCitation)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E3DA] bg-[#FFFFFF]">
                {rows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-[#FAF9F6]">
                    {row.map((cell, ci) => (
                      <td key={ci} className={`px-3.5 py-2 text-[#323632] ${alignClass(aligns[ci] ?? 'left')}`}>
                        {formatInlineText(cell, citations, onSelectCitation)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length && /^[-*•]\s+/.test(rawLines[i].trim())) {
        items.push(rawLines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1.5 my-2.5 text-[14.5px] text-[#2C302C] leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{formatInlineText(item, citations, onSelectCitation)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length && /^\d+\.\s+/.test(rawLines[i].trim())) {
        items.push(rawLines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="list-decimal pl-5 space-y-1.5 my-2.5 text-[14.5px] text-[#2C302C] leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{formatInlineText(item, citations, onSelectCitation)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Normal paragraph
    blocks.push(
      <p key={`p-${i}`} className="text-[14.5px] text-[#2C302C] leading-[1.68] my-2">
        {formatInlineText(trimmed, citations, onSelectCitation)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5">{blocks}</div>;
};
