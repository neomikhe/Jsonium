import type { JsonSchema } from './infer-schema';

const WORDS = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta'];
const NAMES = ['Ada', 'Linus', 'Grace', 'Alan', 'Barbara', 'Dennis', 'Margaret', 'Ken'];
const CITIES = ['Madrid', 'Lisboa', 'Oporto', 'Vigo', 'Sevilla', 'Bilbao'];
const MAX_INT = 1000;
const CENT = 0.01;
const SAFE_DIGITS = 12;
const MOCK_YEAR = 2026;
const MONTHS = 12;
const HEX_RADIX = 16;
const UUID_SHAPE = 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx';
const DATE_LENGTH = 10;

export type Random = () => number;

type TextMaker = (random: Random) => string;

const isoDate: TextMaker = (random) =>
  new Date(Date.UTC(MOCK_YEAR, digits(random) % MONTHS, 1)).toISOString();
const email: TextMaker = (random) => `user${digits(random).toString()}@example.invalid`;
const url: TextMaker = (random) => `https://example.invalid/${digits(random).toString()}`;

const FORMATS: ReadonlyMap<unknown, TextMaker> = new Map([
  ['email', email],
  ['uri', url],
  ['date-time', isoDate],
  ['date', (random) => isoDate(random).slice(0, DATE_LENGTH)],
  ['time', (random) => isoDate(random).slice(DATE_LENGTH + 1)],
  ['hostname', () => 'example.invalid'],
  ['ipv4', () => '192.0.2.1'],
  ['ipv6', () => '2001:db8::1'],
  ['uuid', uuid],
]);

const KEY_HINTS: readonly { matches: RegExp; make: TextMaker }[] = [
  { matches: /mail/i, make: email },
  { matches: /name|nombre/i, make: (random) => pick(NAMES, random) },
  { matches: /city|ciudad/i, make: (random) => pick(CITIES, random) },
  { matches: /url|link/i, make: url },
  { matches: /date|fecha|at$/i, make: isoDate },
  { matches: /id/i, make: (random) => `id-${digits(random).toString()}` },
];

export function mockString(schema: JsonSchema, key: string, random: Random): string {
  const byKey = KEY_HINTS.find((hint) => hint.matches.test(key))?.make;
  const make = FORMATS.get(schema['format']) ?? byKey ?? someWords;
  const text = make(random);
  const min = numberIn(schema, 'minLength') ?? 0;
  const max = numberIn(schema, 'maxLength') ?? Math.max(text.length, min);
  return text.slice(0, max).padEnd(min, 'x');
}

export function mockNumber(schema: JsonSchema, key: string, random: Random): number {
  const step = stepFor(schema, key);
  const { min, max } = rangeOf(schema);
  const lowest = Math.ceil(min / step) + (min === schema['exclusiveMinimum'] ? 1 : 0);
  const highest = Math.floor(max / step) - (max === schema['exclusiveMaximum'] ? 1 : 0);
  if (lowest > highest) return (min + max) / 2;
  const chosen = lowest + Math.floor(random() * (highest - lowest + 1));
  return Number((chosen * step).toPrecision(SAFE_DIGITS));
}

export function pick<T>(values: readonly T[], random: Random): T {
  return values[Math.floor(random() * values.length)] as T;
}

export function numberIn(schema: JsonSchema, keyword: string): number | null {
  const value = schema[keyword];
  return typeof value === 'number' ? value : null;
}

function rangeOf(schema: JsonSchema): { min: number; max: number } {
  const min = numberIn(schema, 'exclusiveMinimum') ?? numberIn(schema, 'minimum');
  const max = numberIn(schema, 'exclusiveMaximum') ?? numberIn(schema, 'maximum');
  if (max === null) return { min: min ?? 0, max: (min ?? 0) + MAX_INT };
  return { min: min ?? (max > 0 ? 0 : max - MAX_INT), max };
}

function stepFor(schema: JsonSchema, key: string): number {
  const multiple = numberIn(schema, 'multipleOf');
  if (multiple !== null && multiple > 0) return multiple;
  const isMoney = /price|precio|amount/i.test(key);
  return isMoney && schema['type'] !== 'integer' ? CENT : 1;
}

function someWords(random: Random): string {
  return `${pick(WORDS, random)} ${digits(random).toString()}`;
}

function uuid(random: Random): string {
  return UUID_SHAPE.replaceAll('x', () => Math.floor(random() * HEX_RADIX).toString(HEX_RADIX));
}

function digits(random: Random): number {
  return Math.floor(random() * MAX_INT);
}
