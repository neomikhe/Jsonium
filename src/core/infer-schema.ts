import { countChildren, isArrayValue, isPlainRecord, kindOf } from './json-value';
import { pushReversed } from './stack';
import type { JsonKind } from './types';

const SCHEMA_URL = 'http://json-schema.org/draft-07/schema#';
const MAX_DEPTH = 64;
const MAX_SHAPES = 5000;

export type JsonSchema = Record<string, unknown>;

export interface InferResult {
  schema: JsonSchema;
  isTruncated: boolean;
  scanMs: number;
}

interface Shape {
  kinds: Set<JsonKind>;
  count: number;
  objectCount: number;
  item: Shape | null;
  properties: Map<string, Shape>;
}

interface Frame {
  value: unknown;
  shape: Shape;
  depth: number;
}

export function inferSchema(root: unknown): InferResult {
  const startedAt = performance.now();
  const inference = new Inference();
  const schema = inference.run(root);
  return {
    schema: { $schema: SCHEMA_URL, ...schema },
    isTruncated: inference.isTruncated,
    scanMs: performance.now() - startedAt,
  };
}

class Inference {
  isTruncated = false;
  private readonly shapes: Shape[] = [];

  run(root: unknown): JsonSchema {
    const rootShape = this.createShape();
    const stack: Frame[] = [{ value: root, shape: rootShape, depth: 0 }];
    while (stack.length > 0) {
      const frame = stack.pop();
      if (frame === undefined) break;
      record(frame);
      if (frame.depth < MAX_DEPTH) pushReversed(stack, this.childFrames(frame));
      else if (countChildren(frame.value) > 0) this.isTruncated = true;
    }
    return this.assemble(rootShape);
  }

  private childFrames({ value, shape, depth }: Frame): Frame[] {
    if (isArrayValue(value)) {
      const item = value.length === 0 ? null : (shape.item ??= this.nextShape());
      if (item === null) return [];
      return value.map((entry) => ({ value: entry, shape: item, depth: depth + 1 }));
    }
    if (!isPlainRecord(value)) return [];
    return Object.keys(value).flatMap((key) => {
      const property = this.propertyShape(shape, key);
      return property === null ? [] : [{ value: value[key], shape: property, depth: depth + 1 }];
    });
  }

  private propertyShape(shape: Shape, key: string): Shape | null {
    const known = shape.properties.get(key);
    if (known !== undefined) return known;
    const created = this.nextShape();
    if (created !== null) shape.properties.set(key, created);
    return created;
  }

  private nextShape(): Shape | null {
    if (this.shapes.length < MAX_SHAPES) return this.createShape();
    this.isTruncated = true;
    return null;
  }

  private createShape(): Shape {
    const shape: Shape = {
      kinds: new Set(),
      count: 0,
      objectCount: 0,
      item: null,
      properties: new Map(),
    };
    this.shapes.push(shape);
    return shape;
  }

  // Cada forma se crea después de su contenedor: al revés, los hijos ya están construidos
  private assemble(root: Shape): JsonSchema {
    const built = new Map<Shape, JsonSchema>();
    for (const shape of this.shapes.toReversed()) built.set(shape, schemaFor(shape, built));
    return built.get(root) ?? {};
  }
}

function record({ value, shape }: Frame): void {
  shape.kinds.add(kindOf(value));
  shape.count += 1;
  if (isPlainRecord(value)) shape.objectCount += 1;
}

function schemaFor(shape: Shape, built: ReadonlyMap<Shape, JsonSchema>): JsonSchema {
  const schema: JsonSchema = { type: typeOf(shape.kinds) };
  if (shape.item !== null) schema['items'] = built.get(shape.item) ?? {};
  if (shape.properties.size === 0) return schema;

  const properties = [...shape.properties];
  schema['properties'] = Object.fromEntries(
    properties.map(([key, property]) => [key, built.get(property) ?? {}]),
  );
  const required = properties
    .filter(([, property]) => property.count === shape.objectCount)
    .map(([key]) => key);
  if (required.length > 0) schema['required'] = required;
  return schema;
}

function typeOf(kinds: ReadonlySet<JsonKind>): string | string[] {
  const names = [...kinds].sort();
  return names.length === 1 ? (names[0] ?? 'null') : names;
}
