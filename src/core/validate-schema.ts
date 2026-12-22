import { DocumentFailure } from './failure';
import type { JsonSchema } from './infer-schema';
import { ROOT_PATH } from './json-path';
import { isArrayValue, isPlainRecord } from './json-value';
import { SchemaRefs, itemSchemas } from './schema-refs';
import { RULE_CHECKS, fault, matchesPattern } from './schema-rules';
import type { SchemaCheck, SchemaTarget, ValidationError } from './schema-rules';
import { pushReversed } from './stack';

const MAX_BRANCH_DEPTH = 500;
const COMBINATORS = ['allOf', 'anyOf', 'oneOf'];
const FORBIDDEN: JsonSchema = { not: {} };
const UNCHECKED_KEYWORDS = [
  '$dynamicRef',
  'contains',
  'dependencies',
  'dependentRequired',
  'dependentSchemas',
  'format',
  'propertyNames',
  'unevaluatedItems',
  'unevaluatedProperties',
];

export type { ValidationError } from './schema-rules';

export interface ValidationResult {
  errors: ValidationError[];
  unchecked: string[];
  isValid: boolean;
  isTruncated: boolean;
  scanMs: number;
}

export function validateSchema(value: unknown, schema: unknown, limit: number): ValidationResult {
  const startedAt = performance.now();
  const validator = new Validator(schema);
  const errors = isPlainRecord(schema)
    ? validator.findErrors({ value, schema, link: null }, limit)
    : [{ path: ROOT_PATH, keyword: 'schema', detail: '' }];
  return {
    errors: errors.slice(0, limit),
    unchecked: [...validator.unchecked].sort(),
    isValid: errors.length === 0,
    isTruncated: errors.length >= limit,
    scanMs: performance.now() - startedAt,
  };
}

class Validator {
  readonly unchecked = new Set<string>();
  private readonly refs: SchemaRefs;
  private readonly plans = new Map<JsonSchema, readonly SchemaCheck[]>();
  private readonly active = new Map<JsonSchema, Set<unknown>>();
  private readonly verdicts = new Map<JsonSchema, Map<unknown, boolean>>();
  private branchDepth = 0;
  private readonly checks: readonly SchemaCheck[] = [
    ...RULE_CHECKS,
    { keywords: ['additionalProperties'], run: checkAdditional },
    { keywords: COMBINATORS, run: (target) => this.checkBranches(target) },
    { keywords: ['not'], run: (target) => this.checkNot(target) },
    { keywords: ['if'], run: (target) => this.checkCondition(target) },
  ];

  constructor(root: unknown) {
    this.refs = new SchemaRefs(root);
  }

  findErrors(start: SchemaTarget, limit: number): ValidationError[] {
    const errors: ValidationError[] = [];
    const stack = [start];
    while (stack.length > 0 && errors.length < limit) {
      const target = stack.pop();
      if (target === undefined) break;
      const { schemas, brokenRef } = this.refs.chainOf(target.schema);
      if (brokenRef !== null) errors.push(fault(target, '$ref', brokenRef));
      for (const schema of schemas) {
        this.visit(schemas.length === 1 ? target : { ...target, schema }, errors, stack);
      }
    }
    return errors;
  }

  private visit(target: SchemaTarget, errors: ValidationError[], stack: SchemaTarget[]): void {
    if (target.schema === FORBIDDEN) {
      errors.push(fault(target, 'forbidden', ''));
      return;
    }
    for (const { run } of this.planFor(target.schema)) {
      for (const found of run(target)) errors.push(found);
    }
    pushReversed(stack, childTargets(target));
  }

  private planFor(schema: JsonSchema): readonly SchemaCheck[] {
    const known = this.plans.get(schema);
    if (known !== undefined) return known;
    const isUsed = (keyword: string) => Object.hasOwn(schema, keyword);
    const plan = this.checks.filter(({ keywords }) => keywords.some(isUsed));
    this.plans.set(schema, plan);
    for (const keyword of UNCHECKED_KEYWORDS.filter(isUsed)) this.unchecked.add(keyword);
    return plan;
  }

  private checkBranches(target: SchemaTarget): ValidationError[] {
    return COMBINATORS.flatMap((keyword) => {
      const branches = target.schema[keyword];
      if (!isArrayValue(branches)) return [];
      const passing = branches.filter((branch) => this.passes(target, branch)).length;
      if (isSatisfied(keyword, passing, branches.length)) return [];
      return [fault(target, keyword, `${passing.toString()}/${branches.length.toString()}`)];
    });
  }

  private checkNot(target: SchemaTarget): ValidationError[] {
    return this.passes(target, target.schema['not']) ? [fault(target, 'not', '')] : [];
  }

  private checkCondition(target: SchemaTarget): ValidationError[] {
    const keyword = this.passes(target, target.schema['if']) ? 'then' : 'else';
    const branch = target.schema[keyword];
    if (branch === undefined || this.passes(target, branch)) return [];
    return [fault(target, keyword, '')];
  }

  private passes(target: SchemaTarget, branch: unknown): boolean {
    if (!isPlainRecord(branch)) return branch !== false;
    if (this.branchDepth === 0) this.verdicts.clear();
    const known = this.verdicts.get(branch) ?? new Map<unknown, boolean>();
    const verdict = known.get(target.value) ?? this.evaluate(target.value, branch);
    this.verdicts.set(branch, known.set(target.value, verdict));
    return verdict;
  }

  private evaluate(value: unknown, branch: JsonSchema): boolean {
    const values = this.active.get(branch) ?? new Set();
    if (values.has(value) || this.branchDepth >= MAX_BRANCH_DEPTH) {
      throw new DocumentFailure('schema-recursion');
    }
    this.active.set(branch, values.add(value));
    this.branchDepth += 1;
    const errors = this.findErrors({ value, schema: branch, link: null }, 1);
    this.branchDepth -= 1;
    values.delete(value);
    return errors.length === 0;
  }
}

function isSatisfied(keyword: string, passing: number, total: number): boolean {
  if (keyword === 'allOf') return passing === total;
  if (keyword === 'oneOf') return passing === 1;
  return passing > 0;
}

function checkAdditional(target: SchemaTarget): ValidationError[] {
  const { schema, value } = target;
  if (schema['additionalProperties'] !== false || !isPlainRecord(value)) return [];
  return Object.keys(value)
    .filter((key) => !isDeclared(schema, key))
    .map((key) => fault(target, 'additionalProperties', key));
}

function childTargets(target: SchemaTarget): SchemaTarget[] {
  if (isArrayValue(target.value)) return itemTargets(target, target.value);
  if (isPlainRecord(target.value)) return propertyTargets(target, target.value);
  return [];
}

function itemTargets({ schema, link }: SchemaTarget, items: readonly unknown[]): SchemaTarget[] {
  const { tuple, rest } = itemSchemas(schema);
  if (tuple.length === 0 && asSchema(rest) === null) return [];
  return items.flatMap((value, index) => {
    const own = asSchema(index < tuple.length ? tuple[index] : rest);
    if (own === null) return [];
    return [{ value, schema: own, link: { parent: link, key: null, index } }];
  });
}

function propertyTargets(target: SchemaTarget, record: Record<string, unknown>): SchemaTarget[] {
  const { schema, link } = target;
  return Object.keys(record).flatMap((key) =>
    propertySchemas(schema, key).map((own) => ({
      value: record[key],
      schema: own,
      link: { parent: link, key, index: null },
    })),
  );
}

function propertySchemas(schema: JsonSchema, key: string): JsonSchema[] {
  if (!isDeclared(schema, key)) return [schema['additionalProperties']].filter(isPlainRecord);
  const patterns = toRecord(schema['patternProperties']);
  return [
    ownValue(toRecord(schema['properties']), key),
    ...matchingPatterns(schema, key).map((pattern) => patterns[pattern]),
  ]
    .map(asSchema)
    .filter((own) => own !== null);
}

// En JSON Schema un subesquema false prohíbe cualquier valor; true equivale a no poner nada
function asSchema(source: unknown): JsonSchema | null {
  if (source === false) return FORBIDDEN;
  return isPlainRecord(source) ? source : null;
}

function isDeclared(schema: JsonSchema, key: string): boolean {
  return (
    Object.hasOwn(toRecord(schema['properties']), key) || matchingPatterns(schema, key).length > 0
  );
}

function matchingPatterns(schema: JsonSchema, key: string): string[] {
  const patterns = schema['patternProperties'];
  if (!isPlainRecord(patterns)) return [];
  return Object.keys(patterns).filter((pattern) => matchesPattern(pattern, key));
}

function ownValue(record: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function toRecord(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {};
}
