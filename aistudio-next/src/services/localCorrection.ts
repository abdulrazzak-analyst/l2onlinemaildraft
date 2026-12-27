import { readMemory } from './correctionMemory';
import { bundledExamples, bundledWords } from '../data/l2Corrections';

const replacements: Record<string, string> = {
  taht: 'that', teh: 'the', thier: 'their', recieve: 'receive', recieved: 'received',
  seperate: 'separate', occured: 'occurred', occureds: 'occurs', sucess: 'success',
  succesful: 'successful', succesfully: 'successfully', availble: 'available',
  custmer: 'customer', cutomer: 'customer', querry: 'query', querie: 'query',
  correcion: 'correction', grammer: 'grammar', speeling: 'spelling',
  wrogn: 'wrong', becuase: 'because', im: "I'm", dont: "don't", didnt: "didn't",
  cant: "can't", isnt: "isn't", wasnt: "wasn't", havent: "haven't",
  pls: 'please', plz: 'please', ur: 'your', u: 'you', bcoz: 'because',
  vocher: 'voucher', shre: 'share', chek: 'check', wich: 'which', godwon: 'godown'
};
const protectedWords = ['Tally', 'TallyPrime', 'GST', 'GSTIN', 'GSTR', 'TDS', 'Tara', 'L2', 'eWay', 'eInvoice'];
let dictionary: Promise<ReturnType<typeof import('./localDictionary')['createDictionary']>> | undefined;
let dictionaryWords = '';

function preserveCase(original: string, replacement: string) {
  if (original === original.toUpperCase() && original.length > 1) return replacement.toUpperCase();
  if (/^[A-Z]/.test(original)) return replacement[0].toUpperCase() + replacement.slice(1);
  return replacement;
}
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j-1]+1, row[j]+1, row[j-1]+(a[i-1] === b[j-1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function escapeRegex(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function exampleKey(text: string): string {
  return text.trim().toLowerCase().replace(/[.!?]+$/, '').trim();
}
const bundledLookup = new Map(bundledExamples.map(e => [exampleKey(e.original), e.corrected]));
function bundledMatch(text: string): string | undefined {
  const corrected = bundledLookup.get(exampleKey(text));
  if (!corrected) return undefined;
  const ending = text.trim().match(/[.!?]+$/)?.[0];
  return ending && !/[.!?]$/.test(corrected) ? corrected + ending : corrected;
}
function grammar(text: string): string {
  return text
    .replace(/\b(i)\[A-Za-z]+(?:['’][A-Za-z]+)?(?:-[A-Za-z]+(?:['’][A-Za-z]+)?)*(?![A-Za-z0-9_])/g, 'I')
    .replace(/\b(i|we|you|they) (is|am|are) having (an? |the )?(issue|problem)/gi, (_m, who, _be, article, noun) => `${who} ${who.toLowerCase() === 'i' ? 'am' : 'are'} experiencing ${article || ''}${noun}`)
    .replace(/\b(he|she|it) (are|am)\b/gi, '$1 is')
    .replace(/\b(we|you|they) (is|am)\b/gi, '$1 are')
    .replace(/\bI (is|are)\b/g, 'I am')
    .replace(/\bI (?:am not|not) have\b/gi, 'I do not have')
    .replace(/\b(we|you|they) (?:are not|not) have\b/gi, '$1 do not have')
    .replace(/\b(he|she|it) (?:is not|not) have\b/gi, '$1 does not have')
    .replace(/\bcan you (?:please )?kindly\b/gi, 'could you please')
    .replace(/\bneed to be (?:correct|fix)\b/gi, 'need to be corrected')
    .replace(/\b(he|she|it) (have)\b/gi, '$1 has')
    .replace(/\b(he|she|it) (do)\b/gi, '$1 does')
    .replace(/\b(he|she|it) does not (has|works|goes)\b/gi, (_m, who, verb) => `${who} does not ${({has:'have',works:'work',goes:'go'} as Record<string,string>)[verb.toLowerCase()]}`)
    .replace(/\bdiscuss about\b/gi, 'discuss')
    .replace(/\brevert back\b/gi, 'reply')
    .replace(/\bkindly do the needful\b/gi, 'please take the necessary action')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\b(the|a|an) \1\b/gi, '$1')
    .replace(/(^|[.!?]\s+|\n)([a-z])/g, (_m, prefix, letter) => prefix + letter.toUpperCase());
}

export async function correctText(input: string, sentenceEnd = false): Promise<string> {
  const memory = readMemory();
  let text = input.trim();
  const savedExact = memory.examples.find(e => text.toLowerCase() === e.original.toLowerCase());
  if (savedExact) return savedExact.corrected;
  const bundledExact = bundledMatch(text);
  if (bundledExact) return sentenceEnd && /[A-Za-z]$/.test(bundledExact) && /\s/.test(bundledExact) ? bundledExact + '.' : bundledExact;
  for (const e of [...memory.examples].sort((a,b) => b.original.length-a.original.length)) {
    if (text.toLowerCase() === e.original.toLowerCase()) return e.corrected;
    if (e.original.length >= 3) text = text.replace(new RegExp('(?<![\\p{L}\\p{N}])' + escapeRegex(e.original) + '(?![\\p{L}\\p{N}])', 'giu'), () => e.corrected);
  }
  text = text.replace(/[^.!?\n]+(?:[.!?]+(?=\s|$)|(?=\n|$))/g, segment => {
    const parts = segment.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!parts) return segment;
    const corrected = bundledMatch(parts[2]);
    return corrected ? parts[1] + corrected + parts[3] : segment;
  });
  let spell: Awaited<NonNullable<typeof dictionary>> | undefined;
  try {
    const wordsKey = JSON.stringify(memory.words);
    if (!dictionary || wordsKey !== dictionaryWords) {
      dictionaryWords = wordsKey;
      dictionary = import('./localDictionary').then(m => m.createDictionary([...protectedWords, ...bundledWords, ...memory.words]));
    }
    spell = await dictionary;
  } catch { /* The built-in corrections still work if the dictionary cannot load. */ }
  let suggestions = 0;
  const protectedText: string[] = [];
  text = text.replace(/https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?<![A-Za-z0-9_])[A-Za-z]+(?:['’][A-Za-z]+)?(?:-[A-Za-z]+(?:['’][A-Za-z]+)?)*(?![A-Za-z0-9_])/g, (word) => {
    if (/^https?:|@/i.test(word)) {
      protectedText.push(word);
      return '\uE000' + (protectedText.length - 1) + '\uE001';
    }
    const lower = word.toLowerCase();
    if (Object.hasOwn(replacements, lower)) return preserveCase(word, replacements[lower]);
    const canonical = spell?.technicalName(word);
    if (canonical) return canonical;
    const mixedCase = /[a-z][A-Z]/.test(word);
    const titleCase = /^[A-Z][a-z]+$/.test(word);
    if (!spell || word.length < 4 || word.length > 24 || !/^[A-Za-z]+$/.test(word) ||
      (/[A-Z]/.test(word) && !mixedCase && !titleCase) || spell.correct(word) || suggestions >= 20) return word;
    suggestions++;
    const candidate = spell.suggest(word)[0];
    if (!candidate || !/^[A-Za-z]+$/.test(candidate)) return word;
    const technical = spell.technicalName(candidate);
    if (mixedCase && !technical) return word;
    const maxDistance = titleCase ? 1 : word.length >= 7 ? 2 : 1;
    if (distance(lower, candidate.toLowerCase()) > maxDistance) return word;
    if (technical) return technical;
    return candidate === candidate.toLowerCase() ? preserveCase(word, candidate) : word;
  });
  text = grammar(text).replace(/\uE000(\d+)\uE001/g, (_m, index) => protectedText[Number(index)] || '');
  if (sentenceEnd && /[A-Za-z]$/.test(text) && /\s/.test(text)) text += '.';
  return text;
}

export function queryFragment(text: string): string {
  return text
    .replace(/^(?:dear|hi|hello)\b[^\n]*\n+/i, '')
    .replace(/\n(?:regards|best regards|thanks and regards|thank you)[\s\S]*$/i, '')
    .replace(/^(?:the )?customer (?:is facing|reported|reports) (?:an? )?(?:issue|problem) (?:with|regarding)\s+/i, 'the issue with ')
    .replace(/^(?:i am|we are) (?:facing|experiencing) (?:an? )?(?:issue|problem) (?:with|regarding)\s+/i, 'the issue with ')
    .replace(/^regarding\s+/i, '')
    .replace(/[.!?]+$/, '').trim();
}

export function makeSubject(text: string): string {
  const words = text.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return 'Customer query follow-up';
  const subject = words.join(' ');
  return 'Follow-up: ' + subject[0].toUpperCase() + subject.slice(1);
}
