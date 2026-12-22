import { pascalCase, uniqueName } from './codegen-names';
import { isArrayValue, isPlainRecord } from './json-value';

const MAX_TYPES = 200;
const ROOT_NAME = 'Root';
const IES_LENGTH = 3;
const NULL_TYPE = 'null';
const BUILT_IN_TYPES =
  'Any Array Bool Boolean Codable Debug Decoder Deserialize Double Encoder False Int Integer JSONValue JsonElement JsonProperty JsonPropertyName JsonPropertyNameAttribute List Long Map None Object Option Optional Record Self SerialName Serializable Serialize String System True Type Vec';

export type TypeRef =
  | { kind: 'primitive'; name: string }
  | { kind: 'named'; name: string }
  | { kind: 'array'; of: TypeRef }
  | { kind: 'nullable'; of: TypeRef }
  | { kind: 'unknown' };

export interface TypeField {
  key: string;
  ref: TypeRef;
  isRequired: boolean;
}

export interface NamedType {
  name: string;
  fields: TypeField[];
}

export interface TypeCollection {
  types: NamedType[];
  isTruncated: boolean;
}

interface Pending {
  name: string;
  schema: Record<string, unknown>;
}

const UNKNOWN: TypeRef = { kind: 'unknown' };

export function collectTypes(schema: unknown): TypeCollection {
  if (!isPlainRecord(schema)) return { types: [], isTruncated: false };
  return new Collector().run(schema);
}

class Collector {
  private readonly types: NamedType[] = [];
  private readonly taken = new Set(BUILT_IN_TYPES.split(' '));
  private readonly queue: Pending[] = [];
  private isTruncated = false;

  run(schema: Record<string, unknown>): TypeCollection {
    this.refFor(schema, ROOT_NAME);
    for (const pending of this.queue) {
      this.types.push({ name: pending.name, fields: this.fieldsOf(pending.schema) });
    }
    return { types: this.types, isTruncated: this.isTruncated };
  }

  private fieldsOf(schema: Record<string, unknown>): TypeField[] {
    const properties = toRecord(schema['properties']);
    const required = new Set(toArray(schema['required']).map(String));
    return Object.keys(properties).map((key) => ({
      key,
      ref: this.refFor(properties[key], key),
      isRequired: required.has(key),
    }));
  }

  private refFor(schema: unknown, suggested: string): TypeRef {
    if (!isPlainRecord(schema)) return UNKNOWN;
    const type = schema['type'];
    if (isArrayValue(type)) return this.unionRef(schema, type, suggested);
    if (type === 'array')
      return { kind: 'array', of: this.refFor(schema['items'], singular(suggested)) };
    if (type === 'object') return this.namedRef(schema, suggested);
    if (typeof type !== 'string' || type === NULL_TYPE) return UNKNOWN;
    return { kind: 'primitive', name: type };
  }

  private unionRef(
    schema: Record<string, unknown>,
    types: readonly unknown[],
    suggested: string,
  ): TypeRef {
    const concrete = types.filter((type) => type !== NULL_TYPE);
    if (concrete.length !== 1) return UNKNOWN;
    const of = this.refFor({ ...schema, type: concrete[0] }, suggested);
    return of.kind === 'unknown' ? UNKNOWN : { kind: 'nullable', of };
  }

  private namedRef(schema: Record<string, unknown>, suggested: string): TypeRef {
    if (!isPlainRecord(schema['properties'])) return UNKNOWN;
    if (this.queue.length >= MAX_TYPES) {
      this.isTruncated = true;
      return UNKNOWN;
    }
    const name = uniqueName(pascalCase(suggested, 'Type'), this.taken);
    this.queue.push({ name, schema });
    return { kind: 'named', name };
  }
}

function singular(name: string): string {
  if (name.endsWith('ies')) return `${name.slice(0, -IES_LENGTH)}y`;
  if (name.endsWith('s') && !name.endsWith('ss')) return name.slice(0, -1);
  return name;
}

function toRecord(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {};
}

function toArray(value: unknown): readonly unknown[] {
  return isArrayValue(value) ? value : [];
}
