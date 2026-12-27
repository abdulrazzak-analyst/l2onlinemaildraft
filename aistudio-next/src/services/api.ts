import { correctText, makeSubject, queryFragment } from './localCorrection';
import { readMemory } from './correctionMemory';

export interface AnalyzeResponse { subject: string; query: string; steps: string; notice?: string }
export interface SpellcheckResponse { texts: string[]; notice?: string }

export interface DesktopBridge {
  status(): Promise<{ available: boolean; models: string[] }>;
  generate(input: { model: string; mode: 'analyze' | 'correct'; texts: string[]; format?: number; wantSteps?: boolean }): Promise<unknown>;
}
declare global { interface Window { l2Desktop?: DesktopBridge } }

async function localModel(mode: 'analyze' | 'correct', texts: string[], format?: number, wantSteps?: boolean) {
  const memory = readMemory();
  if (!memory.useModel || !window.l2Desktop) return undefined;
  try {
    const result = await window.l2Desktop.generate({ model: memory.model, mode, texts, format, wantSteps });
    if (!result || typeof result !== 'object') throw new Error('Invalid model response');
    return result as Record<string, unknown>;
  } catch { return null; }
}

export async function analyzeQueryApi(payload: { query: string; format: number; wantSteps: boolean }): Promise<AnalyzeResponse> {
  const model = await localModel('analyze', [payload.query], payload.format, payload.wantSteps);
  if (model && typeof model.query === 'string' && typeof model.subject === 'string' && typeof model.steps === 'string') {
    return { query: queryFragment(model.query.slice(0, 7000)), subject: model.subject.slice(0, 200),
      steps: payload.wantSteps ? model.steps.slice(0, 3000) : '' };
  }
  const query = queryFragment(await correctText(payload.query));
  return { query, subject: makeSubject(query), steps: '',
    notice: model === null || model ? 'Local AI was unavailable. The built-in corrector was used.' : undefined };
}

export async function spellcheckApi(texts: string[]): Promise<SpellcheckResponse> {
  const model = await localModel('correct', texts);
  if (model && Array.isArray(model.texts) && model.texts.length === texts.length && model.texts.every(t => typeof t === 'string')) {
    return { texts: model.texts as string[] };
  }
  const corrected = await Promise.all(texts.map(async text => {
    if (!text.trim()) return text;
    const leading = text.match(/^\s*/)?.[0] || '';
    const trailing = text.match(/\s*$/)?.[0] || '';
    return leading + await correctText(text, texts.length === 1) + trailing;
  }));
  return { texts: corrected, notice: model === null || model ? 'Local AI was unavailable. The built-in corrector was used.' : undefined };
}
