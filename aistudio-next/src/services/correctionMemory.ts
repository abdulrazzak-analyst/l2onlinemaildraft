export interface Example { original: string; corrected: string }
export interface Memory { examples: Example[]; words: string[]; model: string; useModel: boolean }

const KEY = 'l2-correction-memory-v1';
const empty = (): Memory => ({ examples: [], words: [], model: 'qwen2.5:3b', useModel: false });

export function validateMemory(value: unknown): Memory {
  if (!value || typeof value !== 'object') throw new Error('Invalid learning file.');
  const v = value as Partial<Memory>;
  if (!Array.isArray(v.examples) || !Array.isArray(v.words)) throw new Error('Invalid learning file.');
  const examples = v.examples.filter((e): e is Example => !!e && typeof e.original === 'string' &&
    typeof e.corrected === 'string' && !!e.original.trim() && !!e.corrected.trim() &&
    e.original.length <= 3000 && e.corrected.length <= 3000).slice(0, 500)
    .map(e => ({ original: e.original.trim(), corrected: e.corrected.trim() }));
  const words = [...new Set(v.words.filter((w): w is string => typeof w === 'string' && /^[a-zA-Z'-]{2,40}$/.test(w.trim())).map(w => w.trim()))].slice(0, 1000);
  return { examples, words, model: typeof v.model === 'string' && /^[\w.:/-]{1,100}$/.test(v.model) ? v.model : empty().model,
    useModel: v.useModel === true };
}

export function readMemory(): Memory {
  try { const raw = localStorage.getItem(KEY); return raw ? validateMemory(JSON.parse(raw)) : empty(); }
  catch { return empty(); }
}
export function writeMemory(memory: Memory): void {
  localStorage.setItem(KEY, JSON.stringify(validateMemory(memory)));
  window.dispatchEvent(new Event('l2-memory-changed'));
}

