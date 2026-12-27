import nspell from 'nspell';
import aff from '@english-dictionary/index.aff?raw';
import dic from '@english-dictionary/index.dic?raw';

export function createDictionary(words: string[]) {
  const spell = nspell(aff, dic);
  for (const word of words) spell.add(word);
  return spell;
}

