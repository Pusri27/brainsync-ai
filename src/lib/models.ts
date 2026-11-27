export interface AIModelOption {
  id: string;
  name: string;
  provider: string;
  isFree: true;
  isPremium?: boolean;
  description: string;
  category: 'chat' | 'code';
}

export const DEFAULT_FREE_MODEL = 'openrouter/free';

// Verified active $0 OpenRouter free models (strictly zero-cost)
export const OPENROUTER_MODELS: AIModelOption[] = [
  {
    id: 'openrouter/free',
    name: 'Smart Router (Auto)',
    provider: 'Auto',
    isFree: true,
    isPremium: false,
    category: 'chat',
    description: 'Automatically selects the fastest available model for reliable answers',
  },
  {
    id: 'nvidia/nemotron-3.5-lightning:free',
    name: 'Nemotron 3.5 Lightning',
    provider: 'NVIDIA',
    isFree: true,
    isPremium: false,
    category: 'chat',
    description: 'Low-latency synthesis ideal for document Q&A and summaries',
  },
  {
    id: 'nvidia/nemotron-3.5-super-vl:free',
    name: 'Nemotron 3.5 Super',
    provider: 'NVIDIA',
    isFree: true,
    isPremium: false,
    category: 'chat',
    description: 'High-precision research synthesis with 1M context window',
  },
  {
    id: 'google/gemma-4-26b-a4b-it:free',
    name: 'Gemma 4 26B',
    provider: 'Google',
    isFree: true,
    isPremium: false,
    category: 'chat',
    description: 'Clear editorial writing and structured technical explanations',
  },
  {
    id: 'google/gemma-4-31b-it:free',
    name: 'Gemma 4 31B',
    provider: 'Google',
    isFree: true,
    isPremium: true,
    category: 'code',
    description: 'Deep long-context reasoning for code and complex documents',
  },
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    name: 'Nemotron 3 Ultra 550B',
    provider: 'NVIDIA',
    isFree: true,
    isPremium: true,
    category: 'code',
    description: 'Flagship 550B model for multi-document analysis and synthesis',
  },
];

export const FREE_FALLBACK_CHAIN: string[] = [
  'openrouter/free',
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
];

export function isAllowedFreeModel(modelId?: string | null): boolean {
  if (!modelId || typeof modelId !== 'string') return false;
  const trimmed = modelId.trim();
  return trimmed === 'openrouter/free' || trimmed.endsWith(':free');
}

export function resolveSafeFreeModel(requested?: string | null): string {
  if (isAllowedFreeModel(requested)) {
    return requested!.trim();
  }
  return DEFAULT_FREE_MODEL;
}
