import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = getAuthUser(req);
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const guestIdsParam = (req.nextUrl.searchParams.get('guestIds') || '').trim();
    const guestIds = guestIdsParam
      ? guestIdsParam.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    if (!q) {
      return NextResponse.json({ matches: [] });
    }

    const params: any[] = [];
    let idx = 1;
    const where: string[] = [];

    if (user) {
      where.push(`d.user_id = $${idx++}`);
      params.push(user.id);
    } else {
      where.push(`(d.user_id IS NULL OR d.user_id = '')`);
      if (guestIds.length > 0) {
        where.push(`d.id::text = ANY($${idx++}::text[])`);
        params.push(guestIds);
      } else {
        return NextResponse.json({ matches: [] });
      }
    }

    const likeParam = idx++;
    params.push(`%${q}%`);
    const tsParam = idx++;
    params.push(q);

    const sql = `
      SELECT DISTINCT ON (d.id)
        d.id as "documentId",
        d.title as "documentTitle",
        c.content as "snippet",
        c.page_number as "pageNumber",
        GREATEST(
          ts_rank_cd(to_tsvector('simple', coalesce(d.title, '') || ' ' || coalesce(c.content, '')), plainto_tsquery('simple', $${tsParam})),
          CASE WHEN c.content ILIKE $${likeParam} OR d.title ILIKE $${likeParam} THEN 0.5 ELSE 0 END
        ) as "rank"
      FROM documents d
      LEFT JOIN document_chunks c ON c.document_id::text = d.id::text
      WHERE ${where.join(' AND ')}
        AND (
          d.title ILIKE $${likeParam}
          OR c.content ILIKE $${likeParam}
          OR to_tsvector('simple', coalesce(d.title, '') || ' ' || coalesce(c.content, '')) @@ plainto_tsquery('simple', $${tsParam})
        )
      ORDER BY d.id, "rank" DESC
      LIMIT 30
    `;

    const res = await query(sql, params);
    const matches = res.rows.map((row: any) => {
      const raw = (row.snippet || '').replace(/^\[Document:[^\]]+\]\n?/, '').trim();
      const lower = raw.toLowerCase();
      const pos = lower.indexOf(q.toLowerCase());
      let excerpt = raw.slice(0, 160);
      if (pos >= 0) {
        const start = Math.max(0, pos - 50);
        excerpt = (start > 0 ? '...' : '') + raw.slice(start, start + 170) + (start + 170 < raw.length ? '...' : '');
      } else if (raw.length > 160) {
        excerpt = raw.slice(0, 160) + '...';
      }
      return {
        documentId: row.documentId,
        documentTitle: row.documentTitle,
        pageNumber: row.pageNumber || 1,
        excerpt,
      };
    });

    return NextResponse.json({ matches });
  } catch (error: any) {
    console.error('Document content search error:', error);
    return NextResponse.json({ matches: [], error: error.message }, { status: 500 });
  }
}
