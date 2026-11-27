import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { generateBatchEmbeddings } from '@/lib/openrouter';
import { getAuthUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const user = getAuthUser(req);
    const { url, title: customTitle } = await req.json();

    if (!url || typeof url !== 'string' || !url.startsWith('http')) {
      return NextResponse.json({ error: 'Valid URL starting with http(s):// is required' }, { status: 400 });
    }

    const baseUrl = req.nextUrl.origin;
    const scrapeRes = await fetch(`${baseUrl}/api/scrape`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls: [url] }),
    });

    let pageTitle = customTitle || url;
    let pageContent = '';

    if (scrapeRes.ok) {
      const scrapeData = await scrapeRes.json();
      const page = (scrapeData.pages || [])[0];
      if (page && page.content) {
        pageTitle = customTitle || page.title || url;
        pageContent = page.content;
      }
    }

    if (!pageContent) {
      pageContent = `Captured web page from ${url}.`;
    }

    const sizeKb = `${Math.max(0.01, Buffer.byteLength(pageContent, 'utf8') / (1024 * 1024)).toFixed(2)} MB`;

    const docRes = await query(
      `INSERT INTO documents (title, file_path, file_type, file_size, status, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, created_at`,
      [pageTitle, url, 'Web Page', sizeKb, 'PROCESSING', user ? user.id : null]
    );

    const docId = docRes.rows[0].id;

    const chunkSize = 900;
    const chunks: string[] = [];
    for (let i = 0; i < pageContent.length && chunks.length < 40; i += chunkSize) {
      const slice = pageContent.substring(i, i + chunkSize).trim();
      if (slice.length > 10) chunks.push(slice);
    }
    if (chunks.length === 0) chunks.push(pageContent);

    const embeddings = await generateBatchEmbeddings(chunks);
    for (let i = 0; i < chunks.length; i++) {
      const vectorSqlString = `[${embeddings[i].join(',')}]`;
      await query(
        `INSERT INTO document_chunks (document_id, content, embedding, page_number, metadata)
         VALUES ($1, $2, $3::vector, $4, $5::jsonb)`,
        [docId, chunks[i], vectorSqlString, i + 1, JSON.stringify({ sourceUrl: url, chunkIndex: i })]
      );
    }

    const updatedRes = await query(
      `UPDATE documents
       SET status = 'READY', chunks_count = $1
       WHERE id = $2
       RETURNING id, title, file_path as "filePath", file_type as "fileType", file_size as "fileSize", status, chunks_count as "chunksCount", created_at as "createdAt"`,
      [chunks.length, docId]
    );

    return NextResponse.json({
      success: true,
      documentId: docId,
      title: pageTitle,
      url,
      chunkCount: chunks.length,
      document: updatedRes.rows[0],
    });
  } catch (error: any) {
    console.error('Error in URL ingestion route:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
