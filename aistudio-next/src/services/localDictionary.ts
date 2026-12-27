import nspell from 'nspell';
import aff from '@english-dictionary/index.aff?raw';
import dic from '@english-dictionary/index.dic?raw';
import extraRaw from '../data/l2_words_40000.json?raw';

const data: unknown = JSON.parse(extraRaw);
const suppliedWords: string[] = typeof data === 'object' && data !== null && 'words' in data && Array.isArray(data.words)
  ? data.words.filter((word): word is string => typeof word === 'string')
  : [];

const preferredNames = new Map([
  'TallyPrime', 'TallyDrive', 'TallyVault', 'TallyShop', 'GSTIN', 'GSTR', 'GST',
  'TDS', 'TDL', 'TSS', 'CGST', 'SGST', 'IGST', 'IRN', 'HSN', 'e-Invoice', 'e-Way'
].map(word => [word.toLowerCase(), word]));

export function createDictionary(words: string[]) {
  const spell = nspell(aff, dic);
  // Keep the supplied spelling entries available to the same suggestion engine.
  for (const raw of [...suppliedWords, ...words]) {
    const word = raw.trim();
    if (word.length > 40 || !/^[A-Za-z]+(?:[-'’][A-Za-z]+)*$/.test(word)) continue;
    const lower = word.toLowerCase();
    if (!spell.correct(word)) spell.add(word);
    if (!spell.correct(lower)) spell.add(lower);
  }
  return {
    correct: (word: string) => spell.correct(word),
    suggest: (word: string) => spell.suggest(word),
    technicalName: (word: string) => preferredNames.get(word.toLowerCase())
  };
}
