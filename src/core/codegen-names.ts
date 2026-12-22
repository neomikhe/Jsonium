const SEPARATORS = /[^\p{L}\p{Nd}]+/u;
const HUMPS = /(\p{Ll}|\p{Nd})(?=\p{Lu})|(\p{Lu})(?=\p{Lu}\p{Ll})/gu;
const LEADING_CAPITALS = /^\p{Lu}+(?=\p{Lu}\p{Ll}|$)|^\p{Lu}/u;
const STARTS_WITH_DIGIT = /^\p{Nd}/u;
const UNPRINTABLE = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;
const HEX_RADIX = 16;
const HEX_DIGITS = 4;
const FALLBACK_NAME = 'field';

export function pascalCase(key: string, digitPrefix = '_'): string {
  return guardStart(wordsOf(key).map(capitalize).join(''), digitPrefix);
}

export function camelCase(key: string): string {
  const [first = FALLBACK_NAME, ...rest] = wordsOf(key);
  const head = first.replace(LEADING_CAPITALS, (capitals) => capitals.toLowerCase());
  return guardStart([head, ...rest.map(capitalize)].join(''), '_');
}

export function snakeCase(key: string): string {
  const parts = wordsOf(key).map((word) => word.replace(HUMPS, '$1$2_'));
  return guardStart(parts.join('_').toLowerCase(), '_');
}

export function uniqueName(preferred: string, taken: Set<string>): string {
  let name = preferred;
  for (let suffix = 2; taken.has(name); suffix += 1) name = `${preferred}${suffix.toString()}`;
  taken.add(name);
  return name;
}

export function quoted(text: string, unicodeEscape: (hex: string) => string): string {
  const escaped = text
    .replace(/["\\]/g, '\\$&')
    .replace(UNPRINTABLE, (char) =>
      unicodeEscape(char.charCodeAt(0).toString(HEX_RADIX).padStart(HEX_DIGITS, '0')),
    );
  return `"${escaped}"`;
}

function wordsOf(key: string): string[] {
  const words = key
    .normalize('NFC')
    .split(SEPARATORS)
    .filter((word) => word !== '');
  return words.length === 0 ? [FALLBACK_NAME] : words;
}

function guardStart(name: string, digitPrefix: string): string {
  return STARTS_WITH_DIGIT.test(name) ? `${digitPrefix}${name}` : name;
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
