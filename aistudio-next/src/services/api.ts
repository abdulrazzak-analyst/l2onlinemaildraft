const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface AnalyzeResponse {
  subject: string;
  query: string;
  steps: string;
}

export interface SpellcheckResponse {
  texts: string[];
}

async function postJson<T>(
  path: string,
  body: unknown,
  timeoutMs = 30_000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`API ${response.status}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function analyzeQueryApi(payload: {
  query: string;
  format: number;
  wantSteps: boolean;
}): Promise<AnalyzeResponse> {
  const result = await postJson<AnalyzeResponse>('/api/analyze', payload);
  if (
    !result ||
    typeof result.query !== 'string' ||
    typeof result.subject !== 'string' ||
    typeof result.steps !== 'string'
  ) {
    throw new Error('Invalid AI response');
  }
  return result;
}

export async function spellcheckApi(texts: string[]): Promise<SpellcheckResponse> {
  const result = await postJson<SpellcheckResponse>('/api/spellcheck', { texts });
  if (
    !result ||
    !Array.isArray(result.texts) ||
    result.texts.length !== texts.length ||
    result.texts.some((t) => typeof t !== 'string')
  ) {
    throw new Error('Invalid spellcheck response');
  }
  return result;
}
