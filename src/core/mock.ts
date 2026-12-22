import type { JsonSchema } from './infer-schema';
import { isArrayValue, isPlainRecord } from './json-value';
import { mockNumber, mockString, numberIn, pick } from './mock-values';
import type { Random } from './mock-values';
import { mulberry32 } from './random';
import { SchemaRefs, itemSchemas } from './schema-refs';

const COIN = 0.5;
const MAX_DEPTH = 32;
const MAX_REPEATS = 3;
const MAX_NODES = 200000;
const MAP_ENTRIES = 2;
const NUMERIC_KEYWORDS = ['minimum', 'maximum', 'multipleOf'];

const OMITTED = Symbol('omitted');

export interface MockOptions {
  count: number;
  seed: number;
}

interface Place {
  key: string;
  ancestors: readonly JsonSchema[];
}

export function generateMock(schema: unknown, options: MockOptions): unknown {
  if (!isPlainRecord(schema)) return null;
  const value = new MockBuilder(schema, options).build(schema, { key: '', ancestors: [] });
  return value === OMITTED ? null : value;
}

class MockBuilder {
  private readonly random: Random;
  private readonly refs: SchemaRefs;
  private readonly count: number;
  private nodes = 0;

  constructor(root: JsonSchema, options: MockOptions) {
    this.random = mulberry32(options.seed);
    this.refs = new SchemaRefs(root);
    this.count = options.count;
  }

  build(source: unknown, { key, ancestors }: Place): unknown {
    const schema = isPlainRecord(source) ? source : {};
    if (isExhausted(schema, ancestors)) return OMITTED;
    this.nodes += 1;
    const flat = this.flatten(schema);
    const fixed = fixedOptions(flat);
    if (fixed !== null) return pick(fixed, this.random);
    return this.buildType(flat, { key, ancestors: [...ancestors, schema] });
  }

  private buildType(schema: JsonSchema, place: Place): unknown {
    const type = this.typeFor(schema);
    if (type === 'object') return this.buildObject(schema, place);
    if (type === 'array') return this.buildArray(schema, place);
    if (type === 'boolean') return this.random() > COIN;
    if (type === 'number' || type === 'integer') {
      return mockNumber({ ...schema, type }, place.key, this.random);
    }
    return type === 'null' ? null : mockString(schema, place.key, this.random);
  }

  private buildObject(schema: JsonSchema, { ancestors }: Place): unknown {
    const required = new Set(isArrayValue(schema['required']) ? schema['required'] : []);
    const declared = new Map(this.propertiesOf(schema));
    for (const key of required) {
      if (typeof key === 'string' && !declared.has(key)) declared.set(key, {});
    }
    const entries = [...declared].flatMap(([key, property]) => {
      const value = this.build(property, { key, ancestors });
      if (value !== OMITTED) return [[key, value] as const];
      return required.has(key) ? [[key, null] as const] : [];
    });
    return Object.fromEntries(entries);
  }

  private propertiesOf(schema: JsonSchema): (readonly [string, unknown])[] {
    const { properties, additionalProperties } = schema;
    if (isPlainRecord(properties)) return Object.entries(properties);
    if (!isPlainRecord(additionalProperties)) return [];
    return Array.from({ length: MAP_ENTRIES }, (_, index) => [
      `key${(index + 1).toString()}`,
      additionalProperties,
    ]);
  }

  private buildArray(schema: JsonSchema, { ancestors }: Place): unknown[] {
    const { tuple, rest } = itemSchemas(schema);
    const minimum = numberIn(schema, 'minItems') ?? 0;
    const items: unknown[] = [];
    for (let index = 0; index < this.lengthFor(schema, tuple.length); index += 1) {
      const source = index < tuple.length ? tuple[index] : rest;
      const isOver = this.nodes >= MAX_NODES && index >= minimum;
      if (isOver || (index >= tuple.length && !isPlainRecord(rest))) break;
      const value = this.build(source, { key: '', ancestors });
      if (value !== OMITTED) items.push(value);
    }
    return items;
  }

  private lengthFor(schema: JsonSchema, tupleLength: number): number {
    const wanted = Math.max(this.count, tupleLength, numberIn(schema, 'minItems') ?? 0);
    return Math.min(wanted, numberIn(schema, 'maxItems') ?? wanted);
  }

  private typeFor(schema: JsonSchema): unknown {
    const { type } = schema;
    if (isArrayValue(type)) return pick(type, this.random);
    if (type !== undefined) return type;
    const has = (keyword: string) => Object.hasOwn(schema, keyword);
    if (has('properties') || has('additionalProperties')) return 'object';
    if (has('items') || has('prefixItems')) return 'array';
    return NUMERIC_KEYWORDS.some(has) ? 'number' : 'string';
  }

  private flatten(schema: JsonSchema): JsonSchema {
    const parts = new Set([schema]);
    for (const part of parts) {
      for (const linked of [...this.refs.chainOf(part).schemas, ...this.branchesOf(part)]) {
        parts.add(linked);
      }
    }
    return parts.size === 1 ? schema : [...parts].reduceRight(mergeSchemas, {});
  }

  private branchesOf(schema: JsonSchema): JsonSchema[] {
    const { allOf, anyOf, oneOf } = schema;
    const choices = [anyOf, oneOf].filter(isArrayValue).filter((options) => options.length > 0);
    return [
      ...(isArrayValue(allOf) ? allOf : []),
      ...choices.map((options) => pick(options, this.random)),
    ].filter(isPlainRecord);
  }
}

function isExhausted(schema: JsonSchema, ancestors: readonly JsonSchema[]): boolean {
  if (ancestors.length >= MAX_DEPTH) return true;
  return ancestors.filter((ancestor) => ancestor === schema).length >= MAX_REPEATS;
}

function fixedOptions(schema: JsonSchema): readonly unknown[] | null {
  if (Object.hasOwn(schema, 'const')) return [schema['const']];
  const options = schema['enum'] ?? schema['examples'];
  return isArrayValue(options) && options.length > 0 ? options : null;
}

function mergeSchemas(merged: JsonSchema, part: JsonSchema): JsonSchema {
  const both = { ...merged, ...part };
  const { properties, required } = merged;
  if (isPlainRecord(properties) && isPlainRecord(part['properties'])) {
    both['properties'] = { ...properties, ...part['properties'] };
  }
  if (isArrayValue(required) && isArrayValue(part['required'])) {
    both['required'] = [...required, ...part['required']];
  }
  return both;
}
