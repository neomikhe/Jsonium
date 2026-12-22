import { dump, load } from 'js-yaml';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import type { ConvertFormat } from './convert';
import { fromCsv, toCsv } from './csv';
import { DocumentFailure } from './failure';
import { isArrayValue, isPlainRecord } from './json-value';

const YAML_INDENT = 2;
const EXPANSION_FLOOR = 10_000_000;
const EXPANSION_RATIO = 4;

export function toFormat(value: unknown, format: ConvertFormat): string {
  if (format === 'yaml') return dump(value, { indent: YAML_INDENT, noRefs: true });
  if (format === 'toml') return toTomlText(value);
  return toCsvText(value);
}

export function fromFormat(text: string, format: ConvertFormat): unknown {
  if (format === 'yaml') return toJsonSafe(guardExpansion(load(text), text.length));
  if (format === 'toml') return toJsonSafe(parseToml(text));
  return fromCsv(text);
}

function toTomlText(value: unknown): string {
  if (!isPlainRecord(value)) throw new DocumentFailure('toml-root');
  return stringifyToml(value);
}

function toCsvText(value: unknown): string {
  if (!isArrayValue(value)) throw new DocumentFailure('csv-root');
  return toCsv(value);
}

// Unos pocos alias de YAML anidados caben en 1 kB y ocupan gigabytes al convertirlos en JSON
function guardExpansion(value: unknown, sourceLength: number): unknown {
  const size = expandedSize(value, new Map());
  if (size === Infinity) throw new DocumentFailure('circular-reference');
  if (size > Math.max(EXPANSION_FLOOR, sourceLength * EXPANSION_RATIO)) {
    throw new DocumentFailure('yaml-expansion');
  }
  return value;
}

function expandedSize(value: unknown, sizes: Map<unknown, number>): number {
  if (typeof value === 'string') return value.length + 1;
  if (typeof value !== 'object' || value === null) return 1;
  const known = sizes.get(value);
  if (known !== undefined) return known;
  sizes.set(value, Infinity);
  let size = 1;
  for (const [key, child] of Object.entries(value)) {
    size += key.length + expandedSize(child, sizes);
  }
  sizes.set(value, size);
  return size;
}

function toJsonSafe(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value ?? null));
  } catch (cause) {
    throw new DocumentFailure('circular-reference', '', { cause });
  }
}
