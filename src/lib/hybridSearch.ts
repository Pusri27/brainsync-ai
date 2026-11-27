import { query } from '@/lib/db';
import { generateEmbedding } from '@/lib/openrouter';

export interface ChunkCitation {
  id: string;
  documentId: string;
  documentTitle: string;
  content: string;
  pageNumber: number;
  similarityScore: number;
  hybridScore?: number;
  sourceType?: 'document' | 'url' | 'web' | 'image' | 'audio';
  url?: string;
}

export async function performHybridSearch(
  userQuery: string,
  selectedDocumentId?: string | string[],
  limit: number = 4,
  userId?: string | null,
  allowedGuestDocIds?: string[]
): Promise<ChunkCitation[]> {
  const sanitized = userQuery.replace(/\x00/g, '').replace(/\u0000/g, '').trim();
  if (!sanitized) return [];

  const isNone =
    !selectedDocumentId ||
    selectedDocumentId === 'NONE' ||
    (Array.isArray(selectedDocumentId) &&
      (selectedDocumentId.length === 0 || selectedDocumentId.includes('NONE')));

  if (isNone) {
    return [];
  }

  const isSummaryQuery =
    /summarize|summary|overview|main points|key points|explain the document|about this file|tell me about|analyze document|what do you know|apa yang kamu ketahui|ketahui dari file|ringkas|rangkuman/i.test(
      sanitized
    );

  const keywords = sanitized
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 8);

  let vectorSqlString = '';
  if (!isSummaryQuery) {
    const queryVector = await generateEmbedding(sanitized);
    vectorSqlString = `[${queryVector.join(',')}]`;
  }

  try {
    const params: any[] = [];
    let paramIdx = 1;

    let guestDocIds: string[] = [];
    if (!userId) {
      guestDocIds = Array.from(
        new Set([
          ...(allowedGuestDocIds || []),
          ...(Array.isArray(selectedDocumentId)
            ? selectedDocumentId
            : selectedDocumentId && selectedDocumentId !== 'ALL' && selectedDocumentId !== 'NONE'
            ? [selectedDocumentId]
            : []),
        ])
      ).filter((id) => id !== 'ALL' && id !== 'NONE');
    }

    const whereConditions: string[] = userId ? ["d.status = 'READY'"] : ['1=1'];

    if (userId) {
      whereConditions.push(`d.user_id = $${paramIdx}`);
      params.push(userId);
      paramIdx++;
    } else {
      whereConditions.push(`(d.user_id IS NULL OR d.user_id = '')`);
      if (guestDocIds.length > 0) {
        whereConditions.push(`d.id::text = ANY($${paramIdx}::text[])`);
        params.push(guestDocIds);
        paramIdx++;
      } else {
        whereConditions.push(`d.created_at >= NOW() - INTERVAL '2 hours'`);
      }
    }

    if (selectedDocumentId && userId) {
      const docIds = Array.isArray(selectedDocumentId) ? selectedDocumentId : [selectedDocumentId];
      const validDocIds = docIds.filter((id) => id !== 'ALL' && id !== 'NONE');
      if (validDocIds.length > 0) {
        whereConditions.push(`d.id::text = ANY($${paramIdx}::text[])`);
        params.push(validDocIds);
        paramIdx++;
      }
    }

    const whereClause = whereConditions.join(' AND ');

    let sql = '';
    if (isSummaryQuery) {
      sql = `
        SELECT c.id, c.document_id as "documentId", c.content, c.page_number as "pageNumber",
               d.title as "documentTitle", d.file_type as "fileType",
               0.92 as "vectorScore",
               0.0 as "ftsRank"
        FROM document_chunks c
        JOIN documents d ON c.document_id::text = d.id::text
        WHERE ${whereClause}
        ORDER BY c.page_number ASC, c.id ASC LIMIT 10
      `;
    } else {
      const vecParamIdx = paramIdx++;
      params.push(vectorSqlString);
      const qParamIdx = paramIdx++;
      params.push(sanitized);

      sql = `
        SELECT c.id, c.document_id as "documentId", c.content, c.page_number as "pageNumber",
               d.title as "documentTitle", d.file_type as "fileType",
               GREATEST(0, 1 - (c.embedding <=> $${vecParamIdx}::vector)) as "vectorScore",
               ts_rank_cd(to_tsvector('simple', coalesce(d.title, '') || ' ' || coalesce(c.content, '')), plainto_tsquery('simple', $${qParamIdx})) as "ftsRank"
        FROM document_chunks c
        JOIN documents d ON c.document_id::text = d.id::text
        WHERE ${whereClause}
        ORDER BY (
          GREATEST(0, 1 - (c.embedding <=> $${vecParamIdx}::vector)) * 0.45 +
          LEAST(1.0, ts_rank_cd(to_tsvector('simple', coalesce(d.title, '') || ' ' || coalesce(c.content, '')), plainto_tsquery('simple', $${qParamIdx})) * 2.5) * 0.55
        ) DESC
        LIMIT 16
      `;
    }

    const res = await query(sql, params);
    if (!res.rows || res.rows.length === 0) {
      return [];
    }

    const scoredCitations: ChunkCitation[] = res.rows.map((row: any) => {
      const rawVec = Math.min(1, Math.max(0, parseFloat(row.vectorScore || '0')));
      const ftsRank = Math.min(1, Math.max(0, parseFloat(row.ftsRank || '0') * 2.5));

      const lowerHaystack = `${row.documentTitle || ''} ${row.content || ''}`.toLowerCase();
      let keywordHits = 0;
      keywords.forEach((kw) => {
        if (lowerHaystack.includes(kw)) keywordHits += 1;
      });
      const keywordRatio = keywords.length > 0 ? keywordHits / keywords.length : 0;

      const combinedScore = isSummaryQuery
        ? 0.92
        : Number(Math.min(0.99, rawVec * 0.4 + Math.max(ftsRank, keywordRatio) * 0.6).toFixed(3));

      let sourceType: ChunkCitation['sourceType'] = 'document';
      const fileType = (row.fileType || '').toLowerCase();
      if (fileType.includes('image') || fileType.includes('png') || fileType.includes('jpg')) {
        sourceType = 'image';
      } else if (fileType.includes('audio') || fileType.includes('mp3') || fileType.includes('wav')) {
        sourceType = 'audio';
      } else if (fileType.includes('url') || fileType.includes('web')) {
        sourceType = 'url';
      }

      return {
        id: row.id,
        documentId: row.documentId,
        documentTitle: row.documentTitle,
        content: row.content,
        pageNumber: row.pageNumber || 1,
        similarityScore: combinedScore,
        hybridScore: combinedScore,
        sourceType,
      };
    });

    scoredCitations.sort((a, b) => (b.hybridScore || 0) - (a.hybridScore || 0));
    return scoredCitations.slice(0, limit);
  } catch (err) {
    console.warn('Hybrid search error:', err);
    return [];
  }
}
