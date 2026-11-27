import {
  DEFAULT_FREE_MODEL,
  FREE_FALLBACK_CHAIN,
  isAllowedFreeModel,
  resolveSafeFreeModel,
} from './models';

const EMBEDDING_DIM = 1536;

function fnv1aHash(str: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * 100% zero-cost ($0) deterministic 1536-dimensional L2-normalized semantic feature vector.
 * Uses signed feature hashing over normalized word unigrams, word bigrams, and character
 * trigrams so pgvector cosine distance captures both exact terms and morphological stems
 * without ever calling paid embedding APIs.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const vector = new Float64Array(EMBEDDING_DIM);
  const normalized = (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    vector[0] = 1;
    return Array.from(vector);
  }

  const tokens = normalized.split(' ').filter((t) => t.length >= 2).slice(0, 600);

  const addFeature = (feature: string, weight: number) => {
    const h1 = fnv1aHash(feature, 2166136261);
    const h2 = fnv1aHash(feature, 16777619);
    const idx = h1 % EMBEDDING_DIM;
    const sign = (h2 & 1) === 0 ? 1 : -1;
    vector[idx] += sign * weight;
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    addFeature(`w:${tok}`, 2.0);

    // Bigrams capture phrases like "token bucket" or "redis failover"
    if (i + 1 < tokens.length) {
      addFeature(`b:${tok}_${tokens[i + 1]}`, 2.4);
    }

    // Character trigrams capture stems & partial matches
    if (tok.length >= 4) {
      const padded = `^${tok}$`;
      for (let j = 0; j <= padded.length - 3; j++) {
        addFeature(`c:${padded.slice(j, j + 3)}`, 0.45);
      }
    }
  }

  // L2 normalize for accurate cosine similarity in pgvector
  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    normSq += vector[i] * vector[i];
  }
  const norm = Math.sqrt(normSq) || 1;
  const result = new Array<number>(EMBEDDING_DIM);
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    result[i] = Number((vector[i] / norm).toFixed(6));
  }
  return result;
}

export async function generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
  if (!texts || texts.length === 0) return [];
  return Promise.all(texts.map((t) => generateEmbedding(t)));
}

function cleanCompletionText(raw: string): string {
  return (raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .replace(/<\|end\|>[\s\S]*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface CompletionOptions {
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

/**
 * Strictly $0 free-only OpenRouter chat completion with automatic free-model fallback.
 * Refuses any paid model ID and automatically disables hidden reasoning traces on
 * Nemotron / free-router models so answers stay fast and complete.
 */
export async function getOpenRouterCompletion(
  messages: Array<{ role: string; content: string }>,
  requestedModel: string = DEFAULT_FREE_MODEL,
  options: CompletionOptions = {}
): Promise<{ content: string; modelUsed: string }> {
  const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const primaryModel = resolveSafeFreeModel(requestedModel);

  if (!apiKey || apiKey === 'your_openrouter_api_key_here') {
    return { content: '', modelUsed: primaryModel };
  }

  const candidateModels = Array.from(
    new Set([primaryModel, ...FREE_FALLBACK_CHAIN].filter((m) => isAllowedFreeModel(m)))
  );

  const maxTokens = options.maxTokens ?? 1200;
  const temperature = options.temperature ?? 0.35;
  const timeoutMs = options.timeoutMs ?? 15000;

  for (const modelId of candidateModels) {
    try {
      const payload: Record<string, any> = {
        model: modelId,
        messages,
        max_tokens: maxTokens,
        temperature,
      };

      // Prevent reasoning-heavy free models from burning latency/token budget on hidden thoughts
      if (modelId === 'openrouter/free' || modelId.includes('nemotron')) {
        payload.reasoning = { effort: 'none' };
      }

      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://brainsync.pusriananda.site',
          'X-Title': 'BrainSync',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        console.warn(`OpenRouter free model ${modelId} returned HTTP ${res.status}, trying fallback...`);
        continue;
      }

      const data = await res.json();
      const rawContent = data?.choices?.[0]?.message?.content;
      const cleaned = cleanCompletionText(typeof rawContent === 'string' ? rawContent : '');
      if (cleaned) {
        return {
          content: cleaned,
          modelUsed: data?.model || modelId,
        };
      }
    } catch (err) {
      console.warn(`OpenRouter free model ${modelId} failed, trying next fallback:`, err);
    }
  }

  return { content: '', modelUsed: primaryModel };
}
