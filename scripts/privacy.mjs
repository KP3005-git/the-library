// Patterns that must never appear in the public catalog.
// Apply/When/Who lines and reflections are allowed; queue-reason notes,
// staff process notes, store paths, and Spotify account hours are not.

export const BLOCKED_PATTERNS = [
  { id: 'store-path', regex: /\/cursor\/stores\//i },
  { id: 'recap-sent', regex: /Recap sent/i },
  { id: 'asked-again', regex: /asked again/i },
  { id: 'talking-with-women', regex: /talking with women/i },
  { id: 'dating-communication', regex: /dating communication/i },
  { id: 'first-dates', regex: /first dates/i },
  { id: 'hours-used', regex: /\d+\s*\/\s*\d+\s*h\s+used/i },
  { id: 'plan-renews', regex: /Plan renews/i },
  { id: 'hours-reset', regex: /hours reset/i },
  { id: 'hour-limit', regex: /hour limit/i },
  { id: 'billing-date', regex: /billing date/i },
  { id: 'kaelens-request', regex: /at Kaelen's request/i },
];

const STRIP_RULES = [
  /Recap sent[^\n.]*/gi,
  /\(asked again[^)]*\)/gi,
  /\(asked [A-Z][a-z]{2} \d{1,2}[^)]*\)/gi,
  /asked again[^\n.]*/gi,
  /especially talking with women and first dates;?\s*/gi,
  /talking with women\s*\/\s*dating communication/gi,
  /talking with women[^);.]*/gi,
  /dating communication/gi,
  /and first dates/gi,
  /first dates/gi,
  /at Kaelen's request,?\s*/gi,
  /\/cursor\/stores\/[^\s)]*/g,
  /hours reset[^\n.]*/gi,
  /hit Spotify audiobook hour limit[^\n.]*/gi,
  /\d+\s*\/\s*\d+\s*h used[^\n.]*/gi,
  /Plan renews[^\n.]*/gi,
  /billing date[^\n.]*/gi,
  /\([^)]*availability and length[^)]*\)/gi,
  /Spotify hours were due to reset(?:\s+[A-Z][a-z]{2}\s+\d{1,2})?/gi,
  /Your Spotify hours are used up until the \d+(?:st|nd|rd|th)?/gi,
  /Spotify hours(?: are)? used up until the \d+(?:st|nd|rd|th)?/gi,
  /Your Spotify audiobook hours should be back today,?\s*(?:and\s*)?/gi,
  /Spotify audiobook hours ran out mid-listen;?\s*/gi,
  /(?:Conversation then )?moved to Spotify hour limits;?\s*/gi,
  /My audio book limit hit while listening\.?\s*/gi,
  /until your hours come back(?: on the \d+(?:st|nd|rd|th)?)?/gi,
  /that your hours are back/gi,
  /once hours were back/gi,
  /your hours are back/gi,
  /listening paused for hours/gi,
];

export function findBlocked(text) {
  if (text == null) return [];
  const value = String(text);
  return BLOCKED_PATTERNS.filter((pattern) => pattern.regex.test(value)).map((pattern) => pattern.id);
}

export function findBlockedIn(value, path = 'root') {
  const hits = [];
  if (value == null) return hits;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    for (const id of findBlocked(value)) hits.push({ path, id, sample: String(value).slice(0, 160) });
    return hits;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => hits.push(...findBlockedIn(item, `${path}[${index}]`)));
    return hits;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      hits.push(...findBlockedIn(item, `${path}.${key}`));
    }
  }
  return hits;
}

export function assertPublicSafe(catalog) {
  const hits = findBlockedIn(catalog, 'catalog');
  if (hits.length) {
    const details = hits.map((hit) => `  ${hit.path}: ${hit.id} (${hit.sample})`).join('\n');
    const error = new Error(`Public catalog contains blocked patterns:\n${details}`);
    error.hits = hits;
    throw error;
  }
}

function tidy(text) {
  return text
    .replace(/\(\s*;\s*/g, '(')
    .replace(/\s*;\s*\)/g, ')')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,/g, ',')
    .replace(/;\s*;/g, ';')
    .replace(/\s+\./g, '.')
    .replace(/[;,:]+$/g, '')
    .replace(/\s+[—–]\s*([,;.)])/g, '$1')
    .replace(/\s+[—–]\s*$/gm, '')
    .replace(/\bYour\s+,/g, '')
    .replace(/^,\s+/gm, '')
    .replace(/\(\s*[—–;,]\s*/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/;\s*\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\.\s*,\s*/g, '. ')
    .replace(/\s+\./g, '.')
    .replace(/,\s*,/g, ',')
    .replace(/^,\s+/gm, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function sanitizeText(text) {
  if (text == null) return text;
  let result = String(text).replace(
    /^swapped (.+?) for [^.]+\. \1 returned to the top of the queue\.?$/i,
    '$1 returned to the top of the queue.',
  );
  for (const rule of STRIP_RULES) {
    result = result.replace(rule, '');
  }
  return tidy(result);
}

export function sanitizeValue(value) {
  if (value == null) return value;
  if (typeof value === 'string') return sanitizeText(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) out[key] = sanitizeValue(item);
    return out;
  }
  return value;
}
