import { isArrayValue, isPlainRecord } from './json-value';
import type { JsonSchema } from './infer-schema';

const REF = '$ref';
const ARRAY_INDEX = /^\d+$/;

export interface ItemSchemas {
  tuple: readonly unknown[];
  rest: unknown;
}

export interface SchemaChain {
  schemas: readonly JsonSchema[];
  brokenRef: string | null;
}

export class SchemaRefs {
  private readonly chains = new Map<JsonSchema, SchemaChain>();

  constructor(private readonly root: unknown) {}

  chainOf(schema: JsonSchema): SchemaChain {
    const known = this.chains.get(schema);
    if (known !== undefined) return known;
    const chain = this.follow(schema);
    this.chains.set(schema, chain);
    return chain;
  }

  private follow(start: JsonSchema): SchemaChain {
    const schemas = new Set([start]);
    let ref = start[REF];
    while (typeof ref === 'string') {
      const target = resolvePointer(this.root, ref);
      if (!isPlainRecord(target) || schemas.has(target))
        return { schemas: [...schemas], brokenRef: ref };
      schemas.add(target);
      ref = target[REF];
    }
    return { schemas: [...schemas], brokenRef: null };
  }
}

export function itemSchemas(schema: JsonSchema): ItemSchemas {
  const { items, prefixItems, additionalItems } = schema;
  if (isArrayValue(items)) return { tuple: items, rest: additionalItems };
  return { tuple: isArrayValue(prefixItems) ? prefixItems : [], rest: items };
}

function resolvePointer(root: unknown, ref: string): unknown {
  if (ref === '#') return root;
  if (!ref.startsWith('#/')) return undefined;
  let current = root;
  for (const token of ref.slice('#/'.length).split('/')) current = step(current, decode(token));
  return current;
}

function step(value: unknown, token: string): unknown {
  if (isArrayValue(value)) return ARRAY_INDEX.test(token) ? value[Number(token)] : undefined;
  if (!isPlainRecord(value) || !Object.hasOwn(value, token)) return undefined;
  return value[token];
}

function decode(token: string): string {
  return decodePercent(token).replaceAll('~1', '/').replaceAll('~0', '~');
}

function decodePercent(token: string): string {
  try {
    return decodeURIComponent(token);
  } catch {
    return token;
  }
}
