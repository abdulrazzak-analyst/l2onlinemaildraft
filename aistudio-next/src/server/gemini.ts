import { GoogleGenAI } from '@google/genai';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const AI_TIMEOUT_MS = 14_000;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('AI_NOT_CONFIGURED');
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

const ANALYZE_PROMPT = `You help an L2 support executive for TallyPrime (India: GST, TDS, accounting) write a customer email. The text below is what the executive pasted into the query box. It may be a whole email, a chat, several lines, greetings, signatures, repeated or unrelated text. It may also contain a solution, answer, steps or instructions written by the executive.

1. Read everything and work out the single main problem the customer needs help with. If there are several different problems, combine them briefly into one sentence.
2. Treat only the customer's problem as the query. Leave out any solution, steps, workaround, advice or reply text completely, and never copy or rephrase it into any field.
3. Write the query as ONE clear, correct, professional sentence fragment that completes "regarding ___". Do NOT start with the word "regarding". Correct spelling, grammar and wording. Keep product names, version numbers and numbers exactly as given. No quotation marks and no full stop.
4. Write a short subject line for the email.
5. Steps: if solution steps were requested, write at most 7 numbered TallyPrime steps, each on its own line separated by a newline (\\n), and only steps you are confident about. If unsure, return an empty string. If the query assumes something incorrect (for example an "annual GSTR-1 return", when the annual return is GSTR-9), add one short polite line saying so. If solution steps were not requested, return an empty string.
6. Do not invent names, dates or ticket numbers.

Return only JSON with string keys: subject, query, steps.`;

const SPELL_SYSTEM = `You correct spelling, grammar and punctuation only. Preserve the original meaning and wording as much as possible. Keep names, product names, versions, phone numbers, quotation marks, URLs and all numbers exactly unchanged. Do not add facts or rewrite for style. Return JSON with a "texts" array of strings, containing the exact same number of items and in the exact same order as the input array.`;

export interface AnalyzeResult {
  subject: string;
  query: string;
  steps: string;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'AI_NOT_CONFIGURED' || msg.includes('400') || msg.includes('403')) {
      throw err;
    }
    await new Promise((r) => setTimeout(r, 300));
    return await fn();
  }
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) {
    throw new Error('INVALID_AI_JSON');
  }
  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_AI_SCHEMA');
  }
  return parsed as Record<string, unknown>;
}

function sanitizeQueryFragment(raw: string): string {
  return raw
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/^regarding\s+/i, '')
    .replace(/\.+$/, '')
    .trim();
}

export async function analyzeCustomerQuery(
  query: string,
  format: number,
  wantSteps: boolean
): Promise<AnalyzeResult> {
  const ai = getGeminiClient();

  return await withRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        system_instruction: ANALYZE_PROMPT,
        input: `Format: ${format}\nSolution steps requested: ${wantSteps ? 'yes' : 'no'}\n\nCustomer text:\n${query.trim()}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              subject: {
                type: 'string',
                description: 'Short professional email subject line.',
              },
              query: {
                type: 'string',
                description:
                  'One clear professional sentence fragment completing "regarding ___", with no quotation marks and no trailing full stop.',
              },
              steps: {
                type: 'string',
                description:
                  'At most 7 numbered TallyPrime steps separated by newlines if solution steps were requested, otherwise an empty string.',
              },
            },
            required: ['subject', 'query', 'steps'],
          },
        },
        store: false,
      }),
      AI_TIMEOUT_MS
    );

    const outputText = interaction.output_text;
    if (!outputText) {
      throw new Error('EMPTY_AI_RESPONSE');
    }

    const parsed = extractJsonObject(outputText);
    if (
      typeof parsed.subject !== 'string' ||
      typeof parsed.query !== 'string' ||
      typeof parsed.steps !== 'string'
    ) {
      throw new Error('INVALID_AI_SCHEMA');
    }

    const result: AnalyzeResult = {
      subject: parsed.subject.trim(),
      query: sanitizeQueryFragment(parsed.query),
      steps: wantSteps ? parsed.steps.trim() : '',
    };

    if (!result.subject || !result.query) {
      throw new Error('AI_RESPONSE_FAILED_VALIDATION');
    }

    if (result.steps.split('\n').filter((line) => line.trim()).length > 8) {
      result.steps = '';
    }

    return result;
  });
}

export async function spellcheckTexts(texts: string[]): Promise<string[]> {
  if (texts.length === 0) {
    return [];
  }

  const ai = getGeminiClient();

  return await withRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        system_instruction: SPELL_SYSTEM,
        input: JSON.stringify(texts),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              texts: {
                type: 'array',
                items: { type: 'string' },
                description:
                  'Corrected strings in the exact same order and count as the input array.',
              },
            },
            required: ['texts'],
          },
        },
        store: false,
      }),
      AI_TIMEOUT_MS
    );

    const outputText = interaction.output_text;
    if (!outputText) {
      throw new Error('EMPTY_AI_RESPONSE');
    }

    const parsed = extractJsonObject(outputText);
    const corrected = parsed.texts;
    if (
      !Array.isArray(corrected) ||
      corrected.length !== texts.length ||
      corrected.some((t) => typeof t !== 'string')
    ) {
      throw new Error('INVALID_SPELLCHECK_SCHEMA');
    }

    return corrected.map((item, idx) => {
      const orig = texts[idx];
      if (!orig.trim()) {
        return orig;
      }
      const lead = orig.match(/^\s*/)?.[0] ?? '';
      const trail = orig.match(/\s*$/)?.[0] ?? '';
      return `${lead}${(item as string).trim()}${trail}`;
    });
  });
}
