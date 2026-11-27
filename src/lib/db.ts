import { Pool } from 'pg';

const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;

if (!connectionString) {
  console.warn('Database connection string (POSTGRES_URL or DATABASE_URL) is not configured.');
}

const pool = new Pool({
  connectionString,
  ssl: connectionString ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 20000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 1000,
});

pool.on('error', (err: Error) => {
  console.warn('Database pool idle notice (non-fatal):', err.message);
});

export async function query(text: string, params?: any[]) {
  if (!connectionString) {
    throw new Error('Database connection string is not configured.');
  }

  const MAX_RETRIES = 4;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    let client;
    try {
      client = await pool.connect();
      const res = await client.query(text, params);
      return res;
    } catch (error: any) {
      const isRetryable =
        error?.code === 'ECONNRESET' ||
        error?.code === '57P01' ||
        error?.code === '08006' ||
        error?.code === '08003' ||
        error?.code === '08000' ||
        error?.message?.includes('ECONNRESET') ||
        error?.message?.includes('Connection terminated') ||
        error?.message?.includes('socket hang up') ||
        error?.message?.includes('connection timeout') ||
        error?.message?.includes('connection refused');

      if (isRetryable && attempt < MAX_RETRIES) {
        const delay = Math.min(attempt * 1500, 5000);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }

      console.error('SQL Query Error:', error.message || error);
      throw error;
    } finally {
      if (client) client.release();
    }
  }

  throw new Error('Database query failed after all retries.');
}

export default pool;
