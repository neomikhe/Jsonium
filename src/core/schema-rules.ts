import { diff } from './diff';
import type { JsonSchema } from './infer-schema';
import type { PathLink } from './json-path';
import { pathFrom } from './json-path';
import { isArrayValue, isPlainRecord, kindOf } from './json-value';
import { serialize } from './serialize';

const ROUNDING_STEPS = 4;
const MAX_MARGIN = 0.1;

export interface ValidationError {
  path: string;
  keyword: string;
  detail: string;
}

export interface SchemaTarget {
  value: unknown;
  schema: JsonSchema;
  link: PathLink | null;
}

export interface SchemaCheck {
  keywords: readonly string[];
  run: (target: SchemaTarget) => ValidationError[];
}

interface Rule {
  keyword: string;
  holds: (measured: number, bound: number) => boolean;
}

const atLeast = (keyword: string): Rule => ({ keyword, holds: (v, bound) => v >= bound });
const atMost = (keyword: string): Rule => ({ keyword, holds: (v, bound) => v <= bound });

const NUMBER_RULES: readonly Rule[] = [
  atLeast('minimum'),
  atMost('maximum'),
  { keyword: 'exclusiveMinimum', holds: (v, bound) => v > bound },
  { keyword: 'exclusiveMaximum', holds: (v, bound) => v < bound },
  { keyword: 'multipleOf', holds: isMultiple },
];
const LENGTH_RULES: readonly Rule[] = [atLeast('minLength'), atMost('maxLength')];
const SIZE_RULES: readonly Rule[] = [atLeast('minItems'), atMost('maxItems')];
const COUNT_RULES: readonly Rule[] = [atLeast('minProperties'), atMost('maxProperties')];

const patterns = new Map<string, RegExp | null>();

export const RULE_CHECKS: readonly SchemaCheck[] = [
  { keywords: ['type'], run: checkType },
  { keywords: ['enum'], run: checkEnum },
  { keywords: ['const'], run: checkConst },
  { keywords: keywordsOf(NUMBER_RULES), run: checkNumbers },
  { keywords: keywordsOf(LENGTH_RULES), run: checkLength },
  { keywords: ['pattern'], run: checkPattern },
  { keywords: keywordsOf(SIZE_RULES), run: checkSize },
  { keywords: ['uniqueItems'], run: checkUnique },
  { keywords: keywordsOf(COUNT_RULES), run: checkCount },
  { keywords: ['required'], run: checkRequired },
];

function keywordsOf(rules: readonly Rule[]): string[] {
  return rules.map((rule) => rule.keyword);
}

export function fault(target: SchemaTarget, keyword: string, detail: string): ValidationError {
  return { path: pathFrom(target.link), keyword, detail };
}

export function matchesPattern(pattern: string, text: string): boolean {
  let matcher = patterns.get(pattern);
  if (matcher === undefined) {
    matcher = compile(pattern, 'u') ?? compile(pattern, '');
    patterns.set(pattern, matcher);
  }
  return matcher?.test(text) ?? false;
}

function compile(pattern: string, flags: string): RegExp | null {
  try {
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
}

function isMultiple(value: number, factor: number): boolean {
  if (Number.isInteger(value) && Number.isInteger(factor)) return value % factor === 0;
  const quotient = value / factor;
  const margin = Math.min(MAX_MARGIN, ROUNDING_STEPS * Number.EPSILON * Math.abs(quotient));
  return Math.abs(quotient - Math.round(quotient)) <= margin;
}

function checkType(target: SchemaTarget): ValidationError[] {
  const expected = target.schema['type'];
  const allowed = isArrayValue(expected) ? expected : [expected];
  if (matchesType(target.value, allowed)) return [];
  return [fault(target, 'type', `${allowed.join('|')} != ${kindOf(target.value)}`)];
}

function matchesType(value: unknown, allowed: readonly unknown[]): boolean {
  if (allowed.includes(kindOf(value))) return true;
  return allowed.includes('integer') && Number.isInteger(value);
}

function checkEnum(target: SchemaTarget): ValidationError[] {
  const options = target.schema['enum'];
  if (!isArrayValue(options)) return [];
  if (options.some((option) => isSameJson(option, target.value))) return [];
  return [fault(target, 'enum', '')];
}

function checkConst(target: SchemaTarget): ValidationError[] {
  if (isSameJson(target.schema['const'], target.value)) return [];
  return [fault(target, 'const', '')];
}

function isSameJson(left: unknown, right: unknown): boolean {
  if (!isContainer(left) || !isContainer(right)) return left === right;
  return diff(left, right, { arrayKey: null, limit: 1 }).changes.length === 0;
}

function isContainer(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}

function checkNumbers(target: SchemaTarget): ValidationError[] {
  return typeof target.value === 'number' ? applyRules(target, NUMBER_RULES, target.value) : [];
}

function checkLength(target: SchemaTarget): ValidationError[] {
  if (typeof target.value !== 'string') return [];
  return applyRules(target, LENGTH_RULES, Array.from(target.value).length);
}

function checkPattern(target: SchemaTarget): ValidationError[] {
  const pattern = target.schema['pattern'];
  if (typeof target.value !== 'string' || typeof pattern !== 'string') return [];
  return matchesPattern(pattern, target.value) ? [] : [fault(target, 'pattern', pattern)];
}

function checkSize(target: SchemaTarget): ValidationError[] {
  return isArrayValue(target.value) ? applyRules(target, SIZE_RULES, target.value.length) : [];
}

function checkUnique(target: SchemaTarget): ValidationError[] {
  if (target.schema['uniqueItems'] !== true || !isArrayValue(target.value)) return [];
  const seen = new Set(target.value.map((item) => serialize(item, { indent: 0, sortKeys: true })));
  return seen.size === target.value.length ? [] : [fault(target, 'uniqueItems', '')];
}

function checkCount(target: SchemaTarget): ValidationError[] {
  if (!isPlainRecord(target.value)) return [];
  return applyRules(target, COUNT_RULES, Object.keys(target.value).length);
}

function checkRequired(target: SchemaTarget): ValidationError[] {
  const required = target.schema['required'];
  const record = target.value;
  if (!isArrayValue(required) || !isPlainRecord(record)) return [];
  return required
    .filter((key): key is string => typeof key === 'string' && !Object.hasOwn(record, key))
    .map((key) => fault(target, 'required', key));
}

function applyRules(
  target: SchemaTarget,
  rules: readonly Rule[],
  measured: number,
): ValidationError[] {
  return rules.flatMap(({ keyword, holds }) => {
    const bound = target.schema[keyword];
    if (typeof bound !== 'number' || holds(measured, bound)) return [];
    return [fault(target, keyword, bound.toString())];
  });
}
